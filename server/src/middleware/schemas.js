import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdString = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), { message: 'Invalid identifier format.' });

const optionalObjectIdString = z.union([z.literal(''), objectIdString]).optional();

const trimmedString = (max = 200) => z.string().trim().max(max);

const optionalHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v || /^https?:\/\/.+/i.test(v), {
    message: 'URL must start with http:// or https://',
  });

const optionalNumericRange = (min, max, label) =>
  z
    .union([
      z.literal(''),
      z.null(),
      z.undefined(),
      z.coerce.number().min(min, `${label} must be >= ${min}`).max(max, `${label} must be <= ${max}`),
    ])
    .transform((v) => {
      if (v === '' || v === null || v === undefined) return undefined;
      return Number(v);
    });

// --- Auth Schemas ---
export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address.').max(150),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  role: z.enum(['student', 'recruiter']).default('student'),
  phone: trimmedString(30).optional().default(''),
  companyName: trimmedString(150).optional().default(''),
}).strict();

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address.').max(150),
  password: z.string().min(1, 'Password is required.').max(128),
}).strict();

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(1, 'A valid verification token is required.').max(256),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address.').max(150),
}).strict();

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, 'Valid reset token is required.').max(256),
  newPassword: z.string().min(6, 'Password must be at least 6 characters.').max(128),
}).strict();

export const authSettingsSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100).optional(),
  phone: trimmedString(30).optional(),
  privacy: z
    .object({
      profileVisibleToRecruiters: z.boolean().optional(),
      resumeVisibleToRecruiters: z.boolean().optional(),
      emailNotifications: z.boolean().optional(),
      jobAlerts: z.boolean().optional(),
    })
    .strict()
    .optional(),
  currentPassword: z.string().max(128).optional(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters.').max(128).optional(),
}).strict();

// --- Public Schemas ---
export const publicJobsQuerySchema = z.object({
  q: trimmedString(120).optional().default(''),
  opportunityType: z.enum(['', 'job', 'internship']).optional().default(''),
  category: trimmedString(100).optional().default(''),
  location: trimmedString(100).optional().default(''),
  workMode: z.enum(['', 'Remote', 'Hybrid', 'On-site']).optional().default(''),
  jobType: z.enum(['', 'Full-time', 'Part-time', 'Internship', 'Contract']).optional().default(''),
  companyId: optionalObjectIdString.default(''),
  skills: trimmedString(200).optional().default(''),
  minComp: z.union([z.literal(''), z.coerce.number().min(0).max(100_000_000)]).optional().default(''),
  sort: z.enum(['newest', 'salary_desc', 'deadline_asc', 'popular']).optional().default('newest'),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const publicCompaniesQuerySchema = z.object({
  q: trimmedString(120).optional().default(''),
  industry: trimmedString(100).optional().default(''),
  verifiedOnly: z.enum(['', 'true', 'false']).optional().default(''),
});

export const contactSchema = z.object({
  name: trimmedString(100).optional().default(''),
  email: z.string().trim().email('Please provide a valid email address.').max(150),
  subject: z.string().trim().min(2, 'Subject must be at least 2 characters.').max(200),
  message: z.string().trim().min(5, 'Message must be at least 5 characters.').max(3000),
  category: z
    .enum(['fake_job', 'company_issue', 'harassment', 'bug', 'contact_inquiry', 'other'])
    .optional()
    .default('contact_inquiry'),
});

// --- Student Schemas ---
export const studentProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100).optional(),
  phone: trimmedString(30).optional(),
  headline: trimmedString(200).optional(),
  bio: trimmedString(2000).optional(),
  location: trimmedString(120).optional(),
  dateOfBirth: trimmedString(30).optional(),
  gender: trimmedString(40).optional(),
  education: z
    .object({
      degree: trimmedString(100).optional(),
      branch: trimmedString(100).optional(),
      college: trimmedString(150).optional(),
      university: trimmedString(150).optional(),
      cgpa: optionalNumericRange(0, 10, 'CGPA').optional(),
      percentage: optionalNumericRange(0, 100, 'Percentage').optional(),
      graduationYear: z
        .union([z.literal(''), z.null(), z.undefined(), z.coerce.number().int().min(1990).max(2035)])
        .transform((v) => (v === '' || v === null ? undefined : v))
        .optional(),
    })
    .optional(),
  experienceYears: z.coerce.number().min(0).max(50).optional(),
  technicalSkills: z.array(trimmedString(60)).max(50).optional(),
  softSkills: z.array(trimmedString(60)).max(30).optional(),
  projects: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(150),
        description: trimmedString(1500).optional().default(''),
        techStack: z.array(trimmedString(60)).max(20).optional().default([]),
        link: optionalHttpUrl.optional().default(''),
      })
    )
    .max(20)
    .optional(),
  certifications: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(150),
        issuer: trimmedString(120).optional().default(''),
        year: trimmedString(20).optional().default(''),
        credentialUrl: optionalHttpUrl.optional().default(''),
      })
    )
    .max(20)
    .optional(),
  workExperience: z
    .array(
      z.object({
        role: z.string().trim().min(1).max(120),
        company: z.string().trim().min(1).max(120),
        duration: trimmedString(80).optional().default(''),
        description: trimmedString(1500).optional().default(''),
      })
    )
    .max(20)
    .optional(),
  achievements: z.array(trimmedString(300)).max(30).optional(),
  socialLinks: z
    .object({
      github: optionalHttpUrl.optional(),
      linkedin: optionalHttpUrl.optional(),
      portfolio: optionalHttpUrl.optional(),
    })
    .optional(),
  preferredCategories: z.array(trimmedString(100)).max(20).optional(),
  preferredWorkModes: z.array(z.enum(['Remote', 'Hybrid', 'On-site'])).max(3).optional(),
});

export const resumeUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Resume title cannot be empty.').max(120).optional(),
  isDefault: z.boolean().optional(),
});

export const applyJobSchema = z.object({
  resumeId: optionalObjectIdString,
  coverNote: trimmedString(3000).optional().default(''),
});

export const feedbackSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().min(2, 'Title is required.').max(150),
  comment: z.string().trim().min(5, 'Comment must be at least 5 characters.').max(2000),
  companyId: optionalObjectIdString,
});

export const studentReportSchema = z.object({
  category: z.enum(['fake_job', 'company_issue', 'harassment', 'bug', 'other']).optional().default('other'),
  subject: z.string().trim().min(2, 'Subject is required.').max(200),
  message: z.string().trim().min(5, 'Message must be at least 5 characters.').max(3000),
  targetJobId: optionalObjectIdString,
  targetCompanyId: optionalObjectIdString,
});

// --- Recruiter Schemas ---
export const companyUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters.').max(150).optional(),
  description: trimmedString(3000).optional(),
  website: optionalHttpUrl.optional(),
  location: trimmedString(120).optional(),
  industry: trimmedString(100).optional(),
  companySize: z.enum(['1-10', '11-50', '51-200', '201-500', '500+']).optional(),
  foundedYear: z
    .union([z.literal(''), z.null(), z.undefined(), z.coerce.number().int().min(1800).max(new Date().getFullYear() + 1)])
    .transform((v) => (v === '' || v === null ? undefined : v))
    .optional(),
  socialLinks: z
    .object({
      linkedin: optionalHttpUrl.optional(),
      twitter: optionalHttpUrl.optional(),
      github: optionalHttpUrl.optional(),
    })
    .optional(),
});

const jobCompensationSchema = z
  .object({
    min: z.coerce.number().min(0).max(100_000_000).optional().default(0),
    max: z.coerce.number().min(0).max(100_000_000).optional().default(0),
    currency: trimmedString(10).optional().default('INR'),
    period: z.enum(['per_month', 'per_year']).optional().default('per_year'),
    display: trimmedString(80).optional().default(''),
  })
  .refine((c) => c.max === 0 || c.max >= c.min, {
    message: 'Maximum compensation must be greater than or equal to minimum compensation.',
  });

const jobEligibilitySchema = z.object({
  minCgpa: z.coerce.number().min(0).max(10).optional().default(0),
  minExperienceYears: z.coerce.number().min(0).max(50).optional().default(0),
  maxExperienceYears: z.union([z.null(), z.undefined(), z.coerce.number().min(0).max(50)]).optional(),
  graduationYears: z.array(z.coerce.number().int().min(2000).max(2035)).max(10).optional(),
  degrees: z.array(trimmedString(60)).max(20).optional(),
  experienceLevel: trimmedString(80).optional().default('Fresher / 0-1 Years'),
});

export const jobCreateSchema = z.object({
  title: z.string().trim().min(3, 'Job title must be at least 3 characters.').max(150),
  opportunityType: z.enum(['job', 'internship']).default('job'),
  category: z.string().trim().min(2, 'Category is required.').max(100),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(10000),
  responsibilities: z.array(trimmedString(500)).max(30).optional().default([]),
  requiredSkills: z.array(trimmedString(60)).max(40).optional().default([]),
  eligibilityCriteria: jobEligibilitySchema.optional().default({}),
  location: z.string().trim().min(2, 'Location is required.').max(120),
  workMode: z.enum(['Remote', 'Hybrid', 'On-site']).default('On-site'),
  jobType: z.enum(['Full-time', 'Part-time', 'Internship', 'Contract']).optional(),
  compensation: jobCompensationSchema.optional().default({}),
  durationMonths: z.union([z.null(), z.undefined(), z.coerce.number().int().min(1).max(36)]).optional(),
  openings: z.coerce.number().int().min(1).max(1000).optional().default(1),
  deadline: z.coerce.date({ invalid_type_error: 'Valid application deadline is required.' }),
});

export const jobUpdateSchema = jobCreateSchema.partial();

export const jobStatusSchema = z.object({
  status: z.enum(['active', 'closed']),
});

export const applicantsQuerySchema = z.object({
  jobId: optionalObjectIdString.default(''),
  status: z
    .enum(['', 'applied', 'viewed', 'shortlisted', 'interview_scheduled', 'selected', 'rejected', 'withdrawn'])
    .optional()
    .default(''),
  minMatch: z.union([z.literal(''), z.coerce.number().min(0).max(100)]).optional().default(''),
  q: trimmedString(120).optional().default(''),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const applicantStatusUpdateSchema = z.object({
  status: z.enum(['viewed', 'shortlisted', 'interview_scheduled', 'selected', 'rejected']),
  note: trimmedString(2000).optional().default(''),
  interview: z
    .object({
      scheduledAt: z.coerce.date().optional(),
      mode: z.enum(['Video Call', 'In-Person', 'Phone', 'Technical Round', '']).optional().default('Video Call'),
      meetingLinkOrLocation: trimmedString(300).optional().default(''),
      notes: trimmedString(1000).optional().default(''),
    })
    .optional(),
});

// --- Admin Schemas ---
export const adminUsersQuerySchema = z.object({
  role: z.enum(['', 'student', 'recruiter', 'admin']).optional().default(''),
  status: z.enum(['', 'active', 'blocked']).optional().default(''),
  q: trimmedString(120).optional().default(''),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});

export const adminUserUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: trimmedString(30).optional(),
  status: z.enum(['active', 'blocked']).optional(),
  isEmailVerified: z.boolean().optional(),
}).strict();

export const adminCompaniesQuerySchema = z.object({
  status: z.enum(['', 'pending', 'verified', 'rejected']).optional().default(''),
  q: trimmedString(120).optional().default(''),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});

export const adminCompanyVerifySchema = z.object({
  verificationStatus: z.enum(['verified', 'rejected', 'pending']),
  verificationNote: trimmedString(1000).optional().default(''),
});

export const adminJobsQuerySchema = z.object({
  status: z.enum(['', 'pending_approval', 'active', 'closed', 'rejected', 'expired']).optional().default(''),
  opportunityType: z.enum(['', 'job', 'internship']).optional().default(''),
  q: trimmedString(120).optional().default(''),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});

export const adminJobModerateSchema = z.object({
  action: z.enum(['approve', 'reject', 'close', 'remove_fake']),
  adminNote: trimmedString(1000).optional().default(''),
});

export const adminCategorySkillSchema = z.object({
  kind: z.enum(['job_category', 'internship_category', 'skill']),
  name: z.string().trim().min(1, 'Name is required.').max(80),
  description: trimmedString(300).optional().default(''),
});

export const adminReportUpdateSchema = z.object({
  status: z.enum(['open', 'in_review', 'resolved', 'dismissed']),
  adminResponse: trimmedString(2000).optional().default(''),
});

export const adminFeedbackUpdateSchema = z.object({
  isApproved: z.boolean(),
});

export const adminSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(80).optional(),
  tagline: trimmedString(200).optional(),
  supportEmail: z.string().trim().email().max(150).optional(),
  requireJobApproval: z.boolean().optional(),
  requireCompanyVerificationToPost: z.boolean().optional(),
  allowNewRegistrations: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  announcementBanner: trimmedString(300).optional(),
});

export const adminBroadcastSchema = z.object({
  targetRole: z.enum(['all', 'student', 'recruiter']).default('all'),
  title: z.string().trim().min(2, 'Title is required.').max(150),
  message: z.string().trim().min(2, 'Message is required.').max(2000),
});

export const adminAuditLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(200).optional().default(20),
});

// --- AI & Reports Schemas ---
export const aiAnalyzeSchema = z.object({
  resumeText: z.string().trim().max(30000).optional().default(''),
  resumeId: optionalObjectIdString.default(''),
});

export const aiSkillGapQuerySchema = z.object({
  category: trimmedString(100).optional().default(''),
  opportunityType: z.enum(['', 'job', 'internship']).optional().default(''),
});

export const aiInterviewQuestionsSchema = z.object({
  jobId: optionalObjectIdString.default(''),
  jobTitle: trimmedString(150).optional().default(''),
  requiredSkills: z.array(trimmedString(60)).max(30).optional().default([]),
  opportunityType: z.enum(['job', 'internship']).optional().default('job'),
});

export const aiCareerAssistantSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty.').max(2000),
});

export const reportsExportQuerySchema = z.object({
  type: z.enum(['students', 'companies', 'jobs', 'applications', 'selections']).optional().default('applications'),
});

export const notificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  unreadOnly: z.enum(['', 'true', 'false']).optional().default(''),
});
