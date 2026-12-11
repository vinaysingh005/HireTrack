import mongoose from 'mongoose';

const reportComplaintSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reporterEmail: { type: String, required: true },
    reporterName: { type: String, default: '' },
    category: {
      type: String,
      enum: ['fake_job', 'company_issue', 'harassment', 'bug', 'contact_inquiry', 'other'],
      default: 'other',
    },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    targetJob: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
    targetCompany: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    status: { type: String, enum: ['open', 'in_review', 'resolved', 'dismissed'], default: 'open' },
    adminResponse: { type: String, default: '' },
  },
  { timestamps: true }
);

reportComplaintSchema.index({ status: 1, createdAt: -1 });

export const ReportComplaint = mongoose.model('ReportComplaint', reportComplaintSchema);
