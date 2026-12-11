import React, { useEffect, useState } from 'react';
import { ShieldCheck, MailCheck, Lock } from 'lucide-react';
import { apiRequest, setToken } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';

export default function StudentSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [privacy, setPrivacy] = useState(
    user?.privacy || {
      profileVisibleToRecruiters: true,
      resumeVisibleToRecruiters: true,
      emailNotifications: true,
      jobAlerts: true,
    }
  );
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [verifyToken, setVerifyToken] = useState('');

  useEffect(() => {
    if (user?.privacy) {
      setPrivacy(user.privacy);
    }
  }, [user]);

  const savePrivacy = async () => {
    try {
      await apiRequest('/auth/settings', { method: 'PATCH', body: { privacy } });
      await refreshUser();
      showToast('Privacy & notification preferences saved.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/auth/settings', { method: 'PATCH', body: passwords });
      if (res.token) setToken(res.token);
      setPasswords({ currentPassword: '', newPassword: '' });
      showToast('Password updated!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const resendVerify = async () => {
    try {
      const res = await apiRequest('/auth/resend-verification', { method: 'POST' });
      setVerifyToken(res.demoVerificationToken || '');
      showToast(
        res.demoVerificationToken
          ? 'Verification token generated!'
          : 'Verification instructions sent if email delivery is configured.',
        'info'
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const completeVerify = async () => {
    try {
      await apiRequest('/auth/verify-email', { method: 'POST', body: { token: verifyToken } });
      await refreshUser();
      showToast('Email verified successfully!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <DashboardShell role="student" title="Account, Security & Privacy Settings">
      <div className="space-y-6 max-w-3xl">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MailCheck className="h-5 w-5 text-indigo-600" />
              <h2 className="font-bold text-slate-900">Email Verification Status</h2>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${user?.isEmailVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
              {user?.isEmailVerified ? 'Verified' : 'Unverified'}
            </span>
          </div>
          {!user?.isEmailVerified && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={resendVerify} className="btn-secondary text-xs">Generate Token</button>
              <label htmlFor="verify-token-input" className="sr-only">Verification token</label>
              <input
                id="verify-token-input"
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
                placeholder="Verification token"
                className="input-field max-w-xs"
              />
              <button onClick={completeVerify} className="btn-primary text-xs">Verify Now</button>
            </div>
          )}
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <h2 className="font-bold text-slate-900">Privacy &amp; Alert Controls</h2>
          </div>
          {[
            ['profileVisibleToRecruiters', 'Allow verified recruiters to view my full student profile when I apply'],
            ['resumeVisibleToRecruiters', 'Allow recruiters of jobs I apply to to download/preview my attached resume'],
            ['jobAlerts', 'Receive alerts when new matching jobs or internships are posted'],
            ['emailNotifications', 'Enable email digest notifications'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(privacy[key])}
                onChange={(e) => setPrivacy({ ...privacy, [key]: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              {label}
            </label>
          ))}
          <button onClick={savePrivacy} className="btn-primary">Save Preferences</button>
        </div>

        <form onSubmit={changePassword} className="card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-indigo-600" />
            <h2 className="font-bold text-slate-900">Change Password</h2>
          </div>
          <div>
            <label htmlFor="current-password" className="mb-1 block text-xs font-semibold text-slate-700">Current Password</label>
            <input
              id="current-password"
              required
              type="password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              placeholder="Current Password"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="new-password" className="mb-1 block text-xs font-semibold text-slate-700">New Password (min 6 chars)</label>
            <input
              id="new-password"
              required
              minLength={6}
              type="password"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              placeholder="New Password (min 6 chars)"
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-primary">Update Password</button>
        </form>
      </div>
    </DashboardShell>
  );
}
