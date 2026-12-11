import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Briefcase, KeyRound, MailCheck, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function isDemoLoginEnabled(envObj = import.meta.env) {
  return Boolean(envObj?.DEV || envObj?.VITE_ENABLE_DEMO_LOGIN === 'true');
}

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const showDemoAccounts = isDemoLoginEnabled();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name}!`);
      navigate(`/${user.role}/dashboard`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setLoading(true);
    try {
      const user = await login(demoEmail, 'Password123!');
      showToast(`Signed in as ${user.role}`);
      navigate(`/${user.role}/dashboard`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card p-7">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white">
            <Briefcase className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-slate-900">Sign in to HireTrack</h1>
          <p className="mt-1 text-xs text-slate-500">Access your Student, Recruiter, or Admin portal</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
            <input
              id="login-email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
            <input
              id="login-password"
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>
          <div className="flex items-center justify-between text-xs">
            <Link to="/forgot-password" className="font-semibold text-indigo-600 hover:underline">
              Forgot password?
            </Link>
            <Link to="/register" className="font-semibold text-slate-600 hover:text-indigo-600">
              Create account
            </Link>
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {showDemoAccounts && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="mb-2.5 text-center text-xs font-bold uppercase tracking-wider text-slate-500">
              1-Click Demo Accounts
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => quickLogin('student@hiretrack.io')} className="btn-secondary px-2 py-2 text-xs">
                Student
              </button>
              <button type="button" onClick={() => quickLogin('recruiter@novatech.io')} className="btn-secondary px-2 py-2 text-xs">
                Recruiter
              </button>
              <button type="button" onClick={() => quickLogin('admin@hiretrack.io')} className="btn-secondary px-2 py-2 text-xs">
                Admin
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    role: 'student',
    name: '',
    email: '',
    phone: '',
    companyName: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await register(form);
      showToast(
        res.demoVerificationToken
          ? `Account created! Demo verification token: ${res.demoVerificationToken}`
          : 'Account created! Check your email for verification instructions.',
        'info'
      );
      navigate(`/${res.user.role}/dashboard`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card p-7">
        <h1 className="text-2xl font-extrabold text-slate-900">Create HireTrack Account</h1>
        <p className="mt-1 text-xs text-slate-500">Choose Student or Recruiter to get started</p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          {['student', 'recruiter'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setForm({ ...form, role: r })}
              className={`rounded-lg py-2 text-xs font-bold capitalize transition ${
                form.role === r ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="register-name" className="label">Full Name</label>
            <input
              id="register-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Full Name"
              className="input-field"
            />
          </div>
          {form.role === 'recruiter' && (
            <div>
              <label htmlFor="register-company" className="label">Company Name</label>
              <input
                id="register-company"
                required
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="Company Name"
                className="input-field"
              />
            </div>
          )}
          <div>
            <label htmlFor="register-email" className="label">Email Address</label>
            <input
              id="register-email"
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Email Address"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="register-phone" className="label">Phone Number (optional)</label>
            <input
              id="register-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="Phone Number (optional)"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="register-password" className="label">Password</label>
            <input
              id="register-password"
              required
              minLength={6}
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Password (min 6 chars)"
              className="input-field"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Creating Account...' : `Register as ${form.role}`}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          Already have an account? <Link to="/login" className="font-semibold text-indigo-600">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotResetPasswordPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [demoToken, setDemoToken] = useState('');

  const requestReset = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/auth/forgot-password', { method: 'POST', body: { email } });
      showToast(res.message, 'info');
      if (res.demoResetToken) {
        setDemoToken(res.demoResetToken);
        setToken(res.demoResetToken);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/auth/reset-password', { method: 'POST', body: { token, newPassword } });
      showToast(res.message);
      navigate('/login');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 space-y-6">
      <div className="card p-6">
        <div className="flex items-center gap-2 text-indigo-600">
          <KeyRound className="h-5 w-5" />
          <h1 className="text-lg font-extrabold text-slate-900">Forgot Password</h1>
        </div>
        <form onSubmit={requestReset} className="mt-4 space-y-3">
          <div>
            <label htmlFor="forgot-email" className="label">Registered Email</label>
            <input
              id="forgot-email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your registered email"
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-primary w-full">Request Password Reset</button>
        </form>
        {demoToken && (
          <div className="mt-3 rounded-xl bg-indigo-50 p-3 text-xs text-indigo-800">
            Demo Reset Token: <code className="font-bold">{demoToken}</code>
          </div>
        )}
      </div>

      <div className="card p-6">
        <div className="flex items-center gap-2 text-emerald-600">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="text-lg font-extrabold text-slate-900">Reset Password</h2>
        </div>
        <form onSubmit={resetPassword} className="mt-4 space-y-3">
          <div>
            <label htmlFor="reset-token" className="label">Reset Token</label>
            <input
              id="reset-token"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste reset token"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="reset-new-password" className="label">New Password</label>
            <input
              id="reset-new-password"
              required
              minLength={6}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-primary w-full">Update Password</button>
        </form>
      </div>
    </div>
  );
}

export function VerifyEmailPage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [token, setToken] = useState('');

  const handleVerify = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/auth/verify-email', { method: 'POST', body: { token } });
      showToast(res.message);
      await refreshUser();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card p-6">
        <div className="flex items-center gap-2 text-indigo-600">
          <MailCheck className="h-5 w-5" />
          <h1 className="text-xl font-extrabold text-slate-900">Verify Email Address</h1>
        </div>
        <form onSubmit={handleVerify} className="mt-4 space-y-3">
          <div>
            <label htmlFor="verify-email-token" className="label">Verification Token</label>
            <input
              id="verify-email-token"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste verification token"
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-primary w-full">Verify Email</button>
        </form>
      </div>
    </div>
  );
}
