import React, { useEffect, useState } from 'react';
import { Building2, Upload, Save } from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { ErrorState, LoadingState, StatusBadge } from '../../components/Common.jsx';

export default function CompanyProfilePage() {
  const { showToast } = useToast();
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/recruiter/company')
      .then((d) => setCompany(d.company))
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const uploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('logo', file);
    try {
      const res = await apiRequest('/recruiter/company/logo', { method: 'POST', body: fd, isFormData: true });
      setCompany(res.company);
      showToast('Company logo updated!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: company.name,
        description: company.description,
        website: company.website,
        location: company.location,
        industry: company.industry,
        companySize: company.companySize,
        foundedYear: company.foundedYear,
        socialLinks: company.socialLinks,
      };
      const res = await apiRequest('/recruiter/company', { method: 'PUT', body: payload });
      setCompany(res.company);
      showToast('Company profile saved!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <DashboardShell role="recruiter" title="Company Profile">
        <LoadingState label="Loading company profile..." />
      </DashboardShell>
    );
  }

  if (error || !company) {
    return (
      <DashboardShell role="recruiter" title="Company Profile">
        <ErrorState message={error || 'Company not found.'} onRetry={load} />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      role="recruiter"
      title="Company Profile & Verification"
      actions={<StatusBadge status={company.verificationStatus} />}
    >
      <form onSubmit={handleSave} className="card max-w-3xl space-y-5 p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-indigo-50 text-indigo-600">
            {company.logoUrl ? (
              <img src={resolveAssetUrl(company.logoUrl)} alt={company.name} className="h-16 w-16 object-cover" />
            ) : (
              <Building2 className="h-8 w-8" />
            )}
          </div>
          <label className="btn-secondary cursor-pointer">
            <Upload className="h-4 w-4" /> Upload Company Logo
            <input type="file" accept=".png,.jpg,.jpeg,.webp" onChange={uploadLogo} className="hidden" />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="company-name" className="label">Company Name</label>
            <input id="company-name" required value={company.name || ''} onChange={(e) => setCompany({ ...company, name: e.target.value })} placeholder="Company Name" className="input-field" />
          </div>
          <div>
            <label htmlFor="company-industry" className="label">Industry Type</label>
            <input id="company-industry" value={company.industry || ''} onChange={(e) => setCompany({ ...company, industry: e.target.value })} placeholder="Industry Type" className="input-field" />
          </div>
          <div>
            <label htmlFor="company-location" className="label">Headquarters Location</label>
            <input id="company-location" value={company.location || ''} onChange={(e) => setCompany({ ...company, location: e.target.value })} placeholder="Headquarters Location" className="input-field" />
          </div>
          <div>
            <label htmlFor="company-website" className="label">Company Website URL</label>
            <input id="company-website" value={company.website || ''} onChange={(e) => setCompany({ ...company, website: e.target.value })} placeholder="Company Website URL" className="input-field" />
          </div>
          <div>
            <label htmlFor="company-size" className="label">Company Size</label>
            <select id="company-size" value={company.companySize || '11-50'} onChange={(e) => setCompany({ ...company, companySize: e.target.value })} className="input-field">
              {['1-10', '11-50', '51-200', '201-500', '500+'].map((s) => <option key={s} value={s}>{s} employees</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="company-founded" className="label">Founded Year</label>
            <input id="company-founded" type="number" value={company.foundedYear || ''} onChange={(e) => setCompany({ ...company, foundedYear: e.target.value })} placeholder="Founded Year" className="input-field" />
          </div>
        </div>

        <div>
          <label htmlFor="company-description" className="label">Company Description</label>
          <textarea
            id="company-description"
            rows={4}
            value={company.description || ''}
            onChange={(e) => setCompany({ ...company, description: e.target.value })}
            placeholder="About your company, mission, and engineering culture..."
            className="input-field"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="company-linkedin" className="label">LinkedIn URL</label>
            <input
              id="company-linkedin"
              value={company.socialLinks?.linkedin || ''}
              onChange={(e) => setCompany({ ...company, socialLinks: { ...company.socialLinks, linkedin: e.target.value } })}
              placeholder="LinkedIn URL"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="company-github" className="label">GitHub URL</label>
            <input
              id="company-github"
              value={company.socialLinks?.github || ''}
              onChange={(e) => setCompany({ ...company, socialLinks: { ...company.socialLinks, github: e.target.value } })}
              placeholder="GitHub URL"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="company-twitter" className="label">X / Twitter URL</label>
            <input
              id="company-twitter"
              value={company.socialLinks?.twitter || ''}
              onChange={(e) => setCompany({ ...company, socialLinks: { ...company.socialLinks, twitter: e.target.value } })}
              placeholder="X / Twitter URL"
              className="input-field"
            />
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Company Profile'}
        </button>
      </form>
    </DashboardShell>
  );
}
