import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Calendar, CheckCircle2, XCircle, Eye, Award, Users } from 'lucide-react';
import { apiRequest, downloadAuthorizedFile } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import {
  AiMatchBadge,
  ConfirmModal,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  PaginationControls,
  StatusBadge,
} from '../../components/Common.jsx';

export default function ApplicantsPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [applicants, setApplicants] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, pages: 1 });
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    jobId: searchParams.get('jobId') || '',
    status: searchParams.get('status') || '',
    minMatch: searchParams.get('minMatch') || '',
    q: searchParams.get('q') || '',
    page: Number(searchParams.get('page')) || 1,
    limit: 15,
  });

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [interviewModal, setInterviewModal] = useState(null);
  const [confirmDecision, setConfirmDecision] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [interviewForm, setInterviewForm] = useState({
    scheduledAt: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 16),
    mode: 'Video Call',
    meetingLinkOrLocation: 'https://meet.google.com/hiretrack-round1',
    notes: '',
  });

  const load = (activeFilters = filters) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    Object.entries(activeFilters).forEach(([k, v]) => {
      if (v !== '' && v !== undefined) params.set(k, String(v));
    });
    apiRequest(`/recruiter/applicants?${params.toString()}`)
      .then((d) => {
        setApplicants(d.applicants || []);
        setPagination(d.pagination || { total: d.applicants?.length || 0, page: activeFilters.page, limit: 15, pages: 1 });
      })
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    apiRequest('/recruiter/jobs').then((d) => setJobs(d.jobs || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const sync = {};
    if (filters.jobId) sync.jobId = filters.jobId;
    if (filters.status) sync.status = filters.status;
    if (filters.minMatch) sync.minMatch = filters.minMatch;
    if (filters.q) sync.q = filters.q;
    if (filters.page > 1) sync.page = String(filters.page);
    setSearchParams(sync, { replace: true });
    load(filters);
  }, [filters.jobId, filters.status, filters.minMatch, filters.page]);

  const inspectApplicant = async (appId) => {
    try {
      const data = await apiRequest(`/recruiter/applicants/${appId}`);
      setSelectedDetail(data);
      load(filters);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateStatus = async (appId, status, extra = {}) => {
    setSubmitting(true);
    try {
      await apiRequest(`/recruiter/applicants/${appId}/status`, {
        method: 'PATCH',
        body: { status, ...extra },
      });
      showToast(`Candidate updated to ${status.replace(/_/g, ' ')}.`);
      setInterviewModal(null);
      setConfirmDecision(null);
      load(filters);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const exportCsv = async () => {
    try {
      await downloadAuthorizedFile('/recruiter/applicants/export/csv', 'hiretrack-applicants.csv');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <DashboardShell
      role="recruiter"
      title="Applicant Pipeline & Hiring Decisions"
      subtitle="Review student profiles & resumes, schedule interviews, and make manual hiring decisions."
      actions={
        <button type="button" onClick={exportCsv} className="btn-secondary">
          <Download className="h-4 w-4" /> Export CSV
        </button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const next = { ...filters, page: 1 };
          setFilters(next);
          load(next);
        }}
        className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div>
          <label htmlFor="app-search" className="sr-only">Search applicants</label>
          <input
            id="app-search"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            placeholder="Search name, email, or skill..."
            className="input-field"
          />
        </div>
        <div>
          <label htmlFor="app-job-filter" className="sr-only">Filter by opening</label>
          <select
            id="app-job-filter"
            value={filters.jobId}
            onChange={(e) => setFilters({ ...filters, jobId: e.target.value, page: 1 })}
            className="input-field"
          >
            <option value="">All Openings</option>
            {jobs.map((j) => <option key={j._id} value={j._id}>{j.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="app-status-filter" className="sr-only">Filter by status</label>
          <select
            id="app-status-filter"
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
            className="input-field"
          >
            <option value="">All Statuses</option>
            {['applied', 'viewed', 'shortlisted', 'interview_scheduled', 'selected', 'rejected', 'withdrawn'].map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="app-min-match" className="sr-only">Minimum match percentage</label>
          <input
            id="app-min-match"
            type="number"
            min={0}
            max={100}
            value={filters.minMatch}
            onChange={(e) => setFilters({ ...filters, minMatch: e.target.value, page: 1 })}
            placeholder="Min Match % (0–100)"
            className="input-field"
          />
        </div>
        <button type="submit" className="btn-primary">Filter Applicants</button>
      </form>

      {loading ? (
        <LoadingState label="Loading applicants..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(filters)} />
      ) : applicants.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching applicants"
          description="Try clearing filters or wait for students to apply to your active openings."
        />
      ) : (
        <>
          <div className="space-y-4">
            {applicants.map((a) => {
              const terminal = ['selected', 'rejected', 'withdrawn'].includes(a.status);
              return (
                <div key={a._id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{a.student?.name}</h3>
                        <StatusBadge status={a.status} />
                        <AiMatchBadge score={a.aiMatchScore} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {a.student?.email} • Applied for <strong>{a.job?.title}</strong> •{' '}
                        {a.profileHiddenByPrivacy
                          ? 'Profile restricted by student privacy settings'
                          : a.studentProfile?.education?.college || 'Student'}
                      </p>
                      {a.matchedSkills?.length > 0 && (
                        <p className="mt-2 text-xs text-emerald-700">Matched Skills: {a.matchedSkills.join(', ')}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => inspectApplicant(a._id)} className="btn-secondary py-1.5 text-xs">
                        <Eye className="h-3.5 w-3.5" /> View Profile &amp; Resume
                      </button>
                      {!terminal && (
                        <>
                          <button type="button" onClick={() => updateStatus(a._id, 'shortlisted')} className="btn-secondary py-1.5 text-xs text-indigo-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Shortlist
                          </button>
                          <button type="button" onClick={() => setInterviewModal(a)} className="btn-secondary py-1.5 text-xs text-amber-700">
                            <Calendar className="h-3.5 w-3.5" /> Schedule Interview
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDecision({ app: a, status: 'selected' })}
                            className="btn-secondary py-1.5 text-xs text-emerald-700"
                          >
                            <Award className="h-3.5 w-3.5" /> Select
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDecision({ app: a, status: 'rejected' })}
                            className="btn-secondary py-1.5 text-xs text-rose-600"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <PaginationControls
            pagination={pagination}
            onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
          />
        </>
      )}

      <Modal open={Boolean(selectedDetail)} onClose={() => setSelectedDetail(null)} title="Candidate Profile & Resume" maxWidth="max-w-2xl">
        {selectedDetail && (
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="font-bold text-slate-900">{selectedDetail.application.student?.name}</h4>
              <p className="text-xs text-slate-500">
                {selectedDetail.application.student?.email}
                {selectedDetail.studentProfile?.headline ? ` • ${selectedDetail.studentProfile.headline}` : ''}
              </p>
            </div>
            {selectedDetail.application.coverNote && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                <strong>Cover Note:</strong> {selectedDetail.application.coverNote}
              </div>
            )}
            {selectedDetail.profileHiddenByPrivacy ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                This student has restricted full profile visibility in their privacy settings.
              </div>
            ) : (
              <div className="text-xs space-y-1">
                <p><strong>Education:</strong> {selectedDetail.studentProfile?.education?.degree || 'N/A'} — {selectedDetail.studentProfile?.education?.college || 'N/A'} (CGPA: {selectedDetail.studentProfile?.education?.cgpa ?? 'N/A'})</p>
                <p><strong>Skills:</strong> {(selectedDetail.studentProfile?.technicalSkills || []).join(', ') || 'None listed'}</p>
              </div>
            )}
            {selectedDetail.application.resumeId && (
              <button
                type="button"
                onClick={() =>
                  downloadAuthorizedFile(
                    `/student/resumes/${selectedDetail.application.student._id}/${selectedDetail.application.resumeId}/download`,
                    selectedDetail.application.resumeTitle || 'resume.pdf'
                  ).catch((err) => showToast(err.message, 'error'))
                }
                className="btn-primary text-xs"
              >
                <Download className="h-4 w-4" /> Download Attached Resume
              </button>
            )}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(interviewModal)} onClose={() => setInterviewModal(null)} title={`Schedule Interview: ${interviewModal?.student?.name || ''}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateStatus(interviewModal._id, 'interview_scheduled', { interview: interviewForm });
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="iv-datetime" className="mb-1 block text-xs font-semibold text-slate-700">Interview Date &amp; Time</label>
            <input
              id="iv-datetime"
              type="datetime-local"
              required
              value={interviewForm.scheduledAt}
              onChange={(e) => setInterviewForm({ ...interviewForm, scheduledAt: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="iv-mode" className="mb-1 block text-xs font-semibold text-slate-700">Interview Mode</label>
            <select id="iv-mode" value={interviewForm.mode} onChange={(e) => setInterviewForm({ ...interviewForm, mode: e.target.value })} className="input-field">
              <option value="Video Call">Video Call</option>
              <option value="Technical Round">Technical Round</option>
              <option value="In-Person">In-Person</option>
              <option value="Phone">Phone</option>
            </select>
          </div>
          <div>
            <label htmlFor="iv-link" className="mb-1 block text-xs font-semibold text-slate-700">Meeting Link or Venue</label>
            <input
              id="iv-link"
              required
              value={interviewForm.meetingLinkOrLocation}
              onChange={(e) => setInterviewForm({ ...interviewForm, meetingLinkOrLocation: e.target.value })}
              placeholder="Meeting link or office address"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="iv-notes" className="mb-1 block text-xs font-semibold text-slate-700">Candidate Instructions</label>
            <textarea
              id="iv-notes"
              rows={3}
              value={interviewForm.notes}
              onChange={(e) => setInterviewForm({ ...interviewForm, notes: e.target.value })}
              placeholder="Instructions for candidate..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setInterviewModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">Confirm Interview</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDecision)}
        onClose={() => setConfirmDecision(null)}
        onConfirm={() => updateStatus(confirmDecision.app._id, confirmDecision.status)}
        title={confirmDecision?.status === 'selected' ? 'Confirm Candidate Selection' : 'Confirm Candidate Rejection'}
        message={
          confirmDecision?.status === 'selected'
            ? `Mark ${confirmDecision?.app?.student?.name} as SELECTED for "${confirmDecision?.app?.job?.title}"?`
            : `Mark ${confirmDecision?.app?.student?.name} as REJECTED for "${confirmDecision?.app?.job?.title}"?`
        }
        confirmLabel={confirmDecision?.status === 'selected' ? 'Confirm Selection' : 'Confirm Rejection'}
        danger={confirmDecision?.status === 'rejected'}
        busy={submitting}
      />
    </DashboardShell>
  );
}
