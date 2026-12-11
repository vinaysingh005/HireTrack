import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Briefcase,
  GraduationCap,
  Building2,
  Users,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Star,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { JobCard } from '../../components/Common.jsx';

export default function HomePage() {
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const navigate = useNavigate();

  useEffect(() => {
    apiRequest('/public/home').then(setData).catch(() => {});
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const target = typeFilter === 'internship' ? '/internships' : '/jobs';
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (typeFilter === 'job') params.set('opportunityType', 'job');
    navigate(`${target}${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const jobCats = (data?.categories || []).filter((c) => c.kind === 'job_category');
  const internCats = (data?.categories || []).filter((c) => c.kind === 'internship_category');

  return (
    <div>
      {data?.settings?.maintenanceMode && (
        <div className="bg-amber-600 px-4 py-2 text-center text-xs font-semibold text-white">
          HireTrack is currently under scheduled maintenance. Non-admin actions are temporarily paused.
        </div>
      )}
      {data?.settings?.announcementBanner && (
        <div className="bg-indigo-600 px-4 py-2 text-center text-xs font-semibold text-white">
          {data.settings.announcementBanner}
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 py-16 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-1 text-xs font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Career Guidance &amp; Transparent Recruitment
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Launch Your Career with <span className="text-indigo-400">HireTrack</span>
            </h1>
            <p className="mt-4 text-base text-slate-300 sm:text-lg">
              Discover verified internships and graduate roles, get instant AI resume &amp; skill-gap insights, and track every interview stage in real time.
            </p>

            <form
              onSubmit={handleSearch}
              className="mt-8 flex flex-col gap-2 rounded-2xl border border-white/10 bg-white p-2 shadow-2xl sm:flex-row"
            >
              <div className="flex flex-1 items-center gap-2 px-3">
                <Search className="h-5 w-5 text-slate-500" />
                <label htmlFor="home-search-input" className="sr-only">Search jobs or internships</label>
                <input
                  id="home-search-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search job title, skill (e.g. React, Python), or city..."
                  className="w-full bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
              <label htmlFor="home-search-type" className="sr-only">Opening type</label>
              <select
                id="home-search-type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 focus:outline-none"
              >
                <option value="all">All Openings</option>
                <option value="job">Full-Time Jobs</option>
                <option value="internship">Internships</option>
              </select>
              <button type="submit" className="btn-primary rounded-xl px-6 py-3">
                Search Openings
              </button>
            </form>

            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: 'Active Jobs', value: data?.stats?.totalJobs ?? '—', icon: Briefcase },
                { label: 'Internships', value: data?.stats?.totalInternships ?? '—', icon: GraduationCap },
                { label: 'Verified Companies', value: data?.stats?.totalCompanies ?? '—', icon: Building2 },
                { label: 'Registered Students', value: data?.stats?.totalStudents ?? '—', icon: Users },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                  <stat.icon className="mx-auto h-5 w-5 text-indigo-300" />
                  <p className="mt-2 text-2xl font-extrabold">{stat.value}</p>
                  <p className="text-xs text-slate-300">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">Job Categories</h2>
              <Link to="/jobs" className="text-xs font-semibold text-indigo-600 hover:underline">
                Browse all jobs →
              </Link>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {jobCats.map((c) => (
                <Link
                  key={c._id}
                  to={`/jobs?category=${encodeURIComponent(c.name)}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">Internship Categories</h2>
              <Link to="/internships" className="text-xs font-semibold text-indigo-600 hover:underline">
                Browse all internships →
              </Link>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {internCats.map((c) => (
                <Link
                  key={c._id}
                  to={`/internships?category=${encodeURIComponent(c.name)}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Internships & Jobs */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">Featured Full-Time Jobs</h2>
            <p className="text-sm text-slate-500">Curated graduate &amp; entry-level roles from verified employers</p>
          </div>
          <Link to="/jobs" className="btn-secondary">
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {(data?.featuredJobs || []).map((job) => (
            <JobCard key={job._id} job={job} />
          ))}
        </div>

        <div className="mt-14 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">Trending Internships</h2>
            <p className="text-sm text-slate-500">Paid internships with real mentorship &amp; pre-placement pathways</p>
          </div>
          <Link to="/internships" className="btn-secondary">
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {(data?.featuredInternships || []).map((job) => (
            <JobCard key={job._id} job={job} />
          ))}
        </div>
      </section>

      {/* Smart AI Ethics + Verified Companies */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                <ShieldCheck className="h-4 w-4" /> Human-First AI Recruitment
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                Smart AI Assistance — Never Automated Rejections
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                HireTrack uses AI strictly to empower students and assist recruiters: extracting resume skills, highlighting skill gaps, suggesting improvements, and generating interview prep questions. Final hiring decisions always remain in human recruiter hands.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/register" className="btn-primary">Create Free Student / Recruiter Account</Link>
                <Link to="/about" className="btn-secondary">Learn How HireTrack Works</Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {(data?.companies || []).slice(0, 4).map((company) => (
                <Link
                  key={company._id}
                  to={`/companies/${company._id}`}
                  className="card p-4 transition hover:border-indigo-300"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1">
                        <h3 className="text-sm font-bold text-slate-900">{company.name}</h3>
                        {company.verificationStatus === 'verified' && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500">{company.industry}</p>
                    </div>
                  </div>
                  <p className="mt-2.5 line-clamp-2 text-xs text-slate-600">{company.description}</p>
                </Link>
              ))}
            </div>
          </div>

          {(data?.reviews?.length || 0) > 0 && (
            <div className="mt-14">
              <h3 className="text-center text-lg font-extrabold text-slate-900">Community Feedback</h3>
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                {data.reviews.slice(0, 2).map((rev) => (
                  <div key={rev._id} className="card bg-slate-50/70 p-5">
                    <div className="flex items-center gap-1 text-amber-500">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="h-4 w-4 fill-current" />
                      ))}
                    </div>
                    <h4 className="mt-2 text-sm font-bold text-slate-900">{rev.title}</h4>
                    <p className="mt-1 text-sm text-slate-600">"{rev.comment}"</p>
                    <p className="mt-3 text-xs font-semibold text-slate-500">
                      — {rev.userName} ({rev.userRole})
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
