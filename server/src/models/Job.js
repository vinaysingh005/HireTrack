import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema(
  {
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    title: { type: String, required: true, trim: true },
    opportunityType: { type: String, enum: ['job', 'internship'], required: true },
    category: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    responsibilities: [{ type: String }],
    requiredSkills: [{ type: String, trim: true }],
    eligibilityCriteria: {
      minCgpa: { type: Number, min: 0, max: 10, default: 0 },
      minExperienceYears: { type: Number, min: 0, max: 50, default: 0 },
      maxExperienceYears: { type: Number, min: 0, max: 50 },
      graduationYears: [{ type: Number, min: 1990, max: 2035 }],
      degrees: [{ type: String }],
      experienceLevel: { type: String, default: 'Fresher / 0-1 Years' },
    },
    location: { type: String, required: true, trim: true },
    workMode: { type: String, enum: ['Remote', 'Hybrid', 'On-site'], default: 'On-site' },
    jobType: {
      type: String,
      enum: ['Full-time', 'Part-time', 'Internship', 'Contract'],
      default: 'Full-time',
    },
    compensation: {
      min: { type: Number, min: 0, default: 0 },
      max: { type: Number, min: 0, default: 0 },
      annualizedMin: { type: Number, min: 0, default: 0 },
      annualizedMax: { type: Number, min: 0, default: 0 },
      currency: { type: String, default: 'INR' },
      period: { type: String, enum: ['per_month', 'per_year'], default: 'per_year' },
      display: { type: String, default: '' },
    },
    durationMonths: { type: Number, min: 1, max: 36 },
    openings: { type: Number, default: 1, min: 1, max: 1000 },
    deadline: { type: Date, required: true },
    status: {
      type: String,
      enum: ['pending_approval', 'active', 'closed', 'rejected', 'expired'],
      default: 'active',
    },
    adminNote: { type: String, default: '' },
    viewsCount: { type: Number, min: 0, default: 0 },
    applicationsCount: { type: Number, min: 0, default: 0 },
    featured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

jobSchema.pre('validate', function normalizeCompensation(next) {
  if (this.compensation) {
    const minVal = Number(this.compensation.min) || 0;
    const maxVal = Number(this.compensation.max) || 0;
    if (maxVal > 0 && maxVal < minVal) {
      return next(new Error('Maximum compensation must be greater than or equal to minimum compensation.'));
    }
    const factor = this.compensation.period === 'per_month' ? 12 : 1;
    this.compensation.annualizedMin = minVal * factor;
    this.compensation.annualizedMax = maxVal * factor;
  }
  next();
});

jobSchema.index({ title: 'text', description: 'text', category: 'text', location: 'text' });
jobSchema.index({ status: 1, opportunityType: 1, deadline: 1, createdAt: -1 });
jobSchema.index({ company: 1, status: 1, createdAt: -1 });
jobSchema.index({ recruiter: 1, createdAt: -1 });
jobSchema.index({ status: 1, featured: -1, createdAt: -1 });
jobSchema.index({ requiredSkills: 1 });

export const Job = mongoose.model('Job', jobSchema);
