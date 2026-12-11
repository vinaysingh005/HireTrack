import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { EmptyState, JobCard, LoadingState, ErrorState } from '../../components/Common.jsx';

export default function StudentSavedJobsPage() {
  const { showToast } = useToast();
  const [savedJobs, setSavedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/student/saved-jobs')
      .then((d) => setSavedJobs(d.savedJobs || []))
      .catch((err) => {
        setError(err.message || 'Failed to load saved jobs');
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleSave = async (jobId) => {
    try {
      await apiRequest(`/student/saved-jobs/${jobId}`, { method: 'POST' });
      showToast('Removed from saved openings.');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <DashboardShell role="student" title="Saved Jobs & Internships" subtitle="Quickly revisit openings you bookmarked.">
      {loading ? (
        <LoadingState label="Loading saved openings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : savedJobs.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No saved jobs yet"
          description="Bookmark jobs or internships while browsing to compare them later."
          action={<Link to="/jobs" className="btn-primary">Explore Openings</Link>}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {savedJobs.map((job) => (
            <JobCard key={job._id} job={job} isSaved={true} onToggleSave={toggleSave} />
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
