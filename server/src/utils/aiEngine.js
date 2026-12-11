import fs from 'fs/promises';

export const KNOWN_TECH_SKILLS = [
  'JavaScript', 'TypeScript', 'React', 'Next.js', 'Node.js', 'Express', 'MongoDB',
  'PostgreSQL', 'MySQL', 'SQL', 'NoSQL', 'Python', 'Django', 'Flask', 'FastAPI',
  'Java', 'Spring Boot', 'C++', 'C#', 'Go', 'Rust', 'HTML', 'CSS', 'Tailwind CSS',
  'Bootstrap', 'Redux', 'GraphQL', 'REST API', 'Docker', 'Kubernetes', 'AWS',
  'Azure', 'GCP', 'Git', 'GitHub', 'CI/CD', 'Linux', 'Redis', 'Firebase',
  'Supabase', 'React Native', 'Flutter', 'Swift', 'Kotlin', 'Machine Learning',
  'Deep Learning', 'NLP', 'TensorFlow', 'PyTorch', 'Scikit-learn', 'Pandas',
  'NumPy', 'Data Analysis', 'Power BI', 'Tableau', 'Excel', 'Figma', 'UI/UX',
  'Wireframing', 'Prototyping', 'Testing', 'Jest', 'Playwright', 'Selenium',
  'Cybersecurity', 'Microservices', 'Agile', 'Scrum',
];

export const KNOWN_SOFT_SKILLS = [
  'Communication', 'Teamwork', 'Leadership', 'Problem Solving', 'Critical Thinking',
  'Time Management', 'Adaptability', 'Presentation', 'Collaboration', 'Mentoring',
];

const SKILL_ALIASES = {
  js: 'JavaScript',
  ts: 'TypeScript',
  reactjs: 'React',
  'react.js': 'React',
  nodejs: 'Node.js',
  'node js': 'Node.js',
  expressjs: 'Express',
  'express.js': 'Express',
  mongo: 'MongoDB',
  postgres: 'PostgreSQL',
  tailwind: 'Tailwind CSS',
  'ui ux': 'UI/UX',
  'ui/ux design': 'UI/UX',
  ml: 'Machine Learning',
  ai: 'Machine Learning',
  'rest apis': 'REST API',
  restful: 'REST API',
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeSkill(skill) {
  const cleaned = String(skill || '').trim();
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (SKILL_ALIASES[lower]) return SKILL_ALIASES[lower];
  const exact = [...KNOWN_TECH_SKILLS, ...KNOWN_SOFT_SKILLS].find((s) => s.toLowerCase() === lower);
  return exact || cleaned;
}

export function extractSkillsFromText(text = '') {
  const source = String(text || '');
  if (!source.trim()) return { technicalSkills: [], softSkills: [] };

  const techFound = new Set();
  const softFound = new Set();

  for (const skill of KNOWN_TECH_SKILLS) {
    const pattern = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegex(skill)}([^a-zA-Z0-9]|$)`, 'i');
    if (pattern.test(source)) techFound.add(skill);
  }
  for (const [alias, canonical] of Object.entries(SKILL_ALIASES)) {
    const pattern = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegex(alias)}([^a-zA-Z0-9]|$)`, 'i');
    if (pattern.test(source)) techFound.add(canonical);
  }
  for (const soft of KNOWN_SOFT_SKILLS) {
    const pattern = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegex(soft)}([^a-zA-Z0-9]|$)`, 'i');
    if (pattern.test(source)) softFound.add(soft);
  }

  return {
    technicalSkills: Array.from(techFound),
    softSkills: Array.from(softFound),
  };
}

export async function extractTextFromUploadedResume(filePath, originalName = '') {
  try {
    const buffer = await fs.readFile(filePath);
    const lower = originalName.toLowerCase();
    if (lower.endsWith('.txt')) {
      return buffer.toString('utf8').slice(0, 30000);
    }
    // Lightweight printable-text extraction for PDF/DOCX buffers without fragile native binaries
    const latin = buffer.toString('latin1');
    const pdfChunks = latin.match(/\(([^()]{2,200})\)/g);
    if (lower.endsWith('.pdf') && pdfChunks && pdfChunks.length > 4) {
      const cleaned = pdfChunks
        .map((c) => c.slice(1, -1).replace(/\\[nrt]/g, ' ').replace(/[^\x20-\x7E]/g, ' '))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length > 40) return cleaned.slice(0, 30000);
    }
    const asciiFallback = buffer
      .toString('utf8')
      .replace(/[^\x20-\x7E\n\r]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return asciiFallback.slice(0, 30000);
  } catch {
    return '';
  }
}

export function analyzeResume({ text = '', profile = null, user = null } = {}) {
  const combinedText = [
    text,
    profile?.headline,
    profile?.bio,
    profile?.education?.degree,
    profile?.education?.college,
    (profile?.technicalSkills || []).join(', '),
    (profile?.softSkills || []).join(', '),
    (profile?.projects || []).map((p) => `${p.title} ${p.description} ${(p.techStack || []).join(' ')}`).join(' '),
    (profile?.workExperience || []).map((w) => `${w.role} ${w.company} ${w.description}`).join(' '),
    (profile?.certifications || []).map((c) => `${c.name} ${c.issuer}`).join(' '),
  ]
    .filter(Boolean)
    .join('\n');

  const extracted = extractSkillsFromText(combinedText);
  const allTech = Array.from(new Set([...(profile?.technicalSkills || []).map(normalizeSkill), ...extracted.technicalSkills])).filter(Boolean);
  const allSoft = Array.from(new Set([...(profile?.softSkills || []).map(normalizeSkill), ...extracted.softSkills])).filter(Boolean);

  const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/i.test(combinedText) || Boolean(user?.email);
  const hasLinks = /(github\.com|linkedin\.com|https?:\/\/)/i.test(combinedText) ||
    Boolean(profile?.socialLinks?.github || profile?.socialLinks?.linkedin || profile?.socialLinks?.portfolio);
  const hasEducation = /(b\.?tech|b\.?e|bca|mca|b\.?sc|m\.?sc|university|college|cgpa|gpa|graduat)/i.test(combinedText) ||
    Boolean(profile?.education?.college);
  const hasProjects = /(project|built|developed|architected|implemented|github)/i.test(combinedText) ||
    (profile?.projects?.length || 0) > 0;
  const hasMetrics = /(\d+%|\d+\+|\d+x|users|latency|revenue|improved|reduced|increased)/i.test(combinedText);
  const actionVerbMatches = combinedText.match(/\b(built|designed|developed|led|engineered|optimized|launched|automated|deployed|analyzed|created|delivered)\b/gi) || [];

  const sectionChecks = {
    contactInfo: hasEmail,
    education: hasEducation,
    technicalSkills: allTech.length >= 4,
    projectsOrExperience: hasProjects || (profile?.workExperience?.length || 0) > 0,
    portfolioLinks: hasLinks,
    quantifiedImpact: hasMetrics,
    actionVerbs: actionVerbMatches.length >= 2,
  };

  let score = 20;
  if (sectionChecks.contactInfo) score += 10;
  if (sectionChecks.education) score += 12;
  if (allTech.length >= 3) score += 10;
  if (allTech.length >= 6) score += 8;
  if (allSoft.length >= 1) score += 5;
  if (sectionChecks.projectsOrExperience) score += 15;
  if (sectionChecks.portfolioLinks) score += 8;
  if (sectionChecks.quantifiedImpact) score += 7;
  if (sectionChecks.actionVerbs) score += 5;
  score = Math.min(100, score);

  const strengths = [];
  const suggestions = [];

  if (allTech.length >= 5) strengths.push(`Strong technical stack detected (${allTech.slice(0, 6).join(', ')}).`);
  else suggestions.push('Add at least 5–8 relevant technical skills matching your target role.');

  if (sectionChecks.projectsOrExperience) strengths.push('Hands-on project or internship experience is clearly represented.');
  else suggestions.push('Add 2–3 concrete projects with tech stack, architecture, and live/GitHub links.');

  if (sectionChecks.quantifiedImpact) strengths.push('Good use of measurable metrics and impact numbers.');
  else suggestions.push('Quantify achievements with numbers (e.g., "Reduced API latency by 35%", "Served 500+ users").');

  if (sectionChecks.portfolioLinks) strengths.push('Portfolio / GitHub / LinkedIn links strengthen recruiter trust.');
  else suggestions.push('Include clickable GitHub, LinkedIn, or portfolio links in your profile and resume header.');

  if (!sectionChecks.actionVerbs) {
    suggestions.push('Start bullet points with strong action verbs such as Built, Engineered, Optimized, or Deployed.');
  }
  if (!sectionChecks.education) {
    suggestions.push('Include your degree, college name, graduation year, and CGPA/percentage.');
  }

  const grade = score >= 85 ? 'Excellent (ATS Ready)' : score >= 70 ? 'Strong' : score >= 50 ? 'Moderate' : 'Needs Work';

  return {
    score,
    grade,
    atsReadiness: score >= 75 ? 'High' : score >= 55 ? 'Medium' : 'Low',
    extractedSkills: allTech,
    extractedSoftSkills: allSoft,
    sectionChecks,
    strengths,
    suggestions,
    summary: `Resume scored ${score}/100 (${grade}) with ${allTech.length} technical skills detected.`,
  };
}

export function computeSkillMatch(studentSkills = [], requiredSkills = []) {
  const normalizedStudent = new Map();
  for (const s of studentSkills) {
    const norm = normalizeSkill(s);
    if (norm) normalizedStudent.set(norm.toLowerCase(), norm);
  }

  const reqUnique = Array.from(new Set(requiredSkills.map(normalizeSkill).filter(Boolean)));
  if (reqUnique.length === 0) {
    return {
      score: 75,
      matchedSkills: [],
      missingSkills: [],
      advisoryNote: 'Advisory match score only. Final hiring decisions are always made by the recruiter.',
    };
  }

  const matchedSkills = [];
  const missingSkills = [];

  for (const reqSkill of reqUnique) {
    if (normalizedStudent.has(reqSkill.toLowerCase())) {
      matchedSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  }

  const ratio = matchedSkills.length / reqUnique.length;
  const score = Math.round(ratio * 100);

  return {
    score,
    matchedSkills,
    missingSkills,
    advisoryNote: 'Advisory AI skill match for guidance only — recruiters review every applicant holistically.',
  };
}

export function detectSkillGap(studentSkills = [], jobs = []) {
  const owned = new Set(studentSkills.map((s) => normalizeSkill(s).toLowerCase()).filter(Boolean));
  const demandMap = new Map();

  for (const job of jobs) {
    for (const rawSkill of job.requiredSkills || []) {
      const skill = normalizeSkill(rawSkill);
      if (!skill) continue;
      const key = skill.toLowerCase();
      const existing = demandMap.get(key) || { skill, demandCount: 0, owned: owned.has(key) };
      existing.demandCount += 1;
      demandMap.set(key, existing);
    }
  }

  const allDemand = Array.from(demandMap.values()).sort((a, b) => b.demandCount - a.demandCount);
  const missingTopSkills = allDemand.filter((item) => !item.owned).slice(0, 8);
  const matchedTopSkills = allDemand.filter((item) => item.owned).slice(0, 8);

  const learningPlan = missingTopSkills.map((item, idx) => ({
    priority: idx < 3 ? 'High' : 'Medium',
    skill: item.skill,
    jobsRequiring: item.demandCount,
    actionTip: `Build a mini-project or complete a hands-on certification using ${item.skill} and showcase it on GitHub.`,
  }));

  return {
    totalJobsAnalyzed: jobs.length,
    matchedTopSkills,
    missingTopSkills,
    learningPlan,
  };
}

export function generateInterviewQuestions({ jobTitle = 'Software Engineer', requiredSkills = [], opportunityType = 'job' } = {}) {
  const skills = requiredSkills.slice(0, 4);
  const roleLabel = `${jobTitle}${opportunityType === 'internship' ? ' (Intern)' : ''}`;

  const technicalQuestions = skills.map((skill, idx) => ({
    id: `tech-${idx + 1}`,
    category: 'Technical',
    skill,
    question: `In a ${roleLabel} context, how have you applied ${skill} in a real project, and what trade-offs or performance challenges did you solve?`,
    hint: `Use the STAR format: describe the problem, why ${skill} was chosen, key implementation details, and measurable results.`,
  }));

  if (technicalQuestions.length === 0) {
    technicalQuestions.push({
      id: 'tech-default-1',
      category: 'Technical',
      skill: 'Core Fundamentals',
      question: `Walk through the architecture of the most challenging project you built for ${roleLabel}.`,
      hint: 'Cover data flow, error handling, edge cases, and what you would improve next.',
    });
  }

  const behavioralQuestions = [
    {
      id: 'beh-1',
      category: 'Behavioral',
      skill: 'Problem Solving',
      question: 'Tell me about a time you got stuck on a difficult bug or tight deadline. How did you debug and deliver?',
      hint: 'Highlight systematic debugging, communication with teammates, and what you learned.',
    },
    {
      id: 'beh-2',
      category: 'Behavioral',
      skill: 'Collaboration',
      question: `Why are you interested in this ${roleLabel} role, and how do your current skills align with our team?`,
      hint: 'Connect 2–3 of your strongest skills directly to the job description.',
    },
    {
      id: 'beh-3',
      category: 'Scenario',
      skill: 'Ownership',
      question: 'If you join and receive an unclear requirement from a mentor or manager, what steps do you take before writing code?',
      hint: 'Mention clarifying acceptance criteria, proposing an approach, and validating assumptions early.',
    },
  ];

  return {
    role: roleLabel,
    technicalQuestions,
    behavioralQuestions,
    preparationChecklist: [
      `Review core concepts and recent projects involving ${skills.join(', ') || 'your primary stack'}.`,
      'Prepare 2–3 concise project walkthroughs (problem, stack, your role, impact).',
      'Prepare 3 thoughtful questions to ask the interviewer about team workflow and expectations.',
    ],
  };
}

export function careerGuidanceReply({ message = '', profile = null, jobs = [], applications = [] } = {}) {
  const q = message.toLowerCase();
  const studentSkills = Array.from(
    new Set([
      ...(profile?.technicalSkills || []),
      ...(profile?.resumes?.flatMap((r) => r.extractedSkills || []) || []),
    ].map(normalizeSkill))
  ).filter(Boolean);

  const scoredJobs = jobs
    .map((job) => ({
      job,
      match: computeSkillMatch(studentSkills, job.requiredSkills || []),
    }))
    .sort((a, b) => b.match.score - a.match.score);

  const topMatches = scoredJobs.slice(0, 3);
  const gap = detectSkillGap(studentSkills, jobs);

  if (q.includes('resume') || q.includes('cv') || q.includes('ats')) {
    const analysis = analyzeResume({ profile });
    return {
      reply: `Your current profile/resume readiness score is ${analysis.score}/100 (${analysis.grade}).\n\nTop strengths:\n- ${analysis.strengths.join('\n- ') || 'Keep building your project portfolio.'}\n\nPriority improvements:\n- ${analysis.suggestions.slice(0, 3).join('\n- ')}`,
      suggestedActions: ['Update Skills & Projects', 'Upload Default Resume', 'Run Resume Analyzer'],
      recommendedJobs: topMatches.map((m) => ({ _id: m.job._id, title: m.job.title, score: m.match.score })),
    };
  }

  if (q.includes('skill') || q.includes('learn') || q.includes('gap')) {
    const missingNames = gap.missingTopSkills.slice(0, 4).map((s) => `${s.skill} (${s.demandCount} openings)`).join(', ');
    return {
      reply: `You currently have ${studentSkills.length} verified skills (${studentSkills.slice(0, 6).join(', ') || 'none added yet'}).\n\nBased on ${gap.totalJobsAnalyzed} active openings on HireTrack, the highest-impact skills to learn next are: ${missingNames || 'You already cover most high-demand skills!'}\n\nTip: Learning the top 2 missing skills and adding a project using them can boost your match rate significantly.`,
      suggestedActions: ['Explore Skill Gap Tab', 'Add Projects to Profile'],
      recommendedJobs: topMatches.map((m) => ({ _id: m.job._id, title: m.job.title, score: m.match.score })),
    };
  }

  if (q.includes('interview') || q.includes('prepare') || q.includes('question')) {
    const target = topMatches[0]?.job;
    return {
      reply: `To prepare for ${target ? `${target.title} interviews` : 'technical & internship interviews'}:\n1. Master fundamentals in ${(target?.requiredSkills || studentSkills).slice(0, 4).join(', ') || 'Data Structures, Web/API basics'}.\n2. Practice explaining 2 projects end-to-end (architecture, challenges, metrics).\n3. Use the Interview Question Generator tab right here to drill role-specific questions!`,
      suggestedActions: ['Generate Interview Questions', 'Review Shortlisted Applications'],
      recommendedJobs: topMatches.map((m) => ({ _id: m.job._id, title: m.job.title, score: m.match.score })),
    };
  }

  const matchSummary = topMatches
    .map((m) => `• ${m.job.title} (${m.match.score}% skill match)`)
    .join('\n');

  return {
    reply: `Here is your personalized HireTrack Career Snapshot:\n• Profile Completion: ${profile?.completionPercentage || 0}%\n• Active Applications: ${applications.length}\n• Detected Skills: ${studentSkills.slice(0, 6).join(', ') || 'Add skills to unlock better matches'}\n\nTop matching roles right now:\n${matchSummary || '• Browse Jobs & Internships to discover openings'}\n\nAsk me about "resume tips", "skill gaps", or "interview prep" anytime!`,
    suggestedActions: ['View Recommended Jobs', 'Check Skill Gaps', 'Optimize Resume'],
    recommendedJobs: topMatches.map((m) => ({ _id: m.job._id, title: m.job.title, score: m.match.score })),
  };
}
