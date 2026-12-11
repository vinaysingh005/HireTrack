import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs/promises';
import path from 'path';
import request from 'supertest';
import { connectDB, disconnectDB, redactMongoUri } from '../src/config/db.js';
import { seedDatabaseIfEmpty } from '../src/utils/seedData.js';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { StudentProfile } from '../src/models/StudentProfile.js';
import { Job } from '../src/models/Job.js';
import { Application } from '../src/models/Application.js';
import { Notification } from '../src/models/Notification.js';
import { PlatformSetting } from '../src/models/PlatformSetting.js';
import {
  isEmailConfigured,
  resetEmailSender,
  sendEmail,
  setEmailSender,
  setSmtpTransportFactory,
} from '../src/config/email.js';
import { env, validateDatabaseConfig, validateJwtSecret } from '../src/config/env.js';
import { signToken } from '../src/middleware/auth.js';
import { LOGOS_DIR, RESUMES_DIR } from '../src/middleware/upload.js';
import { inspectLegacyData } from '../src/utils/migrationAudit.js';

let app;
let studentToken;
let recruiterToken;
let adminToken;
let seededJobId;
let newStudentToken;
let createdJobId;

before(async () => {
  await connectDB({ forceMemory: true });
  await seedDatabaseIfEmpty();
  app = createApp();
});

after(async () => {
  await disconnectDB();
});

describe('HireTrack API Integration Tests', () => {
  it('checks health endpoint and public home data', async () => {
    const health = await request(app).get('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.ok, true);

    const home = await request(app).get('/api/public/home');
    assert.equal(home.status, 200);
    assert.ok(home.body.stats.totalJobs >= 1);
    assert.ok(home.body.featuredJobs.length >= 1);
    const novaJob = home.body.featuredJobs.find((j) => j.company?.name === 'NovaTech Labs') || home.body.featuredJobs[0];
    seededJobId = novaJob._id;
  });

  it('logs in seeded student, recruiter, and admin accounts', async () => {
    const sRes = await request(app).post('/api/auth/login').send({
      email: 'student@hiretrack.io',
      password: 'Password123!',
    });
    assert.equal(sRes.status, 200);
    studentToken = sRes.body.token;
    assert.equal(sRes.body.user.role, 'student');

    const rRes = await request(app).post('/api/auth/login').send({
      email: 'recruiter@novatech.io',
      password: 'Password123!',
    });
    assert.equal(rRes.status, 200);
    recruiterToken = rRes.body.token;

    const aRes = await request(app).post('/api/auth/login').send({
      email: 'admin@hiretrack.io',
      password: 'Password123!',
    });
    assert.equal(aRes.status, 200);
    adminToken = aRes.body.token;
  });

  it('enforces role-based access control across panels', async () => {
    const deniedAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(deniedAdmin.status, 403);

    const deniedRecruiter = await request(app)
      .get('/api/recruiter/dashboard')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(deniedRecruiter.status, 403);
  });

  it('registers a new student, runs AI analysis, saves & applies to a job', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Kiran Rao',
      email: 'kiran.rao@example.com',
      password: 'Password123!',
      role: 'student',
    });
    assert.equal(reg.status, 201);
    newStudentToken = reg.body.token;

    const profileUpdate = await request(app)
      .put('/api/student/profile')
      .set('Authorization', `Bearer ${newStudentToken}`)
      .send({
        headline: 'MERN Stack Developer',
        location: 'Pune',
        technicalSkills: ['React', 'Node.js', 'MongoDB', 'Express', 'JavaScript'],
        education: { degree: 'B.Tech', college: 'COEP', graduationYear: 2026, cgpa: '8.5' },
      });
    assert.equal(profileUpdate.status, 200);
    assert.ok(profileUpdate.body.profile.completionPercentage > 20);

    const aiAnalyze = await request(app)
      .post('/api/ai/analyze-resume')
      .set('Authorization', `Bearer ${newStudentToken}`)
      .send({
        resumeText: 'Built React and Node.js REST APIs with MongoDB. Reduced latency by 30%. https://github.com/kiran',
      });
    assert.equal(aiAnalyze.status, 200);
    assert.ok(aiAnalyze.body.analysis.score >= 50);
    assert.ok(aiAnalyze.body.analysis.extractedSkills.includes('React'));

    const applyRes = await request(app)
      .post(`/api/student/apply/${seededJobId}`)
      .set('Authorization', `Bearer ${newStudentToken}`)
      .send({ coverNote: 'Excited to join!' });
    assert.equal(applyRes.status, 201);
    assert.equal(applyRes.body.application.status, 'applied');
  });

  it('allows recruiter to post job, shortlist applicant, and schedule interview', async () => {
    const postJob = await request(app)
      .post('/api/recruiter/jobs')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        title: 'Associate TypeScript Developer',
        opportunityType: 'job',
        category: 'Software Engineering',
        description: 'Build reliable backend & frontend apps.',
        requiredSkills: ['TypeScript', 'React', 'Node.js'],
        location: 'Bengaluru',
        workMode: 'Hybrid',
        deadline: new Date(Date.now() + 30 * 86400000).toISOString(),
        compensation: { min: 700000, max: 900000, currency: 'INR', period: 'per_year', display: '₹7-9 LPA' },
      });
    assert.equal(postJob.status, 201);
    createdJobId = postJob.body.job._id;

    const applicants = await request(app)
      .get('/api/recruiter/applicants')
      .set('Authorization', `Bearer ${recruiterToken}`);
    assert.equal(applicants.status, 200);
    assert.ok(applicants.body.applicants.length >= 1);

    const targetApp = applicants.body.applicants.find((a) => a.student?.email === 'kiran.rao@example.com');
    assert.ok(targetApp);

    const shortlist = await request(app)
      .patch(`/api/recruiter/applicants/${targetApp._id}/status`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        status: 'interview_scheduled',
        note: 'Moving forward to technical round',
        interview: { mode: 'Video Call', meetingLinkOrLocation: 'https://meet.example.com/123' },
      });
    assert.equal(shortlist.status, 200);
    assert.equal(shortlist.body.application.status, 'interview_scheduled');
  });

  it('allows admin to inspect dashboard, audit logs, and export CSV reports', async () => {
    const dash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dash.status, 200);
    assert.ok(dash.body.stats.totalStudents >= 3);

    const logs = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(logs.status, 200);
    assert.ok(logs.body.logs.length >= 2);

    const csv = await request(app)
      .get('/api/reports/export?type=applications')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(csv.status, 200);
    assert.match(csv.text, /"ID","Student","Email","Company"/);

    assert.ok(createdJobId);
  });

  it('enforces strict token-only email verification and hides tokens in production', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Meera Nair',
      email: 'meera.verify@example.com',
      password: 'Password123!',
      role: 'student',
    });
    assert.equal(reg.status, 201);
    const rawToken = reg.body.demoVerificationToken;
    assert.ok(rawToken && rawToken.length === 64);

    // Ensure stored token is hashed (not plaintext)
    const dbUserBefore = await User.findById(reg.body.user._id).select('+emailVerificationToken +emailVerificationExpires');
    assert.notEqual(dbUserBefore.emailVerificationToken, rawToken);
    assert.equal(dbUserBefore.isEmailVerified, false);

    // 1. Missing token rejected
    const missingRes = await request(app).post('/api/auth/verify-email').send({});
    assert.equal(missingRes.status, 400);

    const blankRes = await request(app).post('/api/auth/verify-email').send({ token: '   ' });
    assert.equal(blankRes.status, 400);

    // 2. Email-only verification attempt rejected
    const emailOnlyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ email: 'meera.verify@example.com' });
    assert.equal(emailOnlyRes.status, 400);

    // 3. Invalid token rejected
    const invalidRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: '0000000000000000000000000000000000000000000000000000000000000000' });
    assert.equal(invalidRes.status, 400);

    // 4. Expired token rejected
    dbUserBefore.emailVerificationExpires = new Date(Date.now() - 60_000);
    await dbUserBefore.save();
    const expiredRes = await request(app).post('/api/auth/verify-email').send({ token: rawToken });
    assert.equal(expiredRes.status, 400);

    // 5. Resend and verify with valid token succeeds
    const resendRes = await request(app)
      .post('/api/auth/resend-verification')
      .set('Authorization', `Bearer ${reg.body.token}`);
    assert.equal(resendRes.status, 200);
    const freshToken = resendRes.body.demoVerificationToken;
    assert.ok(freshToken);

    const validRes = await request(app).post('/api/auth/verify-email').send({ token: freshToken });
    assert.equal(validRes.status, 200);
    assert.equal(validRes.body.user.isEmailVerified, true);

    // Reusing the same token fails
    const reuseRes = await request(app).post('/api/auth/verify-email').send({ token: freshToken });
    assert.equal(reuseRes.status, 400);

    // 6. Production mode must not return demoVerificationToken
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'prod-test-secret-high-entropy-7f8e9d0c1b2a3f4e5d6c7b8a9f0e1d2c';
    try {
      const prodReg = await request(app).post('/api/auth/register').send({
        name: 'Prod Student',
        email: 'prod.student@example.com',
        password: 'Password123!',
        role: 'student',
      });
      assert.equal(prodReg.status, 201);
      assert.equal(prodReg.body.demoVerificationToken, undefined);

      const prodResend = await request(app)
        .post('/api/auth/resend-verification')
        .set('Authorization', `Bearer ${prodReg.body.token}`);
      assert.equal(prodResend.status, 200);
      assert.equal(prodResend.body.demoVerificationToken, undefined);
    } finally {
      process.env.NODE_ENV = prevEnv;
      process.env.JWT_SECRET = prevSecret;
    }
  });

  it('implements secure password reset with hashed tokens, email delivery, no token exposure, and session invalidation', async () => {
    const sentEmails = [];
    setEmailSender(async (msg) => {
      sentEmails.push(msg);
      return { delivered: true, provider: 'mock' };
    });

    try {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Riya Kapoor',
        email: 'riya.reset@example.com',
        password: 'OldPassword123!',
        role: 'student',
      });
      assert.equal(reg.status, 201);
      const oldJwt = reg.body.token;
      assert.equal(sentEmails.filter((e) => e.subject.includes('Verify')).length, 1);
      sentEmails.length = 0;

      // Unknown email returns identical generic response and sends no email
      const unknownRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'nobody.here@example.com',
      });
      assert.equal(unknownRes.status, 200);
      assert.equal(unknownRes.body.demoResetToken, undefined);
      assert.equal(unknownRes.body.resetToken, undefined);
      assert.equal(sentEmails.length, 0);

      // Existing email triggers email delivery and returns exact same generic response without exposing token
      const forgotRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'riya.reset@example.com',
      });
      assert.equal(forgotRes.status, 200);
      assert.equal(forgotRes.body.message, unknownRes.body.message);
      assert.equal(forgotRes.body.demoResetToken, undefined);
      assert.equal(forgotRes.body.resetToken, undefined);
      assert.equal(forgotRes.body.token, undefined);
      assert.equal(sentEmails.length, 1);
      assert.equal(sentEmails[0].to, 'riya.reset@example.com');

      const tokenMatch = sentEmails[0].text.match(/Reset token:\s*([a-f0-9]{64})/i);
      assert.ok(tokenMatch, 'Mocked email should include 64-char hex reset token');
      const rawResetToken = tokenMatch[1];

      // Stored reset token in MongoDB must be SHA-256 hashed (not plaintext)
      const dbUser = await User.findById(reg.body.user._id).select('+resetPasswordToken +resetPasswordExpires');
      assert.ok(dbUser.resetPasswordToken);
      assert.notEqual(dbUser.resetPasswordToken, rawResetToken);
      assert.ok(dbUser.resetPasswordExpires.getTime() > Date.now());
      assert.ok(dbUser.resetPasswordExpires.getTime() <= Date.now() + 16 * 60 * 1000);

      // Missing reset token rejected
      const missingRes = await request(app).post('/api/auth/reset-password').send({
        newPassword: 'NewPassword123!',
      });
      assert.equal(missingRes.status, 400);

      // Invalid reset token rejected
      const invalidRes = await request(app).post('/api/auth/reset-password').send({
        token: 'deadbeef'.repeat(8),
        newPassword: 'NewPassword123!',
      });
      assert.equal(invalidRes.status, 400);

      // Expired reset token rejected
      const validExpiry = dbUser.resetPasswordExpires;
      dbUser.resetPasswordExpires = new Date(Date.now() - 60_000);
      await dbUser.save();
      const expiredRes = await request(app).post('/api/auth/reset-password').send({
        token: rawResetToken,
        newPassword: 'NewPassword123!',
      });
      assert.equal(expiredRes.status, 400);

      // Restore expiry and reset password with valid token
      dbUser.resetPasswordExpires = validExpiry;
      await dbUser.save();

      const resetRes = await request(app).post('/api/auth/reset-password').send({
        token: rawResetToken,
        newPassword: 'NewPassword123!',
      });
      assert.equal(resetRes.status, 200);

      // Reset token must be cleared and cannot be reused
      const reuseRes = await request(app).post('/api/auth/reset-password').send({
        token: rawResetToken,
        newPassword: 'AnotherPassword123!',
      });
      assert.equal(reuseRes.status, 400);

      // Old JWT session must be invalidated via tokenVersion
      const oldSessionRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${oldJwt}`);
      assert.equal(oldSessionRes.status, 401);

      // Old password fails, new password succeeds
      const oldLoginRes = await request(app).post('/api/auth/login').send({
        email: 'riya.reset@example.com',
        password: 'OldPassword123!',
      });
      assert.equal(oldLoginRes.status, 401);

      const newLoginRes = await request(app).post('/api/auth/login').send({
        email: 'riya.reset@example.com',
        password: 'NewPassword123!',
      });
      assert.equal(newLoginRes.status, 200);
      const sessionBeforeChange = newLoginRes.body.token;

      // Password change in settings also invalidates older sessions
      const settingsRes = await request(app)
        .patch('/api/auth/settings')
        .set('Authorization', `Bearer ${sessionBeforeChange}`)
        .send({
          currentPassword: 'NewPassword123!',
          newPassword: 'ChangedPassword456!',
        });
      assert.equal(settingsRes.status, 200);
      assert.ok(settingsRes.body.token);

      const staleSessionRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${sessionBeforeChange}`);
      assert.equal(staleSessionRes.status, 401);

      const freshSessionRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${settingsRes.body.token}`);
      assert.equal(freshSessionRes.status, 200);
    } finally {
      resetEmailSender();
    }
  });

  it('validates JWT_SECRET strength in production, rejects expired/invalidated JWTs, and implements logout-all & block invalidation', async () => {
    // 1. Production JWT_SECRET validation
    assert.throws(() => validateJwtSecret('', 'production'), /required in production/);
    assert.throws(() => validateJwtSecret('too-short-secret', 'production'), /at least 32 characters/);
    assert.throws(
      () => validateJwtSecret('hiretrack_dev_secret_change_in_production_2026', 'production'),
      /too weak/
    );
    assert.throws(() => validateJwtSecret('a'.repeat(40), 'production'), /too weak/);

    const strongSecret = '9f3c7e1a5b8d2f4a6c0e9b7d3a1f5c8e2b4d6a0c9e7f1b3d5a8c2e4f6a0b9d1c';
    assert.equal(validateJwtSecret(strongSecret, 'production'), strongSecret);
    assert.equal(env.jwtExpiresIn, '1d');

    // 2. Expired JWT rejected by authenticate & ignored by optionalAuth
    const studentUser = await User.findOne({ email: 'student@hiretrack.io' });
    const expiredJwt = signToken(studentUser, '-10s');

    const expiredMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredJwt}`);
    assert.equal(expiredMe.status, 401);

    const expiredOptional = await request(app)
      .get('/api/public/jobs')
      .set('Authorization', `Bearer ${expiredJwt}`);
    assert.equal(expiredOptional.status, 200);
    assert.equal(expiredOptional.body.jobs[0].aiMatch, undefined);

    // 3. Logout invalidates ALL active sessions (logout-all via tokenVersion)
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Logout Tester',
      email: 'logout.tester@example.com',
      password: 'Password123!',
      role: 'student',
    });
    assert.equal(reg.status, 201);
    const sessionA = reg.body.token;

    const loginB = await request(app).post('/api/auth/login').send({
      email: 'logout.tester@example.com',
      password: 'Password123!',
    });
    assert.equal(loginB.status, 200);
    const sessionB = loginB.body.token;

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${sessionA}`);
    assert.equal(logoutRes.status, 200);
    assert.equal(logoutRes.body.scope, 'all_sessions');

    const afterLogoutA = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${sessionA}`);
    assert.equal(afterLogoutA.status, 401);

    const afterLogoutB = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${sessionB}`);
    assert.equal(afterLogoutB.status, 401);

    // optionalAuth must also reject invalidated tokens (no aiMatch attached)
    const optionalAfterLogout = await request(app)
      .get('/api/public/jobs')
      .set('Authorization', `Bearer ${sessionB}`);
    assert.equal(optionalAfterLogout.status, 200);
    assert.equal(optionalAfterLogout.body.jobs[0].aiMatch, undefined);

    // 4. Blocking user rejects immediately (403) and permanently invalidates pre-block JWTs via tokenVersion
    const loginC = await request(app).post('/api/auth/login').send({
      email: 'logout.tester@example.com',
      password: 'Password123!',
    });
    assert.equal(loginC.status, 200);
    const preBlockJwt = loginC.body.token;

    const blockRes = await request(app)
      .patch(`/api/admin/users/${reg.body.user._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'blocked' });
    assert.equal(blockRes.status, 200);

    const whileBlocked = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${preBlockJwt}`);
    assert.equal(whileBlocked.status, 403);

    const unblockRes = await request(app)
      .patch(`/api/admin/users/${reg.body.user._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'active' });
    assert.equal(unblockRes.status, 200);

    // Pre-block token remains invalid even after unblocking because tokenVersion incremented
    const afterUnblock = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${preBlockJwt}`);
    assert.equal(afterUnblock.status, 401);
  });

  it('enforces magic-byte validation, rejects SVG/spoofed/oversized files, sanitizes filenames, and protects resume downloads', async () => {
    const createdFiles = [];
    const validPdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n(React Node.js MongoDB)\nendobj\n%%EOF', 'utf8');
    const validPngBuffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const validDocxBuffer = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
      Buffer.from('[Content_Types].xml word/document.xml', 'utf8'),
    ]);

    try {
      // 1. Disallow SVG uploads (real SVG and spoofed MIME)
      const svgPayload = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
      const svgLogoRes = await request(app)
        .post('/api/recruiter/company/logo')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .attach('logo', svgPayload, { filename: 'evil.svg', contentType: 'image/svg+xml' });
      assert.equal(svgLogoRes.status, 400);

      const spoofedSvgRes = await request(app)
        .post('/api/recruiter/company/logo')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .attach('logo', svgPayload, { filename: 'evil.png', contentType: 'image/png' });
      assert.equal(spoofedSvgRes.status, 400);

      // 2. Reject PNG disguised as JPEG
      const mismatchedImgRes = await request(app)
        .post('/api/student/avatar')
        .set('Authorization', `Bearer ${studentToken}`)
        .attach('avatar', validPngBuffer, { filename: 'avatar.jpg', contentType: 'image/jpeg' });
      assert.equal(mismatchedImgRes.status, 400);

      // 3. Reject HTML/JS disguised as PDF, plain TXT resume, and plain ZIP disguised as DOCX
      const fakePdfRes = await request(app)
        .post('/api/student/resumes')
        .set('Authorization', `Bearer ${studentToken}`)
        .attach('resume', Buffer.from('<script>alert(1)</script>'), {
          filename: 'resume.pdf',
          contentType: 'application/pdf',
        });
      assert.equal(fakePdfRes.status, 400);

      const txtResumeRes = await request(app)
        .post('/api/student/resumes')
        .set('Authorization', `Bearer ${studentToken}`)
        .attach('resume', Buffer.from('Plain text resume'), {
          filename: 'resume.txt',
          contentType: 'text/plain',
        });
      assert.equal(txtResumeRes.status, 400);

      const fakeDocxRes = await request(app)
        .post('/api/student/resumes')
        .set('Authorization', `Bearer ${studentToken}`)
        .attach('resume', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x01, 0x02, 0x03, 0x04]), {
          filename: 'archive.docx',
          contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
      assert.equal(fakeDocxRes.status, 400);

      // 4. Reject oversized files (> 5MB resume, > 2MB logo)
      const hugePdf = Buffer.concat([validPdfBuffer, Buffer.alloc(5 * 1024 * 1024 + 100)]);
      const bigResumeRes = await request(app)
        .post('/api/student/resumes')
        .set('Authorization', `Bearer ${studentToken}`)
        .attach('resume', hugePdf, { filename: 'huge.pdf', contentType: 'application/pdf' });
      assert.equal(bigResumeRes.status, 400);

      const hugePng = Buffer.concat([validPngBuffer, Buffer.alloc(2 * 1024 * 1024 + 100)]);
      const bigLogoRes = await request(app)
        .post('/api/recruiter/company/logo')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .attach('logo', hugePng, { filename: 'huge.png', contentType: 'image/png' });
      assert.equal(bigLogoRes.status, 400);

      // 5. Valid PNG logo upload succeeds with nosniff + CSP headers
      const goodLogoRes = await request(app)
        .post('/api/recruiter/company/logo')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .attach('logo', validPngBuffer, { filename: 'company-logo.png', contentType: 'image/png' });
      assert.equal(goodLogoRes.status, 200);
      assert.ok(goodLogoRes.body.logoUrl.startsWith('/uploads/logos/'));
      createdFiles.push(path.join(LOGOS_DIR, path.basename(goodLogoRes.body.logoUrl)));

      const staticLogoFetch = await request(app).get(goodLogoRes.body.logoUrl);
      assert.equal(staticLogoFetch.status, 200);
      assert.equal(staticLogoFetch.headers['x-content-type-options'], 'nosniff');

      // 6. Valid PDF with unsafe filename is sanitized & stored safely inside RESUMES_DIR
      const uploadPdfRes = await request(app)
        .post('/api/student/resumes')
        .set('Authorization', `Bearer ${studentToken}`)
        .field('title', 'Sanitized PDF Resume')
        .attach('resume', validPdfBuffer, {
          filename: '../../evil"resume\r\n;test.pdf',
          contentType: 'application/pdf',
        });
      assert.equal(uploadPdfRes.status, 201);
      const savedResume = uploadPdfRes.body.resumes[uploadPdfRes.body.resumes.length - 1];
      assert.ok(!savedResume.originalName.includes('..'));
      assert.ok(!savedResume.originalName.includes('"'));
      assert.ok(!savedResume.originalName.includes('\r'));
      assert.ok(!savedResume.originalName.includes('\n'));
      assert.ok(path.resolve(savedResume.storagePath).startsWith(path.resolve(RESUMES_DIR) + path.sep));
      createdFiles.push(savedResume.storagePath);

      // Valid DOCX upload also succeeds
      const uploadDocxRes = await request(app)
        .post('/api/student/resumes')
        .set('Authorization', `Bearer ${studentToken}`)
        .field('title', 'Valid DOCX Resume')
        .attach('resume', validDocxBuffer, {
          filename: 'cv.docx',
          contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
      assert.equal(uploadDocxRes.status, 201);
      const savedDocx = uploadDocxRes.body.resumes[uploadDocxRes.body.resumes.length - 1];
      createdFiles.push(savedDocx.storagePath);

      const studentUser = await User.findOne({ email: 'student@hiretrack.io' });
      const downloadPath = `/api/student/resumes/${studentUser._id}/${savedResume._id}/download?preview=true`;

      // 7. Query-string JWT auth must be rejected (401)
      const queryJwtRes = await request(app).get(`${downloadPath}&token=${encodeURIComponent(studentToken)}`);
      assert.equal(queryJwtRes.status, 401);

      // 8. Unauthorized student & unapplied recruiter rejected (403)
      const snehaLogin = await request(app).post('/api/auth/login').send({
        email: 'sneha@hiretrack.io',
        password: 'Password123!',
      });
      assert.equal(snehaLogin.status, 200);
      const otherStudentRes = await request(app)
        .get(downloadPath)
        .set('Authorization', `Bearer ${snehaLogin.body.token}`);
      assert.equal(otherStudentRes.status, 403);

      const unappliedRecruiterLogin = await request(app).post('/api/auth/login').send({
        email: 'talent@finpulse.io',
        password: 'Password123!',
      });
      assert.equal(unappliedRecruiterLogin.status, 200);
      const unappliedRecruiterRes = await request(app)
        .get(downloadPath)
        .set('Authorization', `Bearer ${unappliedRecruiterLogin.body.token}`);
      assert.equal(unappliedRecruiterRes.status, 403);

      // 9. Owner student & applied recruiter authorized via Authorization header with sanitized Content-Disposition
      const ownerDownload = await request(app)
        .get(downloadPath)
        .set('Authorization', `Bearer ${studentToken}`);
      assert.equal(ownerDownload.status, 200);
      assert.equal(ownerDownload.headers['x-content-type-options'], 'nosniff');
      assert.equal(ownerDownload.headers['content-security-policy'], 'sandbox');
      assert.match(ownerDownload.headers['content-disposition'], /^inline; filename="[^"\r\n]+"$/);

      const appliedRecruiterDownload = await request(app)
        .get(downloadPath)
        .set('Authorization', `Bearer ${recruiterToken}`);
      assert.equal(appliedRecruiterDownload.status, 200);

      // Verify path traversal tampered in DB is blocked
      const profileDoc = await StudentProfile.findOne({ user: studentUser._id });
      const sub = profileDoc.resumes.id(savedResume._id);
      sub.storagePath = path.resolve(RESUMES_DIR, '../../package.json');
      await profileDoc.save();
      const traversalRes = await request(app)
        .get(downloadPath)
        .set('Authorization', `Bearer ${studentToken}`);
      assert.equal(traversalRes.status, 403);
    } finally {
      for (const filePath of createdFiles) {
        await fs.unlink(filePath).catch(() => {});
      }
    }
  });

  it('validates inputs, blocks NoSQL operators, enforces numeric/enum/length limits, and rejects invalid ObjectIds & unauthorized updates', async () => {
    // 1. NoSQL operator injection rejected in body and query
    const nosqlBody = await request(app).post('/api/auth/login').send({
      email: { $ne: '' },
      password: { $gt: '' },
    });
    assert.equal(nosqlBody.status, 400);

    const nosqlQuery = await request(app).get('/api/public/jobs?q[$regex]=.*');
    assert.equal(nosqlQuery.status, 400);

    // 2. Invalid types, missing fields, invalid role, excessive lengths on auth/contact
    const badRegister = await request(app).post('/api/auth/register').send({
      name: ['ArrayName'],
      email: 'not-an-email',
      password: '123',
      role: 'admin',
    });
    assert.equal(badRegister.status, 400);

    const longNameReg = await request(app).post('/api/auth/register').send({
      name: 'A'.repeat(120),
      email: 'longname@example.com',
      password: 'Password123!',
    });
    assert.equal(longNameReg.status, 400);

    const badContact = await request(app).post('/api/public/contact').send({
      email: 'guest@example.com',
      subject: 'Hi',
    });
    assert.equal(badContact.status, 400);

    // 3. Invalid MongoDB ObjectIds on route params return 400
    assert.equal((await request(app).get('/api/public/jobs/invalid-id')).status, 400);
    assert.equal((await request(app).get('/api/public/companies/invalid-id')).status, 400);
    assert.equal(
      (await request(app).post('/api/student/apply/invalid-id').set('Authorization', `Bearer ${studentToken}`).send({})).status,
      400
    );
    assert.equal(
      (await request(app).patch('/api/recruiter/applicants/invalid-id/status').set('Authorization', `Bearer ${recruiterToken}`).send({ status: 'shortlisted' })).status,
      400
    );
    assert.equal(
      (await request(app).patch('/api/admin/users/invalid-id').set('Authorization', `Bearer ${adminToken}`).send({ status: 'active' })).status,
      400
    );
    assert.equal(
      (await request(app).patch('/api/notifications/invalid-id/read').set('Authorization', `Bearer ${studentToken}`)).status,
      400
    );

    // 4. Invalid numeric values & ranges (CGPA, percentage, compensation, openings, rating, pagination)
    const badCgpa = await request(app)
      .put('/api/student/profile')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ education: { cgpa: 14.5 } });
    assert.equal(badCgpa.status, 400);

    const badPct = await request(app)
      .put('/api/student/profile')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ education: { percentage: -5 } });
    assert.equal(badPct.status, 400);

    const badJobComp = await request(app)
      .post('/api/recruiter/jobs')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        title: 'Invalid Comp Job',
        opportunityType: 'job',
        category: 'Software Engineering',
        description: 'Valid long enough description for test.',
        location: 'Remote',
        workMode: 'Remote',
        openings: 0,
        compensation: { min: 500000, max: 100000 },
        deadline: new Date(Date.now() + 86400000).toISOString(),
      });
    assert.equal(badJobComp.status, 400);

    const badFeedback = await request(app)
      .post('/api/student/feedback')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ rating: 9, title: 'Great', comment: 'Good experience overall.' });
    assert.equal(badFeedback.status, 400);

    const badQueryLimit = await request(app).get('/api/public/jobs?limit=999&sort=hacked');
    assert.equal(badQueryLimit.status, 400);

    // 5. Excessive text lengths rejected
    const longCoverNote = await request(app)
      .post(`/api/student/apply/${seededJobId}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ coverNote: 'x'.repeat(3500) });
    assert.equal(longCoverNote.status, 400);

    // 6. Invalid enum values rejected
    const badStatus = await request(app)
      .patch('/api/admin/companies/' + seededJobId + '/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'super_verified' });
    assert.equal(badStatus.status, 400);

    const badJobMod = await request(app)
      .patch(`/api/admin/jobs/${seededJobId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'delete_everything' });
    assert.equal(badJobMod.status, 400);

    // 7. Unauthorized updates & mass assignment prevention
    const settingsEscalate = await request(app)
      .patch('/api/auth/settings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ role: 'admin' });
    assert.equal(settingsEscalate.status, 400);

    const studentUser = await User.findOne({ email: 'student@hiretrack.io' });
    const adminUserRoleAttempt = await request(app)
      .patch(`/api/admin/users/${studentUser._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'admin' });
    assert.equal(adminUserRoleAttempt.status, 400);

    // Pending recruiter cannot self-verify company via PUT /api/recruiter/company
    const pendingRecLogin = await request(app).post('/api/auth/login').send({
      email: 'hr@cloudorbit.io',
      password: 'Password123!',
    });
    assert.equal(pendingRecLogin.status, 200);
    const selfVerify = await request(app)
      .put('/api/recruiter/company')
      .set('Authorization', `Bearer ${pendingRecLogin.body.token}`)
      .send({ name: 'CloudOrbit Systems', verificationStatus: 'verified' });
    assert.equal(selfVerify.status, 200);
    assert.equal(selfVerify.body.company.verificationStatus, 'pending');

    // Student cannot edit recruiter job (403)
    const studentEditJob = await request(app)
      .put(`/api/recruiter/jobs/${seededJobId}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ title: 'Hacked Title' });
    assert.equal(studentEditJob.status, 403);
  });

  it('enforces DB integrity: unique emails/applications, numeric fields, expired/closed jobs, transitions, cross-company isolation, and prod DB config', async () => {
    // 1. Production DB config validation & URI redaction
    assert.throws(() => validateDatabaseConfig('', 'production'), /MONGODB_URI.*required in production/);
    assert.throws(() => validateDatabaseConfig('http://bad-uri', 'production'), /valid mongodb/);
    assert.equal(
      redactMongoUri('mongodb+srv://admin:supersecret@cluster.mongodb.net/hiretrack'),
      'mongodb+srv://***:***@cluster.mongodb.net/hiretrack'
    );

    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await assert.rejects(() => connectDB({ forceMemory: true }), /forbidden in production/);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }

    // Verify connection failure on unreachable MongoDB port rejects cleanly
    const badConn = (await import('mongoose')).default.createConnection('mongodb://127.0.0.1:27099/bad_db', {
      serverSelectionTimeoutMS: 250,
    });
    await assert.rejects(() => badConn.asPromise());
    await badConn.close().catch(() => {});

    // 2. Duplicate email rejected cleanly (409)
    const dupReg = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: 'student@hiretrack.io',
      password: 'Password123!',
      role: 'student',
    });
    assert.equal(dupReg.status, 409);

    // 3. Numeric storage & rejection of unsafe legacy non-numeric strings on Mongoose model
    const seededProfile = await StudentProfile.findOne({ 'education.cgpa': 8.7 });
    assert.ok(seededProfile);
    assert.equal(typeof seededProfile.education.cgpa, 'number');

    await assert.rejects(async () => {
      const badProfile = new StudentProfile({
        user: seededProfile.user,
        education: { cgpa: 'N/A' },
      });
      await badProfile.validate();
    });

    // Annualized compensation computed for monthly internship
    const internJob = await Job.findOne({ opportunityType: 'internship' });
    assert.ok(internJob);
    assert.equal(internJob.compensation.annualizedMax, internJob.compensation.max * 12);

    // 4. Duplicate application & invalid resumeId reference rejected
    const snehaLogin = await request(app).post('/api/auth/login').send({
      email: 'sneha@hiretrack.io',
      password: 'Password123!',
    });
    assert.equal(snehaLogin.status, 200);
    const snehaToken = snehaLogin.body.token;

    // Invalid resumeId belonging to no resume on Sneha's profile
    const fakeResumeId = seededProfile.user.toString();
    const badRefApply = await request(app)
      .post(`/api/student/apply/${seededJobId}`)
      .set('Authorization', `Bearer ${snehaToken}`)
      .send({ resumeId: fakeResumeId });
    assert.equal(badRefApply.status, 400);

    // First application succeeds, second duplicate returns 409
    const firstApply = await request(app)
      .post(`/api/student/apply/${seededJobId}`)
      .set('Authorization', `Bearer ${snehaToken}`)
      .send({ coverNote: 'First application' });
    assert.equal(firstApply.status, 201);

    const dupApply = await request(app)
      .post(`/api/student/apply/${seededJobId}`)
      .set('Authorization', `Bearer ${snehaToken}`)
      .send({ coverNote: 'Duplicate attempt' });
    assert.equal(dupApply.status, 409);

    // 5. Expired & closed jobs excluded from public listing and rejected on apply
    const recruiterUser = await User.findOne({ email: 'recruiter@novatech.io' });
    const sampleJob = await Job.findById(seededJobId);
    const expiredJob = await Job.create({
      recruiter: recruiterUser._id,
      company: sampleJob.company,
      title: 'Expired Role Should Not Appear',
      opportunityType: 'job',
      category: 'Software Engineering',
      description: 'This job deadline already passed.',
      location: 'Remote',
      workMode: 'Remote',
      deadline: new Date(Date.now() - 86400000),
      status: 'active',
    });

    const publicList = await request(app).get('/api/public/jobs?q=Expired Role Should Not Appear');
    assert.equal(publicList.status, 200);
    assert.equal(publicList.body.jobs.length, 0);

    const applyExpired = await request(app)
      .post(`/api/student/apply/${expiredJob._id}`)
      .set('Authorization', `Bearer ${snehaToken}`)
      .send({});
    assert.equal(applyExpired.status, 400);

    // 6. Application status transition enforcement (selected -> rejected blocked)
    const snehaApp = await Application.findById(firstApply.body.application._id);
    const selectRes = await request(app)
      .patch(`/api/recruiter/applicants/${snehaApp._id}/status`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ status: 'selected', note: 'Offer extended' });
    assert.equal(selectRes.status, 200);

    const invalidTransition = await request(app)
      .patch(`/api/recruiter/applicants/${snehaApp._id}/status`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ status: 'rejected' });
    assert.equal(invalidTransition.status, 400);

    // 7. Cross-company / unauthorized recruiter isolation
    const finpulseLogin = await request(app).post('/api/auth/login').send({
      email: 'talent@finpulse.io',
      password: 'Password123!',
    });
    assert.equal(finpulseLogin.status, 200);
    const finpulseToken = finpulseLogin.body.token;

    const crossCompanyJobEdit = await request(app)
      .put(`/api/recruiter/jobs/${seededJobId}`)
      .set('Authorization', `Bearer ${finpulseToken}`)
      .send({ title: 'Cross-tenant takeover' });
    assert.equal(crossCompanyJobEdit.status, 404);

    const crossCompanyApplicant = await request(app)
      .patch(`/api/recruiter/applicants/${snehaApp._id}/status`)
      .set('Authorization', `Bearer ${finpulseToken}`)
      .send({ status: 'shortlisted' });
    assert.equal(crossCompanyApplicant.status, 404);

    // 8. Non-destructive legacy audit detects expired active job without mutating DB
    const auditReport = await inspectLegacyData();
    assert.ok(auditReport.expiredActiveJobsCount >= 1);
    assert.equal(auditReport.invalidNumericProfiles.length, 0);
    assert.equal(auditReport.orphanedApplications.length, 0);
  });

  it('completes pagination, job moderation workflow, AI consistency, notifications, real analytics, CSV escaping, and empty DB handling', async () => {
    // 1. Public job pagination & sorting
    const page1 = await request(app).get('/api/public/jobs?page=1&limit=2&sort=salary_desc');
    assert.equal(page1.status, 200);
    assert.equal(page1.body.jobs.length, 2);
    assert.equal(page1.body.pagination.page, 1);
    assert.equal(page1.body.pagination.limit, 2);
    assert.ok(page1.body.pagination.total >= 4);
    assert.ok(page1.body.pagination.pages >= 2);

    const page2 = await request(app).get('/api/public/jobs?page=2&limit=2&sort=salary_desc');
    assert.equal(page2.status, 200);
    assert.ok(page2.body.jobs.length >= 1);
    assert.notEqual(page1.body.jobs[0]._id, page2.body.jobs[0]._id);

    // 2. Job editing & moderation workflow (requireJobApproval=true moves edited active job to pending_approval)
    await PlatformSetting.findOneAndUpdate({ key: 'global' }, { requireJobApproval: true });
    try {
      const editRes = await request(app)
        .put(`/api/recruiter/jobs/${createdJobId}`)
        .set('Authorization', `Bearer ${recruiterToken}`)
        .send({ title: 'Associate TypeScript Developer (Updated)' });
      assert.equal(editRes.status, 200);
      assert.equal(editRes.body.job.status, 'pending_approval');

      // Recruiter cannot bypass moderation by forcing status='active'
      const bypassAttempt = await request(app)
        .patch(`/api/recruiter/jobs/${createdJobId}/status`)
        .set('Authorization', `Bearer ${recruiterToken}`)
        .send({ status: 'active' });
      assert.equal(bypassAttempt.status, 400);

      // Admin approves it back to active
      const adminApprove = await request(app)
        .patch(`/api/admin/jobs/${createdJobId}/moderate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'approve' });
      assert.equal(adminApprove.status, 200);
      assert.equal(adminApprove.body.job.status, 'active');
    } finally {
      await PlatformSetting.findOneAndUpdate({ key: 'global' }, { requireJobApproval: false });
    }

    // 3. Student dashboard & AI endpoints consistency
    const sDash = await request(app)
      .get('/api/student/dashboard')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(sDash.status, 200);
    assert.ok('applied' in sDash.body.stats);
    assert.ok('withdrawn' in sDash.body.stats);

    const aiRecs = await request(app)
      .get('/api/ai/recommendations')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(aiRecs.status, 200);
    assert.ok(Array.isArray(aiRecs.body.recommendedJobs));
    assert.ok(Array.isArray(aiRecs.body.recommendedInternships));

    const prepValid = await request(app)
      .post('/api/ai/interview-questions')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ jobId: seededJobId });
    assert.equal(prepValid.status, 200);
    assert.ok(prepValid.body.prep.technicalQuestions.length >= 1);

    const prepNotFound = await request(app)
      .post('/api/ai/interview-questions')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ jobId: '507f1f77bcf86cd799439011' });
    assert.equal(prepNotFound.status, 404);

    // 4. Notifications pagination, read/unread & recipient isolation
    const notifRes = await request(app)
      .get('/api/notifications?page=1&limit=2')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.pagination);
    assert.ok(notifRes.body.notifications.length >= 1);

    const firstNotifId = notifRes.body.notifications[0]._id;
    const markRead = await request(app)
      .patch(`/api/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(markRead.status, 200);
    assert.equal(markRead.body.notification.isRead, true);

    const markUnread = await request(app)
      .patch(`/api/notifications/${firstNotifId}/unread`)
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(markUnread.status, 200);
    assert.equal(markUnread.body.notification.isRead, false);

    // Recruiter cannot read/modify student's notification
    const crossNotif = await request(app)
      .patch(`/api/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${recruiterToken}`);
    assert.equal(crossNotif.status, 404);

    // 5. Real DB-aggregated analytics & role-scoped CSV export with formula escaping
    const analytics = await request(app)
      .get('/api/reports/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(analytics.status, 200);
    assert.ok(analytics.body.monthlyTrends.length >= 1);
    assert.match(analytics.body.monthlyTrends[0].month, /^\d{4}-\d{2}$/);

    // Recruiter forbidden from exporting student or company reports
    const recExportStudents = await request(app)
      .get('/api/reports/export?type=students')
      .set('Authorization', `Bearer ${recruiterToken}`);
    assert.equal(recExportStudents.status, 403);

    // Formula injection neutralization in CSV export
    await Job.findByIdAndUpdate(createdJobId, { title: '=CMD("calc")' });
    const jobCsv = await request(app)
      .get('/api/reports/export?type=jobs')
      .set('Authorization', `Bearer ${recruiterToken}`);
    assert.equal(jobCsv.status, 200);
    assert.ok(jobCsv.text.includes(`"'=CMD(""calc"")"`));

    // 6. Empty database scenario returns clean 0/[] results without fabricated trends
    await Application.deleteMany({});
    await Job.deleteMany({});
    await Notification.deleteMany({});

    const emptyPublic = await request(app).get('/api/public/jobs');
    assert.equal(emptyPublic.status, 200);
    assert.equal(emptyPublic.body.jobs.length, 0);
    assert.equal(emptyPublic.body.pagination.total, 0);

    const emptyAnalytics = await request(app)
      .get('/api/reports/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(emptyAnalytics.status, 200);
    assert.equal(emptyAnalytics.body.summary.totalPostings, 0);
    assert.equal(emptyAnalytics.body.summary.totalApplications, 0);
    assert.deepEqual(emptyAnalytics.body.monthlyTrends, []);
  });

  it('supports recruiter applicant pagination & student privacy enforcement plus admin pagination', async () => {
    const adminUser = await User.findOne({ email: 'admin@hiretrack.io' });
    const adminToken = signToken(adminUser);

    const recruiterUser = await User.findOne({ email: 'recruiter@novatech.io' });
    assert.ok(recruiterUser);
    const recruiterToken = signToken(recruiterUser);

    const studentUser = await User.findOne({ email: 'student@hiretrack.io' });
    assert.ok(studentUser);
    const studentToken = signToken(studentUser);

    const companyRes = await request(app)
      .get('/api/recruiter/company')
      .set('Authorization', `Bearer ${recruiterToken}`);
    assert.equal(companyRes.status, 200);
    assert.ok(companyRes.body.company?._id);

    // Create a fresh verified job & apply as the student
    const createJob = await request(app)
      .post('/api/recruiter/jobs')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        title: 'Task 8 Privacy Job',
        opportunityType: 'job',
        category: 'Software Engineering',
        description: 'Testing applicant privacy enforcement and pagination responses.',
        location: 'Remote',
        workMode: 'Remote',
        jobType: 'Full-time',
        requiredSkills: ['React', 'Node.js'],
        deadline: new Date(Date.now() + 14 * 86400000).toISOString(),
        openings: 2,
      });
    assert.equal(createJob.status, 201);
    const jobId = createJob.body.job._id;

    const applyRes = await request(app)
      .post(`/api/student/apply/${jobId}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ coverLetter: 'Excited to apply' });
    assert.equal(applyRes.status, 201);
    const appId = applyRes.body.application._id;

    // Hide student profile from recruiters via settings
    const hidePrivacy = await request(app)
      .patch('/api/auth/settings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        privacy: {
          profileVisibleToRecruiters: false,
          resumeVisibleToRecruiters: false,
        },
      });
    assert.equal(hidePrivacy.status, 200);

    // Recruiter applicants list returns pagination & masks hidden student profile
    const listApplicants = await request(app)
      .get('/api/recruiter/applicants?page=1&limit=5')
      .set('Authorization', `Bearer ${recruiterToken}`);
    assert.equal(listApplicants.status, 200);
    assert.equal(listApplicants.body.pagination.page, 1);
    assert.equal(listApplicants.body.pagination.limit, 5);
    assert.equal(listApplicants.body.applicants.length, 1);
    assert.equal(listApplicants.body.applicants[0].profileHiddenByPrivacy, true);
    assert.equal(listApplicants.body.applicants[0].studentProfile, null);

    const inspectApplicant = await request(app)
      .get(`/api/recruiter/applicants/${appId}`)
      .set('Authorization', `Bearer ${recruiterToken}`);
    assert.equal(inspectApplicant.status, 200);
    assert.equal(inspectApplicant.body.profileHiddenByPrivacy, true);
    assert.equal(inspectApplicant.body.studentProfile, null);

    // Admin paginated endpoints return pagination metadata
    const adminUsers = await request(app)
      .get('/api/admin/users?page=1&limit=2')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminUsers.status, 200);
    assert.equal(adminUsers.body.pagination.page, 1);
    assert.equal(adminUsers.body.pagination.limit, 2);
    assert.ok(adminUsers.body.pagination.total >= 3);

    const adminCompanies = await request(app)
      .get('/api/admin/companies?page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminCompanies.status, 200);
    assert.equal(adminCompanies.body.pagination.page, 1);

    const adminJobs = await request(app)
      .get('/api/admin/jobs?page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminJobs.status, 200);
    assert.equal(adminJobs.body.pagination.page, 1);

    const adminLogs = await request(app)
      .get('/api/admin/audit-logs?page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminLogs.status, 200);
    assert.equal(adminLogs.body.pagination.page, 1);
    assert.ok(adminLogs.body.logs.length >= 1);

    // Maintenance mode blocks non-admin API traffic with 503 while allowing admin control & health/login
    const enableMaint = await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ maintenanceMode: true });
    assert.equal(enableMaint.status, 200);

    const blockedPublic = await request(app).get('/api/public/jobs');
    assert.equal(blockedPublic.status, 503);

    const allowedHealth = await request(app).get('/api/health');
    assert.equal(allowedHealth.status, 200);

    const allowedAdminUsers = await request(app)
      .get('/api/admin/users?page=1&limit=2')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(allowedAdminUsers.status, 200);

    const disableMaint = await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ maintenanceMode: false });
    assert.equal(disableMaint.status, 200);
  });

  it('supports HTTP API & SMTP email delivery with failure handling and enforces strict contact rate limits', async () => {
    // 1. Email configuration detection
    assert.equal(isEmailConfigured({}), false);
    assert.equal(
      isEmailConfigured({ emailApiUrl: 'https://mail.example.invalid/send', emailApiKey: 'test-key' }),
      true
    );
    assert.equal(
      isEmailConfigured({ smtpHost: 'smtp.example.invalid', smtpUser: 'mailer', smtpPass: 'secret' }),
      true
    );

    // 2. Unconfigured email fallback returns delivered: false without throwing
    const unconfigured = await sendEmail({
      to: 'qa@example.com',
      subject: 'Test',
      text: 'Hello',
      configOverride: { emailApiUrl: '', emailApiKey: '', smtpHost: '', smtpUser: '', smtpPass: '' },
    });
    assert.equal(unconfigured.delivered, false);
    assert.equal(unconfigured.provider, 'unconfigured');

    // 3. HTTP Email API success & non-2xx failure handling
    const origFetch = globalThis.fetch;
    try {
      let capturedCall = null;
      globalThis.fetch = async (url, init) => {
        capturedCall = { url, init };
        return new Response(JSON.stringify({ id: 'msg_1' }), { status: 202 });
      };

      const apiOk = await sendEmail({
        to: 'qa@example.com',
        subject: 'Verification',
        text: 'Verify',
        configOverride: { emailApiUrl: 'https://api.mail.invalid/v1/send', emailApiKey: 'api-key-123' },
      });
      assert.equal(apiOk.delivered, true);
      assert.equal(apiOk.provider, 'api');
      assert.equal(capturedCall.url, 'https://api.mail.invalid/v1/send');
      assert.equal(capturedCall.init.headers.Authorization, 'Bearer api-key-123');

      globalThis.fetch = async () => new Response('Bad gateway', { status: 502 });
      await assert.rejects(
        () =>
          sendEmail({
            to: 'qa@example.com',
            subject: 'Verification',
            text: 'Verify',
            configOverride: { emailApiUrl: 'https://api.mail.invalid/v1/send', emailApiKey: 'api-key-123' },
          }),
        /status 502/
      );
    } finally {
      globalThis.fetch = origFetch;
    }

    // 4. SMTP (nodemailer) success & failure handling
    try {
      let sentMail = null;
      setSmtpTransportFactory(() => ({
        sendMail: async (msg) => {
          sentMail = msg;
          return { messageId: 'smtp-1' };
        },
      }));
      const smtpOk = await sendEmail({
        to: 'smtp@example.com',
        subject: 'Reset',
        text: 'Reset body',
        configOverride: { smtpHost: 'smtp.invalid', smtpPort: 587, smtpUser: 'u', smtpPass: 'p' },
      });
      assert.equal(smtpOk.delivered, true);
      assert.equal(smtpOk.provider, 'smtp');
      assert.equal(sentMail.to, 'smtp@example.com');

      setSmtpTransportFactory(() => ({
        sendMail: async () => {
          throw new Error('Auth rejected');
        },
      }));
      await assert.rejects(
        () =>
          sendEmail({
            to: 'smtp@example.com',
            subject: 'Reset',
            text: 'Reset body',
            configOverride: { smtpHost: 'smtp.invalid', smtpPort: 587, smtpUser: 'u', smtpPass: 'p' },
          }),
        /SMTP email delivery unavailable/
      );
    } finally {
      resetEmailSender();
    }

    // 5. Strict contact form rate limit (max 5 requests per 15 min)
    for (let i = 0; i < 4; i += 1) {
      const res = await request(app).post('/api/public/contact').send({
        name: `Visitor ${i}`,
        email: `visitor${i}@example.com`,
        subject: 'Support Question',
        message: 'Testing contact form rate limiter threshold.',
      });
      assert.equal(res.status, 201);
    }
    const rateLimited = await request(app).post('/api/public/contact').send({
      name: 'Rate Limited Visitor',
      email: 'limited@example.com',
      subject: 'Too Many Messages',
      message: 'Should exceed the strict contact rate limit of 5 requests.',
    });
    assert.equal(rateLimited.status, 429);
  });
});
