import express from 'express';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Company } from '../models/Company.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { validateQuery } from '../middleware/validate.js';
import { reportsExportQuerySchema } from '../middleware/schemas.js';

const router = express.Router();

router.use(authenticate, authorizeRoles('admin', 'recruiter'));

const MAX_EXPORT_ROWS = 5000;

export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  str = str.replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function buildCsv(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\n');
}

router.get('/analytics', async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const jobFilter = isAdmin ? {} : { recruiter: req.user._id };
    const appFilter = isAdmin ? {} : { recruiter: req.user._id };

    const [
      studentCount,
      companyCount,
      jobs,
      applications,
      profiles,
      monthlyAppAgg,
    ] = await Promise.all([
      isAdmin ? User.countDocuments({ role: 'student' }) : Promise.resolve(0),
      isAdmin ? Company.countDocuments() : Promise.resolve(1),
      Job.find(jobFilter).populate('company', 'name').lean(),
      Application.find(appFilter).populate('job', 'title opportunityType').populate('company', 'name').lean(),
      isAdmin ? StudentProfile.find().select('completionPercentage').lean() : Promise.resolve([]),
      Application.aggregate([
        { $match: appFilter },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            applications: { $sum: 1 },
            selections: {
              $sum: { $cond: [{ $eq: ['$status', 'selected'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 12 },
      ]),
    ]);

    const jobVsInternship = {
      jobs: jobs.filter((j) => j.opportunityType === 'job').length,
      internships: jobs.filter((j) => j.opportunityType === 'internship').length,
    };

    const applicationBreakdown = applications.reduce((acc, a) => {
      acc[a.status] = (acc[a.status] || 0) + 1;
      return acc;
    }, {});

    const recruiterPerformanceMap = new Map();
    for (const j of jobs) {
      const cname = j.company?.name || 'Company';
      const entry = recruiterPerformanceMap.get(cname) || { company: cname, jobsPosted: 0, applications: 0, selected: 0 };
      entry.jobsPosted += 1;
      recruiterPerformanceMap.set(cname, entry);
    }
    for (const a of applications) {
      const cname = a.company?.name || 'Company';
      const entry = recruiterPerformanceMap.get(cname) || { company: cname, jobsPosted: 0, applications: 0, selected: 0 };
      entry.applications += 1;
      if (a.status === 'selected') entry.selected += 1;
      recruiterPerformanceMap.set(cname, entry);
    }

    const avgCompletion = profiles.length
      ? Math.round(profiles.reduce((s, p) => s + (p.completionPercentage || 0), 0) / profiles.length)
      : 0;

    const monthlyTrends = monthlyAppAgg.map((row) => ({
      month: row._id,
      applications: row.applications,
      selections: row.selections,
    }));

    res.json({
      summary: {
        studentCount,
        companyCount,
        totalPostings: jobs.length,
        totalApplications: applications.length,
        selectedCount: applicationBreakdown.selected || 0,
        avgStudentProfileCompletion: avgCompletion,
      },
      jobVsInternship,
      applicationBreakdown,
      recruiterPerformance: Array.from(recruiterPerformanceMap.values()),
      monthlyTrends,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/export', validateQuery(reportsExportQuerySchema), async (req, res, next) => {
  try {
    const { type } = req.validatedQuery;
    const isAdmin = req.user.role === 'admin';

    if ((type === 'students' || type === 'companies') && !isAdmin) {
      return res.status(403).json({ message: 'Only administrators can export platform-wide user or company reports.' });
    }

    let csv = '';

    if (type === 'students') {
      const students = await User.find({ role: 'student' }).sort({ createdAt: -1 }).limit(MAX_EXPORT_ROWS).lean();
      csv = buildCsv(
        ['ID', 'Name', 'Email', 'Status', 'Verified', 'CreatedAt'],
        students.map((s) => [s._id, s.name, s.email, s.status, s.isEmailVerified, new Date(s.createdAt).toISOString()])
      );
    } else if (type === 'companies') {
      const companies = await Company.find().sort({ createdAt: -1 }).limit(MAX_EXPORT_ROWS).lean();
      csv = buildCsv(
        ['ID', 'Name', 'Industry', 'Location', 'Size', 'VerificationStatus'],
        companies.map((c) => [c._id, c.name, c.industry, c.location, c.companySize, c.verificationStatus])
      );
    } else if (type === 'jobs') {
      const jobs = await Job.find(isAdmin ? {} : { recruiter: req.user._id }).populate('company', 'name').sort({ createdAt: -1 }).limit(MAX_EXPORT_ROWS).lean();
      csv = buildCsv(
        ['ID', 'Title', 'Company', 'Type', 'Category', 'Location', 'Status', 'Applications'],
        jobs.map((j) => [
          j._id,
          j.title,
          j.company?.name || '',
          j.opportunityType,
          j.category,
          j.location,
          j.status,
          j.applicationsCount,
        ])
      );
    } else {
      const filter = isAdmin ? {} : { recruiter: req.user._id };
      if (type === 'selections') filter.status = 'selected';
      const apps = await Application.find(filter)
        .populate('student', 'name email')
        .populate('job', 'title opportunityType')
        .populate('company', 'name')
        .sort({ createdAt: -1 })
        .limit(MAX_EXPORT_ROWS)
        .lean();
      csv = buildCsv(
        ['ID', 'Student', 'Email', 'Company', 'Role', 'Type', 'Status', 'AIMatch', 'AppliedAt'],
        apps.map((a) => [
          a._id,
          a.student?.name || '',
          a.student?.email || '',
          a.company?.name || '',
          a.job?.title || '',
          a.job?.opportunityType || '',
          a.status,
          `${a.aiMatchScore}%`,
          new Date(a.createdAt).toISOString(),
        ])
      );
    }

    const safeFilename = `hiretrack-${type.replace(/[^a-z]/g, '')}-report.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

export default router;
