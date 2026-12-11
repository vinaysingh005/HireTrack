import React, { useEffect, useState } from 'react';
import { Building2, CheckCircle2, XCircle } from 'lucide-react';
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

export default function AdminCompaniesPage() {
  const { showToast } = useToast();
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, pages: 1 });
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = (targetPage = page) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(targetPage), limit: '15' });
    if (statusFilter) params.set('status', statusFilter);
    if (q.trim()) params.set('q', q.trim());

    apiRequest(`/admin/companies?${params.toString()}`)
      .then((d) => {
        setCompanies(d.companies || []);
        setPagination(d.pagination || { total: d.companies?.length || 0, page: targetPage, limit: 15, pages: 1 });
      })
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(page);
  }, [statusFilter, page]);

  const executeVerify = async () => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/companies/${confirmAction.company._id}/verify`, {
        method: 'PATCH',
        body: { verificationStatus: confirmAction.nextStatus },
      });
      showToast(`${confirmAction.company.name} marked as ${confirmAction.nextStatus}.`);
      setConfirmAction(null);
      load(page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell role="admin" title="Company Management & Verification" subtitle="Verify legitimate employers or reject incomplete company profiles.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          load(1);
        }}
        className="card mb-6 grid gap-3 p-4 sm:grid-cols-3"
      >
        <div>
          <label htmlFor="admin-company-q" className="sr-only">Search companies</label>
          <input id="admin-company-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company name..." className="input-field" />
        </div>
        <div>
          <label htmlFor="admin-company-status" className="sr-only">Filter by verification status</label>
          <select id="admin-company-status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="">All Verification Statuses</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <button type="submit" className="btn-primary">Filter Companies</button>
      </form>

      {loading ? (
        <LoadingState label="Loading companies..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(page)} />
      ) : companies.length === 0 ? (
        <EmptyState icon={Building2} title="No companies match your filters" description="Try clearing the verification status or search filter." />
      ) : (
        <>
          <div className="space-y-4">
            {companies.map((c) => (
              <div key={c._id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">{c.name}</h3>
                    <StatusBadge status={c.verificationStatus} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {c.industry} • {c.location} • Recruiter: {c.recruiter?.name} ({c.recruiter?.email})
                  </p>
                  <p className="mt-1 text-xs text-slate-600">{c.description}</p>
                </div>
                <div className="flex gap-2">
                  {c.verificationStatus !== 'verified' && (
                    <button type="button" onClick={() => setConfirmAction({ company: c, nextStatus: 'verified' })} className="btn-primary py-1.5 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                    </button>
                  )}
                  {c.verificationStatus !== 'rejected' && (
                    <button type="button" onClick={() => setConfirmAction({ company: c, nextStatus: 'rejected' })} className="btn-secondary py-1.5 text-xs text-rose-600">
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}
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
        onConfirm={executeVerify}
        title={confirmAction?.nextStatus === 'verified' ? 'Verify Company' : 'Reject Company Verification'}
        message={`Set verification status for "${confirmAction?.company?.name}" to ${confirmAction?.nextStatus}?`}
        confirmLabel={confirmAction?.nextStatus === 'verified' ? 'Verify Company' : 'Reject Company'}
        danger={confirmAction?.nextStatus === 'rejected'}
        busy={busy}
      />
    </DashboardShell>
  );
}
