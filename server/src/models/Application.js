import mongoose from 'mongoose';

export const VALID_APPLICATION_TRANSITIONS = {
  applied: ['viewed', 'shortlisted', 'interview_scheduled', 'selected', 'rejected', 'withdrawn'],
  viewed: ['shortlisted', 'interview_scheduled', 'selected', 'rejected', 'withdrawn'],
  shortlisted: ['interview_scheduled', 'selected', 'rejected', 'withdrawn'],
  interview_scheduled: ['shortlisted', 'interview_scheduled', 'selected', 'rejected', 'withdrawn'],
  selected: [],
  rejected: [],
  withdrawn: [],
};

export function canTransitionApplicationStatus(fromStatus, toStatus) {
  if (!fromStatus || !toStatus) return false;
  if (fromStatus === toStatus && fromStatus === 'viewed') return true;
  const allowed = VALID_APPLICATION_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

const applicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    resumeId: { type: mongoose.Schema.Types.ObjectId },
    resumeTitle: { type: String, default: '' },
    coverNote: { type: String, default: '' },
    status: {
      type: String,
      enum: [
        'applied',
        'viewed',
        'shortlisted',
        'interview_scheduled',
        'selected',
        'rejected',
        'withdrawn',
      ],
      default: 'applied',
    },
    aiMatchScore: { type: Number, min: 0, max: 100, default: 0 },
    matchedSkills: [{ type: String }],
    missingSkills: [{ type: String }],
    interview: {
      scheduledAt: { type: Date },
      mode: { type: String, enum: ['Video Call', 'In-Person', 'Phone', 'Technical Round', ''], default: '' },
      meetingLinkOrLocation: { type: String, default: '' },
      notes: { type: String, default: '' },
    },
    recruiterNotes: { type: String, default: '' },
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: '' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

applicationSchema.index({ job: 1, student: 1 }, { unique: true });
applicationSchema.index({ student: 1, createdAt: -1 });
applicationSchema.index({ recruiter: 1, status: 1, createdAt: -1 });
applicationSchema.index({ job: 1, status: 1, aiMatchScore: -1 });

export const Application = mongoose.model('Application', applicationSchema);
