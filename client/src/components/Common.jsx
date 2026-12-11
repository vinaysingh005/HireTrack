import React, { useEffect, useId, useRef } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Briefcase,
  MapPin,
  Clock,
  Sparkles,
  CheckCircle2,
  Bookmark,
  Building2,
  AlertTriangle,
  RefreshCw,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { resolveAssetUrl } from '../api/client.js';

export function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  }
  return children;
}

const STATUS_STYLES = {
  applied: 'bg-slate-100 text-slate-700 border-slate-200',
  viewed: 'bg-sky-50 text-sky-700 border-sky-200',
  shortlisted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  interview_scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
  selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  withdrawn: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  pending_approval: 'bg-amber-50 text-amber-700 border-amber-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',
  expired: 'bg-slate-100 text-slate-600 border-slate-200',
  blocked: 'bg-rose-50 text-rose-700 border-rose-200',
  open: 'bg-amber-50 text-amber-700 border-amber-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function StatusBadge({ status = '' }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${style}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function AiMatchBadge({ score }) {
  if (score === undefined || score === null) return null;
  const color =
    score >= 75
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : score >= 45
      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
      : 'bg-amber-50 text-amber-700 border-amber-200';

  return (
    <span
      title="Advisory AI skill match score (final hiring decisions stay with the recruiter)"
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${color}`}
    >
      <Sparkles className="h-3 w-3" />
      {score}% Match
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'indigo' }) {
  const accents = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    sky: 'bg-sky-50 text-sky-600',
    rose: 'bg-rose-50 text-rose-600',
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`rounded-xl p-2.5 ${accents[accent] || accents.indigo}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

export function JobCard({ job, onToggleSave, isSaved }) {
  const comp = job.compensation?.display || (job.compensation?.max ? `₹${job.compensation.max.toLocaleString()}` : 'Competitive');
  return (
    <div className="card group flex flex-col justify-between p-5 transition hover:border-indigo-300 hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 font-bold text-indigo-700">
              {job.company?.logoUrl ? (
                <img src={resolveAssetUrl(job.company.logoUrl)} alt={job.company.name} className="h-11 w-11 rounded-xl object-cover" />
              ) : (
                <Building2 className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-500">{job.company?.name || 'Company'}</span>
                {job.company?.verificationStatus === 'verified' && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" title="Verified Company" />
                )}
              </div>
              <Link
                to={`/jobs/${job._id}`}
                className="mt-0.5 block text-base font-bold text-slate-900 group-hover:text-indigo-600"
              >
                {job.title}
              </Link>
            </div>
          </div>
          {onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(job._id)}
              className={`rounded-lg p-1.5 transition ${
                isSaved ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
              }`}
              title={isSaved ? 'Remove from saved' : 'Save opening'}
              aria-label={isSaved ? `Remove ${job.title} from saved` : `Save ${job.title}`}
            >
              <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-medium">
            <Briefcase className="h-3 w-3 text-slate-500" />
            {job.opportunityType === 'internship' ? 'Internship' : job.jobType}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-medium">
            <MapPin className="h-3 w-3 text-slate-500" />
            {job.location} ({job.workMode})
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">
            {comp}
          </span>
          {job.aiMatch && <AiMatchBadge score={job.aiMatch.score} />}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(job.requiredSkills || []).slice(0, 4).map((skill) => (
            <span key={skill} className="rounded-md bg-indigo-50/70 px-2 py-0.5 text-xs font-medium text-indigo-700">
              {skill}
            </span>
          ))}
          {(job.requiredSkills?.length || 0) > 4 && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
              +{job.requiredSkills.length - 4} more
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          Apply by {new Date(job.deadline).toLocaleDateString()}
        </span>
        <Link to={`/jobs/${job._id}`} className="font-semibold text-indigo-600 hover:text-indigo-700">
          View Details →
        </Link>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  const titleId = useId();
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prevActive = document.activeElement;
    dialogRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (prevActive && typeof prevActive.focus === 'function') {
        prevActive.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`card w-full ${maxWidth} max-h-[90vh] overflow-y-auto p-6 focus:outline-none`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 id={titleId} className="text-lg font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message,
  confirmLabel = 'Confirm',
  danger = false,
  busy = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">{message}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn-secondary">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`btn-primary ${danger ? 'bg-rose-600 hover:bg-rose-700' : ''}`}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function LoadingState({ label = 'Loading data...' }) {
  return (
    <div role="status" aria-live="polite" className="card flex flex-col items-center justify-center p-10 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      <p className="mt-3 text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong while loading data.', onRetry }) {
  return (
    <div role="alert" className="card border-rose-200 bg-rose-50/50 p-6 text-center">
      <AlertTriangle className="mx-auto h-7 w-7 text-rose-600" />
      <h3 className="mt-2 text-base font-bold text-slate-900">Unable to load data</h3>
      <p className="mt-1 text-sm text-rose-700">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-4">
          <RefreshCw className="h-4 w-4" /> Retry
        </button>
      )}
    </div>
  );
}

export function PaginationControls({ pagination, onPageChange }) {
  if (!pagination || pagination.pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-slate-500">
        Showing page <strong>{pagination.page}</strong> of <strong>{pagination.pages}</strong> ({pagination.total} total)
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          className="btn-secondary py-1.5 text-xs"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={pagination.page >= pagination.pages}
          onClick={() => onPageChange(Math.min(pagination.pages, pagination.page + 1))}
          className="btn-secondary py-1.5 text-xs"
        >
          Next
        </button>
      </div>
    </nav>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card flex flex-col items-center justify-center p-10 text-center">
      {Icon && (
        <div className="mb-3 rounded-2xl bg-slate-100 p-3.5 text-slate-500">
          <Icon className="h-7 w-7" />
        </div>
      )}
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
