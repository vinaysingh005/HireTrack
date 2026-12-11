import { User } from '../models/User.js';
import { StudentProfile, computeProfileCompletion } from '../models/StudentProfile.js';
import { Company } from '../models/Company.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { Notification } from '../models/Notification.js';
import { CategorySkill } from '../models/CategorySkill.js';
import { Feedback } from '../models/Feedback.js';
import { ReportComplaint } from '../models/ReportComplaint.js';
import { PlatformSetting } from '../models/PlatformSetting.js';
import { AuditLog } from '../models/AuditLog.js';

export async function seedDatabaseIfEmpty() {
  const userCount = await User.countDocuments();
  if (userCount > 0) {
    return { seeded: false, message: 'Database already populated' };
  }

  await PlatformSetting.create({
    key: 'global',
    siteName: 'HireTrack',
    tagline: 'Smart Internship & Job Recruitment Portal',
    supportEmail: 'support@hiretrack.io',
    requireJobApproval: false,
    requireCompanyVerificationToPost: false,
    allowNewRegistrations: true,
    maintenanceMode: false,
    announcementBanner: 'Campus Placement Season 2026 is live — 120+ verified internships & graduate roles open!',
  });

  const jobCategories = [
    'Software Engineering',
    'Frontend Development',
    'Backend & Cloud',
    'Data Science & AI',
    'Product Design (UI/UX)',
    'DevOps & Security',
    'Mobile Development',
  ];
  const internshipCategories = [
    'Web Development Intern',
    'AI & Machine Learning Intern',
    'UI/UX Design Intern',
    'Data Analytics Intern',
    'Cloud & DevOps Intern',
    'Product Management Intern',
  ];
  const skills = [
    'JavaScript', 'TypeScript', 'React', 'Node.js', 'Express', 'MongoDB',
    'Python', 'SQL', 'PostgreSQL', 'Tailwind CSS', 'Docker', 'AWS',
    'Machine Learning', 'Figma', 'Git', 'REST API', 'Java', 'Next.js',
    'Communication', 'Problem Solving', 'Leadership',
  ];

  await CategorySkill.insertMany([
    ...jobCategories.map((name) => ({ kind: 'job_category', name })),
    ...internshipCategories.map((name) => ({ kind: 'internship_category', name })),
    ...skills.map((name) => ({ kind: 'skill', name })),
  ]);

  const adminUser = await User.create({
    name: 'Ananya Verma (Admin)',
    email: 'admin@hiretrack.io',
    password: 'Password123!',
    role: 'admin',
    isEmailVerified: true,
    phone: '+91 98100 00001',
  });

  const recruiter1 = await User.create({
    name: 'Rohan Mehta',
    email: 'recruiter@novatech.io',
    password: 'Password123!',
    role: 'recruiter',
    isEmailVerified: true,
    phone: '+91 98200 11223',
  });

  const recruiter2 = await User.create({
    name: 'Priya Nair',
    email: 'talent@finpulse.io',
    password: 'Password123!',
    role: 'recruiter',
    isEmailVerified: true,
    phone: '+91 98300 44556',
  });

  const recruiter3 = await User.create({
    name: 'Vikram Kapoor',
    email: 'hr@cloudorbit.io',
    password: 'Password123!',
    role: 'recruiter',
    isEmailVerified: true,
    phone: '+91 98400 77889',
  });

  const student1 = await User.create({
    name: 'Aarav Sharma',
    email: 'student@hiretrack.io',
    password: 'Password123!',
    role: 'student',
    isEmailVerified: true,
    phone: '+91 98765 43210',
  });

  const student2 = await User.create({
    name: 'Sneha Patel',
    email: 'sneha@hiretrack.io',
    password: 'Password123!',
    role: 'student',
    isEmailVerified: true,
    phone: '+91 98765 12345',
  });

  const company1 = await Company.create({
    recruiter: recruiter1._id,
    name: 'NovaTech Labs',
    description: 'NovaTech Labs builds developer-first cloud observability tools and AI-assisted engineering workflows.',
    website: 'https://novatech.example.com',
    location: 'Bengaluru, India',
    industry: 'Cloud & Developer Tools',
    companySize: '201-500',
    foundedYear: 2020,
    verificationStatus: 'verified',
    verifiedAt: new Date(),
    socialLinks: {
      linkedin: 'https://linkedin.com/company/novatech-labs',
      github: 'https://github.com/novatech-labs',
    },
  });

  const company2 = await Company.create({
    recruiter: recruiter2._id,
    name: 'FinPulse Analytics',
    description: 'Modern fintech analytics platform powering real-time credit intelligence and fraud protection.',
    website: 'https://finpulse.example.com',
    location: 'Mumbai, India',
    industry: 'FinTech & Data',
    companySize: '51-200',
    foundedYear: 2021,
    verificationStatus: 'verified',
    verifiedAt: new Date(),
    socialLinks: {
      linkedin: 'https://linkedin.com/company/finpulse',
    },
  });

  const company3 = await Company.create({
    recruiter: recruiter3._id,
    name: 'CloudOrbit Systems',
    description: 'Automated Kubernetes infrastructure and multi-region edge compute startup.',
    website: 'https://cloudorbit.example.com',
    location: 'Hyderabad, India',
    industry: 'Infrastructure & DevOps',
    companySize: '11-50',
    foundedYear: 2023,
    verificationStatus: 'pending',
    socialLinks: {
      linkedin: 'https://linkedin.com/company/cloudorbit',
    },
  });

  const futureDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  const jobs = await Job.insertMany([
    {
      recruiter: recruiter1._id,
      company: company1._id,
      title: 'Full-Stack MERN Engineer (Graduate)',
      opportunityType: 'job',
      category: 'Software Engineering',
      description:
        'Join NovaTech Labs to design scalable REST APIs, interactive React dashboards, and real-time telemetry pipelines in MongoDB and Node.js.',
      responsibilities: [
        'Build responsive React + TypeScript interfaces with clean component architecture',
        'Develop secure Express & MongoDB microservices with JWT RBAC',
        'Collaborate with product designers and ship automated tests',
      ],
      requiredSkills: ['React', 'Node.js', 'Express', 'MongoDB', 'JavaScript', 'REST API'],
      eligibilityCriteria: { minCgpa: 7.0, graduationYears: [2025, 2026], degrees: ['B.Tech', 'MCA'], experienceLevel: 'Fresher / 0-1 Years' },
      location: 'Bengaluru, India',
      workMode: 'Hybrid',
      jobType: 'Full-time',
      compensation: { min: 800000, max: 1200000, currency: 'INR', period: 'per_year', display: '₹8–12 LPA' },
      openings: 4,
      deadline: futureDate(45),
      status: 'active',
      featured: true,
      viewsCount: 184,
      applicationsCount: 1,
    },
    {
      recruiter: recruiter1._id,
      company: company1._id,
      title: 'Frontend React & UI Engineering Intern',
      opportunityType: 'internship',
      category: 'Web Development Intern',
      description:
        'Work directly with our design system team to craft accessible, high-performance web applications with React, Tailwind CSS, and modern state tooling.',
      responsibilities: [
        'Implement reusable UI components from Figma prototypes',
        'Optimize Lighthouse performance and accessibility scores',
      ],
      requiredSkills: ['React', 'JavaScript', 'Tailwind CSS', 'HTML', 'CSS', 'Git'],
      eligibilityCriteria: { minCgpa: 6.5, graduationYears: [2026, 2027], degrees: ['B.Tech', 'BCA', 'B.Sc'], experienceLevel: 'Student Intern' },
      location: 'Remote',
      workMode: 'Remote',
      jobType: 'Internship',
      durationMonths: 6,
      compensation: { min: 25000, max: 35000, currency: 'INR', period: 'per_month', display: '₹25,000–35,000 / mo' },
      openings: 6,
      deadline: futureDate(30),
      status: 'active',
      featured: true,
      viewsCount: 245,
      applicationsCount: 1,
    },
    {
      recruiter: recruiter2._id,
      company: company2._id,
      title: 'Data Science & ML Intern',
      opportunityType: 'internship',
      category: 'AI & Machine Learning Intern',
      description:
        'Analyze transaction streams, prototype anomaly detection models in Python & Scikit-learn, and ship evaluation notebooks.',
      responsibilities: [
        'Clean and feature-engineer large financial datasets in Python/Pandas',
        'Evaluate classification models and document precision/recall metrics',
      ],
      requiredSkills: ['Python', 'Machine Learning', 'Pandas', 'SQL', 'Data Analysis'],
      eligibilityCriteria: { minCgpa: 7.5, graduationYears: [2026, 2027], degrees: ['B.Tech', 'M.Tech', 'M.Sc'], experienceLevel: 'Student Intern' },
      location: 'Mumbai, India',
      workMode: 'Hybrid',
      jobType: 'Internship',
      durationMonths: 4,
      compensation: { min: 30000, max: 40000, currency: 'INR', period: 'per_month', display: '₹30,000–40,000 / mo' },
      openings: 3,
      deadline: futureDate(25),
      status: 'active',
      featured: true,
      viewsCount: 190,
    },
    {
      recruiter: recruiter2._id,
      company: company2._id,
      title: 'Backend Node.js & PostgreSQL Developer',
      opportunityType: 'job',
      category: 'Backend & Cloud',
      description:
        'Own high-throughput payment webhooks, ledger reconciliation APIs, and distributed caching layers.',
      responsibilities: [
        'Architect reliable Express/Node.js services and SQL queries',
        'Write comprehensive API integration tests',
      ],
      requiredSkills: ['Node.js', 'TypeScript', 'PostgreSQL', 'Docker', 'REST API', 'Git'],
      eligibilityCriteria: { minCgpa: 7.0, graduationYears: [2025, 2026], degrees: ['B.Tech', 'MCA'], experienceLevel: '0-2 Years' },
      location: 'Mumbai, India',
      workMode: 'On-site',
      jobType: 'Full-time',
      compensation: { min: 1000000, max: 1400000, currency: 'INR', period: 'per_year', display: '₹10–14 LPA' },
      openings: 2,
      deadline: futureDate(40),
      status: 'active',
      featured: true,
      viewsCount: 132,
    },
    {
      recruiter: recruiter1._id,
      company: company1._id,
      title: 'Product UI/UX Design Intern',
      opportunityType: 'internship',
      category: 'UI/UX Design Intern',
      description:
        'Conduct user interviews, create crisp wireframes, and maintain our Figma component library.',
      responsibilities: [
        'Design end-to-end flows for student and recruiter dashboards',
        'Collaborate with frontend engineers during design handoff',
      ],
      requiredSkills: ['Figma', 'UI/UX', 'Wireframing', 'Prototyping', 'Communication'],
      eligibilityCriteria: { minCgpa: 6.0, graduationYears: [2026, 2027], degrees: ['Any'], experienceLevel: 'Student Intern' },
      location: 'Bengaluru, India',
      workMode: 'Remote',
      jobType: 'Internship',
      durationMonths: 3,
      compensation: { min: 20000, max: 25000, currency: 'INR', period: 'per_month', display: '₹20,000–25,000 / mo' },
      openings: 2,
      deadline: futureDate(20),
      status: 'active',
      featured: false,
      viewsCount: 98,
    },
    {
      recruiter: recruiter3._id,
      company: company3._id,
      title: 'Junior Cloud & DevOps Engineer',
      opportunityType: 'job',
      category: 'DevOps & Security',
      description:
        'Automate CI/CD pipelines, container orchestration, and infrastructure monitoring on AWS.',
      responsibilities: [
        'Manage Dockerized workloads and GitHub Actions workflows',
        'Improve service observability and deployment reliability',
      ],
      requiredSkills: ['Docker', 'AWS', 'Linux', 'CI/CD', 'Git', 'Python'],
      eligibilityCriteria: { minCgpa: 6.8, graduationYears: [2025, 2026], degrees: ['B.Tech', 'BCA'], experienceLevel: 'Fresher / 0-1 Years' },
      location: 'Hyderabad, India',
      workMode: 'Hybrid',
      jobType: 'Full-time',
      compensation: { min: 700000, max: 1000000, currency: 'INR', period: 'per_year', display: '₹7–10 LPA' },
      openings: 3,
      deadline: futureDate(35),
      status: 'pending_approval',
      featured: false,
      viewsCount: 41,
    },
  ]);

  const profile1 = new StudentProfile({
    user: student1._id,
    headline: 'Final-Year B.Tech CS Student | MERN Stack & Cloud Enthusiast',
    bio: 'Passionate full-stack developer building scalable React and Node.js applications with clean APIs and thoughtful UX.',
    location: 'Pune, India',
    education: {
      degree: 'B.Tech in Computer Science',
      branch: 'Computer Science & Engineering',
      college: 'Pune Institute of Computer Technology',
      university: 'SPPU',
      cgpa: 8.7,
      graduationYear: 2026,
    },
    technicalSkills: ['JavaScript', 'React', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS', 'Git', 'REST API'],
    softSkills: ['Communication', 'Problem Solving', 'Teamwork'],
    projects: [
      {
        title: 'CampusConnect Event & Placement Hub',
        description: 'Built a real-time placement tracker serving 600+ students with role-based dashboards and automated email digests.',
        techStack: ['React', 'Node.js', 'MongoDB', 'Tailwind CSS'],
        link: 'https://github.com/aarav/campusconnect',
      },
    ],
    certifications: [
      { name: 'Meta Front-End Developer Certificate', issuer: 'Coursera', year: '2025' },
    ],
    workExperience: [
      {
        role: 'Web Developer Intern',
        company: 'PixelCraft Studio',
        duration: 'May 2025 – Jul 2025',
        description: 'Developed responsive React landing pages and reduced bundle load time by 28%.',
      },
    ],
    achievements: ['Winner, Smart India Hackathon College Round 2025', 'Top 5% LeetCode Weekly Contest'],
    socialLinks: {
      github: 'https://github.com/aarav-sharma',
      linkedin: 'https://linkedin.com/in/aarav-sharma',
      portfolio: 'https://aarav.dev',
    },
    savedJobs: [jobs[2]._id],
  });
  profile1.completionPercentage = computeProfileCompletion(profile1, student1);
  await profile1.save();

  const profile2 = new StudentProfile({
    user: student2._id,
    headline: 'Data Analytics & Python Undergraduate',
    bio: 'Focused on data pipelines, SQL analytics, and applied ML.',
    location: 'Ahmedabad, India',
    education: {
      degree: 'B.Tech in Information Technology',
      branch: 'IT',
      college: 'Nirma University',
      cgpa: 8.4,
      graduationYear: 2026,
    },
    technicalSkills: ['Python', 'SQL', 'Pandas', 'Data Analysis', 'Git'],
    softSkills: ['Collaboration', 'Critical Thinking'],
    projects: [
      {
        title: 'Credit Risk Scoring Dashboard',
        description: 'Trained a gradient-boosted classifier achieving 91% ROC-AUC on public credit data.',
        techStack: ['Python', 'Pandas', 'Scikit-learn'],
      },
    ],
    socialLinks: {
      github: 'https://github.com/sneha-patel',
    },
  });
  profile2.completionPercentage = computeProfileCompletion(profile2, student2);
  await profile2.save();

  await Application.create([
    {
      job: jobs[0]._id,
      company: company1._id,
      recruiter: recruiter1._id,
      student: student1._id,
      resumeTitle: 'Aarav_MERN_Resume.pdf',
      coverNote: 'Excited to contribute my React, Node.js, and MongoDB experience to NovaTech Labs.',
      status: 'shortlisted',
      aiMatchScore: 100,
      matchedSkills: ['React', 'Node.js', 'Express', 'MongoDB', 'JavaScript', 'REST API'],
      missingSkills: [],
      statusHistory: [
        { status: 'applied', note: 'Application submitted by student', updatedBy: student1._id },
        { status: 'viewed', note: 'Reviewed by Rohan Mehta', updatedBy: recruiter1._id },
        { status: 'shortlisted', note: 'Strong MERN project portfolio', updatedBy: recruiter1._id },
      ],
    },
    {
      job: jobs[1]._id,
      company: company1._id,
      recruiter: recruiter1._id,
      student: student1._id,
      resumeTitle: 'Aarav_Frontend_Resume.pdf',
      coverNote: 'Would love to collaborate with your UI engineering team this semester.',
      status: 'interview_scheduled',
      aiMatchScore: 67,
      matchedSkills: ['React', 'JavaScript', 'Tailwind CSS', 'Git'],
      missingSkills: ['HTML', 'CSS'],
      interview: {
        scheduledAt: futureDate(4),
        mode: 'Video Call',
        meetingLinkOrLocation: 'https://meet.google.com/novatech-frontend-round1',
        notes: 'Be ready for a 30-minute React component live coding exercise.',
      },
      statusHistory: [
        { status: 'applied', note: 'Application submitted', updatedBy: student1._id },
        { status: 'interview_scheduled', note: 'Round 1 technical interview scheduled', updatedBy: recruiter1._id },
      ],
    },
  ]);

  await Notification.insertMany([
    {
      recipient: student1._id,
      type: 'application_shortlisted',
      title: 'Shortlisted at NovaTech Labs',
      message: 'Your application for Full-Stack MERN Engineer (Graduate) has been shortlisted!',
      link: '/student/applications',
    },
    {
      recipient: student1._id,
      type: 'interview_scheduled',
      title: 'Interview Scheduled: Frontend React & UI Engineering Intern',
      message: 'NovaTech Labs scheduled a Video Call interview for you.',
      link: '/student/applications',
    },
    {
      recipient: recruiter1._id,
      type: 'recruiter_alert',
      title: 'New Candidate Applied',
      message: 'Aarav Sharma applied for Full-Stack MERN Engineer (Graduate).',
      link: '/recruiter/applicants',
    },
    {
      recipient: adminUser._id,
      type: 'admin_alert',
      title: '1 Company & 1 Job Pending Approval',
      message: 'CloudOrbit Systems is awaiting company verification and job review.',
      link: '/admin/companies',
    },
  ]);

  await Feedback.insertMany([
    {
      user: student1._id,
      userName: student1.name,
      userRole: 'student',
      company: company1._id,
      rating: 5,
      title: 'Smooth interview tracking & accurate skill gap insights',
      comment: 'HireTrack helped me spot missing TypeScript skills and track my NovaTech interview in one dashboard.',
      isApproved: true,
    },
    {
      user: recruiter1._id,
      userName: recruiter1.name,
      userRole: 'recruiter',
      company: company1._id,
      rating: 5,
      title: 'Fast candidate screening without losing human control',
      comment: 'AI skill match highlights relevant applicants immediately while letting our hiring managers make every final decision.',
      isApproved: true,
    },
  ]);

  await ReportComplaint.create({
    reporter: student2._id,
    reporterEmail: student2.email,
    reporterName: student2.name,
    category: 'bug',
    subject: 'Clarification on CGPA filter display',
    message: 'Could we display minimum CGPA clearly on internship cards as well? Thank you!',
    status: 'open',
  });

  await AuditLog.insertMany([
    {
      actor: adminUser._id,
      actorEmail: adminUser.email,
      actorRole: 'admin',
      action: 'PLATFORM_INITIALIZED',
      targetType: 'PlatformSetting',
      details: 'Seeded initial companies, roles, students, jobs, and security baseline.',
    },
    {
      actor: adminUser._id,
      actorEmail: adminUser.email,
      actorRole: 'admin',
      action: 'COMPANY_VERIFIED',
      targetType: 'Company',
      targetId: company1._id.toString(),
      details: 'Verified NovaTech Labs.',
    },
  ]);

  return { seeded: true, message: 'Seeded HireTrack demo data successfully' };
}
