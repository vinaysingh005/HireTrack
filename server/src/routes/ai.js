import express from 'express';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { escapeRegex, validateBody, validateQuery } from '../middleware/validate.js';
import {
  aiAnalyzeSchema,
  aiCareerAssistantSchema,
  aiInterviewQuestionsSchema,
  aiSkillGapQuerySchema,
} from '../middleware/schemas.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import {
  analyzeResume,
  careerGuidanceReply,
  computeSkillMatch,
  detectSkillGap,
  generateInterviewQuestions,
} from '../utils/aiEngine.js';

const router = express.Router();

router.use(authenticate);

router.post('/analyze-resume', authorizeRoles('student'), validateBody(aiAnalyzeSchema), async (req, res, next) => {
  try {
    const { resumeText, resumeId } = req.body;
    const profile = await StudentProfile.findOne({ user: req.user._id });
    let targetText = resumeText;

    if (resumeId && profile) {
      const found = profile.resumes.id(resumeId);
      if (found) targetText = found.extractedText || resumeText;
    } else if (!targetText && profile?.resumes?.length) {
      const def = profile.resumes.find((r) => r.isDefault) || profile.resumes[0];
      targetText = def?.extractedText || '';
    }

    const analysis = analyzeResume({ text: targetText, profile, user: req.user });
    res.json({ analysis });
  } catch (err) {
    next(err);
  }
});

router.get('/recommendations', authorizeRoles('student'), async (req, res, next) => {
  try {
    const profile = await StudentProfile.findOne({ user: req.user._id });
    const studentSkills = Array.from(
      new Set([
        ...(profile?.technicalSkills || []),
        ...(profile?.resumes?.flatMap((r) => r.extractedSkills || []) || []),
      ])
    );

    const jobs = await Job.find({ status: 'active', deadline: { $gte: new Date() } })
      .populate('company', 'name logoUrl location industry verificationStatus')
      .sort({ createdAt: -1 });

    const ranked = jobs
      .map((job) => ({
        job,
        aiMatch: computeSkillMatch(studentSkills, job.requiredSkills || []),
      }))
      .sort((a, b) => b.aiMatch.score - a.aiMatch.score);

    res.json({
      recommendedJobs: ranked.filter((r) => r.job.opportunityType === 'job').slice(0, 8),
      recommendedInternships: ranked.filter((r) => r.job.opportunityType === 'internship').slice(0, 8),
      note: 'AI recommendations are advisory only; final selection decisions are always made by recruiters.',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/skill-gap', authorizeRoles('student'), validateQuery(aiSkillGapQuerySchema), async (req, res, next) => {
  try {
    const { category, opportunityType } = req.validatedQuery;
    const profile = await StudentProfile.findOne({ user: req.user._id });
    const studentSkills = Array.from(
      new Set([
        ...(profile?.technicalSkills || []),
        ...(profile?.resumes?.flatMap((r) => r.extractedSkills || []) || []),
      ])
    );

    const filter = { status: 'active', deadline: { $gte: new Date() } };
    if (category) filter.category = { $regex: escapeRegex(category), $options: 'i' };
    if (opportunityType) filter.opportunityType = opportunityType;

    const jobs = await Job.find(filter);
    const gap = detectSkillGap(studentSkills, jobs);
    res.json({ gap, studentSkills });
  } catch (err) {
    next(err);
  }
});

router.post('/interview-questions', authorizeRoles('student', 'recruiter'), validateBody(aiInterviewQuestionsSchema), async (req, res, next) => {
  try {
    const { jobId, jobTitle, requiredSkills, opportunityType } = req.body;
    let title = jobTitle;
    let skills = Array.isArray(requiredSkills) ? requiredSkills : [];
    let type = opportunityType;

    if (jobId) {
      const job = await Job.findById(jobId);
      if (!job) {
        return res.status(404).json({ message: 'Referenced job or internship not found.' });
      }
      title = job.title;
      skills = job.requiredSkills || [];
      type = job.opportunityType;
    }

    const prep = generateInterviewQuestions({
      jobTitle: title || 'Software Developer',
      requiredSkills: skills,
      opportunityType: type,
    });
    res.json({ prep });
  } catch (err) {
    next(err);
  }
});

router.post('/career-assistant', authorizeRoles('student'), validateBody(aiCareerAssistantSchema), async (req, res, next) => {
  try {
    const { message } = req.body;
    const [profile, jobs, applications] = await Promise.all([
      StudentProfile.findOne({ user: req.user._id }),
      Job.find({ status: 'active', deadline: { $gte: new Date() } }).sort({ createdAt: -1 }),
      Application.find({ student: req.user._id }),
    ]);

    const response = careerGuidanceReply({ message, profile, jobs, applications });
    res.json(response);
  } catch (err) {
    next(err);
  }
});

export default router;
