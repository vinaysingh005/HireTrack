import mongoose from 'mongoose';
import { env } from '../config/env.js';

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorEmail: { type: String, default: 'system' },
    actorRole: { type: String, default: 'system' },
    action: { type: String, required: true },
    targetType: { type: String, default: '' },
    targetId: { type: String, default: '' },
    details: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });

// Retention is opt-in (AUDIT_LOG_RETENTION_DAYS > 0) so existing audit history is never silently deleted
if (env.auditLogRetentionDays > 0) {
  auditLogSchema.index(
    { createdAt: 1 },
    { expireAfterSeconds: env.auditLogRetentionDays * 24 * 60 * 60 }
  );
}

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
