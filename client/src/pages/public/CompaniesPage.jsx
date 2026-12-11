import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Building2, CheckCircle2, Globe, MapPin, Search, Users, Star } from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../../api/client.js';
import { ErrorState, JobCard, LoadingState, StatusBadge } from '../../components/Common.jsx';

export function CompaniesPage() {
  const [companies, setCompanies] = useState([]);
  const [q, setQ] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const load = () => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (verifiedOnly) params.set('verifiedOnly', 'true');
    apiRequest(`/public/companies?${params.toString()}`)
      .then((d) => setCompanies(d.companies || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [verifiedOnly]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold text-slate-900">Hiring Companies</h1>
      <p className="mt-1 text-sm text-slate-500">Explore verified employers and startups hiring interns and graduates.</p>

      <div className="card mt-6 flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
          <label htmlFor="company-search-q" className="sr-only">Search companies</label>
          <input
            id="company-search-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search company name, industry, or city..."
            className="input-field pl-10"
          />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          Verified Only
        </label>
        <button onClick={load} className="btn-primary py-2">Search</button>
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {companies.map((c) => (
          <Link key={c._id} to={`/companies/${c._id}`} className="card p-5 transition hover:border-indigo-300 hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  {c.logoUrl ? (
                    <img src={resolveAssetUrl(c.logoUrl)} alt={c.name} className="h-12 w-12 rounded-xl object-cover" />
                  ) : (
                    <Building2 className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-bold text-slate-900">{c.name}</h2>
                    {c.verificationStatus === 'verified' && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                  </div>
                  <p className="text-xs text-slate-500">{c.industry}</p>
                </div>
              </div>
              <StatusBadge status={c.verificationStatus} />
            </div>
            <p className="mt-3 line-clamp-2 text-xs text-slate-600">{c.description || 'Hiring on HireTrack.'}</p>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {c.location || 'India'}</span>
              <span className="font-semibold text-indigo-600">{c.openPositionsCount} open roles</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function CompanyDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCompany = () => {
    setLoading(true);
    setError('');
    apiRequest(`/public/companies/${id}`)
      .then(setData)
      .catch((err) => setError(err.message || 'Company not found.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCompany();
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <LoadingState label="Loading company profile..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <ErrorState message={error || 'Company not found.'} onRetry={loadCompany} />
      </div>
    );
  }

  const { company, openJobs, reviews } = data;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              {company.logoUrl ? (
                <img src={resolveAssetUrl(company.logoUrl)} alt={company.name} className="h-16 w-16 rounded-2xl object-cover" />
              ) : (
                <Building2 className="h-8 w-8" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900">{company.name}</h1>
                <StatusBadge status={company.verificationStatus} />
              </div>
              <p className="text-sm text-slate-500">{company.industry} • {company.location}</p>
            </div>
          </div>
          {company.website && (
            <a href={company.website} target="_blank" rel="noreferrer" className="btn-secondary">
              <Globe className="h-4 w-4" /> Visit Website
            </a>
          )}
        </div>

        <p className="mt-5 text-sm leading-relaxed text-slate-600">{company.description}</p>
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" /> Size: {company.companySize}</span>
          {company.foundedYear && <span>Founded: {company.foundedYear}</span>}
        </div>
      </div>

      <h2 className="mt-8 text-xl font-extrabold text-slate-900">Open Positions ({openJobs.length})</h2>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        {openJobs.map((job) => (
          <JobCard key={job._id} job={{ ...job, company }} />
        ))}
      </div>

      {reviews.length > 0 && (
        <div className="mt-10">
          <h2 className="text-xl font-extrabold text-slate-900">Reviews</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <div key={r._id} className="card p-4">
                <div className="flex items-center gap-1 text-amber-500">
                  {Array.from({ length: r.rating }).map((_, idx) => <Star key={idx} className="h-4 w-4 fill-current" />)}
                </div>
                <p className="mt-2 font-bold text-slate-900 text-sm">{r.title}</p>
                <p className="mt-1 text-xs text-slate-600">{r.comment}</p>
                <p className="mt-2 text-xs text-slate-400">— {r.userName}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
