import fs from 'fs/promises';
import express from 'express';
import mongoose from 'mongoose';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validateBody, validateObjectId } from '../middleware/validate.js';
import {
  applyJobSchema,
  feedbackSchema,
  resumeUpdateSchema,
  studentProfileSchema,
  studentReportSchema,
} from '../middleware/schemas.js';
import {
  RESUMES_DIR,
  resolveSafeStoragePath,
  sanitizeDownloadFilename,
  uploadImageMiddleware,
  uploadResumeMiddleware,
} from '../middleware/upload.js';
import { StudentProfile, computeProfileCompletion } from '../models/StudentProfile.js';
import { Job } from '../models/Job.js';
import { Company } from '../models/Company.js';
import { Application, canTransitionApplicationStatus } from '../models/Application.js';
import { Notification } from '../models/Notification.js';
import { Feedback } from '../models/Feedback.js';
import { ReportComplaint } from '../models/ReportComplaint.js';
import { User } from '../models/User.js';
import { analyzeResume, computeSkillMatch, extractTextFromUploadedResume } from '../utils/aiEngine.js';
import { createNotification } from '../utils/notify.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

router.get('/resumes/:studentUserId/:resumeId/download', authenticate, validateObjectId('studentUserId', 'resumeId'), async (req, res, next) => {
  try {
    const { studentUserId, resumeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(studentUserId) || !mongoose.Types.ObjectId.isValid(resumeId)) {
      return res.status(400).json({ message: 'Invalid student or resume identifier.' });
    }

    const isOwner = req.user._id.toString() === studentUserId;
    const isAdmin = req.user.role === 'admin';
    let isAuthorizedRecruiter = false;

    if (req.user.role === 'recruiter') {
      const hasApp = await Application.exists({ student: studentUserId, recruiter: req.user._id });
      isAuthorizedRecruiter = Boolean(hasApp);
    }

    if (!isOwner && !isAdmin && !isAuthorizedRecruiter) {
      return res.status(403).json({ message: 'You are not authorized to access this resume.' });
    }

    const studentUser = await User.findById(studentUserId);
    if (!isOwner && !isAdmin && studentUser && !studentUser.privacy?.resumeVisibleToRecruiters) {
      return res.status(403).json({ message: 'Student has restricted resume visibility in privacy settings.' });
    }

    const profile = await StudentProfile.findOne({ user: studentUserId });
    const resume = profile?.resumes?.id(resumeId);
    if (!resume) return res.status(404).json({ message: 'Resume not found.' });

    const safeStoragePath = resolveSafeStoragePath(resume.storagePath, RESUMES_DIR);
    try {
      await fs.access(safeStoragePath);
    } catch {
      return res.status(404).json({ message: 'Resume file is missing from storage.' });
    }

    const inline = req.query.preview === 'true';
    const safeDownloadName = sanitizeDownloadFilename(resume.originalName, 'resume.pdf');

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    if (resume.mimeType) {
      res.setHeader('Content-Type', resume.mimeType);
    }
    if (inline) {
      res.setHeader('Content-Security-Policy', 'sandbox');
    }
    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename="${safeDownloadName}"`
    );
    return res.sendFile(safeStoragePath);
  } catch (err) {
    next(err);
  }
});

router.use(authenticate, authorizeRoles('student'));

async function ensureProfile(user) {
  let profile = await StudentProfile.findOne({ user: user._id });
  if (!profile) {
    profile = new StudentProfile({ user: user._id });
    profile.completionPercentage = computeProfileCompletion(profile, user);
    await profile.save();
  }
  return profile;
}

router.get('/dashboard', async (req, res, next) => {
  try {
    const profile = await ensureProfile(req.user);
    const now = new Date();
    const [applications, notifications, activeJobs] = await Promise.all([
      Application.find({ student: req.user._id })
        .populate('job', 'title opportunityType location workMode compensation deadline')
        .populate('company', 'name logoUrl location')
        .sort({ createdAt: -1 }),
      Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(6),
      Job.find({ status: 'active', deadline: { $gte: now } })
        .populate('company', 'name logoUrl location verificationStatus')
        .sort({ createdAt: -1 }),
    ]);

    const statusCounts = applications.reduce((acc, app) => {
      acc[app.status] = (acc[app.status] || 0) + 1;
      return acc;
    }, {});

    const studentSkills = Array.from(
      new Set([
        ...(profile.technicalSkills || []),
        ...(profile.resumes?.flatMap((r) => r.extractedSkills || []) || []),
      ])
    );
    const recommendations = activeJobs
      .map((job) => ({ job, aiMatch: computeSkillMatch(studentSkills, job.requiredSkills || []) }))
      .sort((a, b) => b.aiMatch.score - a.aiMatch.score);

    res.json({
      profileCompletion: profile.completionPercentage,
      stats: {
        totalApplications: applications.length,
        applied: statusCounts.applied || 0,
        viewed: statusCounts.viewed || 0,
        shortlisted: (statusCounts.shortlisted || 0) + (statusCounts.interview_scheduled || 0),
        interviews: statusCounts.interview_scheduled || 0,
        selected: statusCounts.selected || 0,
        rejected: statusCounts.rejected || 0,
        withdrawn: statusCounts.withdrawn || 0,
        savedJobsCount: profile.savedJobs?.length || 0,
        resumesCount: profile.resumes?.length || 0,
      },
      recentApplications: applications.slice(0, 5),
      recommendedJobs: recommendations.filter((r) => r.job.opportunityType === 'job').slice(0, 3),
      recommendedInternships: recommendations.filter((r) => r.job.opportunityType === 'internship').slice(0, 3),
      notifications,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/profile', async (req, res, next) => {
  try {
    const profile = await ensureProfile(req.user);
    res.json({ user: req.user, profile });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', validateBody(studentProfileSchema), async (req, res, next) => {
  try {
    const profile = await ensureProfile(req.user);
    const {
      name,
      phone,
      headline,
      bio,
      location,
      dateOfBirth,
      gender,
      education,
      experienceYears,
      technicalSkills,
      softSkills,
      projects,
      certifications,
      workExperience,
      achievements,
      socialLinks,
      preferredCategories,
      preferredWorkModes,
    } = req.body;

    if (name !== undefined || phone !== undefined) {
      if (name) req.user.name = String(name).trim();
      if (phone !== undefined) req.user.phone = String(phone).trim();
      await req.user.save();
    }

    if (headline !== undefined) profile.headline = headline;
    if (bio !== undefined) profile.bio = bio;
    if (location !== undefined) profile.location = location;
    if (dateOfBirth !== undefined) profile.dateOfBirth = dateOfBirth;
    if (gender !== undefined) profile.gender = gender;
    if (education) profile.education = { ...profile.education?.toObject?.(), ...education };
    if (experienceYears !== undefined) profile.experienceYears = experienceYears;
    if (Array.isArray(technicalSkills)) profile.technicalSkills = technicalSkills.filter(Boolean);
    if (Array.isArray(softSkills)) profile.softSkills = softSkills.filter(Boolean);
    if (Array.isArray(projects)) profile.projects = projects;
    if (Array.isArray(certifications)) profile.certifications = certifications;
    if (Array.isArray(workExperience)) profile.workExperience = workExperience;
    if (Array.isArray(achievements)) profile.achievements = achievements.filter(Boolean);
    if (socialLinks) profile.socialLinks = { ...profile.socialLinks?.toObject?.(), ...socialLinks };
    if (Array.isArray(preferredCategories)) profile.preferredCategories = preferredCategories;
    if (Array.isArray(preferredWorkModes)) profile.preferredWorkModes = preferredWorkModes;

    profile.completionPercentage = computeProfileCompletion(profile, req.user);
    await profile.save();

    res.json({ message: 'Student profile saved successfully.', user: req.user, profile });
  } catch (err) {
    next(err);
  }
});

router.post('/avatar', uploadImageMiddleware('avatars').single('avatar'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Avatar image is required.' });
    req.user.avatarUrl = `/uploads/avatars/${req.file.filename}`;
    await req.user.save();
    res.json({ message: 'Profile picture updated.', avatarUrl: req.user.avatarUrl });
  } catch (err) {
    next(err);
  }
});

router.get('/resumes', async (req, res, next) => {
  try {
    const profile = await ensureProfile(req.user);
    res.json({ resumes: profile.resumes });
  } catch (err) {
    next(err);
  }
});

router.post('/resumes', uploadResumeMiddleware.single('resume'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Please attach a resume file (PDF, DOC, or DOCX up to 5MB).' });
    const profile = await ensureProfile(req.user);

    const extractedText = await extractTextFromUploadedResume(req.file.path, req.file.originalname);
    const analysis = analyzeResume({ text: extractedText, profile, user: req.user });

    const setAsDefault = req.body.isDefault === 'true' || req.body.isDefault === true || profile.resumes.length === 0;
    if (setAsDefault) {
      profile.resumes.forEach((r) => {
        r.isDefault = false;
      });
    }

    profile.resumes.push({
      title: (req.body.title || req.file.originalname).trim(),
      fileName: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      storagePath: req.file.path,
      extractedText,
      extractedSkills: analysis.extractedSkills,
      aiScore: analysis.score,
      aiSummary: analysis.summary,
      isDefault: setAsDefault,
    });

    profile.completionPercentage = computeProfileCompletion(profile, req.user);
    await profile.save();

    res.status(201).json({ message: 'Resume uploaded and analyzed.', resumes: profile.resumes, analysis });
  } catch (err) {
    next(err);
  }
});

router.patch('/resumes/:resumeId', validateObjectId('resumeId'), validateBody(resumeUpdateSchema), async (req, res, next) => {
  try {
    const profile = await ensureProfile(req.user);
    const resume = profile.resumes.id(req.params.resumeId);
    if (!resume) return res.status(404).json({ message: 'Resume not found.' });

    if (req.body.title) resume.title = req.body.title.trim();
    if (req.body.isDefault === true) {
      profile.resumes.forEach((r) => {
        r.isDefault = r._id.toString() === req.params.resumeId;
      });
    }

    await profile.save();
    res.json({ message: 'Resume updated.', resumes: profile.resumes });
  } catch (err) {
    next(err);
  }
});

router.delete('/resumes/:resumeId', validateObjectId('resumeId'), async (req, res, next) => {
  try {
    const profile = await ensureProfile(req.user);
    const resume = profile.resumes.id(req.params.resumeId);
    if (!resume) return res.status(404).json({ message: 'Resume not found.' });

    const storagePath = resume.storagePath;
    const wasDefault = resume.isDefault;
    resume.deleteOne();

    if (wasDefault && profile.resumes.length > 0) {
      profile.resumes[0].isDefault = true;
    }

    profile.completionPercentage = computeProfileCompletion(profile, req.user);
    await profile.save();

    if (storagePath) {
      await fs.unlink(storagePath).catch(() => {});
    }
    res.json({ message: 'Resume deleted.', resumes: profile.resumes });
  } catch (err) {
    next(err);
  }
});

router.get('/saved-jobs', async (req, res, next) => {
  try {
    const profile = await StudentProfile.findOne({ user: req.user._id }).populate({
      path: 'savedJobs',
      populate: { path: 'company', select: 'name logoUrl location industry verificationStatus' },
    });
    res.json({ savedJobs: profile?.savedJobs || [] });
  } catch (err) {
    next(err);
  }
});

router.post('/saved-jobs/:jobId', validateObjectId('jobId'), async (req, res, next) => {
  try {
    const profile = await ensureProfile(req.user);
    const job = await Job.findById(req.params.jobId);
    if (!job) return res.status(404).json({ message: 'Job not found.' });

    const idx = profile.savedJobs.findIndex((id) => id.toString() === req.params.jobId);
    let saved = false;
    if (idx >= 0) {
      profile.savedJobs.splice(idx, 1);
    } else {
      profile.savedJobs.push(job._id);
      saved = true;
    }
    await profile.save();
    res.json({ saved, savedJobs: profile.savedJobs });
  } catch (err) {
    next(err);
  }
});

router.post('/apply/:jobId', validateObjectId('jobId'), validateBody(applyJobSchema), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.jobId).populate('company');
    if (!job || job.status !== 'active') {
      return res.status(400).json({ message: 'This opportunity is no longer accepting applications.' });
    }
    if (!job.company || !(await Company.exists({ _id: job.company._id }))) {
      return res.status(400).json({ message: 'Associated company record no longer exists.' });
    }
    if (new Date(job.deadline) < new Date()) {
      return res.status(400).json({ message: 'The application deadline has passed.' });
    }

    const existing = await Application.findOne({ job: job._id, student: req.user._id });
    if (existing) {
      return res.status(409).json({ message: 'You have already applied to this opening.' });
    }

    const profile = await ensureProfile(req.user);
    const { resumeId, coverNote = '' } = req.body;

    let selectedResume = null;
    if (resumeId) {
      selectedResume = profile.resumes.id(resumeId);
      if (!selectedResume) {
        return res.status(400).json({ message: 'Selected resume does not belong to your profile.' });
      }
    } else {
      selectedResume = profile.resumes.find((r) => r.isDefault) || profile.resumes[0];
    }

    const studentSkills = Array.from(
      new Set([
        ...(profile.technicalSkills || []),
        ...(selectedResume?.extractedSkills || []),
      ])
    );

    const match = computeSkillMatch(studentSkills, job.requiredSkills || []);

    const application = await Application.create({
      job: job._id,
      company: job.company._id,
      recruiter: job.recruiter,
      student: req.user._id,
      resumeId: selectedResume?._id,
      resumeTitle: selectedResume?.title || 'Profile Resume Summary',
      coverNote: coverNote.trim(),
      status: 'applied',
      aiMatchScore: match.score,
      matchedSkills: match.matchedSkills,
      missingSkills: match.missingSkills,
      statusHistory: [
        { status: 'applied', note: 'Application submitted by student', updatedBy: req.user._id },
      ],
    });

    await Job.findByIdAndUpdate(job._id, { $inc: { applicationsCount: 1 } });

    await Promise.all([
      createNotification({
        recipient: req.user._id,
        type: 'application_submitted',
        title: `Applied to ${job.title}`,
        message: `Your application to ${job.company.name} has been submitted successfully.`,
        link: '/student/applications',
      }),
      createNotification({
        recipient: job.recruiter,
        type: 'recruiter_alert',
        title: `New Applicant: ${req.user.name}`,
        message: `${req.user.name} applied for ${job.title} (Advisory skill match: ${match.score}%).`,
        link: '/recruiter/applicants',
      }),
    ]);

    await recordAudit({
      actor: req.user,
      action: 'APPLICATION_SUBMITTED',
      targetType: 'Application',
      targetId: application._id,
      details: `Applied to job ${job.title}`,
      req,
    });

    res.status(201).json({ message: 'Application submitted successfully.', application });
  } catch (err) {
    next(err);
  }
});

router.get('/applications', async (req, res, next) => {
  try {
    const applications = await Application.find({ student: req.user._id })
      .populate('job', 'title opportunityType location workMode jobType compensation deadline status')
      .populate('company', 'name logoUrl location verificationStatus')
      .sort({ createdAt: -1 });
    res.json({ applications });
  } catch (err) {
    next(err);
  }
});

router.patch('/applications/:appId/withdraw', validateObjectId('appId'), async (req, res, next) => {
  try {
    const app = await Application.findOne({ _id: req.params.appId, student: req.user._id }).populate('job');
    if (!app) return res.status(404).json({ message: 'Application not found.' });
    if (!canTransitionApplicationStatus(app.status, 'withdrawn')) {
      return res.status(400).json({ message: `Cannot withdraw an application with status "${app.status}".` });
    }

    app.status = 'withdrawn';
    app.statusHistory.push({
      status: 'withdrawn',
      note: 'Withdrawn by student',
      updatedBy: req.user._id,
    });
    await app.save();

    if (app.job?._id) {
      const activeCount = await Application.countDocuments({
        job: app.job._id,
        status: { $ne: 'withdrawn' },
      });
      await Job.findByIdAndUpdate(app.job._id, { applicationsCount: activeCount });
    }

    await createNotification({
      recipient: app.recruiter,
      type: 'recruiter_alert',
      title: 'Application Withdrawn',
      message: `${req.user.name} withdrew their application for ${app.job?.title || 'a role'}.`,
      link: '/recruiter/applicants',
    });

    res.json({ message: 'Application withdrawn.', application: app });
  } catch (err) {
    next(err);
  }
});

router.post('/feedback', validateBody(feedbackSchema), async (req, res, next) => {
  try {
    const { rating, title, comment, companyId } = req.body;
    const feedback = await Feedback.create({
      user: req.user._id,
      userName: req.user.name,
      userRole: 'student',
      company: companyId || undefined,
      rating: Number(rating),
      title: title.trim(),
      comment: comment.trim(),
    });
    res.status(201).json({ message: 'Thank you for your feedback!', feedback });
  } catch (err) {
    next(err);
  }
});

router.post('/reports', validateBody(studentReportSchema), async (req, res, next) => {
  try {
    const { category, subject, message, targetJobId, targetCompanyId } = req.body;
    const report = await ReportComplaint.create({
      reporter: req.user._id,
      reporterEmail: req.user.email,
      reporterName: req.user.name,
      category,
      subject: subject.trim(),
      message: message.trim(),
      targetJob: targetJobId || undefined,
      targetCompany: targetCompanyId || undefined,
    });
    res.status(201).json({ message: 'Report submitted for admin review.', report });
  } catch (err) {
    next(err);
  }
});

export default router;
