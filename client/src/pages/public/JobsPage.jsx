import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, Briefcase, RotateCcw } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { EmptyState, JobCard } from '../../components/Common.jsx';

export default function JobsPage({ fixedType = '' }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState({
    q: searchParams.get('q') || '',
    opportunityType: fixedType || searchParams.get('opportunityType') || '',
    category: searchParams.get('category') || '',
    location: searchParams.get('location') || '',
    workMode: searchParams.get('workMode') || '',
    jobType: searchParams.get('jobType') || '',
    companyId: searchParams.get('companyId') || '',
    skills: searchParams.get('skills') || '',
    minComp: searchParams.get('minComp') || '',
    sort: 'newest',
    page: 1,
    limit: 10,
  });

  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, pages: 1 });
  const [companies, setCompanies] = useState([]);
  const [savedIds, setSavedIds] = useState(new Set());
  const [categories, setCategories] = useState({ jobCategories: [], internshipCategories: [], skills: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      opportunityType: fixedType || searchParams.get('opportunityType') || '',
      category: searchParams.get('category') ?? prev.category,
      q: searchParams.get('q') ?? prev.q,
      companyId: searchParams.get('companyId') ?? prev.companyId,
      page: 1,
    }));
  }, [fixedType, searchParams]);

  useEffect(() => {
    apiRequest('/public/categories-skills').then(setCategories).catch(() => {});
    apiRequest('/public/companies').then((d) => setCompanies(d.companies || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.role === 'student') {
      apiRequest('/student/saved-jobs')
        .then((d) => setSavedIds(new Set((d.savedJobs || []).map((j) => j._id))))
        .catch(() => {});
    }
  }, [user]);

  const fetchJobs = async (activeFilters = filters) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
      const data = await apiRequest(`/public/jobs?${params.toString()}`);
      setJobs(data.jobs || []);
      setPagination(data.pagination || { total: data.jobs?.length || 0, page: 1, limit: 10, pages: 1 });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs(filters);
  }, [fixedType, filters.sort, filters.workMode, filters.jobType, filters.opportunityType, filters.companyId, filters.category, filters.page]);

  const handleToggleSave = async (jobId) => {
    if (!user || user.role !== 'student') {
      showToast('Please sign in as a student to save openings.', 'info');
      return;
    }
    try {
      const res = await apiRequest(`/student/saved-jobs/${jobId}`, { method: 'POST' });
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (res.saved) next.add(jobId);
        else next.delete(jobId);
        return next;
      });
      showToast(res.saved ? 'Saved to your bookmarks.' : 'Removed from saved openings.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const resetFilters = () => {
    const clean = {
      q: '',
      opportunityType: fixedType || '',
      category: '',
      location: '',
      workMode: '',
      jobType: '',
      companyId: '',
      skills: '',
      minComp: '',
      sort: 'newest',
      page: 1,
      limit: 10,
    };
    setFilters(clean);
    setSearchParams({});
    fetchJobs(clean);
  };

  const allCategories =
    fixedType === 'internship'
      ? categories.internshipCategories
      : fixedType === 'job'
      ? categories.jobCategories
      : [...categories.jobCategories, ...categories.internshipCategories];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          {fixedType === 'internship' ? 'Browse Internships' : fixedType === 'job' ? 'Browse All Jobs' : 'Browse Jobs & Internships'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Use advanced filters by location, work mode, skills, category, and compensation.
        </p>
      </div>

      {/* Search & Filter Panel */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const next = { ...filters, page: 1 };
          setFilters(next);
          fetchJobs(next);
        }}
        className="card mb-8 p-5"
      >
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Search title, keyword, or skill..."
              className="input-field pl-10"
            />
          </div>
          <input
            value={filters.location}
            onChange={(e) => setFilters({ ...filters, location: e.target.value })}
            placeholder="Location (e.g. Bengaluru, Remote)"
            className="input-field"
          />
          <select
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="input-field"
          >
            <option value="">All Categories</option>
            {allCategories.map((c) => (
              <option key={c._id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-5">
          {!fixedType && (
            <select
              value={filters.opportunityType}
              onChange={(e) => setFilters({ ...filters, opportunityType: e.target.value })}
              className="input-field"
            >
              <option value="">Jobs &amp; Internships</option>
              <option value="job">Jobs Only</option>
              <option value="internship">Internships Only</option>
            </select>
          )}
          <select
            value={filters.workMode}
            onChange={(e) => setFilters({ ...filters, workMode: e.target.value })}
            className="input-field"
          >
            <option value="">Any Work Mode</option>
            <option value="Remote">Remote</option>
            <option value="Hybrid">Hybrid</option>
            <option value="On-site">On-site</option>
          </select>
          <select
            value={filters.jobType}
            onChange={(e) => setFilters({ ...filters, jobType: e.target.value })}
            className="input-field"
          >
            <option value="">Any Job Type</option>
            <option value="Full-time">Full-time</option>
            <option value="Part-time">Part-time</option>
            <option value="Internship">Internship</option>
            <option value="Contract">Contract</option>
          </select>
          <select
            value={filters.companyId}
            onChange={(e) => setFilters({ ...filters, companyId: e.target.value, page: 1 })}
            className="input-field"
          >
            <option value="">All Companies</option>
            {companies.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
          <input
            value={filters.skills}
            onChange={(e) => setFilters({ ...filters, skills: e.target.value })}
            placeholder="Skills (comma-separated)"
            className="input-field"
          />
          <input
            type="number"
            min={0}
            value={filters.minComp}
            onChange={(e) => setFilters({ ...filters, minComp: e.target.value })}
            placeholder="Min Annual Comp (INR)"
            className="input-field"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <SlidersHorizontal className="h-4 w-4" />
            <span>{pagination.total} openings found</span>
            <select
              value={filters.sort}
              onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
              className="ml-2 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
            >
              <option value="newest">Sort: Newest</option>
              <option value="salary_desc">Sort: Highest Compensation</option>
              <option value="deadline_asc">Sort: Closing Soon</option>
              <option value="popular">Sort: Most Viewed</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={resetFilters} className="btn-secondary py-2">
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button type="submit" className="btn-primary py-2">
              Apply Filters
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card h-52 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No matching openings found"
          description="Try broadening your skill keywords, clearing the location filter, or switching work modes."
          action={<button onClick={resetFilters} className="btn-primary">Clear All Filters</button>}
        />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2">
            {jobs.map((job) => (
              <JobCard
                key={job._id}
                job={job}
                isSaved={savedIds.has(job._id)}
                onToggleSave={user?.role === 'student' ? handleToggleSave : undefined}
              />
            ))}
          </div>
          {pagination.pages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                className="btn-secondary py-2 text-xs"
              >
                Previous
              </button>
              <span className="text-xs font-semibold text-slate-600">
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.pages}
                onClick={() => setFilters((prev) => ({ ...prev, page: Math.min(pagination.pages, prev.page + 1) }))}
                className="btn-secondary py-2 text-xs"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
