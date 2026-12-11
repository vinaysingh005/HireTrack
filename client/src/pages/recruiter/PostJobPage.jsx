import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PlusCircle } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { ErrorState, LoadingState } from '../../components/Common.jsx';

export default function PostJobPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');

  const [categories, setCategories] = useState({ jobCategories: [], internshipCategories: [] });
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editId));
  const [editError, setEditError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    opportunityType: 'job',
    category: 'Software Engineering',
    description: '',
    responsibilitiesText: '',
    requiredSkillsText: 'React, Node.js, JavaScript',
    location: 'Bengaluru, India',
    workMode: 'Hybrid',
    jobType: 'Full-time',
    compMin: 600000,
    compMax: 1000000,
    compDisplay: '₹6–10 LPA',
    durationMonths: 6,
    openings: 2,
    deadline: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    minCgpa: 6.5,
    minExperienceYears: 0,
    degreesText: 'B.Tech, MCA, BCA',
    graduationYearsText: '2026, 2027',
    experienceLevel: 'Fresher / 0-1 Years',
  });

  const loadEditData = () => {
    if (!editId) return;
    setLoadingEdit(true);
    setEditError('');
    apiRequest(`/public/jobs/${editId}`)
      .then(({ job }) => {
        setForm({
          title: job.title,
          opportunityType: job.opportunityType,
          category: job.category,
          description: job.description,
          responsibilitiesText: (job.responsibilities || []).join('\n'),
          requiredSkillsText: (job.requiredSkills || []).join(', '),
          location: job.location,
          workMode: job.workMode,
          jobType: job.jobType || 'Full-time',
          compMin: job.compensation?.min ?? 0,
          compMax: job.compensation?.max ?? 0,
          compDisplay: job.compensation?.display || '',
          durationMonths: job.durationMonths ?? 6,
          openings: job.openings ?? 1,
          deadline: new Date(job.deadline).toISOString().slice(0, 10),
          minCgpa: job.eligibilityCriteria?.minCgpa ?? 0,
          minExperienceYears: job.eligibilityCriteria?.minExperienceYears ?? 0,
          degreesText: (job.eligibilityCriteria?.degrees || []).join(', '),
          graduationYearsText: (job.eligibilityCriteria?.graduationYears || []).join(', '),
          experienceLevel: job.eligibilityCriteria?.experienceLevel || '',
        });
      })
      .catch((err) => setEditError(err.message))
      .finally(() => setLoadingEdit(false));
  };

  useEffect(() => {
    apiRequest('/public/categories-skills').then(setCategories).catch(() => {});
    if (editId) loadEditData();
  }, [editId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const graduationYears = form.graduationYearsText
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 2000 && n <= 2035);

    const payload = {
      title: form.title,
      opportunityType: form.opportunityType,
      category: form.category,
      description: form.description,
      responsibilities: form.responsibilitiesText.split('\n').map((s) => s.trim()).filter(Boolean),
      requiredSkills: form.requiredSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
      location: form.location,
      workMode: form.workMode,
      jobType: form.opportunityType === 'internship' ? 'Internship' : form.jobType,
      durationMonths: form.opportunityType === 'internship' ? Number(form.durationMonths) || 3 : undefined,
      openings: Number(form.openings) || 1,
      deadline: form.deadline,
      compensation: {
        min: Number(form.compMin) || 0,
        max: Number(form.compMax) || 0,
        currency: 'INR',
        period: form.opportunityType === 'internship' ? 'per_month' : 'per_year',
        display: form.compDisplay,
      },
      eligibilityCriteria: {
        minCgpa: Number(form.minCgpa) || 0,
        minExperienceYears: Number(form.minExperienceYears) || 0,
        graduationYears,
        degrees: form.degreesText.split(',').map((s) => s.trim()).filter(Boolean),
        experienceLevel: form.experienceLevel,
      },
    };

    try {
      if (editId) {
        await apiRequest(`/recruiter/jobs/${editId}`, { method: 'PUT', body: payload });
        showToast('Opening updated!');
      } else {
        await apiRequest('/recruiter/jobs', { method: 'POST', body: payload });
        showToast('New opening published!');
      }
      navigate('/recruiter/jobs');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const rawOptions = (
    form.opportunityType === 'internship' ? categories.internshipCategories : categories.jobCategories
  ).map((c) => c.name);
  const categoryOptions = Array.from(
    new Set([
      ...rawOptions,
      form.opportunityType === 'internship' ? 'Web Development Intern' : 'Software Engineering',
      form.category,
    ].filter(Boolean))
  );

  if (loadingEdit) {
    return (
      <DashboardShell role="recruiter" title="Edit Opening">
        <LoadingState label="Loading opening details..." />
      </DashboardShell>
    );
  }

  if (editError) {
    return (
      <DashboardShell role="recruiter" title="Edit Opening">
        <ErrorState message={editError} onRetry={loadEditData} />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell role="recruiter" title={editId ? 'Edit Opening' : 'Post New Job or Internship'}>
      <form onSubmit={handleSubmit} className="card max-w-3xl space-y-5 p-6">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" role="group" aria-label="Opportunity type">
          {['job', 'internship'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  opportunityType: t,
                  jobType: t === 'internship' ? 'Internship' : 'Full-time',
                  category: t === 'internship' ? 'Web Development Intern' : 'Software Engineering',
                })
              }
              className={`rounded-lg py-2 text-xs font-bold uppercase transition ${
                form.opportunityType === t ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="job-title" className="mb-1 block text-xs font-semibold text-slate-700">Role Title</label>
            <input id="job-title" required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Role Title" className="input-field" />
          </div>
          <div>
            <label htmlFor="job-category" className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
            <select id="job-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-field">
              {categoryOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="job-location" className="mb-1 block text-xs font-semibold text-slate-700">Location</label>
            <input id="job-location" required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Location" className="input-field" />
          </div>
          <div>
            <label htmlFor="job-workmode" className="mb-1 block text-xs font-semibold text-slate-700">Work Mode</label>
            <select id="job-workmode" value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })} className="input-field">
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </div>

          {form.opportunityType === 'job' ? (
            <div>
              <label htmlFor="job-type" className="mb-1 block text-xs font-semibold text-slate-700">Employment Type</label>
              <select id="job-type" value={form.jobType} onChange={(e) => setForm({ ...form, jobType: e.target.value })} className="input-field">
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="job-duration" className="mb-1 block text-xs font-semibold text-slate-700">Duration (Months)</label>
              <input id="job-duration" type="number" min={1} max={36} value={form.durationMonths} onChange={(e) => setForm({ ...form, durationMonths: e.target.value })} className="input-field" />
            </div>
          )}

          <div>
            <label htmlFor="job-deadline" className="mb-1 block text-xs font-semibold text-slate-700">Application Deadline</label>
            <input id="job-deadline" type="date" required value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="input-field" />
          </div>

          <div>
            <label htmlFor="job-comp-min" className="mb-1 block text-xs font-semibold text-slate-700">
              Min {form.opportunityType === 'internship' ? 'Monthly Stipend (INR)' : 'Annual Salary (INR)'}
            </label>
            <input id="job-comp-min" type="number" min={0} value={form.compMin} onChange={(e) => setForm({ ...form, compMin: e.target.value })} className="input-field" />
          </div>
          <div>
            <label htmlFor="job-comp-max" className="mb-1 block text-xs font-semibold text-slate-700">
              Max {form.opportunityType === 'internship' ? 'Monthly Stipend (INR)' : 'Annual Salary (INR)'}
            </label>
            <input id="job-comp-max" type="number" min={0} value={form.compMax} onChange={(e) => setForm({ ...form, compMax: e.target.value })} className="input-field" />
          </div>
          <div>
            <label htmlFor="job-comp-display" className="mb-1 block text-xs font-semibold text-slate-700">Compensation Display Label</label>
            <input id="job-comp-display" value={form.compDisplay} onChange={(e) => setForm({ ...form, compDisplay: e.target.value })} placeholder="e.g. ₹25,000/mo or ₹6–10 LPA" className="input-field" />
          </div>
          <div>
            <label htmlFor="job-openings" className="mb-1 block text-xs font-semibold text-slate-700">Number of Openings</label>
            <input id="job-openings" type="number" min={1} max={1000} value={form.openings} onChange={(e) => setForm({ ...form, openings: e.target.value })} className="input-field" />
          </div>
          <div>
            <label htmlFor="job-min-cgpa" className="mb-1 block text-xs font-semibold text-slate-700">Minimum CGPA (0–10)</label>
            <input id="job-min-cgpa" type="number" step="0.1" min={0} max={10} value={form.minCgpa} onChange={(e) => setForm({ ...form, minCgpa: e.target.value })} className="input-field" />
          </div>
          <div>
            <label htmlFor="job-min-exp" className="mb-1 block text-xs font-semibold text-slate-700">Min Experience (Years)</label>
            <input id="job-min-exp" type="number" step="0.5" min={0} max={50} value={form.minExperienceYears} onChange={(e) => setForm({ ...form, minExperienceYears: e.target.value })} className="input-field" />
          </div>
          <div>
            <label htmlFor="job-degrees" className="mb-1 block text-xs font-semibold text-slate-700">Eligible Degrees (comma-separated)</label>
            <input id="job-degrees" value={form.degreesText} onChange={(e) => setForm({ ...form, degreesText: e.target.value })} placeholder="B.Tech, MCA, BCA" className="input-field" />
          </div>
          <div>
            <label htmlFor="job-grad-years" className="mb-1 block text-xs font-semibold text-slate-700">Eligible Graduation Years</label>
            <input id="job-grad-years" value={form.graduationYearsText} onChange={(e) => setForm({ ...form, graduationYearsText: e.target.value })} placeholder="2026, 2027" className="input-field" />
          </div>
        </div>

        <div>
          <label htmlFor="job-exp-level" className="mb-1 block text-xs font-semibold text-slate-700">Experience Level Label</label>
          <input id="job-exp-level" value={form.experienceLevel} onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })} placeholder="Fresher / 0-1 Years" className="input-field" />
        </div>

        <div>
          <label htmlFor="job-skills" className="mb-1 block text-xs font-semibold text-slate-700">Required Skills (comma-separated)</label>
          <input id="job-skills" value={form.requiredSkillsText} onChange={(e) => setForm({ ...form, requiredSkillsText: e.target.value })} placeholder="React, Node.js, JavaScript" className="input-field" />
        </div>

        <div>
          <label htmlFor="job-desc" className="mb-1 block text-xs font-semibold text-slate-700">Role Description</label>
          <textarea
            id="job-desc"
            required
            minLength={10}
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Role description, expectations, and team context..."
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="job-resp" className="mb-1 block text-xs font-semibold text-slate-700">Key Responsibilities (one per line)</label>
          <textarea
            id="job-resp"
            rows={3}
            value={form.responsibilitiesText}
            onChange={(e) => setForm({ ...form, responsibilitiesText: e.target.value })}
            placeholder="Key responsibilities (one per line)"
            className="input-field"
          />
        </div>

        <button type="submit" disabled={submitting} className="btn-primary">
          <PlusCircle className="h-4 w-4" /> {submitting ? 'Saving...' : editId ? 'Update Opening' : 'Publish Opening'}
        </button>
      </form>
    </DashboardShell>
  );
}
