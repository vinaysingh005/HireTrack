import express from 'express';
import { Job } from '../models/Job.js';
import { Company } from '../models/Company.js';
import { User } from '../models/User.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { CategorySkill } from '../models/CategorySkill.js';
import { Feedback } from '../models/Feedback.js';
import { ReportComplaint } from '../models/ReportComplaint.js';
import { PlatformSetting } from '../models/PlatformSetting.js';
import { optionalAuth } from '../middleware/auth.js';
import { contactLimiter } from '../middleware/rateLimit.js';
import { escapeRegex, validateBody, validateObjectId, validateQuery } from '../middleware/validate.js';
import { contactSchema, publicCompaniesQuerySchema, publicJobsQuerySchema } from '../middleware/schemas.js';
import { computeSkillMatch } from '../utils/aiEngine.js';
import { createNotification } from '../utils/notify.js';

const router = express.Router();

router.get('/home', async (_req, res, next) => {
  try {
    const now = new Date();
    const [
      totalJobs,
      totalInternships,
      totalCompanies,
      totalStudents,
      featuredJobs,
      featuredInternships,
      categories,
      companies,
      reviews,
      settings,
    ] = await Promise.all([
      Job.countDocuments({ status: 'active', deadline: { $gte: now }, opportunityType: 'job' }),
      Job.countDocuments({ status: 'active', deadline: { $gte: now }, opportunityType: 'internship' }),
      Company.countDocuments({ verificationStatus: 'verified' }),
      User.countDocuments({ role: 'student', status: 'active' }),
      Job.find({ status: 'active', deadline: { $gte: now }, opportunityType: 'job' })
        .populate('company', 'name logoUrl location industry verificationStatus')
        .sort({ featured: -1, createdAt: -1 })
        .limit(4),
      Job.find({ status: 'active', deadline: { $gte: now }, opportunityType: 'internship' })
        .populate('company', 'name logoUrl location industry verificationStatus')
        .sort({ featured: -1, createdAt: -1 })
        .limit(4),
      CategorySkill.find({ isActive: true }).sort({ name: 1 }),
      Company.find({ verificationStatus: 'verified' }).sort({ createdAt: -1 }).limit(6),
      Feedback.find({ isApproved: true }).sort({ createdAt: -1 }).limit(4),
      PlatformSetting.findOne({ key: 'global' }),
    ]);

    res.json({
      stats: { totalJobs, totalInternships, totalCompanies, totalStudents },
      featuredJobs,
      featuredInternships,
      categories,
      companies,
      reviews,
      settings,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/categories-skills', async (_req, res, next) => {
  try {
    const items = await CategorySkill.find({ isActive: true }).sort({ name: 1 });
    res.json({
      jobCategories: items.filter((i) => i.kind === 'job_category'),
      internshipCategories: items.filter((i) => i.kind === 'internship_category'),
      skills: items.filter((i) => i.kind === 'skill'),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/jobs', optionalAuth, validateQuery(publicJobsQuerySchema), async (req, res, next) => {
  try {
    const {
      q,
      opportunityType,
      category,
      location,
      workMode,
      jobType,
      companyId,
      skills,
      minComp,
      sort,
      page,
      limit,
    } = req.validatedQuery;

    const filter = { status: 'active', deadline: { $gte: new Date() } };
    if (opportunityType) filter.opportunityType = opportunityType;
    if (category) filter.category = { $regex: escapeRegex(category), $options: 'i' };
    if (location) filter.location = { $regex: escapeRegex(location), $options: 'i' };
    if (workMode) filter.workMode = workMode;
    if (jobType) filter.jobType = jobType;
    if (companyId) filter.company = companyId;
    if (minComp !== '') {
      filter['compensation.annualizedMax'] = { $gte: Number(minComp) };
    }
    if (skills) {
      const skillList = skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (skillList.length > 0) {
        filter.requiredSkills = { $in: skillList.map((s) => new RegExp(`^${escapeRegex(s)}$`, 'i')) };
      }
    }
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { title: { $regex: safeQ, $options: 'i' } },
        { description: { $regex: safeQ, $options: 'i' } },
        { category: { $regex: safeQ, $options: 'i' } },
        { location: { $regex: safeQ, $options: 'i' } },
        { requiredSkills: { $regex: safeQ, $options: 'i' } },
      ];
    }

    const sortMap = {
      newest: { createdAt: -1 },
      salary_desc: { 'compensation.annualizedMax': -1, createdAt: -1 },
      deadline_asc: { deadline: 1 },
      popular: { viewsCount: -1 },
    };

    const pageNum = page;
    const limitNum = limit;
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      Job.find(filter)
        .populate('company', 'name logoUrl location industry verificationStatus companySize')
        .sort(sortMap[sort] || sortMap.newest)
        .skip(skip)
        .limit(limitNum),
      Job.countDocuments(filter),
    ]);

    let studentSkills = [];
    if (req.user?.role === 'student') {
      const profile = await StudentProfile.findOne({ user: req.user._id });
      studentSkills = Array.from(
        new Set([
          ...(profile?.technicalSkills || []),
          ...(profile?.resumes?.flatMap((r) => r.extractedSkills || []) || []),
        ])
      );
    }

    const enriched = items.map((job) => {
      const obj = job.toObject();
      if (req.user?.role === 'student') {
        obj.aiMatch = computeSkillMatch(studentSkills, job.requiredSkills || []);
      }
      return obj;
    });

    res.json({
      jobs: enriched,
      pagination: { total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum) },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/jobs/:id', optionalAuth, validateObjectId('id'), async (req, res, next) => {
  try {
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { $inc: { viewsCount: 1 } },
      { new: true }
    ).populate('company');

    if (!job) return res.status(404).json({ message: 'Job or internship not found.' });

    const obj = job.toObject();
    if (req.user?.role === 'student') {
      const profile = await StudentProfile.findOne({ user: req.user._id });
      const studentSkills = Array.from(
        new Set([
          ...(profile?.technicalSkills || []),
          ...(profile?.resumes?.flatMap((r) => r.extractedSkills || []) || []),
        ])
      );
      obj.aiMatch = computeSkillMatch(studentSkills, job.requiredSkills || []);
      obj.isSaved = (profile?.savedJobs || []).some((id) => id.toString() === job._id.toString());
    }

    res.json({ job: obj });
  } catch (err) {
    next(err);
  }
});

router.get('/companies', validateQuery(publicCompaniesQuerySchema), async (req, res, next) => {
  try {
    const { q, industry, verifiedOnly } = req.validatedQuery;
    const filter = {};
    if (verifiedOnly === 'true') filter.verificationStatus = 'verified';
    if (industry) filter.industry = { $regex: escapeRegex(industry), $options: 'i' };
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { name: { $regex: safeQ, $options: 'i' } },
        { description: { $regex: safeQ, $options: 'i' } },
        { location: { $regex: safeQ, $options: 'i' } },
      ];
    }

    const companies = await Company.find(filter).sort({ verificationStatus: -1, createdAt: -1 });
    const jobCounts = await Job.aggregate([
      { $match: { status: 'active', deadline: { $gte: new Date() } } },
      { $group: { _id: '$company', openCount: { $sum: 1 } } },
    ]);
    const countMap = new Map(jobCounts.map((c) => [c._id.toString(), c.openCount]));

    res.json({
      companies: companies.map((c) => ({
        ...c.toObject(),
        openPositionsCount: countMap.get(c._id.toString()) || 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/companies/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ message: 'Company not found.' });

    const [openJobs, reviews] = await Promise.all([
      Job.find({ company: company._id, status: 'active', deadline: { $gte: new Date() } }).sort({ createdAt: -1 }),
      Feedback.find({ company: company._id, isApproved: true }).sort({ createdAt: -1 }),
    ]);

    res.json({ company, openJobs, reviews });
  } catch (err) {
    next(err);
  }
});

router.post('/contact', contactLimiter, optionalAuth, validateBody(contactSchema), async (req, res, next) => {
  try {
    const { name, email, subject, message, category } = req.body;

    const report = await ReportComplaint.create({
      reporter: req.user?._id,
      reporterEmail: email.trim(),
      reporterName: name?.trim() || req.user?.name || 'Guest',
      category,
      subject: subject.trim(),
      message: message.trim(),
    });

    const admins = await User.find({ role: 'admin', status: 'active' }).select('_id');
    await Promise.all(
      admins.map((a) =>
        createNotification({
          recipient: a._id,
          type: 'admin_alert',
          title: `New ${category === 'contact_inquiry' ? 'Contact Message' : 'Report'}: ${subject}`,
          message: `Submitted by ${report.reporterName} (${report.reporterEmail}).`,
          link: '/admin/platform',
        })
      )
    );

    res.status(201).json({ message: 'Your inquiry has been submitted. Our support team will respond shortly.', report });
  } catch (err) {
    next(err);
  }
});

export default router;
