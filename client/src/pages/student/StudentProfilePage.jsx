import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, Save, User } from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { ErrorState, LoadingState } from '../../components/Common.jsx';

export default function StudentProfilePage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    avatarUrl: '',
    headline: '',
    bio: '',
    location: '',
    dateOfBirth: '',
    gender: '',
    experienceYears: 0,
    education: { degree: '', branch: '', college: '', university: '', cgpa: '', percentage: '', graduationYear: 2026 },
    technicalSkillsText: '',
    softSkillsText: '',
    projects: [],
    certifications: [],
    workExperience: [],
    achievementsText: '',
    socialLinks: { github: '', linkedin: '', portfolio: '' },
    preferredCategoriesText: '',
    preferredWorkModes: [],
    completionPercentage: 0,
  });

  const loadProfile = () => {
    setLoading(true);
    setLoadError('');
    apiRequest('/student/profile')
      .then(({ user, profile }) => {
        setForm({
          name: user.name || '',
          phone: user.phone || '',
          avatarUrl: user.avatarUrl || '',
          headline: profile.headline || '',
          bio: profile.bio || '',
          location: profile.location || '',
          dateOfBirth: profile.dateOfBirth || '',
          gender: profile.gender || '',
          experienceYears: profile.experienceYears ?? 0,
          education: {
            degree: profile.education?.degree || '',
            branch: profile.education?.branch || '',
            college: profile.education?.college || '',
            university: profile.education?.university || '',
            cgpa: profile.education?.cgpa ?? '',
            percentage: profile.education?.percentage ?? '',
            graduationYear: profile.education?.graduationYear ?? 2026,
          },
          technicalSkillsText: (profile.technicalSkills || []).join(', '),
          softSkillsText: (profile.softSkills || []).join(', '),
          projects: (profile.projects || []).map((p, i) => ({
            ...p,
            _uiKey: p._id || `proj-${i}`,
            techStackText: (p.techStack || []).join(', '),
          })),
          certifications: (profile.certifications || []).map((c, i) => ({
            ...c,
            _uiKey: c._id || `cert-${i}`,
          })),
          workExperience: (profile.workExperience || []).map((w, i) => ({
            ...w,
            _uiKey: w._id || `exp-${i}`,
          })),
          achievementsText: (profile.achievements || []).join('\n'),
          socialLinks: {
            github: profile.socialLinks?.github || '',
            linkedin: profile.socialLinks?.linkedin || '',
            portfolio: profile.socialLinks?.portfolio || '',
          },
          preferredCategoriesText: (profile.preferredCategories || []).join(', '),
          preferredWorkModes: profile.preferredWorkModes || [],
          completionPercentage: profile.completionPercentage || 0,
        });
      })
      .catch((err) => {
        setLoadError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const res = await apiRequest('/student/avatar', { method: 'POST', body: fd, isFormData: true });
      setForm((prev) => ({ ...prev, avatarUrl: res.avatarUrl }));
      await refreshUser();
      showToast('Profile picture updated!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const togglePreferredMode = (mode) => {
    setForm((prev) => ({
      ...prev,
      preferredWorkModes: prev.preferredWorkModes.includes(mode)
        ? prev.preferredWorkModes.filter((m) => m !== mode)
        : [...prev.preferredWorkModes, mode],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        phone: form.phone,
        headline: form.headline,
        bio: form.bio,
        location: form.location,
        dateOfBirth: form.dateOfBirth,
        gender: form.gender,
        experienceYears: Number(form.experienceYears) || 0,
        education: {
          degree: form.education.degree,
          branch: form.education.branch,
          college: form.education.college,
          university: form.education.university,
          cgpa: form.education.cgpa === '' ? '' : Number(form.education.cgpa),
          percentage: form.education.percentage === '' ? '' : Number(form.education.percentage),
          graduationYear: form.education.graduationYear ? Number(form.education.graduationYear) : undefined,
        },
        technicalSkills: form.technicalSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
        softSkills: form.softSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
        projects: form.projects
          .filter((p) => p.title?.trim())
          .map((p) => ({
            title: p.title.trim(),
            description: p.description || '',
            techStack: String(p.techStackText ?? (p.techStack || []).join(', '))
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            link: p.link || '',
          })),
        certifications: form.certifications
          .filter((c) => c.name?.trim())
          .map((c) => ({
            name: c.name.trim(),
            issuer: c.issuer || '',
            year: c.year || '',
            credentialUrl: c.credentialUrl || '',
          })),
        workExperience: form.workExperience
          .filter((w) => w.role?.trim() && w.company?.trim())
          .map((w) => ({
            role: w.role.trim(),
            company: w.company.trim(),
            duration: w.duration || '',
            description: w.description || '',
          })),
        achievements: form.achievementsText.split('\n').map((s) => s.trim()).filter(Boolean),
        socialLinks: form.socialLinks,
        preferredCategories: form.preferredCategoriesText.split(',').map((s) => s.trim()).filter(Boolean),
        preferredWorkModes: form.preferredWorkModes,
      };
      const res = await apiRequest('/student/profile', { method: 'PUT', body: payload });
      setForm((prev) => ({ ...prev, completionPercentage: res.profile.completionPercentage }));
      await refreshUser();
      showToast(`Profile saved! Completion: ${res.profile.completionPercentage}%`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <DashboardShell role="student" title="Student Profile">
        <LoadingState label="Loading your student profile..." />
      </DashboardShell>
    );
  }

  if (loadError) {
    return (
      <DashboardShell role="student" title="Student Profile">
        <ErrorState message={loadError} onRetry={loadProfile} />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      role="student"
      title="Student Profile"
      subtitle={`Profile Completion: ${form.completionPercentage}%`}
    >
      <form onSubmit={handleSave} className="space-y-6">
        {/* Personal & Avatar */}
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900">Personal &amp; Contact Information</h2>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-indigo-50 text-indigo-600">
              {form.avatarUrl ? (
                <img src={resolveAssetUrl(form.avatarUrl)} alt="Student avatar" className="h-16 w-16 object-cover" />
              ) : (
                <User className="h-7 w-7" />
              )}
            </div>
            <label htmlFor="student-avatar-upload" className="btn-secondary cursor-pointer">
              <Upload className="h-4 w-4" /> Upload Photo
              <input id="student-avatar-upload" type="file" accept=".png,.jpg,.jpeg,.webp" onChange={handleAvatarUpload} className="hidden" />
            </label>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-name" className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
              <input id="prof-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full Name" className="input-field" required />
            </div>
            <div>
              <label htmlFor="prof-phone" className="mb-1 block text-xs font-semibold text-slate-700">Phone Number</label>
              <input id="prof-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone Number" className="input-field" />
            </div>
            <div>
              <label htmlFor="prof-location" className="mb-1 block text-xs font-semibold text-slate-700">City / Location</label>
              <input id="prof-location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City / Location" className="input-field" />
            </div>
            <div>
              <label htmlFor="prof-headline" className="mb-1 block text-xs font-semibold text-slate-700">Profile Headline</label>
              <input id="prof-headline" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} placeholder="e.g. Final-Year CS | React & Node.js" className="input-field" />
            </div>
            <div>
              <label htmlFor="prof-dob" className="mb-1 block text-xs font-semibold text-slate-700">Date of Birth</label>
              <input id="prof-dob" type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="input-field" />
            </div>
            <div>
              <label htmlFor="prof-gender" className="mb-1 block text-xs font-semibold text-slate-700">Gender (Optional)</label>
              <select id="prof-gender" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="input-field">
                <option value="">Prefer not to specify</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label htmlFor="prof-exp-years" className="mb-1 block text-xs font-semibold text-slate-700">Experience (Years)</label>
              <input id="prof-exp-years" type="number" min={0} max={50} step="0.5" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="mt-4">
            <label htmlFor="prof-bio" className="mb-1 block text-xs font-semibold text-slate-700">Career Summary / Bio</label>
            <textarea
              id="prof-bio"
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Short career summary / bio..."
              className="input-field"
            />
          </div>
        </div>

        {/* Education */}
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900">Education &amp; Academic Performance</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="edu-degree" className="mb-1 block text-xs font-semibold text-slate-700">Degree</label>
              <input id="edu-degree" value={form.education.degree} onChange={(e) => setForm({ ...form, education: { ...form.education, degree: e.target.value } })} placeholder="e.g. B.Tech" className="input-field" />
            </div>
            <div>
              <label htmlFor="edu-branch" className="mb-1 block text-xs font-semibold text-slate-700">Branch / Major</label>
              <input id="edu-branch" value={form.education.branch} onChange={(e) => setForm({ ...form, education: { ...form.education, branch: e.target.value } })} placeholder="Branch / Major" className="input-field" />
            </div>
            <div>
              <label htmlFor="edu-college" className="mb-1 block text-xs font-semibold text-slate-700">College Name</label>
              <input id="edu-college" value={form.education.college} onChange={(e) => setForm({ ...form, education: { ...form.education, college: e.target.value } })} placeholder="College Name" className="input-field" />
            </div>
            <div>
              <label htmlFor="edu-university" className="mb-1 block text-xs font-semibold text-slate-700">University</label>
              <input id="edu-university" value={form.education.university} onChange={(e) => setForm({ ...form, education: { ...form.education, university: e.target.value } })} placeholder="University" className="input-field" />
            </div>
            <div>
              <label htmlFor="edu-cgpa" className="mb-1 block text-xs font-semibold text-slate-700">CGPA (0–10)</label>
              <input id="edu-cgpa" type="number" step="0.01" min={0} max={10} value={form.education.cgpa} onChange={(e) => setForm({ ...form, education: { ...form.education, cgpa: e.target.value } })} placeholder="e.g. 8.7" className="input-field" />
            </div>
            <div>
              <label htmlFor="edu-percentage" className="mb-1 block text-xs font-semibold text-slate-700">Percentage (0–100%)</label>
              <input id="edu-percentage" type="number" step="0.1" min={0} max={100} value={form.education.percentage} onChange={(e) => setForm({ ...form, education: { ...form.education, percentage: e.target.value } })} placeholder="e.g. 86.5" className="input-field" />
            </div>
            <div>
              <label htmlFor="edu-grad-year" className="mb-1 block text-xs font-semibold text-slate-700">Graduation Year</label>
              <input id="edu-grad-year" type="number" min={1990} max={2035} value={form.education.graduationYear} onChange={(e) => setForm({ ...form, education: { ...form.education, graduationYear: e.target.value } })} placeholder="Graduation Year" className="input-field" />
            </div>
          </div>
        </div>

        {/* Skills, Links & Preferences */}
        <div className="card p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Skills, Links &amp; Job Preferences</h2>
          <div>
            <label htmlFor="prof-tech-skills" className="mb-1 block text-xs font-semibold text-slate-700">Technical Skills (comma-separated)</label>
            <input id="prof-tech-skills" value={form.technicalSkillsText} onChange={(e) => setForm({ ...form, technicalSkillsText: e.target.value })} placeholder="React, Node.js, MongoDB, Python, SQL" className="input-field" />
          </div>
          <div>
            <label htmlFor="prof-soft-skills" className="mb-1 block text-xs font-semibold text-slate-700">Soft Skills (comma-separated)</label>
            <input id="prof-soft-skills" value={form.softSkillsText} onChange={(e) => setForm({ ...form, softSkillsText: e.target.value })} placeholder="Communication, Teamwork, Leadership" className="input-field" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="link-github" className="mb-1 block text-xs font-semibold text-slate-700">GitHub URL</label>
              <input id="link-github" type="url" value={form.socialLinks.github} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, github: e.target.value } })} placeholder="https://github.com/username" className="input-field" />
            </div>
            <div>
              <label htmlFor="link-linkedin" className="mb-1 block text-xs font-semibold text-slate-700">LinkedIn URL</label>
              <input id="link-linkedin" type="url" value={form.socialLinks.linkedin} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, linkedin: e.target.value } })} placeholder="https://linkedin.com/in/username" className="input-field" />
            </div>
            <div>
              <label htmlFor="link-portfolio" className="mb-1 block text-xs font-semibold text-slate-700">Portfolio Website</label>
              <input id="link-portfolio" type="url" value={form.socialLinks.portfolio} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, portfolio: e.target.value } })} placeholder="https://portfolio.dev" className="input-field" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-categories" className="mb-1 block text-xs font-semibold text-slate-700">Preferred Categories (comma-separated)</label>
              <input id="pref-categories" value={form.preferredCategoriesText} onChange={(e) => setForm({ ...form, preferredCategoriesText: e.target.value })} placeholder="Software Engineering, Frontend Development" className="input-field" />
            </div>
            <div>
              <span className="mb-1 block text-xs font-semibold text-slate-700">Preferred Work Modes</span>
              <div className="flex flex-wrap gap-3 pt-1.5">
                {['Remote', 'Hybrid', 'On-site'].map((mode) => (
                  <label key={mode} className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.preferredWorkModes.includes(mode)}
                      onChange={() => togglePreferredMode(mode)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    {mode}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Projects */}
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Projects</h2>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  projects: [
                    ...form.projects,
                    { _uiKey: `proj-${Date.now()}`, title: '', description: '', techStackText: '', link: '' },
                  ],
                })
              }
              className="btn-secondary py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add Project
            </button>
          </div>
          <div className="mt-4 space-y-4">
            {form.projects.map((proj, idx) => (
              <div key={proj._uiKey || idx} className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    aria-label="Project title"
                    value={proj.title}
                    onChange={(e) => {
                      const next = [...form.projects];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setForm({ ...form, projects: next });
                    }}
                    placeholder="Project Title"
                    className="input-field"
                  />
                  <button
                    type="button"
                    aria-label={`Remove project ${proj.title || idx + 1}`}
                    onClick={() => setForm({ ...form, projects: form.projects.filter((_, i) => i !== idx) })}
                    className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <textarea
                  aria-label="Project description"
                  rows={2}
                  value={proj.description}
                  onChange={(e) => {
                    const next = [...form.projects];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setForm({ ...form, projects: next });
                  }}
                  placeholder="Project impact & architecture..."
                  className="input-field"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    aria-label="Project tech stack"
                    value={proj.techStackText ?? ''}
                    onChange={(e) => {
                      const next = [...form.projects];
                      next[idx] = { ...next[idx], techStackText: e.target.value };
                      setForm({ ...form, projects: next });
                    }}
                    placeholder="Tech stack (comma-separated, e.g. React, Node.js)"
                    className="input-field"
                  />
                  <input
                    aria-label="Project link"
                    type="url"
                    value={proj.link || ''}
                    onChange={(e) => {
                      const next = [...form.projects];
                      next[idx] = { ...next[idx], link: e.target.value };
                      setForm({ ...form, projects: next });
                    }}
                    placeholder="https://github.com/..."
                    className="input-field"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Work Experience & Certifications & Achievements */}
        <div className="card p-6 space-y-6">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Work &amp; Internship Experience</h2>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    workExperience: [
                      ...form.workExperience,
                      { _uiKey: `exp-${Date.now()}`, role: '', company: '', duration: '', description: '' },
                    ],
                  })
                }
                className="btn-secondary py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Add Experience
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {form.workExperience.map((exp, idx) => (
                <div key={exp._uiKey || idx} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input aria-label="Experience role" value={exp.role} onChange={(e) => { const n = [...form.workExperience]; n[idx] = { ...n[idx], role: e.target.value }; setForm({ ...form, workExperience: n }); }} placeholder="Role" className="input-field" />
                    <input aria-label="Experience company" value={exp.company} onChange={(e) => { const n = [...form.workExperience]; n[idx] = { ...n[idx], company: e.target.value }; setForm({ ...form, workExperience: n }); }} placeholder="Company" className="input-field" />
                    <div className="flex gap-2">
                      <input aria-label="Experience duration" value={exp.duration} onChange={(e) => { const n = [...form.workExperience]; n[idx] = { ...n[idx], duration: e.target.value }; setForm({ ...form, workExperience: n }); }} placeholder="Duration" className="input-field" />
                      <button type="button" aria-label="Remove experience" onClick={() => setForm({ ...form, workExperience: form.workExperience.filter((_, i) => i !== idx) })} className="p-2 text-rose-500">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    aria-label="Experience description"
                    rows={2}
                    value={exp.description || ''}
                    onChange={(e) => { const n = [...form.workExperience]; n[idx] = { ...n[idx], description: e.target.value }; setForm({ ...form, workExperience: n }); }}
                    placeholder="Key responsibilities and outcomes..."
                    className="input-field"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Certifications</h2>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    certifications: [
                      ...form.certifications,
                      { _uiKey: `cert-${Date.now()}`, name: '', issuer: '', year: '', credentialUrl: '' },
                    ],
                  })
                }
                className="btn-secondary py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Add Certification
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {form.certifications.map((cert, idx) => (
                <div key={cert._uiKey || idx} className="grid gap-3 sm:grid-cols-4">
                  <input aria-label="Certification name" value={cert.name} onChange={(e) => { const n = [...form.certifications]; n[idx] = { ...n[idx], name: e.target.value }; setForm({ ...form, certifications: n }); }} placeholder="Certification Name" className="input-field" />
                  <input aria-label="Certification issuer" value={cert.issuer} onChange={(e) => { const n = [...form.certifications]; n[idx] = { ...n[idx], issuer: e.target.value }; setForm({ ...form, certifications: n }); }} placeholder="Issuer" className="input-field" />
                  <input aria-label="Certification year" value={cert.year} onChange={(e) => { const n = [...form.certifications]; n[idx] = { ...n[idx], year: e.target.value }; setForm({ ...form, certifications: n }); }} placeholder="Year" className="input-field" />
                  <div className="flex gap-2">
                    <input aria-label="Credential URL" type="url" value={cert.credentialUrl || ''} onChange={(e) => { const n = [...form.certifications]; n[idx] = { ...n[idx], credentialUrl: e.target.value }; setForm({ ...form, certifications: n }); }} placeholder="https://credential..." className="input-field" />
                    <button type="button" aria-label="Remove certification" onClick={() => setForm({ ...form, certifications: form.certifications.filter((_, i) => i !== idx) })} className="p-2 text-rose-500">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="prof-achievements" className="mb-1 block text-xs font-semibold text-slate-700">Achievements (one per line)</label>
            <textarea
              id="prof-achievements"
              rows={3}
              value={form.achievementsText}
              onChange={(e) => setForm({ ...form, achievementsText: e.target.value })}
              placeholder="Winner, Hackathon 2025&#10;Dean's Merit List"
              className="input-field"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary px-6 py-3">
            <Save className="h-4 w-4" /> {saving ? 'Saving Profile...' : 'Save Student Profile'}
          </button>
        </div>
      </form>
    </DashboardShell>
  );
}
