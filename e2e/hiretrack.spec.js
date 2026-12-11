import { test, expect } from '@playwright/test';

const VALID_PDF_BUFFER = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\nReact Node.js JavaScript TypeScript MongoDB\n%%EOF\n'
);

const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41,
  0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
  0x00, 0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d,
  0xb0, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
]);

let e2eServer;

test.beforeAll(async () => {
  const { startE2eServer } = await import('./server.mjs');
  e2eServer = await startE2eServer(5055);
});

test.afterAll(async () => {
  if (e2eServer) {
    await e2eServer.close();
  }
});

async function setupPage(page) {
  const consoleErrors = [];
  const pageErrors = [];
  const serverErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('response', (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  return { consoleErrors, pageErrors, serverErrors };
}

test.describe('HireTrack Full-Stack E2E & Responsive QA', () => {
  test('renders public pages cleanly across desktop, tablet, and mobile viewports with zero console/server errors', async ({ page }) => {
    const telemetry = await setupPage(page);
    const viewports = [
      { name: 'desktop', width: 1280, height: 800 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'mobile', width: 390, height: 844 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ['/', '/jobs', '/internships', '/companies', '/about', '/help', '/contact', '/terms', '/privacy']) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await expect(page.locator('header')).toBeVisible();
        await expect(page.locator('h1').first()).toBeVisible();
        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
        );
        expect(hasOverflow, `Horizontal overflow detected on ${route} at ${vp.name}`).toBe(false);
      }
    }

    // Mobile hamburger drawer navigation works
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const menuBtn = page.getByRole('button', { name: 'Toggle navigation menu' });
    await menuBtn.click();
    await expect(page.getByRole('link', { name: 'Browse Jobs' })).toBeVisible();
    await page.getByRole('link', { name: 'Browse Jobs' }).click();
    await expect(page).toHaveURL(/\/jobs$/);

    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.serverErrors).toEqual([]);

    // Invalid job ID renders accessible ErrorState instead of infinite spinner
    await page.goto('/jobs/507f1f77bcf86cd799439011', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /Retry/i })).toBeVisible();
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.serverErrors).toEqual([]);
  });

  test('completes full student lifecycle: register, verify email, profile, resume upload/preview/download, search, save, apply, withdraw, password change & logout', async ({ page }) => {
    const telemetry = await setupPage(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    const studentEmail = `e2e.student.${Date.now()}@example.com`;
    await page.goto('/register', { waitUntil: 'domcontentloaded' });

    const registerResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/register') && res.request().method() === 'POST'
    );
    await page.getByLabel('Full Name').fill('E2E Student User');
    await page.getByLabel('Email Address').fill(studentEmail);
    await page.getByLabel('Phone Number (optional)').fill('9876543210');
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: /Register as student/i }).click();

    const regRes = await registerResponsePromise;
    expect(regRes.status()).toBe(201);
    const regJson = await regRes.json();
    const verificationToken = regJson.demoVerificationToken;
    expect(verificationToken).toBeTruthy();

    await expect(page).toHaveURL(/\/student\/dashboard$/);

    // Unauthorized access check: student redirected away from recruiter/admin routes
    await page.goto('/admin/users', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await page.goto('/recruiter/dashboard', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/student\/dashboard$/);

    // Verify email via VerifyEmailPage
    await page.goto('/verify-email', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Verification Token').fill(verificationToken);
    await page.getByRole('button', { name: 'Verify Email' }).click();
    await expect(page.getByText(/Email verified successfully/i)).toBeVisible();

    // Update Student Profile
    await page.goto('/student/profile', { waitUntil: 'domcontentloaded' });
    await expect(page.getByLabel('Experience (Years)')).toBeVisible();
    await page.getByLabel('Experience (Years)').fill('1.5');
    await page.getByLabel('City / Location').fill('Bengaluru');
    await page.getByRole('button', { name: /Save Student Profile/i }).click();
    await expect(page.getByText(/Profile saved!/i)).toBeVisible();

    // Upload valid PDF resume, preview in Modal (Escape close), download
    await page.goto('/student/resumes', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Resume Title').fill('E2E Fullstack Resume');
    await page.getByLabel('Resume File').setInputFiles({
      name: 'e2e-resume.pdf',
      mimeType: 'application/pdf',
      buffer: VALID_PDF_BUFFER,
    });
    await page.getByRole('button', { name: 'Upload' }).click();
    await expect(page.getByText('E2E Fullstack Resume')).toBeVisible();

    await page.getByRole('button', { name: /Preview/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download/i }).first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('e2e-resume');

    // Search jobs, view details, bookmark, apply, then withdraw
    await page.goto('/jobs', { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: /View Details/i }).first().click();
    await expect(page.getByRole('button', { name: /Apply Now/i })).toBeVisible();

    await page.getByRole('button', { name: /^Save$/i }).click();
    await expect(page.getByRole('button', { name: /^Saved$/i })).toBeVisible();

    await page.getByRole('button', { name: /Apply Now/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Submit Application/i }).click();

    await expect(page).toHaveURL(/\/student\/applications$/);
    await expect(page.getByRole('button', { name: /Withdraw/i }).first()).toBeVisible();

    await page.getByRole('button', { name: /Withdraw/i }).first().click();
    await page.getByRole('button', { name: 'Withdraw Application' }).click();
    await expect(page.getByText(/withdrawn/i).first()).toBeVisible();

    // Change password in settings and confirm session stays authenticated on navigation
    await page.goto('/student/settings', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Current Password').fill('Password123!');
    await page.getByLabel('New Password (min 6 chars)').fill('NewPass456!');
    await page.getByRole('button', { name: 'Update Password' }).click();
    await expect(page.getByText('Password updated!')).toBeVisible();

    await page.goto('/student/notifications', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Notification Center' })).toBeVisible();

    // Logout & verify protected route redirects to login
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/(login)?$/);
    await page.goto('/student/profile', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login$/);

    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.serverErrors).toEqual([]);
  });

  test('completes recruiter & admin workflows: company setup, verification, job creation, applicant pipeline, reports & audit logs', async ({ page }) => {
    const telemetry = await setupPage(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    const recruiterEmail = `e2e.recruiter.${Date.now()}@example.com`;
    await page.goto('/register', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'recruiter' }).click();
    await page.getByLabel('Full Name').fill('E2E Recruiter');
    await page.getByLabel('Company Name').fill('E2E Horizon Labs');
    await page.getByLabel('Email Address').fill(recruiterEmail);
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: /Register as recruiter/i }).click();

    await expect(page).toHaveURL(/\/recruiter\/dashboard$/);

    // Company setup + PNG logo upload
    await page.goto('/recruiter/company', { waitUntil: 'domcontentloaded' });
    await expect(page.getByLabel('Industry Type')).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles({
      name: 'logo.png',
      mimeType: 'image/png',
      buffer: VALID_PNG_BUFFER,
    });
    await expect(page.getByText(/Company logo updated/i)).toBeVisible();

    await page.getByLabel('Industry Type').fill('Cloud Infrastructure');
    await page.getByLabel('Headquarters Location').fill('Hyderabad');
    await page.getByRole('button', { name: /Save Company Profile/i }).click();
    await expect(page.getByText(/Company profile saved/i)).toBeVisible();

    // Recruiter posts a new opening
    await page.goto('/recruiter/post-job', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Role Title').fill('E2E Distributed Systems Intern');
    await page.getByLabel('Min Experience (Years)').fill('0');
    await page.getByLabel('Role Description').fill('Build scalable distributed telemetry APIs and developer workflows.');
    await page.getByRole('button', { name: /Publish Opening/i }).click();
    await expect(page).toHaveURL(/\/recruiter\/jobs$/);
    await expect(page.getByText('E2E Distributed Systems Intern')).toBeVisible();

    // Seeded Student logs in and applies to the newly posted opening
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('1-Click Demo Accounts')).toHaveCount(0);
    await page.getByLabel('Email').fill('student@hiretrack.io');
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/student\/dashboard$/);

    await page.goto('/jobs?q=Distributed', { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: /View Details/i }).first().click();
    await page.getByRole('button', { name: /Apply Now/i }).click();
    await page.getByRole('button', { name: /Submit Application/i }).click();
    await expect(page).toHaveURL(/\/student\/applications$/);

    // Recruiter logs back in, filters applicants & shortlists
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Email').fill(recruiterEmail);
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/recruiter\/dashboard$/);

    await page.goto('/recruiter/applicants', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('strong', { hasText: 'E2E Distributed Systems Intern' }).first()).toBeVisible();
    await page.getByRole('button', { name: /Shortlist/i }).first().click();
    await expect(page.getByText(/updated to shortlisted/i)).toBeVisible();

    await page.goto('/recruiter/notifications', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Notification Center' })).toBeVisible();
    await expect(page.getByText(/Welcome to HireTrack!/i)).toBeVisible();

    // Admin logs in, verifies E2E Horizon Labs, checks jobs/users/reports/audit-logs
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Email').fill('admin@hiretrack.io');
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto('/admin/companies?q=Horizon', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Search companies').fill('Horizon');
    await page.getByRole('button', { name: 'Filter Companies' }).click();
    await expect(page.getByText('E2E Horizon Labs')).toBeVisible();
    await page.getByRole('button', { name: /^Verify$/i }).first().click();
    await page.getByRole('button', { name: 'Verify Company' }).click();
    await expect(page.getByText(/marked as verified/i)).toBeVisible();

    await page.goto('/admin/jobs', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('E2E Distributed Systems Intern')).toBeVisible();

    await page.goto('/admin/users', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('E2E Recruiter')).toBeVisible();

    await page.goto('/admin/reports', { waitUntil: 'domcontentloaded' });
    const csvDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Student Registrations CSV' }).click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toContain('students.csv');

    await page.goto('/admin/audit-logs', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(/E2E Horizon Labs -> verified/i)).toBeVisible();

    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.serverErrors).toEqual([]);
  });
});
