import mongoose from 'mongoose';

const platformSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    siteName: { type: String, default: 'HireTrack' },
    tagline: { type: String, default: 'Smart Internship & Job Recruitment Portal' },
    supportEmail: { type: String, default: 'support@hiretrack.io' },
    requireJobApproval: { type: Boolean, default: false },
    requireCompanyVerificationToPost: { type: Boolean, default: false },
    allowNewRegistrations: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    announcementBanner: { type: String, default: '' },
  },
  { timestamps: true }
);

export const PlatformSetting = mongoose.model('PlatformSetting', platformSettingSchema);
