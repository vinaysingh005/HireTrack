import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Building2,
  MapPin,
  Clock,
  CheckCircle2,
  Bookmark,
  Send,
  Sparkles,
  Flag,
  ArrowLeft,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { AiMatchBadge, ErrorState, LoadingState, Modal, StatusBadge } from '../../components/Common.jsx';

export default function JobDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [job, setJob] = useState(null);
  const [loadingJob, setLoadingJob] = useState(true);
  const [jobError, setJobError] = useState('');
  const [resumes, setResumes] = useState([]);
  const [applyOpen, setApplyOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [prepOpen, setPrepOpen] = useState(false);
  const [prepData, setPrepData] = useState(null);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [reportForm, setReportForm] = useState({ subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadJob = () => {
    setLoadingJob(true);
    setJobError('');
    apiRequest(`/public/jobs/${id}`)
      .then((d) => setJob(d.job))
      .catch((err) => {
        setJobError(err.message || 'Opening not found.');
        showToast(err.message, 'error');
      })
      .finally(() => setLoadingJob(false));
  };

  useEffect(() => {
    loadJob();

    if (user?.role === 'student') {
      apiRequest('/student/resumes')
        .then((d) => {
          setResumes(d.resumes || []);
          const def = (d.resumes || []).find((r) => r.isDefault) || d.resumes?.[0];
          if (def) setSelectedResumeId(def._id);
        })
        .catch(() => {});
    }
  }, [id, user]);

  const handleToggleSave = async () => {
    if (!user) return navigate('/login');
    try {
      const res = await apiRequest(`/student/saved-jobs/${job._id}`, { method: 'POST' });
      setJob((prev) => ({ ...prev, isSaved: res.saved }));
      showToast(res.saved ? 'Opening saved!' : 'Removed from saved openings.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest(`/student/apply/${job._id}`, {
        method: 'POST',
        body: { resumeId: selectedResumeId || undefined, coverNote },
      });
      showToast('Application submitted successfully!');
      setApplyOpen(false);
      navigate('/student/applications');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/student/reports', {
        method: 'POST',
        body: {
          category: 'fake_job',
          subject: reportForm.subject,
          message: reportForm.message,
          targetJobId: job._id,
          targetCompanyId: job.company?._id,
        },
      });
      showToast('Report submitted to platform moderators.');
      setReportOpen(false);
      setReportForm({ subject: '', message: '' });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openInterviewPrep = async () => {
    try {
      const res = await apiRequest('/ai/interview-questions', {
        method: 'POST',
        body: { jobId: job._id },
      });
      setPrepData(res.prep);
      setPrepOpen(true);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loadingJob) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <LoadingState label="Loading opening details..." />
      </div>
    );
  }

  if (jobError || !job) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <ErrorState message={jobError || 'Job or internship not found.'} onRetry={loadJob} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/jobs" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600">
        <ArrowLeft className="h-4 w-4" /> Back to openings
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={job.opportunityType} />
                  <StatusBadge status={job.status} />
                  {job.aiMatch && <AiMatchBadge score={job.aiMatch.score} />}
                </div>
                <h1 className="mt-3 text-2xl font-extrabold text-slate-900">{job.title}</h1>
                <Link
                  to={`/companies/${job.company?._id}`}
                  className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline"
                >
                  {job.company?.name}
                  {job.company?.verificationStatus === 'verified' && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                </Link>
              </div>
              {user?.role === 'student' && (
                <div className="flex gap-2">
                  <button onClick={handleToggleSave} className="btn-secondary">
                    <Bookmark className={`h-4 w-4 ${job.isSaved ? 'fill-indigo-600 text-indigo-600' : ''}`} />
                    {job.isSaved ? 'Saved' : 'Save'}
                  </button>
                  <button onClick={() => setApplyOpen(true)} className="btn-primary" disabled={job.status !== 'active'}>
                    <Send className="h-4 w-4" /> Apply Now
                  </button>
                </div>
              )}
              {!user && (
                <Link to="/login" className="btn-primary">
                  Sign in as Student to Apply
                </Link>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-4">
              <div>
                <span className="text-slate-500">Compensation</span>
                <p className="mt-0.5 font-bold text-slate-900">{job.compensation?.display || 'Competitive'}</p>
              </div>
              <div>
                <span className="text-slate-500">Location &amp; Mode</span>
                <p className="mt-0.5 font-bold text-slate-900">{job.location} ({job.workMode})</p>
              </div>
              <div>
                <span className="text-slate-500">Openings</span>
                <p className="mt-0.5 font-bold text-slate-900">{job.openings} positions</p>
              </div>
              <div>
                <span className="text-slate-500">Deadline</span>
                <p className="mt-0.5 font-bold text-slate-900">{new Date(job.deadline).toLocaleDateString()}</p>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="text-base font-bold text-slate-900">Role Overview</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{job.description}</p>
            </div>

            {job.responsibilities?.length > 0 && (
              <div className="mt-6">
                <h2 className="text-base font-bold text-slate-900">Key Responsibilities</h2>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
                  {job.responsibilities.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6">
              <h2 className="text-base font-bold text-slate-900">Required Skills</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {(job.requiredSkills || []).map((skill) => {
                  const matched = job.aiMatch?.matchedSkills?.includes(skill);
                  return (
                    <span
                      key={skill}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                        matched ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {skill} {matched ? '✓' : ''}
                    </span>
                  );
                })}
              </div>
            </div>

            {job.eligibilityCriteria && (
              <div className="mt-6 rounded-xl border border-slate-200 p-4 text-xs text-slate-600">
                <h3 className="font-bold text-slate-900">Eligibility Criteria</h3>
                <div className="mt-2 flex flex-wrap gap-4">
                  <span>Min CGPA: <strong>{job.eligibilityCriteria.minCgpa || 'None'}</strong></span>
                  <span>Level: <strong>{job.eligibilityCriteria.experienceLevel || 'Open'}</strong></span>
                  {job.eligibilityCriteria.degrees?.length > 0 && (
                    <span>Degrees: <strong>{job.eligibilityCriteria.degrees.join(', ')}</strong></span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          {job.aiMatch && (
            <div className="card border-indigo-200 bg-indigo-50/40 p-5">
              <div className="flex items-center gap-2 text-indigo-700">
                <Sparkles className="h-5 w-5" />
                <h3 className="font-bold">AI Skill Match Insights</h3>
              </div>
              <p className="mt-2 text-3xl font-extrabold text-indigo-700">{job.aiMatch.score}%</p>
              <p className="mt-1 text-xs text-slate-600">{job.aiMatch.advisoryNote}</p>
              {job.aiMatch.missingSkills?.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-slate-700">Skills to build:</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {job.aiMatch.missingSkills.map((s) => (
                      <span key={s} className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="card p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">{job.company?.name}</h3>
                <p className="text-xs text-slate-500">{job.company?.industry}</p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">{job.company?.description}</p>
            <div className="mt-4 space-y-1.5 text-xs text-slate-500">
              <div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {job.company?.location}</div>
              <div className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {job.company?.companySize} employees</div>
              <div className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {job.applicationsCount} applicants so far</div>
            </div>
            <Link to={`/companies/${job.company?._id}`} className="btn-secondary mt-4 w-full">
              View Company Profile
            </Link>
          </div>

          {user?.role === 'student' && (
            <>
              <button onClick={openInterviewPrep} className="btn-secondary w-full text-indigo-700">
                <Sparkles className="h-4 w-4" /> Prepare Interview Questions
              </button>
              <button onClick={() => setReportOpen(true)} className="btn-secondary w-full text-rose-600 hover:bg-rose-50">
                <Flag className="h-4 w-4" /> Report Suspicious / Fake Job
              </button>
            </>
          )}
        </div>
      </div>

      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title={`Apply for ${job.title}`}>
        <form onSubmit={handleApply} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Select Resume</label>
            {resumes.length > 0 ? (
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                className="input-field"
              >
                {resumes.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.title} {r.isDefault ? '(Default)' : ''} — AI Score: {r.aiScore}/100
                  </option>
                ))}
              </select>
            ) : (
              <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                No uploaded resume found — your HireTrack Student Profile will be attached. You can also{' '}
                <Link to="/student/resumes" className="font-bold underline">upload a resume</Link> first.
              </div>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Cover Note / Why You Fit</label>
            <textarea
              rows={4}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="Briefly highlight relevant projects or why you're excited about this role..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setApplyOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report Opening">
        <form onSubmit={handleReport} className="space-y-4">
          <input
            required
            value={reportForm.subject}
            onChange={(e) => setReportForm({ ...reportForm, subject: e.target.value })}
            placeholder="Reason / Subject"
            className="input-field"
          />
          <textarea
            required
            rows={4}
            value={reportForm.message}
            onChange={(e) => setReportForm({ ...reportForm, message: e.target.value })}
            placeholder="Describe why this posting appears fake or violates guidelines..."
            className="input-field"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReportOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary bg-rose-600 hover:bg-rose-700">Submit Report</button>
          </div>
        </form>
      </Modal>
      <Modal open={prepOpen} onClose={() => setPrepOpen(false)} title={`Interview Prep: ${prepData?.role || ''}`} maxWidth="max-w-2xl">
        {prepData && (
          <div className="space-y-3">
            {[...(prepData.technicalQuestions || []), ...(prepData.behavioralQuestions || [])].map((q) => (
              <div key={q.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                <span className="rounded bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700">{q.category} • {q.skill}</span>
                <p className="mt-1.5 text-sm font-bold text-slate-900">{q.question}</p>
                <p className="mt-1 text-slate-600">{q.hint}</p>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
