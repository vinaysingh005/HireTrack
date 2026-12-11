import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Users, CheckCircle2, Award, PlusCircle, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { AiMatchBadge, StatCard, StatusBadge, LoadingState, ErrorState } from '../../components/Common.jsx';

export default function RecruiterDashboard() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/recruiter/dashboard')
      .then(setData)
      .catch((err) => {
        setError(err.message || 'Failed to load dashboard');
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const stats = data?.stats || {};
  const company = data?.company;

  return (
    <DashboardShell
      role="recruiter"
      title="Recruiter & ATS Dashboard"
      subtitle={company ? `${company.name} • Verification: ${company.verificationStatus}` : 'Manage openings & applicants'}
      actions={
        <Link to="/recruiter/post-job" className="btn-primary">
          <PlusCircle className="h-4 w-4" /> Post New Opening
        </Link>
      }
    >
      {loading ? (
        <LoadingState label="Loading recruiter dashboard..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          {company && company.verificationStatus !== 'verified' && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-amber-600" />
            <span>
              Your company verification status is <strong className="uppercase">{company.verificationStatus}</strong>. Complete your company profile for faster admin verification.
            </span>
          </div>
          <Link to="/recruiter/company" className="btn-secondary py-1.5 text-xs">Company Profile</Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Jobs & Internships" value={stats.totalJobsPosted ?? 0} subtitle={`${stats.activeJobs ?? 0} active`} icon={Briefcase} accent="indigo" />
        <StatCard title="Total Applications" value={stats.totalApplications ?? 0} icon={Users} accent="sky" />
        <StatCard title="Shortlisted" value={stats.shortlistedCandidates ?? 0} icon={CheckCircle2} accent="amber" />
        <StatCard title="Selected" value={stats.selectedCandidates ?? 0} icon={Award} accent="emerald" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">Job Performance</h3>
            <Link to="/recruiter/jobs" className="text-xs font-semibold text-indigo-600 hover:underline">Manage all →</Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {(data?.jobPerformance || []).map((j) => (
              <div key={j._id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-bold text-slate-900">{j.title}</p>
                  <p className="text-xs text-slate-500 capitalize">{j.opportunityType} • {j.viewsCount} views</p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-semibold text-slate-700">{j.applicationsCount} apps</span>
                  <StatusBadge status={j.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">Recent Applicants</h3>
            <Link to="/recruiter/applicants" className="text-xs font-semibold text-indigo-600 hover:underline">Review pipeline →</Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {(data?.recentApplicants || []).map((a) => (
              <div key={a._id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{a.student?.name}</p>
                  <p className="text-xs text-slate-500">{a.job?.title}</p>
                </div>
                <div className="flex items-center gap-2">
                  <AiMatchBadge score={a.aiMatchScore} />
                  <StatusBadge status={a.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
        </>
      )}
    </DashboardShell>
  );
}
