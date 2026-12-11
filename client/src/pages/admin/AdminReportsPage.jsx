import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { apiRequest, downloadAuthorizedFile } from '../../api/client.js';
import { DashboardShell } from '../../components/Layout.jsx';
import { StatCard, LoadingState, ErrorState } from '../../components/Common.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function AdminReportsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/reports/analytics')
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load reports analytics'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const s = data?.summary || {};

  return (
    <DashboardShell
      role="admin"
      title="Platform Reports & Analytics"
      subtitle="Export student, company, job, application, and selection reports in CSV or printable PDF."
      actions={
        <button onClick={() => window.print()} className="btn-primary">
          <Printer className="h-4 w-4" /> Export Printable PDF
        </button>
      }
    >
      <div className="card mb-6 flex flex-wrap gap-2 p-4 no-print">
        {[
          ['students', 'Student Registrations CSV'],
          ['companies', 'Companies CSV'],
          ['jobs', 'Job & Internship Report CSV'],
          ['applications', 'Applications CSV'],
          ['selections', 'Selection Report CSV'],
        ].map(([type, label]) => (
          <button
            key={type}
            onClick={() => downloadAuthorizedFile(`/reports/export?type=${type}`, `hiretrack-${type}.csv`).catch((err) => showToast(err.message || 'Failed to export report', 'error'))}
            className="btn-secondary text-xs"
          >
            <Download className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Students" value={s.studentCount ?? 0} subtitle={`Avg profile: ${s.avgStudentProfileCompletion ?? 0}%`} />
        <StatCard title="Companies" value={s.companyCount ?? 0} accent="sky" />
        <StatCard title="Postings" value={s.totalPostings ?? 0} subtitle={`${data?.jobVsInternship?.jobs ?? 0} jobs • ${data?.jobVsInternship?.internships ?? 0} internships`} accent="amber" />
        <StatCard title="Selections" value={s.selectedCount ?? 0} subtitle={`of ${s.totalApplications ?? 0} applications`} accent="emerald" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="font-bold text-slate-900">Recruiter &amp; Company Performance</h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2">Company</th>
                  <th className="py-2">Openings</th>
                  <th className="py-2">Applications</th>
                  <th className="py-2">Selected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.recruiterPerformance || []).map((r) => (
                  <tr key={r.company}>
                    <td className="py-2.5 font-bold text-slate-900">{r.company}</td>
                    <td className="py-2.5">{r.jobsPosted}</td>
                    <td className="py-2.5">{r.applications}</td>
                    <td className="py-2.5 font-semibold text-emerald-700">{r.selected}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="font-bold text-slate-900">Monthly Activity Trend</h3>
        {loading ? (
          <LoadingState label="Loading reports and analytics..." />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : (
          <div className="mt-4 space-y-3">
            {(data?.monthlyTrends || []).length === 0 ? (
              <p className="text-xs text-slate-500">No monthly application activity recorded yet.</p>
            ) : (
              data.monthlyTrends.map((m) => (
                <div key={m.month} className="flex items-center gap-3 text-xs">
                  <span className="w-16 font-semibold text-slate-600">{m.month}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.min(100, Math.max(10, m.applications * 8))}%` }} />
                  </div>
                  <span className="w-24 text-right text-slate-700">{m.applications} apps / {m.selections} sel</span>
                </div>
              ))
            )}
          </div>
        )}
        </div>
      </div>
    </DashboardShell>
  );
}
