import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    userRole: { type: String, enum: ['student', 'recruiter'], default: 'student' },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    rating: { type: Number, min: 1, max: 5, required: true },
    title: { type: String, required: true },
    comment: { type: String, required: true },
    isApproved: { type: Boolean, default: true },
  },
  { timestamps: true }
);

feedbackSchema.index({ isApproved: 1, createdAt: -1 });
feedbackSchema.index({ company: 1, isApproved: 1 });

export const Feedback = mongoose.model('Feedback', feedbackSchema);
