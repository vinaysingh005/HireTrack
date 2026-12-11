import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Video, ClipboardList, XCircle } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { AiMatchBadge, ConfirmModal, EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/Common.jsx';

export default function StudentApplicationsPage() {
  const { showToast } = useToast();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/student/applications')
      .then((d) => setApplications(d.applications || []))
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const confirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    try {
      await apiRequest(`/student/applications/${withdrawTarget._id}/withdraw`, { method: 'PATCH' });
      showToast('Application withdrawn.');
      setWithdrawTarget(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <DashboardShell
      role="student"
      title="My Applications & Interview Tracker"
      subtitle="Monitor every stage from submission to shortlisting, interviews, and final selection."
    >
      {loading ? (
        <LoadingState label="Loading your applications..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No applications submitted yet"
          description="Browse active jobs and internships to submit your first application."
          action={<Link to="/jobs" className="btn-primary">Browse Jobs</Link>}
        />
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <div key={app._id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/jobs/${app.job?._id}`} className="text-lg font-bold text-slate-900 hover:text-indigo-600">
                      {app.job?.title}
                    </Link>
                    <StatusBadge status={app.status} />
                    <AiMatchBadge score={app.aiMatchScore} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {app.company?.name} • {app.job?.location} ({app.job?.workMode}) • Applied {new Date(app.createdAt).toLocaleDateString()} • Resume: {app.resumeTitle}
                  </p>
                </div>

                {!['selected', 'rejected', 'withdrawn'].includes(app.status) && (
                  <button onClick={() => setWithdrawTarget(app)} className="btn-secondary py-1.5 text-xs text-rose-600 hover:bg-rose-50">
                    <XCircle className="h-3.5 w-3.5" /> Withdraw
                  </button>
                )}
              </div>

              {app.status === 'interview_scheduled' && app.interview && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
                  <div className="flex items-center gap-2 font-bold">
                    <Calendar className="h-4 w-4" /> Interview Scheduled ({app.interview.mode})
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {app.interview.scheduledAt && (
                      <p>When: <strong>{new Date(app.interview.scheduledAt).toLocaleString()}</strong></p>
                    )}
                    {app.interview.meetingLinkOrLocation && (
                      <p className="flex items-center gap-1">
                        <Video className="h-3.5 w-3.5" /> Link / Venue:{' '}
                        <span className="font-semibold underline">{app.interview.meetingLinkOrLocation}</span>
                      </p>
                    )}
                    {app.interview.notes && <p>Notes: {app.interview.notes}</p>}
                  </div>
                </div>
              )}

              {app.statusHistory?.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Application History</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {app.statusHistory.map((h, i) => (
                      <span key={i} className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs text-slate-600">
                        <strong className="capitalize">{h.status.replace(/_/g, ' ')}</strong> ({new Date(h.updatedAt).toLocaleDateString()})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <ConfirmModal
        open={Boolean(withdrawTarget)}
        onClose={() => setWithdrawTarget(null)}
        onConfirm={confirmWithdraw}
        title="Withdraw Application"
        message={`Are you sure you want to withdraw your application for "${withdrawTarget?.job?.title || 'this role'}"? This action cannot be undone.`}
        confirmLabel="Withdraw Application"
        danger
        busy={withdrawing}
      />
    </DashboardShell>
  );
}
