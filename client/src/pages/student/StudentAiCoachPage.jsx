import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, FileSearch, Target, MessageCircle, HelpCircle, Send, CheckCircle2, AlertTriangle, Briefcase } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { AiMatchBadge } from '../../components/Common.jsx';

export default function StudentAiCoachPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('analyzer');

  // Resume Analyzer
  const [resumeText, setResumeText] = useState('');
  const [analysis, setAnalysis] = useState(null);

  // Skill Gap
  const [gapData, setGapData] = useState(null);

  // Recommendations
  const [recommendations, setRecommendations] = useState(null);

  // Interview Prep
  const [prepRole, setPrepRole] = useState('Full-Stack MERN Engineer');
  const [prepSkills, setPrepSkills] = useState('React, Node.js, MongoDB, Express');
  const [prepQuestions, setPrepQuestions] = useState(null);

  // Career Assistant Chat
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState([
    {
      sender: 'assistant',
      text: 'Hi! I am your HireTrack AI Career Assistant. Ask me about resume tips, skill gaps, interview preparation, or your best matching roles.',
    },
  ]);

  useEffect(() => {
    apiRequest('/ai/analyze-resume', { method: 'POST', body: {} })
      .then((d) => setAnalysis(d.analysis))
      .catch(() => {});
    apiRequest('/ai/skill-gap')
      .then(setGapData)
      .catch(() => {});
    apiRequest('/ai/recommendations')
      .then(setRecommendations)
      .catch(() => {});
  }, []);

  const runResumeAnalysis = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/ai/analyze-resume', { method: 'POST', body: { resumeText } });
      setAnalysis(res.analysis);
      showToast('Resume analyzed!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const runInterviewGen = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/ai/interview-questions', {
        method: 'POST',
        body: {
          jobTitle: prepRole,
          requiredSkills: prepSkills.split(',').map((s) => s.trim()).filter(Boolean),
        },
      });
      setPrepQuestions(res.prep);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const sendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput.trim();
    setChatLog((prev) => [...prev, { sender: 'user', text: msg }]);
    setChatInput('');
    try {
      const res = await apiRequest('/ai/career-assistant', { method: 'POST', body: { message: msg } });
      setChatLog((prev) => [...prev, { sender: 'assistant', text: res.reply, recommendations: res.recommendedJobs }]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <DashboardShell
      role="student"
      title="Smart AI Career Coach"
      subtitle="Advisory resume scoring, skill extraction, skill gap detection, interview prep & career guidance. (AI never auto-rejects candidates.)"
    >
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { id: 'analyzer', label: 'AI Resume Analyzer', icon: FileSearch },
          { id: 'recommendations', label: 'Recommended Roles', icon: Briefcase },
          { id: 'gap', label: 'Skill Gap Detection', icon: Target },
          { id: 'interview', label: 'Interview Question Generator', icon: HelpCircle },
          { id: 'assistant', label: 'Career Guidance Assistant', icon: MessageCircle },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === t.id ? 'bg-indigo-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'analyzer' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={runResumeAnalysis} className="card p-6 space-y-4">
            <h2 className="font-bold text-slate-900">Analyze Resume Text or Current Profile</h2>
            <p className="text-xs text-slate-500">
              Paste your resume text below (or leave blank to analyze your uploaded default resume &amp; HireTrack profile).
            </p>
            <textarea
              rows={8}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste resume content here to extract skills and get ATS improvement suggestions..."
              className="input-field"
            />
            <button type="submit" className="btn-primary">
              <Sparkles className="h-4 w-4" /> Analyze Resume
            </button>
          </form>

          {analysis && (
            <div className="card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">ATS &amp; Quality Score</p>
                  <p className="text-3xl font-extrabold text-indigo-600">{analysis.score} / 100</p>
                  <p className="text-xs font-semibold text-slate-700">{analysis.grade} • ATS Readiness: {analysis.atsReadiness}</p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-slate-500">Extracted Skills ({analysis.extractedSkills.length})</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {analysis.extractedSkills.map((s) => (
                    <span key={s} className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-emerald-600">Strengths</h3>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                  {analysis.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> {s}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-amber-600">Improvement Suggestions</h3>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                  {analysis.suggestions.map((s, i) => (
                    <li key={i} className="flex items-start gap-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" /> {s}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'recommendations' && recommendations && (
        <div className="space-y-6">
          <p className="text-xs text-slate-500">{recommendations.note}</p>
          <div className="grid gap-6 lg:grid-cols-2">
            {[
              { title: 'Recommended Jobs', items: recommendations.recommendedJobs || [] },
              { title: 'Recommended Internships', items: recommendations.recommendedInternships || [] },
            ].map((group) => (
              <div key={group.title} className="card p-6 space-y-3">
                <h2 className="font-bold text-slate-900">{group.title}</h2>
                {group.items.length === 0 ? (
                  <p className="text-xs text-slate-500">No active openings found in this category.</p>
                ) : (
                  group.items.map(({ job, aiMatch }) => (
                    <Link
                      key={job._id}
                      to={`/jobs/${job._id}`}
                      className="block rounded-xl border border-slate-200 p-3.5 transition hover:border-indigo-300"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{job.title}</p>
                          <p className="text-xs text-slate-500">{job.company?.name} • {job.location}</p>
                        </div>
                        <AiMatchBadge score={aiMatch.score} />
                      </div>
                      {aiMatch.missingSkills?.length > 0 && (
                        <p className="mt-2 text-[11px] text-amber-700">
                          Missing skills: {aiMatch.missingSkills.join(', ')}
                        </p>
                      )}
                    </Link>
                  ))
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'gap' && gapData && (
        <div className="card p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Market Skill Gap Analysis</h2>
            <p className="text-xs text-slate-500">
              Analyzed across {gapData.gap.totalJobsAnalyzed} active jobs &amp; internships on HireTrack.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-emerald-700">Your In-Demand Skills</h3>
              <div className="mt-3 space-y-2">
                {gapData.gap.matchedTopSkills.map((s) => (
                  <div key={s.skill} className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3.5 py-2 text-xs">
                    <span className="font-bold text-emerald-900">{s.skill}</span>
                    <span className="text-emerald-700">Required in {s.demandCount} openings</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-700">Missing High-Demand Skills</h3>
              <div className="mt-3 space-y-2">
                {gapData.gap.missingTopSkills.map((s) => (
                  <div key={s.skill} className="flex items-center justify-between rounded-xl bg-amber-50/70 px-3.5 py-2 text-xs">
                    <span className="font-bold text-amber-900">{s.skill}</span>
                    <span className="text-amber-700">Required in {s.demandCount} openings</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {gapData.gap.learningPlan?.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recommended Upskilling Roadmap</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {gapData.gap.learningPlan.map((item) => (
                  <div key={item.skill} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700">{item.priority} Priority</span>
                    <p className="mt-1.5 font-bold text-slate-900">{item.skill}</p>
                    <p className="mt-1 text-slate-600">{item.actionTip}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'interview' && (
        <div className="space-y-6">
          <form onSubmit={runInterviewGen} className="card p-6 grid gap-3 sm:grid-cols-3">
            <input value={prepRole} onChange={(e) => setPrepRole(e.target.value)} placeholder="Target Role" className="input-field" />
            <input value={prepSkills} onChange={(e) => setPrepSkills(e.target.value)} placeholder="Skills (comma-separated)" className="input-field" />
            <button type="submit" className="btn-primary">Generate Interview Questions</button>
          </form>

          {prepQuestions && (
            <div className="card p-6 space-y-5">
              <h2 className="text-lg font-bold text-slate-900">Interview Prep for {prepQuestions.role}</h2>
              <div className="space-y-3">
                {[...prepQuestions.technicalQuestions, ...prepQuestions.behavioralQuestions].map((q) => (
                  <div key={q.id} className="rounded-xl border border-slate-200 p-4">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                      {q.category} • {q.skill}
                    </span>
                    <p className="mt-2 text-sm font-bold text-slate-900">{q.question}</p>
                    <p className="mt-1 text-xs text-slate-600">Tip: {q.hint}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'assistant' && (
        <div className="card flex h-[520px] flex-col p-5">
          <div className="flex-1 space-y-3 overflow-y-auto pr-2">
            {chatLog.map((m, idx) => (
              <div key={idx} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-xl whitespace-pre-line rounded-2xl px-4 py-3 text-sm ${
                    m.sender === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={sendChat} className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder='Ask e.g. "Check my skill gaps" or "Give me resume tips"...'
              className="input-field"
            />
            <button type="submit" className="btn-primary">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
