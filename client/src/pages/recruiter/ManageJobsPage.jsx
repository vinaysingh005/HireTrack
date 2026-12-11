import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Edit, Trash2, Lock, Unlock, PlusCircle } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { ConfirmModal, EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/Common.jsx';

export default function ManageJobsPage() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/recruiter/jobs')
      .then((d) => setJobs(d.jobs || []))
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleStatus = async (job) => {
    const next = job.status === 'active' ? 'closed' : 'active';
    try {
      await apiRequest(`/recruiter/jobs/${job._id}/status`, { method: 'PATCH', body: { status: next } });
      showToast(`Opening marked ${next}.`);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/recruiter/jobs/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Opening deleted.');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardShell
      role="recruiter"
      title="Manage Job & Internship Openings"
      actions={<Link to="/recruiter/post-job" className="btn-primary"><PlusCircle className="h-4 w-4" /> Post New</Link>}
    >
      {loading ? (
        <LoadingState label="Loading your job & internship openings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No openings posted yet"
          description="Publish your first job or internship opening to start receiving student applications."
          action={<Link to="/recruiter/post-job" className="btn-primary">Post Opening</Link>}
        />
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => {
            const moderated = ['pending_approval', 'rejected'].includes(job.status);
            return (
              <div key={job._id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{job.title}</h3>
                    <StatusBadge status={job.opportunityType} />
                    <StatusBadge status={job.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {job.location} ({job.workMode}) • {job.applicationsCount} applications • Deadline {new Date(job.deadline).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/recruiter/post-job?edit=${job._id}`} className="btn-secondary py-1.5 text-xs">
                    <Edit className="h-3.5 w-3.5" /> Edit
                  </Link>
                  <button
                    onClick={() => toggleStatus(job)}
                    disabled={moderated}
                    title={moderated ? 'Awaiting admin moderation' : undefined}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    {job.status === 'active' ? <><Lock className="h-3.5 w-3.5" /> Close</> : <><Unlock className="h-3.5 w-3.5" /> Reopen</>}
                  </button>
                  <button
                    onClick={() => setDeleteTarget(job)}
                    aria-label={`Delete ${job.title}`}
                    className="btn-secondary py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Opening"
        message={`Delete "${deleteTarget?.title || 'this opening'}" and its associated applications? This cannot be undone.`}
        confirmLabel="Delete Opening"
        danger
        busy={deleting}
      />
    </DashboardShell>
  );
}
