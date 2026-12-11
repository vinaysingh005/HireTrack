import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    logoUrl: { type: String, default: '' },
    description: { type: String, default: '' },
    website: { type: String, default: '' },
    location: { type: String, default: '' },
    industry: { type: String, default: 'Technology', trim: true },
    companySize: {
      type: String,
      enum: ['1-10', '11-50', '51-200', '201-500', '500+'],
      default: '11-50',
    },
    foundedYear: { type: Number, min: 1800, max: 2100 },
    socialLinks: {
      linkedin: { type: String, default: '' },
      twitter: { type: String, default: '' },
      github: { type: String, default: '' },
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    verificationNote: { type: String, default: '' },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

companySchema.index({ verificationStatus: 1, createdAt: -1 });
companySchema.index({ industry: 1, verificationStatus: 1 });

export const Company = mongoose.model('Company', companySchema);
