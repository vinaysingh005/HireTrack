import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Building2, Briefcase, GraduationCap, ClipboardList, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { DashboardShell } from '../../components/Layout.jsx';
import { ErrorState, LoadingState, StatCard } from '../../components/Common.jsx';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/admin/dashboard')
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const s = data?.stats || {};

  return (
    <DashboardShell
      role="admin"
      title="Platform Administration Dashboard"
      subtitle="Monitor platform health, pending verifications, jobs, and security audit activity."
    >
      {loading ? (
        <LoadingState label="Loading admin overview..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Registered Students" value={s.totalStudents ?? 0} icon={Users} accent="indigo" />
        <StatCard title="Recruiters & Companies" value={`${s.totalRecruiters ?? 0} / ${s.totalCompanies ?? 0}`} icon={Building2} accent="sky" />
        <StatCard title="Jobs & Internships" value={`${s.totalJobs ?? 0} / ${s.totalInternships ?? 0}`} subtitle={`${s.activeJobs ?? 0} active`} icon={Briefcase} accent="emerald" />
        <StatCard title="Pending Verifications" value={s.pendingVerifications ?? 0} subtitle={`${s.openReports ?? 0} open reports`} icon={ShieldAlert} accent="amber" />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <StatCard title="Total Applications" value={s.totalApplications ?? 0} icon={ClipboardList} accent="indigo" />
        <StatCard title="Pending Company / Job Reviews" value={`${s.pendingCompanies ?? 0} companies • ${s.pendingJobs ?? 0} jobs`} icon={GraduationCap} accent="amber" />
      </div>

      <div className="card mt-8 p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Recent Audit Activity</h3>
          <Link to="/admin/audit-logs" className="text-xs font-semibold text-indigo-600 hover:underline">View all logs →</Link>
        </div>
        <div className="mt-4 divide-y divide-slate-100 text-xs">
          {(data?.recentLogs || []).map((log) => (
            <div key={log._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-bold text-slate-700">{log.action}</span>
                <span className="ml-2 text-slate-600">{log.details}</span>
              </div>
              <span className="text-slate-400">{log.actorEmail} • {new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
        </>
      )}
    </DashboardShell>
  );
}
