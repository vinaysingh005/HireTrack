import express from 'express';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { escapeRegex, validateBody, validateObjectId, validateQuery } from '../middleware/validate.js';
import {
  adminAuditLogsQuerySchema,
  adminBroadcastSchema,
  adminCategorySkillSchema,
  adminCompaniesQuerySchema,
  adminCompanyVerifySchema,
  adminFeedbackUpdateSchema,
  adminJobModerateSchema,
  adminJobsQuerySchema,
  adminReportUpdateSchema,
  adminSettingsSchema,
  adminUserUpdateSchema,
  adminUsersQuerySchema,
} from '../middleware/schemas.js';
import { User } from '../models/User.js';
import { Company } from '../models/Company.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { CategorySkill } from '../models/CategorySkill.js';
import { ReportComplaint } from '../models/ReportComplaint.js';
import { Feedback } from '../models/Feedback.js';
import { AuditLog } from '../models/AuditLog.js';
import { PlatformSetting } from '../models/PlatformSetting.js';
import { createNotification } from '../utils/notify.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/dashboard', async (_req, res, next) => {
  try {
    const [
      totalStudents,
      totalRecruiters,
      totalCompanies,
      totalJobs,
      totalInternships,
      totalApplications,
      activeJobs,
      pendingCompanies,
      pendingJobs,
      openReports,
      recentLogs,
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'recruiter' }),
      Company.countDocuments(),
      Job.countDocuments({ opportunityType: 'job' }),
      Job.countDocuments({ opportunityType: 'internship' }),
      Application.countDocuments(),
      Job.countDocuments({ status: 'active' }),
      Company.countDocuments({ verificationStatus: 'pending' }),
      Job.countDocuments({ status: 'pending_approval' }),
      ReportComplaint.countDocuments({ status: { $in: ['open', 'in_review'] } }),
      AuditLog.find().sort({ createdAt: -1 }).limit(8),
    ]);

    res.json({
      stats: {
        totalStudents,
        totalRecruiters,
        totalCompanies,
        totalJobs,
        totalInternships,
        totalApplications,
        activeJobs,
        pendingVerifications: pendingCompanies + pendingJobs,
        pendingCompanies,
        pendingJobs,
        openReports,
      },
      recentLogs,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', validateQuery(adminUsersQuerySchema), async (req, res, next) => {
  try {
    const { role, status, q, page, limit } = req.validatedQuery;
    const filter = {};
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { name: { $regex: safeQ, $options: 'i' } },
        { email: { $regex: safeQ, $options: 'i' } },
      ];
    }
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    res.json({ users, pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', validateObjectId('id'), validateBody(adminUserUpdateSchema), async (req, res, next) => {
  try {
    const { name, phone, status, isEmailVerified } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    if (user._id.toString() === req.user._id.toString() && status === 'blocked') {
      return res.status(400).json({ message: 'You cannot block your own admin account.' });
    }

    if (name !== undefined) user.name = String(name).trim();
    if (phone !== undefined) user.phone = String(phone).trim();
    if (status && ['active', 'blocked'].includes(status)) {
      if (status === 'blocked' && user.status !== 'blocked') {
        user.tokenVersion = (user.tokenVersion || 0) + 1;
      }
      user.status = status;
    }
    if (typeof isEmailVerified === 'boolean') user.isEmailVerified = isEmailVerified;

    await user.save();
    await recordAudit({
      actor: req.user,
      action: status === 'blocked' ? 'USER_BLOCKED' : 'USER_UPDATED',
      targetType: 'User',
      targetId: user._id,
      details: `Updated user ${user.email} (status=${user.status})`,
      req,
    });

    res.json({ message: 'User updated.', user });
  } catch (err) {
    next(err);
  }
});

router.get('/companies', validateQuery(adminCompaniesQuerySchema), async (req, res, next) => {
  try {
    const { status, q, page, limit } = req.validatedQuery;
    const filter = {};
    if (status) filter.verificationStatus = status;
    if (q) filter.name = { $regex: escapeRegex(q), $options: 'i' };

    const skip = (page - 1) * limit;
    const [companies, total] = await Promise.all([
      Company.find(filter)
        .populate('recruiter', 'name email status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Company.countDocuments(filter),
    ]);
    res.json({ companies, pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (err) {
    next(err);
  }
});

router.patch('/companies/:id/verify', validateObjectId('id'), validateBody(adminCompanyVerifySchema), async (req, res, next) => {
  try {
    const { verificationStatus, verificationNote } = req.body;

    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ message: 'Company not found.' });

    company.verificationStatus = verificationStatus;
    company.verificationNote = verificationNote;
    company.verifiedAt = verificationStatus === 'verified' ? new Date() : undefined;
    await company.save();

    await createNotification({
      recipient: company.recruiter,
      type: 'company_verification',
      title: `Company Verification: ${verificationStatus.toUpperCase()}`,
      message:
        verificationStatus === 'verified'
          ? `${company.name} has been verified by HireTrack Admin!`
          : `${company.name} verification status changed to ${verificationStatus}. ${verificationNote}`,
      link: '/recruiter/company',
    });

    await recordAudit({
      actor: req.user,
      action: `COMPANY_${verificationStatus.toUpperCase()}`,
      targetType: 'Company',
      targetId: company._id,
      details: `${company.name} -> ${verificationStatus}`,
      req,
    });

    res.json({ message: `Company marked as ${verificationStatus}.`, company });
  } catch (err) {
    next(err);
  }
});

router.get('/jobs', validateQuery(adminJobsQuerySchema), async (req, res, next) => {
  try {
    const { status, opportunityType, q, page, limit } = req.validatedQuery;
    const filter = {};
    if (status) filter.status = status;
    if (opportunityType) filter.opportunityType = opportunityType;
    if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };

    const skip = (page - 1) * limit;
    const [jobs, total] = await Promise.all([
      Job.find(filter)
        .populate('company', 'name verificationStatus')
        .populate('recruiter', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Job.countDocuments(filter),
    ]);
    res.json({ jobs, pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (err) {
    next(err);
  }
});

router.patch('/jobs/:id/moderate', validateObjectId('id'), validateBody(adminJobModerateSchema), async (req, res, next) => {
  try {
    const { action, adminNote } = req.body;
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: 'Job not found.' });

    if (action === 'remove_fake') {
      await Application.deleteMany({ job: job._id });
      await job.deleteOne();
      await createNotification({
        recipient: job.recruiter,
        type: 'recruiter_alert',
        title: `Posting Removed: ${job.title}`,
        message: `Removed by admin moderation. ${adminNote}`,
      });
      await recordAudit({
        actor: req.user,
        action: 'FAKE_JOB_REMOVED',
        targetType: 'Job',
        targetId: job._id,
        details: `Removed job: ${job.title}`,
        req,
      });
      return res.json({ message: 'Fake/violating job removed permanently.' });
    }

    const statusMap = { approve: 'active', reject: 'rejected', close: 'closed' };
    if (!statusMap[action]) {
      return res.status(400).json({ message: 'Action must be approve, reject, close, or remove_fake.' });
    }

    job.status = statusMap[action];
    job.adminNote = adminNote;
    await job.save();

    await recordAudit({
      actor: req.user,
      action: `JOB_${action.toUpperCase()}`,
      targetType: 'Job',
      targetId: job._id,
      details: `${job.title} -> ${job.status}`,
      req,
    });

    res.json({ message: `Job ${action}d successfully.`, job });
  } catch (err) {
    next(err);
  }
});

router.post('/jobs/close-expired', async (req, res, next) => {
  try {
    const result = await Job.updateMany(
      { status: 'active', deadline: { $lt: new Date() } },
      { status: 'expired' }
    );
    await recordAudit({
      actor: req.user,
      action: 'EXPIRED_JOBS_CLOSED',
      targetType: 'Job',
      details: `Closed ${result.modifiedCount} expired jobs`,
      req,
    });
    res.json({ message: `Closed ${result.modifiedCount} expired openings.`, modifiedCount: result.modifiedCount });
  } catch (err) {
    next(err);
  }
});

router.get('/categories-skills', async (_req, res, next) => {
  try {
    const items = await CategorySkill.find().sort({ kind: 1, name: 1 });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/categories-skills', validateBody(adminCategorySkillSchema), async (req, res, next) => {
  try {
    const { kind, name, description } = req.body;
    const item = await CategorySkill.create({ kind, name, description });
    res.status(201).json({ message: 'Item added.', item });
  } catch (err) {
    next(err);
  }
});

router.delete('/categories-skills/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    await CategorySkill.findByIdAndDelete(req.params.id);
    res.json({ message: 'Item deleted.' });
  } catch (err) {
    next(err);
  }
});

router.get('/reports', async (_req, res, next) => {
  try {
    const reports = await ReportComplaint.find()
      .populate('targetJob', 'title')
      .populate('targetCompany', 'name')
      .sort({ createdAt: -1 });
    res.json({ reports });
  } catch (err) {
    next(err);
  }
});

router.patch('/reports/:id', validateObjectId('id'), validateBody(adminReportUpdateSchema), async (req, res, next) => {
  try {
    const { status, adminResponse = '' } = req.body;
    const report = await ReportComplaint.findByIdAndUpdate(
      req.params.id,
      { status, adminResponse },
      { new: true }
    );
    if (!report) return res.status(404).json({ message: 'Report not found.' });
    res.json({ message: 'Report updated.', report });
  } catch (err) {
    next(err);
  }
});

router.get('/feedback', async (_req, res, next) => {
  try {
    const items = await Feedback.find().sort({ createdAt: -1 });
    res.json({ feedback: items });
  } catch (err) {
    next(err);
  }
});

router.patch('/feedback/:id', validateObjectId('id'), validateBody(adminFeedbackUpdateSchema), async (req, res, next) => {
  try {
    const item = await Feedback.findByIdAndUpdate(
      req.params.id,
      { isApproved: req.body.isApproved },
      { new: true }
    );
    if (!item) return res.status(404).json({ message: 'Feedback not found.' });
    res.json({ feedback: item });
  } catch (err) {
    next(err);
  }
});

router.delete('/feedback/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    await Feedback.findByIdAndDelete(req.params.id);
    res.json({ message: 'Feedback removed.' });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', validateQuery(adminAuditLogsQuerySchema), async (req, res, next) => {
  try {
    const { page, limit } = req.validatedQuery;
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      AuditLog.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
      AuditLog.countDocuments(),
    ]);
    res.json({ logs, pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (err) {
    next(err);
  }
});

router.get('/settings', async (_req, res, next) => {
  try {
    let settings = await PlatformSetting.findOne({ key: 'global' });
    if (!settings) settings = await PlatformSetting.create({ key: 'global' });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', validateBody(adminSettingsSchema), async (req, res, next) => {
  try {
    const allowedUpdate = req.body;
    const settings = await PlatformSetting.findOneAndUpdate(
      { key: 'global' },
      { $set: allowedUpdate },
      { new: true, upsert: true }
    );
    await recordAudit({
      actor: req.user,
      action: 'SETTINGS_UPDATED',
      targetType: 'PlatformSetting',
      details: 'Updated global website settings',
      req,
    });
    res.json({ message: 'Platform settings saved.', settings });
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/broadcast', validateBody(adminBroadcastSchema), async (req, res, next) => {
  try {
    const { targetRole, title, message } = req.body;

    const filter = { status: 'active' };
    if (['student', 'recruiter'].includes(targetRole)) filter.role = targetRole;

    const users = await User.find(filter).select('_id');
    await Promise.all(
      users.map((u) =>
        createNotification({
          recipient: u._id,
          type: 'system',
          title: title.trim(),
          message: message.trim(),
        })
      )
    );

    await recordAudit({
      actor: req.user,
      action: 'NOTIFICATION_BROADCAST',
      details: `Broadcasted "${title}" to ${users.length} users (${targetRole})`,
      req,
    });

    res.json({ message: `Notification sent to ${users.length} users.` });
  } catch (err) {
    next(err);
  }
});

export default router;
