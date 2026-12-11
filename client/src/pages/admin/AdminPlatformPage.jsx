import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Send, Save } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { ConfirmModal, ErrorState, LoadingState, StatusBadge } from '../../components/Common.jsx';

export default function AdminPlatformPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [reports, setReports] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmBroadcast, setConfirmBroadcast] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);
  const [busy, setBusy] = useState(false);

  const [newItem, setNewItem] = useState({ kind: 'skill', name: '' });
  const [broadcast, setBroadcast] = useState({ targetRole: 'all', title: '', message: '' });

  const loadAll = () => {
    setLoading(true);
    setError('');
    Promise.all([
      apiRequest('/admin/categories-skills'),
      apiRequest('/admin/reports'),
      apiRequest('/admin/feedback'),
      apiRequest('/admin/settings'),
    ])
      .then(([catRes, repRes, fbRes, setRes]) => {
        setItems(catRes.items || []);
        setReports(repRes.reports || []);
        setFeedback(fbRes.feedback || []);
        setSettings(setRes.settings || null);
      })
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const addCatSkill = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/categories-skills', { method: 'POST', body: newItem });
      setNewItem({ ...newItem, name: '' });
      showToast('Added!');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deleteCatSkill = async () => {
    if (!confirmDeleteItem) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/categories-skills/${confirmDeleteItem._id}`, { method: 'DELETE' });
      showToast(`Deleted "${confirmDeleteItem.name}".`);
      setConfirmDeleteItem(null);
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const resolveReport = async (id, status) => {
    try {
      await apiRequest(`/admin/reports/${id}`, { method: 'PATCH', body: { status } });
      showToast(`Report marked ${status}.`);
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleFeedback = async (f) => {
    try {
      await apiRequest(`/admin/feedback/${f._id}`, { method: 'PATCH', body: { isApproved: !f.isApproved } });
      showToast(f.isApproved ? 'Feedback hidden from public.' : 'Feedback approved for public display.');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        siteName: settings.siteName,
        tagline: settings.tagline,
        supportEmail: settings.supportEmail,
        requireJobApproval: Boolean(settings.requireJobApproval),
        requireCompanyVerificationToPost: Boolean(settings.requireCompanyVerificationToPost),
        allowNewRegistrations: Boolean(settings.allowNewRegistrations),
        maintenanceMode: Boolean(settings.maintenanceMode),
        announcementBanner: settings.announcementBanner || '',
      };
      const res = await apiRequest('/admin/settings', { method: 'PUT', body: payload });
      setSettings(res.settings);
      showToast('Website settings updated!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const executeBroadcast = async () => {
    setBusy(true);
    try {
      const res = await apiRequest('/admin/notifications/broadcast', { method: 'POST', body: broadcast });
      showToast(res.message);
      setBroadcast({ targetRole: 'all', title: '', message: '' });
      setConfirmBroadcast(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell role="admin" title="Platform Management & Settings" subtitle="Manage categories, skills, reports, feedback, broadcasts, and website configuration.">
      {loading ? (
        <LoadingState label="Loading platform controls..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : (
      <div className="space-y-8">
        {/* Categories & Skills */}
        <div className="card p-6">
          <h2 className="font-bold text-slate-900">Categories &amp; Skills Taxonomy</h2>
          <form onSubmit={addCatSkill} className="mt-4 flex flex-wrap gap-2">
            <select value={newItem.kind} onChange={(e) => setNewItem({ ...newItem, kind: e.target.value })} className="input-field max-w-xs">
              <option value="skill">Skill</option>
              <option value="job_category">Job Category</option>
              <option value="internship_category">Internship Category</option>
            </select>
            <input required value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} placeholder="Name..." className="input-field max-w-xs" />
            <button type="submit" className="btn-primary"><Plus className="h-4 w-4" /> Add</button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {items.map((item) => (
              <span key={item._id} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs">
                <strong className="text-indigo-600">{item.kind === 'skill' ? 'Skill' : item.kind === 'job_category' ? 'Job' : 'Intern'}:</strong>
                {item.name}
                <button type="button" onClick={() => setConfirmDeleteItem(item)} aria-label={`Delete ${item.name}`} className="text-rose-500 hover:text-rose-700"><Trash2 className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
        </div>

        {/* Reports & Complaints */}
        <div className="card p-6">
          <h2 className="font-bold text-slate-900">Reports, Complaints &amp; Contact Inquiries</h2>
          <div className="mt-4 space-y-3">
            {reports.map((r) => (
              <div key={r._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{r.subject}</span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1 text-slate-600">{r.message}</p>
                  <p className="mt-1 text-slate-400">From: {r.reporterName} ({r.reporterEmail})</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => resolveReport(r._id, 'resolved')} className="btn-secondary py-1 text-xs text-emerald-700">Resolve</button>
                  <button onClick={() => resolveReport(r._id, 'dismissed')} className="btn-secondary py-1 text-xs">Dismiss</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Feedback */}
        <div className="card p-6">
          <h2 className="font-bold text-slate-900">Feedback &amp; Reviews Moderation</h2>
          <div className="mt-4 space-y-3">
            {feedback.map((f) => (
              <div key={f._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{f.title} ({f.rating}/5)</p>
                  <p className="text-slate-600">{f.comment} — {f.userName}</p>
                </div>
                <button onClick={() => toggleFeedback(f)} className="btn-secondary py-1 text-xs">
                  {f.isApproved ? 'Hide from Public' : 'Approve for Public'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Broadcast & Settings */}
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmBroadcast(true);
            }}
            className="card p-6 space-y-4"
          >
            <h2 className="font-bold text-slate-900">Broadcast Notification</h2>
            <div>
              <label htmlFor="bc-role" className="mb-1 block text-xs font-semibold text-slate-700">Audience</label>
              <select id="bc-role" value={broadcast.targetRole} onChange={(e) => setBroadcast({ ...broadcast, targetRole: e.target.value })} className="input-field">
                <option value="all">All Active Users</option>
                <option value="student">Students Only</option>
                <option value="recruiter">Recruiters Only</option>
              </select>
            </div>
            <div>
              <label htmlFor="bc-title" className="mb-1 block text-xs font-semibold text-slate-700">Announcement Title</label>
              <input id="bc-title" required value={broadcast.title} onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })} placeholder="Announcement Title" className="input-field" />
            </div>
            <div>
              <label htmlFor="bc-message" className="mb-1 block text-xs font-semibold text-slate-700">Notification Message</label>
              <textarea id="bc-message" required rows={3} value={broadcast.message} onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })} placeholder="Notification message..." className="input-field" />
            </div>
            <button type="submit" className="btn-primary"><Send className="h-4 w-4" /> Send Broadcast</button>
          </form>

          {settings && (
            <form onSubmit={saveSettings} className="card p-6 space-y-4">
              <h2 className="font-bold text-slate-900">Website Settings</h2>
              <div>
                <label htmlFor="set-banner" className="mb-1 block text-xs font-semibold text-slate-700">Top Announcement Banner</label>
                <input id="set-banner" value={settings.announcementBanner || ''} onChange={(e) => setSettings({ ...settings, announcementBanner: e.target.value })} placeholder="Top Announcement Banner" className="input-field" />
              </div>
              <div>
                <label htmlFor="set-email" className="mb-1 block text-xs font-semibold text-slate-700">Support Email</label>
                <input id="set-email" type="email" value={settings.supportEmail || ''} onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })} placeholder="Support Email" className="input-field" />
              </div>
              {[
                ['allowNewRegistrations', 'Allow new student/recruiter registrations'],
                ['requireJobApproval', 'Require admin approval before new jobs go live'],
                ['requireCompanyVerificationToPost', 'Require verified company badge before posting jobs'],
                ['maintenanceMode', 'Enable maintenance mode flag'],
              ].map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked={Boolean(settings[k])} onChange={(e) => setSettings({ ...settings, [k]: e.target.checked })} />
                  {label}
                </label>
              ))}
              <button type="submit" disabled={busy} className="btn-primary"><Save className="h-4 w-4" /> Save Settings</button>
            </form>
          )}
        </div>
      </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteItem)}
        onClose={() => setConfirmDeleteItem(null)}
        onConfirm={deleteCatSkill}
        title="Delete Category / Skill"
        message={`Remove "${confirmDeleteItem?.name}" from the platform taxonomy?`}
        confirmLabel="Delete"
        danger
        busy={busy}
      />

      <ConfirmModal
        open={confirmBroadcast}
        onClose={() => setConfirmBroadcast(false)}
        onConfirm={executeBroadcast}
        title="Confirm Broadcast Notification"
        message={`Send "${broadcast.title}" to ${broadcast.targetRole === 'all' ? 'all active users' : `all active ${broadcast.targetRole}s`}?`}
        confirmLabel="Send Broadcast"
        busy={busy}
      />
    </DashboardShell>
  );
}
