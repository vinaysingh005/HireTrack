import { AuditLog } from '../models/AuditLog.js';

export async function recordAudit({
  actor,
  actorEmail,
  actorRole,
  action,
  targetType = '',
  targetId = '',
  details = '',
  req = null,
}) {
  try {
    await AuditLog.create({
      actor: actor?._id || actor || undefined,
      actorEmail: actorEmail || actor?.email || 'system',
      actorRole: actorRole || actor?.role || 'system',
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      details,
      ipAddress: req ? req.ip || req.headers['x-forwarded-for'] || '' : '',
    });
  } catch (err) {
    console.warn('[Audit] Failed to record audit log:', err.message);
  }
}
