import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Calendar,
  Award,
  Bookmark,
  FileText,
  Sparkles,
  MessageSquarePlus,
} from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { AiMatchBadge, ErrorState, LoadingState, Modal, StatCard, StatusBadge } from '../../components/Common.jsx';

export default function StudentDashboard() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/student/dashboard')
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

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/student/feedback', { method: 'POST', body: reviewForm });
      showToast(res.message);
      setReviewOpen(false);
      setReviewForm({ rating: 5, title: '', comment: '' });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const pct = data?.profileCompletion ?? 0;

  return (
    <DashboardShell
      role="student"
      title="Student Career Dashboard"
      subtitle="Track applications, optimize your resume with AI, and discover tailored openings."
      actions={
        <>
          <button onClick={() => setReviewOpen(true)} className="btn-secondary">
            <MessageSquarePlus className="h-4 w-4" /> Leave Feedback
          </button>
          <Link to="/jobs" className="btn-primary">
            Browse Openings
          </Link>
        </>
      }
    >
      {loading ? (
        <LoadingState label="Loading your student dashboard..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
      {/* Profile Completion */}
      <div className="card mb-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Profile Completion</h2>
            <p className="text-xs text-slate-500">Complete your skills, projects, and default resume to boost recruiter visibility.</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-lg font-extrabold text-indigo-600">{pct}%</span>
            <Link to="/student/profile" className="btn-secondary py-1.5 text-xs">Complete Profile</Link>
          </div>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Applications" value={data?.stats?.totalApplications ?? 0} icon={Briefcase} accent="indigo" />
        <StatCard title="Shortlisted" value={data?.stats?.shortlisted ?? 0} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Interviews" value={data?.stats?.interviews ?? 0} icon={Calendar} accent="amber" />
        <StatCard title="Selections" value={data?.stats?.selected ?? 0} subtitle={`${data?.stats?.savedJobsCount ?? 0} saved • ${data?.stats?.resumesCount ?? 0} resumes`} icon={Award} accent="sky" />
      </div>

      {/* Recommended Jobs & Internships */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h3 className="font-bold text-slate-900">Recommended Jobs</h3>
            </div>
            <Link to="/student/ai-coach" className="text-xs font-semibold text-indigo-600 hover:underline">AI Coach →</Link>
          </div>
          <div className="mt-4 space-y-3">
            {(data?.recommendedJobs || []).map(({ job, aiMatch }) => (
              <Link
                key={job._id}
                to={`/jobs/${job._id}`}
                className="flex items-center justify-between rounded-xl border border-slate-100 p-3 transition hover:border-indigo-200 hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{job.title}</p>
                  <p className="text-xs text-slate-500">{job.company?.name} • {job.location}</p>
                </div>
                <AiMatchBadge score={aiMatch.score} />
              </Link>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              <h3 className="font-bold text-slate-900">Recommended Internships</h3>
            </div>
            <Link to="/internships" className="text-xs font-semibold text-indigo-600 hover:underline">Browse all →</Link>
          </div>
          <div className="mt-4 space-y-3">
            {(data?.recommendedInternships || []).map(({ job, aiMatch }) => (
              <Link
                key={job._id}
                to={`/jobs/${job._id}`}
                className="flex items-center justify-between rounded-xl border border-slate-100 p-3 transition hover:border-emerald-200 hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{job.title}</p>
                  <p className="text-xs text-slate-500">{job.company?.name} • {job.workMode}</p>
                </div>
                <AiMatchBadge score={aiMatch.score} />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Applications */}
      <div className="card mt-6 p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Recent Applications</h3>
          <Link to="/student/applications" className="text-xs font-semibold text-indigo-600 hover:underline">
            View full history →
          </Link>
        </div>
        <div className="mt-4 divide-y divide-slate-100">
          {(data?.recentApplications || []).length === 0 ? (
            <p className="py-4 text-sm text-slate-500">You haven't applied to any openings yet.</p>
          ) : (
            data.recentApplications.map((app) => (
              <div key={app._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link to={`/jobs/${app.job?._id}`} className="text-sm font-bold text-slate-900 hover:text-indigo-600">
                    {app.job?.title}
                  </Link>
                  <p className="text-xs text-slate-500">{app.company?.name} • Applied {new Date(app.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <AiMatchBadge score={app.aiMatchScore} />
                  <StatusBadge status={app.status} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
        </>
      )}

      <Modal open={reviewOpen} onClose={() => setReviewOpen(false)} title="Share Platform Feedback & Review">
        <form onSubmit={submitReview} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Rating (1–5)</label>
            <select
              value={reviewForm.rating}
              onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
              className="input-field"
            >
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
            </select>
          </div>
          <input
            required
            value={reviewForm.title}
            onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
            placeholder="Review Headline"
            className="input-field"
          />
          <textarea
            required
            rows={4}
            value={reviewForm.comment}
            onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
            placeholder="Share your experience with HireTrack..."
            className="input-field"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Submit Feedback</button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
