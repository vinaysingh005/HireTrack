import React, { useState } from 'react';
import { Mail, HelpCircle, Shield, FileText, Sparkles, Users, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="card p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
          <Sparkles className="h-3.5 w-3.5" /> About HireTrack
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900">Bridging Campus Talent &amp; Modern Hiring Teams</h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          HireTrack is a Smart Internship &amp; Job Recruitment Portal built for students, recruiters, and placement administrators. Instead of black-box portals, HireTrack pairs transparent stage tracking with ethical AI assistance.
        </p>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Users,
              title: 'For Students',
              desc: 'Build a complete academic & project profile, manage multiple tailored resumes, check AI skill match & gaps, and track interviews.',
            },
            {
              icon: CheckCircle2,
              title: 'For Recruiters',
              desc: 'Verify your company, post internships or full-time openings, inspect AI-assisted skill match scores, schedule interviews, and make final decisions.',
            },
            {
              icon: Shield,
              title: 'For Administrators',
              desc: 'Verify companies, moderate job listings, block bad actors, track audit logs, and export platform-wide analytics.',
            },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <item.icon className="h-6 w-6 text-indigo-600" />
              <h3 className="mt-3 font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiRequest('/public/contact', { method: 'POST', body: form });
      showToast(res.message);
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="card p-8">
        <div className="flex items-center gap-2.5">
          <Mail className="h-6 w-6 text-indigo-600" />
          <h1 className="text-2xl font-extrabold text-slate-900">Contact Us &amp; Support</h1>
        </div>
        <p className="mt-2 text-sm text-slate-500">Have a question about company verification, student accounts, or partnerships? Send us a message.</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-name" className="label">Your Name</label>
              <input
                id="contact-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your Name"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="label">Email Address</label>
              <input
                id="contact-email"
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Email Address"
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label htmlFor="contact-subject" className="label">Subject</label>
            <input
              id="contact-subject"
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Subject"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="contact-message" className="label">Message</label>
            <textarea
              id="contact-message"
              required
              rows={5}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="How can we help?"
              className="input-field"
            />
          </div>
          <button type="submit" disabled={sending} className="btn-primary">
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}

const FAQS = [
  {
    q: 'Does HireTrack AI automatically reject candidates?',
    a: 'No. HireTrack strictly prohibits automated rejections. AI is used only to extract skills, show advisory match percentages, highlight skill gaps, and help students prepare for interviews. Every final hiring decision is made by a human recruiter.',
  },
  {
    q: 'Can students upload multiple resumes?',
    a: 'Yes! Students can upload multiple tailored resumes (e.g., Frontend vs. Data Science), preview them, set a default resume, and choose which one to attach per application.',
  },
  {
    q: 'How does company verification work?',
    a: 'When a recruiter registers, their company starts in Pending Verification status. Platform administrators review company details and mark verified companies with a trust badge.',
  },
  {
    q: 'How is my resume kept private and secure?',
    a: 'Resumes are never exposed publicly. Only the owning student, administrators, and recruiters of jobs the student applied to (when resume visibility is enabled in Privacy Settings) can access the file.',
  },
];

export function HelpFaqPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex items-center gap-2.5">
        <HelpCircle className="h-7 w-7 text-indigo-600" />
        <h1 className="text-3xl font-extrabold text-slate-900">Help &amp; Frequently Asked Questions</h1>
      </div>
      <div className="mt-6 space-y-4">
        {FAQS.map((f) => (
          <div key={f.q} className="card p-5">
            <h3 className="text-base font-bold text-slate-900">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LegalPage({ type = 'terms' }) {
  const isTerms = type === 'terms';
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="card p-8">
        <div className="flex items-center gap-2 text-indigo-600">
          {isTerms ? <FileText className="h-6 w-6" /> : <Shield className="h-6 w-6" />}
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isTerms ? 'Terms & Conditions' : 'Privacy Policy'}
          </h1>
        </div>
        <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-600">
          {isTerms ? (
            <>
              <p>Welcome to HireTrack. By creating a Student or Recruiter account, you agree to provide accurate academic, professional, and company information.</p>
              <p>Recruiters must only post genuine internship and job opportunities with accurate compensation and deadlines. Fraudulent or misleading postings are subject to immediate removal and account suspension.</p>
              <p>AI features (resume scoring, skill matching, and career suggestions) are advisory tools and do not constitute automated employment decisions.</p>
            </>
          ) : (
            <>
              <p>HireTrack protects your personal data with bcrypt password hashing, JWT session authentication, role-based access control, and authorized file serving.</p>
              <p>Students control profile and resume visibility from Account &amp; Privacy settings at any time.</p>
              <p>Critical administrative and security events are logged in platform audit logs to protect community integrity.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
