import React, { useEffect, useState } from 'react';
import { Briefcase, CheckCircle2, XCircle, Trash2, Clock } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import {
  ConfirmModal,
  EmptyState,
  ErrorState,
  LoadingState,
  PaginationControls,
  StatusBadge,
} from '../../components/Common.jsx';

export default function AdminJobsPage() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, pages: 1 });
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = (targetPage = page) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(targetPage), limit: '15' });
    if (q.trim()) params.set('q', q.trim());
    if (statusFilter) params.set('status', statusFilter);
    if (typeFilter) params.set('opportunityType', typeFilter);

    apiRequest(`/admin/jobs?${params.toString()}`)
      .then((d) => {
        setJobs(d.jobs || []);
        setPagination(d.pagination || { total: d.jobs?.length || 0, page: targetPage, limit: 15, pages: 1 });
      })
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(page);
  }, [statusFilter, typeFilter, page]);

  const executeConfirm = async () => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction.kind === 'close_expired') {
        const res = await apiRequest('/admin/jobs/close-expired', { method: 'POST' });
        showToast(res.message);
      } else {
        await apiRequest(`/admin/jobs/${confirmAction.job._id}/moderate`, {
          method: 'PATCH',
          body: { action: confirmAction.action },
        });
        showToast(`Action "${confirmAction.action}" applied.`);
      }
      setConfirmAction(null);
      load(page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell
      role="admin"
      title="Job & Internship Moderation"
      subtitle="Approve pending listings, close expired postings, or remove fake jobs."
      actions={
        <button type="button" onClick={() => setConfirmAction({ kind: 'close_expired' })} className="btn-secondary">
          <Clock className="h-4 w-4" /> Close Expired Openings
        </button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          load(1);
        }}
        className="card mb-6 grid gap-3 p-4 sm:grid-cols-4"
      >
        <div>
          <label htmlFor="admin-job-q" className="sr-only">Search job titles</label>
          <input id="admin-job-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search opening title..." className="input-field" />
        </div>
        <div>
          <label htmlFor="admin-job-type" className="sr-only">Filter by opportunity type</label>
          <select id="admin-job-type" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="">All Types</option>
            <option value="job">Jobs</option>
            <option value="internship">Internships</option>
          </select>
        </div>
        <div>
          <label htmlFor="admin-job-status" className="sr-only">Filter by moderation status</label>
          <select id="admin-job-status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="">All Statuses</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="active">Active</option>
            <option value="closed">Closed</option>
            <option value="rejected">Rejected</option>
            <option value="expired">Expired</option>
          </select>
        </div>
        <button type="submit" className="btn-primary">Filter Openings</button>
      </form>

      {loading ? (
        <LoadingState label="Loading job postings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(page)} />
      ) : jobs.length === 0 ? (
        <EmptyState icon={Briefcase} title="No openings found" description="No jobs or internships match the current moderation filters." />
      ) : (
        <>
          <div className="space-y-4">
            {jobs.map((j) => (
              <div key={j._id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{j.title}</h3>
                    <StatusBadge status={j.opportunityType} />
                    <StatusBadge status={j.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {j.company?.name} • {j.location} • Deadline: {new Date(j.deadline).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {j.status !== 'active' && (
                    <button type="button" onClick={() => setConfirmAction({ kind: 'moderate', job: j, action: 'approve' })} className="btn-primary py-1.5 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}
                  {j.status === 'active' && (
                    <button type="button" onClick={() => setConfirmAction({ kind: 'moderate', job: j, action: 'close' })} className="btn-secondary py-1.5 text-xs">
                      Close
                    </button>
                  )}
                  <button type="button" onClick={() => setConfirmAction({ kind: 'moderate', job: j, action: 'reject' })} className="btn-secondary py-1.5 text-xs text-amber-700">
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                  <button type="button" onClick={() => setConfirmAction({ kind: 'moderate', job: j, action: 'remove_fake' })} className="btn-secondary py-1.5 text-xs text-rose-600 hover:bg-rose-50">
                    <Trash2 className="h-3.5 w-3.5" /> Remove Fake
                  </button>
                </div>
              </div>
            ))}
          </div>
          <PaginationControls pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <ConfirmModal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeConfirm}
        title={
          confirmAction?.kind === 'close_expired'
            ? 'Close Expired Openings'
            : `Confirm Job Action: ${confirmAction?.action?.replace(/_/g, ' ') || ''}`
        }
        message={
          confirmAction?.kind === 'close_expired'
            ? 'Mark all active jobs and internships whose deadlines have passed as expired?'
            : confirmAction?.action === 'remove_fake'
            ? `Permanently delete "${confirmAction?.job?.title}" and all associated applications? This cannot be undone.`
            : `Apply "${confirmAction?.action}" to "${confirmAction?.job?.title}"?`
        }
        confirmLabel={confirmAction?.kind === 'close_expired' ? 'Close Expired' : 'Confirm'}
        danger={['remove_fake', 'reject'].includes(confirmAction?.action)}
        busy={busy}
      />
    </DashboardShell>
  );
}
