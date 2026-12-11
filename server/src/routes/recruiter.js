import express from 'express';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { uploadImageMiddleware } from '../middleware/upload.js';
import { validateBody, validateObjectId, validateQuery } from '../middleware/validate.js';
import {
  applicantStatusUpdateSchema,
  applicantsQuerySchema,
  companyUpdateSchema,
  jobCreateSchema,
  jobStatusSchema,
  jobUpdateSchema,
} from '../middleware/schemas.js';
import { Company } from '../models/Company.js';
import { Job } from '../models/Job.js';
import { Application, canTransitionApplicationStatus } from '../models/Application.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { PlatformSetting } from '../models/PlatformSetting.js';
import { User } from '../models/User.js';
import { createNotification } from '../utils/notify.js';
import { recordAudit } from '../utils/audit.js';
import { escapeCsvCell } from './reports.js';

const router = express.Router();

router.use(authenticate, authorizeRoles('recruiter'));

async function ensureCompany(user) {
  let company = await Company.findOne({ recruiter: user._id });
  if (!company) {
    company = await Company.create({
      recruiter: user._id,
      name: `${user.name}'s Company`,
      verificationStatus: 'pending',
    });
  }
  return company;
}

router.get('/dashboard', async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const [jobs, applications] = await Promise.all([
      Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 }),
      Application.find({ recruiter: req.user._id })
        .populate('student', 'name email avatarUrl')
        .populate('job', 'title opportunityType')
        .sort({ createdAt: -1 }),
    ]);

    const shortlisted = applications.filter((a) => ['shortlisted', 'interview_scheduled'].includes(a.status)).length;
    const selected = applications.filter((a) => a.status === 'selected').length;
    const activeJobs = jobs.filter((j) => j.status === 'active').length;

    const jobPerformance = jobs.slice(0, 8).map((job) => ({
      _id: job._id,
      title: job.title,
      opportunityType: job.opportunityType,
      status: job.status,
      viewsCount: job.viewsCount,
      applicationsCount: applications.filter((a) => a.job?._id?.toString() === job._id.toString()).length,
      shortlistedCount: applications.filter(
        (a) => a.job?._id?.toString() === job._id.toString() && ['shortlisted', 'interview_scheduled', 'selected'].includes(a.status)
      ).length,
    }));

    res.json({
      company,
      stats: {
        totalJobsPosted: jobs.length,
        activeJobs,
        totalApplications: applications.length,
        shortlistedCandidates: shortlisted,
        selectedCandidates: selected,
      },
      jobPerformance,
      recentApplicants: applications.slice(0, 6),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/company', async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    res.json({ company });
  } catch (err) {
    next(err);
  }
});

router.put('/company', validateBody(companyUpdateSchema), async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const { name, description, website, location, industry, companySize, foundedYear, socialLinks } = req.body;

    if (name !== undefined) company.name = name;
    if (description !== undefined) company.description = description;
    if (website !== undefined) company.website = website;
    if (location !== undefined) company.location = location;
    if (industry !== undefined) company.industry = industry;
    if (companySize !== undefined) company.companySize = companySize;
    if (foundedYear !== undefined) company.foundedYear = foundedYear;
    if (socialLinks) company.socialLinks = { ...company.socialLinks?.toObject?.(), ...socialLinks };

    await company.save();
    res.json({ message: 'Company profile updated.', company });
  } catch (err) {
    next(err);
  }
});

router.post('/company/logo', uploadImageMiddleware('logos').single('logo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Logo image is required.' });
    const company = await ensureCompany(req.user);
    company.logoUrl = `/uploads/logos/${req.file.filename}`;
    await company.save();
    res.json({ message: 'Company logo uploaded.', logoUrl: company.logoUrl, company });
  } catch (err) {
    next(err);
  }
});

router.get('/jobs', async (req, res, next) => {
  try {
    const jobs = await Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 });
    res.json({ jobs });
  } catch (err) {
    next(err);
  }
});

router.post('/jobs', validateBody(jobCreateSchema), async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const settings = await PlatformSetting.findOne({ key: 'global' });

    if (settings?.requireCompanyVerificationToPost && company.verificationStatus !== 'verified') {
      return res.status(403).json({
        message: 'Company verification by an administrator is required before posting openings.',
      });
    }

    const {
      title,
      opportunityType,
      category,
      description,
      responsibilities,
      requiredSkills,
      eligibilityCriteria,
      location,
      workMode,
      jobType,
      compensation,
      durationMonths,
      openings,
      deadline,
    } = req.body;

    const status = settings?.requireJobApproval ? 'pending_approval' : 'active';
    const job = await Job.create({
      recruiter: req.user._id,
      company: company._id,
      title,
      opportunityType,
      category,
      description,
      responsibilities: responsibilities.filter(Boolean),
      requiredSkills: requiredSkills.filter(Boolean),
      eligibilityCriteria,
      location,
      workMode,
      jobType: jobType || (opportunityType === 'internship' ? 'Internship' : 'Full-time'),
      compensation,
      durationMonths: durationMonths ?? undefined,
      openings,
      deadline,
      status,
    });

    if (status === 'active') {
      const students = await User.find({ role: 'student', status: 'active' }).select('_id privacy');
      await Promise.all(
        students
          .filter((s) => s.privacy?.jobAlerts !== false)
          .map((s) =>
            createNotification({
              recipient: s._id,
              type: opportunityType === 'internship' ? 'new_internship_alert' : 'new_job_alert',
              title: `New ${opportunityType === 'internship' ? 'Internship' : 'Job'}: ${job.title}`,
              message: `${company.name} posted a new opening in ${job.location} (${job.workMode}).`,
              link: `/jobs/${job._id}`,
            })
          )
      );
    }

    await recordAudit({
      actor: req.user,
      action: 'JOB_POSTED',
      targetType: 'Job',
      targetId: job._id,
      details: `Posted ${opportunityType}: ${job.title}`,
      req,
    });

    res.status(201).json({ message: 'Opening published successfully.', job });
  } catch (err) {
    next(err);
  }
});

router.put('/jobs/:id', validateObjectId('id'), validateBody(jobUpdateSchema), async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const job = await Job.findOne({ _id: req.params.id, recruiter: req.user._id, company: company._id });
    if (!job) return res.status(404).json({ message: 'Job not found.' });

    const updatable = [
      'title',
      'opportunityType',
      'category',
      'description',
      'responsibilities',
      'requiredSkills',
      'eligibilityCriteria',
      'location',
      'workMode',
      'jobType',
      'compensation',
      'durationMonths',
      'openings',
      'deadline',
    ];
    for (const key of updatable) {
      if (req.body[key] !== undefined) job[key] = req.body[key];
    }

    const settings = await PlatformSetting.findOne({ key: 'global' });
    if (settings?.requireJobApproval && job.status === 'active') {
      job.status = 'pending_approval';
    }

    await job.save();
    await recordAudit({
      actor: req.user,
      action: 'JOB_UPDATED',
      targetType: 'Job',
      targetId: job._id,
      details: `Updated opening ${job.title} (status=${job.status})`,
      req,
    });
    res.json({ message: 'Job updated successfully.', job });
  } catch (err) {
    next(err);
  }
});

router.patch('/jobs/:id/status', validateObjectId('id'), validateBody(jobStatusSchema), async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const { status } = req.body;
    const job = await Job.findOne({ _id: req.params.id, recruiter: req.user._id, company: company._id });
    if (!job) return res.status(404).json({ message: 'Job not found.' });
    if (['pending_approval', 'rejected'].includes(job.status)) {
      return res.status(400).json({
        message: `Cannot change status of a job in "${job.status}" moderation state.`,
      });
    }
    job.status = status;
    await job.save();
    res.json({ message: `Job marked as ${status}.`, job });
  } catch (err) {
    next(err);
  }
});

router.delete('/jobs/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const job = await Job.findOneAndDelete({ _id: req.params.id, recruiter: req.user._id, company: company._id });
    if (!job) return res.status(404).json({ message: 'Job not found.' });
    await Application.deleteMany({ job: job._id });
    res.json({ message: 'Job opening deleted.' });
  } catch (err) {
    next(err);
  }
});

router.get('/applicants', validateQuery(applicantsQuerySchema), async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const { jobId, status, minMatch, q, page, limit } = req.validatedQuery;
    const filter = { recruiter: req.user._id, company: company._id };
    if (jobId) filter.job = jobId;
    if (status) filter.status = status;
    if (minMatch !== '') {
      filter.aiMatchScore = { $gte: Number(minMatch) };
    }

    const apps = await Application.find(filter)
      .populate('student', 'name email phone avatarUrl privacy')
      .populate('job', 'title opportunityType requiredSkills location')
      .sort({ createdAt: -1 });

    const studentIds = apps.map((a) => a.student?._id).filter(Boolean);
    const profiles = await StudentProfile.find({ user: { $in: studentIds } });
    const profileMap = new Map(profiles.map((p) => [p.user.toString(), p]));

    let enriched = apps.map((a) => {
      const obj = a.toObject();
      const canViewProfile = a.student?.privacy?.profileVisibleToRecruiters !== false;
      const prof = canViewProfile ? profileMap.get(a.student?._id?.toString()) : null;
      obj.profileHiddenByPrivacy = !canViewProfile;
      obj.studentProfile = prof
        ? {
            headline: prof.headline,
            location: prof.location,
            education: prof.education,
            technicalSkills: prof.technicalSkills,
            socialLinks: prof.socialLinks,
            resumes: prof.resumes,
            completionPercentage: prof.completionPercentage,
          }
        : null;
      return obj;
    });

    if (q) {
      const term = q.toLowerCase();
      enriched = enriched.filter(
        (a) =>
          a.student?.name?.toLowerCase().includes(term) ||
          a.student?.email?.toLowerCase().includes(term) ||
          a.job?.title?.toLowerCase().includes(term) ||
          a.studentProfile?.technicalSkills?.some((s) => s.toLowerCase().includes(term))
      );
    }

    const total = enriched.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, pages);
    const start = (safePage - 1) * limit;
    const pagedApplicants = enriched.slice(start, start + limit);

    res.json({
      applicants: pagedApplicants,
      pagination: { total, page: safePage, limit, pages },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/applicants/export/csv', async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const apps = await Application.find({ recruiter: req.user._id, company: company._id })
      .populate('student', 'name email phone')
      .populate('job', 'title opportunityType')
      .sort({ createdAt: -1 });

    const headers = ['ApplicationID', 'StudentName', 'Email', 'Phone', 'JobTitle', 'Type', 'Status', 'AIMatchScore', 'AppliedAt'];
    const rows = apps.map((a) =>
      [
        a._id,
        a.student?.name || '',
        a.student?.email || '',
        a.student?.phone || '',
        a.job?.title || '',
        a.job?.opportunityType || '',
        a.status,
        a.aiMatchScore,
        a.createdAt.toISOString(),
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'attachment; filename="hiretrack-applicants.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get('/applicants/:appId', validateObjectId('appId'), async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const app = await Application.findOne({ _id: req.params.appId, recruiter: req.user._id, company: company._id })
      .populate('student', 'name email phone avatarUrl privacy')
      .populate('job')
      .populate('company', 'name');

    if (!app) return res.status(404).json({ message: 'Application not found.' });

    if (app.status === 'applied') {
      app.status = 'viewed';
      app.statusHistory.push({
        status: 'viewed',
        note: 'Application viewed by recruiter',
        updatedBy: req.user._id,
      });
      await app.save();

      await createNotification({
        recipient: app.student._id,
        type: 'application_viewed',
        title: `Application Viewed by ${app.company?.name || 'Recruiter'}`,
        message: `Your application for ${app.job?.title} was viewed.`,
        link: '/student/applications',
      });
    }

    const canViewProfile = app.student?.privacy?.profileVisibleToRecruiters !== false;
    const profile = canViewProfile ? await StudentProfile.findOne({ user: app.student._id }) : null;
    res.json({ application: app, studentProfile: profile, profileHiddenByPrivacy: !canViewProfile });
  } catch (err) {
    next(err);
  }
});

router.patch('/applicants/:appId/status', validateObjectId('appId'), validateBody(applicantStatusUpdateSchema), async (req, res, next) => {
  try {
    const company = await ensureCompany(req.user);
    const { status, note, interview } = req.body;

    const app = await Application.findOne({ _id: req.params.appId, recruiter: req.user._id, company: company._id })
      .populate('job', 'title')
      .populate('company', 'name');

    if (!app) return res.status(404).json({ message: 'Application not found.' });
    if (!canTransitionApplicationStatus(app.status, status)) {
      return res.status(400).json({
        message: `Invalid application status transition from "${app.status}" to "${status}".`,
      });
    }

    app.status = status;
    if (note) app.recruiterNotes = note;
    if (status === 'interview_scheduled' && interview) {
      app.interview = {
        scheduledAt: interview.scheduledAt ? new Date(interview.scheduledAt) : new Date(Date.now() + 86400000),
        mode: interview.mode || 'Video Call',
        meetingLinkOrLocation: interview.meetingLinkOrLocation || '',
        notes: interview.notes || '',
      };
    }

    app.statusHistory.push({
      status,
      note: note || `Status updated to ${status} by recruiter`,
      updatedBy: req.user._id,
    });
    await app.save();

    const notifyMap = {
      shortlisted: {
        type: 'application_shortlisted',
        title: `Shortlisted: ${app.job?.title}`,
        message: `${app.company?.name} shortlisted your application!`,
      },
      interview_scheduled: {
        type: 'interview_scheduled',
        title: `Interview Scheduled: ${app.job?.title}`,
        message: `${app.company?.name} scheduled a ${app.interview?.mode || 'Video Call'} interview.`,
      },
      selected: {
        type: 'candidate_selected',
        title: `Congratulations! Selected for ${app.job?.title}`,
        message: `${app.company?.name} selected you for this position!`,
      },
      rejected: {
        type: 'application_rejected',
        title: `Application Update: ${app.job?.title}`,
        message: `${app.company?.name} updated your application status to Rejected.`,
      },
      viewed: {
        type: 'application_viewed',
        title: `Application Viewed: ${app.job?.title}`,
        message: `${app.company?.name} reviewed your application.`,
      },
    };

    const payload = notifyMap[status];
    if (payload) {
      await createNotification({
        recipient: app.student,
        ...payload,
        link: '/student/applications',
      });
    }

    await recordAudit({
      actor: req.user,
      action: `APPLICANT_${status.toUpperCase()}`,
      targetType: 'Application',
      targetId: app._id,
      details: `Recruiter manually updated status to ${status}`,
      req,
    });

    res.json({ message: `Applicant updated to ${status}.`, application: app });
  } catch (err) {
    next(err);
  }
});

export default router;
