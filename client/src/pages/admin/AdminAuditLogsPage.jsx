import React, { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { EmptyState, ErrorState, LoadingState, PaginationControls } from '../../components/Common.jsx';

export default function AdminAuditLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, pages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = (targetPage = page) => {
    setLoading(true);
    setError('');
    apiRequest(`/admin/audit-logs?page=${targetPage}&limit=20`)
      .then((d) => {
        setLogs(d.logs || []);
        setPagination(d.pagination || { total: d.logs?.length || 0, page: targetPage, limit: 20, pages: 1 });
      })
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(page);
  }, [page]);

  return (
    <DashboardShell role="admin" title="Security & Platform Audit Logs" subtitle="Immutable trail of authentication, moderation, verification, and hiring actions.">
      {loading ? (
        <LoadingState label="Loading audit logs..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(page)} />
      ) : logs.length === 0 ? (
        <EmptyState icon={Activity} title="No audit logs recorded" description="Platform security and administrative events will appear here." />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l._id}>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{l.actorEmail} ({l.actorRole})</td>
                    <td className="px-4 py-3"><span className="rounded bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700">{l.action}</span></td>
                    <td className="px-4 py-3 text-slate-600">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </DashboardShell>
  );
}
