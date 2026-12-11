import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { apiRequest, downloadAuthorizedFile } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { ErrorState, LoadingState, StatCard } from '../../components/Common.jsx';

export default function RecruiterAnalyticsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/reports/analytics')
      .then(setData)
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const summary = data?.summary || {};
  const breakdownEntries = Object.entries(data?.applicationBreakdown || {});

  return (
    <DashboardShell
      role="recruiter"
      title="Recruiter Analytics & Reports"
      actions={
        <>
          <button
            type="button"
            onClick={() => downloadAuthorizedFile('/reports/export?type=jobs', 'recruiter-jobs.csv').catch((err) => showToast(err.message, 'error'))}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" /> Jobs CSV
          </button>
          <button
            type="button"
            onClick={() => downloadAuthorizedFile('/reports/export?type=applications', 'recruiter-applications.csv').catch((err) => showToast(err.message, 'error'))}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" /> Applications CSV
          </button>
          <button type="button" onClick={() => window.print()} className="btn-primary">
            <Printer className="h-4 w-4" /> Print / Save PDF
          </button>
        </>
      }
    >
      {loading ? (
        <LoadingState label="Loading recruiter analytics..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard title="Total Openings" value={summary.totalPostings ?? 0} subtitle={`${data?.jobVsInternship?.jobs ?? 0} jobs • ${data?.jobVsInternship?.internships ?? 0} internships`} />
            <StatCard title="Applications Received" value={summary.totalApplications ?? 0} accent="sky" />
            <StatCard title="Selected Candidates" value={summary.selectedCount ?? 0} accent="emerald" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h3 className="font-bold text-slate-900">Application Funnel Breakdown</h3>
              <div className="mt-4 space-y-3">
                {breakdownEntries.length === 0 ? (
                  <p className="text-xs text-slate-500">No applications received yet.</p>
                ) : (
                  breakdownEntries.map(([status, count]) => (
                    <div key={status} className="flex items-center gap-3 text-xs">
                      <span className="w-36 font-semibold capitalize text-slate-700">{status.replace(/_/g, ' ')}</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-600"
                          style={{ width: `${Math.min(100, (count / Math.max(1, summary.totalApplications || 1)) * 100)}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-bold text-slate-900">{count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="font-bold text-slate-900">Monthly Application Activity</h3>
              <div className="mt-4 space-y-3">
                {(data?.monthlyTrends || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No monthly application activity recorded yet.</p>
                ) : (
                  data.monthlyTrends.map((m) => (
                    <div key={m.month} className="flex items-center gap-3 text-xs">
                      <span className="w-20 font-semibold text-slate-600">{m.month}</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${Math.min(100, Math.max(8, m.applications * 10))}%` }}
                        />
                      </div>
                      <span className="w-24 text-right text-slate-700">{m.applications} apps / {m.selections} sel</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
