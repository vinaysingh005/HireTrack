import mongoose from 'mongoose';

const resumeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storagePath: { type: String, required: true },
    extractedText: { type: String, default: '' },
    extractedSkills: [{ type: String }],
    aiScore: { type: Number, default: 0 },
    aiSummary: { type: String, default: '' },
    isDefault: { type: Boolean, default: false },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

function parseStrictOptionalNumber(val) {
  if (val === '' || val === null || val === undefined) return undefined;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return val; // Let Mongoose cast/reject invalid string
    return Number(trimmed);
  }
  return val;
}

const studentProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    headline: { type: String, default: '', trim: true },
    bio: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
    dateOfBirth: { type: String, default: '' },
    gender: { type: String, default: '' },
    education: {
      degree: { type: String, default: '', trim: true },
      branch: { type: String, default: '', trim: true },
      college: { type: String, default: '', trim: true },
      university: { type: String, default: '', trim: true },
      cgpa: { type: Number, min: 0, max: 10, set: parseStrictOptionalNumber },
      percentage: { type: Number, min: 0, max: 100, set: parseStrictOptionalNumber },
      graduationYear: { type: Number, min: 1990, max: 2035 },
    },
    experienceYears: { type: Number, min: 0, max: 50, default: 0 },
    technicalSkills: [{ type: String, trim: true }],
    softSkills: [{ type: String, trim: true }],
    projects: [
      {
        title: { type: String, required: true },
        description: { type: String, default: '' },
        techStack: [{ type: String }],
        link: { type: String, default: '' },
      },
    ],
    certifications: [
      {
        name: { type: String, required: true },
        issuer: { type: String, default: '' },
        year: { type: String, default: '' },
        credentialUrl: { type: String, default: '' },
      },
    ],
    workExperience: [
      {
        role: { type: String, required: true },
        company: { type: String, required: true },
        duration: { type: String, default: '' },
        description: { type: String, default: '' },
      },
    ],
    achievements: [{ type: String }],
    socialLinks: {
      github: { type: String, default: '' },
      linkedin: { type: String, default: '' },
      portfolio: { type: String, default: '' },
    },
    resumes: [resumeSchema],
    savedJobs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }],
    preferredCategories: [{ type: String }],
    preferredWorkModes: [{ type: String }],
    completionPercentage: { type: Number, min: 0, max: 100, default: 0 },
  },
  { timestamps: true }
);

studentProfileSchema.index({ technicalSkills: 1 });
studentProfileSchema.index({ 'education.graduationYear': 1, 'education.cgpa': -1 });

export function computeProfileCompletion(profile, user) {
  const checks = [
    Boolean(user?.name),
    Boolean(user?.phone),
    Boolean(profile.location),
    Boolean(profile.headline || profile.bio),
    Boolean(profile.education?.college),
    Boolean(profile.education?.degree),
    Boolean(profile.education?.graduationYear),
    Boolean(profile.education?.cgpa !== undefined && profile.education?.cgpa !== null && profile.education?.cgpa !== '') ||
      Boolean(profile.education?.percentage !== undefined && profile.education?.percentage !== null && profile.education?.percentage !== ''),
    (profile.technicalSkills?.length || 0) >= 3,
    (profile.softSkills?.length || 0) >= 1,
    (profile.projects?.length || 0) >= 1,
    (profile.certifications?.length || 0) >= 1 || (profile.workExperience?.length || 0) >= 1,
    Boolean(profile.socialLinks?.github || profile.socialLinks?.linkedin || profile.socialLinks?.portfolio),
    (profile.resumes?.length || 0) >= 1,
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

export const StudentProfile = mongoose.model('StudentProfile', studentProfileSchema);
