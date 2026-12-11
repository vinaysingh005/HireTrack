import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockApiRequest = vi.fn();
const mockDownloadAuthorizedFile = vi.fn();
const mockGetToken = vi.fn();
const mockSetToken = vi.fn();

vi.mock('../api/client.js', () => ({
  apiRequest: (...args) => mockApiRequest(...args),
  downloadAuthorizedFile: (...args) => mockDownloadAuthorizedFile(...args),
  fetchAuthorizedBlobUrl: vi.fn(),
  logoutSession: vi.fn().mockResolvedValue(undefined),
  resolveAssetUrl: (p) => p || '',
  getToken: () => mockGetToken(),
  setToken: (...args) => mockSetToken(...args),
}));

import { ToastProvider } from '../context/ToastContext.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { Modal, ConfirmModal, ErrorState, PaginationControls } from '../components/Common.jsx';
import StudentProfilePage from '../pages/student/StudentProfilePage.jsx';
import StudentApplicationsPage from '../pages/student/StudentApplicationsPage.jsx';
import PostJobPage from '../pages/recruiter/PostJobPage.jsx';
import ApplicantsPage from '../pages/recruiter/ApplicantsPage.jsx';
import AdminUsersPage from '../pages/admin/AdminUsersPage.jsx';
import AdminReportsPage from '../pages/admin/AdminReportsPage.jsx';
import NotificationsPage from '../pages/shared/NotificationsPage.jsx';
import { isDemoLoginEnabled } from '../pages/auth/AuthPages.jsx';

function renderWithProviders(ui, { route = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetToken.mockReturnValue('test-jwt-token');
  mockDownloadAuthorizedFile.mockResolvedValue(undefined);
});

describe('Shared UI & Accessibility', () => {
  it('supports Escape key and accessible dialog role in Modal', () => {
    const onClose = vi.fn();
    render(
      <Modal open={true} onClose={onClose} title="Preview Dialog">
        <p>Dialog Body</p>
      </Modal>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Preview Dialog')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Close modal' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('triggers onConfirm and onCancel in ConfirmModal', () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmModal
        open={true}
        onClose={onClose}
        onConfirm={onConfirm}
        title="Block User"
        message="Block this account?"
        confirmLabel="Yes, Block"
        danger={true}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Yes, Block' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders ErrorState retry and PaginationControls navigation', () => {
    const onRetry = vi.fn();
    const onPageChange = vi.fn();
    render(
      <>
        <ErrorState message="Server unavailable" onRetry={onRetry} />
        <PaginationControls pagination={{ page: 1, pages: 3, total: 35 }} onPageChange={onPageChange} />
      </>
    );

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });
});

describe('Student Workflows', () => {
  it('loads and saves complete StudentProfilePage fields and supports error retry', async () => {
    let failFirst = true;
    mockApiRequest.mockImplementation(async (path, opts) => {
      if (path === '/auth/me') {
        return { user: { _id: 's1', name: 'Aarav', role: 'student', email: 'a@example.com' } };
      }
      if (path === '/notifications?limit=1') {
        return { unreadCount: 0, notifications: [] };
      }
      if (path === '/student/profile' && (!opts || !opts.method)) {
        if (failFirst) {
          failFirst = false;
          throw new Error('Network error loading profile');
        }
        return {
          user: { name: 'Aarav Mehta', phone: '9876543210', avatarUrl: '' },
          profile: {
            headline: 'CS Senior',
            bio: 'Full-stack builder',
            location: 'Pune',
            experienceYears: 1,
            education: { degree: 'B.Tech', branch: 'CSE', college: 'COEP', university: 'SPPU', cgpa: 8.7, percentage: 85, graduationYear: 2026 },
            technicalSkills: ['React', 'Node.js'],
            softSkills: ['Teamwork'],
            projects: [],
            certifications: [],
            workExperience: [],
            achievements: ['Dean List'],
            socialLinks: { github: '', linkedin: '', portfolio: '' },
            preferredCategories: ['Software Engineering'],
            preferredWorkModes: ['Remote'],
            completionPercentage: 85,
          },
        };
      }
      if (path === '/student/profile' && opts?.method === 'PUT') {
        return { user: { name: opts.body.name }, profile: { ...opts.body, completionPercentage: 90 } };
      }
      return {};
    });

    renderWithProviders(<StudentProfilePage />);

    await waitFor(() => {
      expect(screen.getAllByText('Network error loading profile').length).toBeGreaterThanOrEqual(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByLabelText('Experience (Years)')).toHaveValue(1);
    });

    fireEvent.change(screen.getByLabelText('Experience (Years)'), { target: { value: '1.5' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Student Profile/i }));

    await waitFor(() => {
      const putCall = mockApiRequest.mock.calls.find(([p, o]) => p === '/student/profile' && o?.method === 'PUT');
      expect(putCall).toBeTruthy();
      expect(putCall[1].body.experienceYears).toBe(1.5);
      expect(putCall[1].body.preferredWorkModes).toEqual(['Remote']);
    });
  });

  it('shows empty state and confirms withdrawal in StudentApplicationsPage', async () => {
    let list = [
      {
        _id: 'app1',
        status: 'applied',
        aiMatchScore: 88,
        createdAt: '2026-04-01T00:00:00.000Z',
        resumeTitle: 'Resume 2026',
        job: { _id: 'job1', title: 'Backend Intern', location: 'Bengaluru', workMode: 'Hybrid' },
        company: { name: 'TechNova' },
      },
    ];

    mockApiRequest.mockImplementation(async (path, opts) => {
      if (path === '/auth/me') return { user: { _id: 's1', name: 'Aarav', role: 'student' } };
      if (path === '/notifications?limit=1') return { unreadCount: 0, notifications: [] };
      if (path === '/student/applications') return { applications: list };
      if (path === '/student/applications/app1/withdraw' && opts?.method === 'PATCH') {
        list = [];
        return { message: 'Withdrawn' };
      }
      return {};
    });

    renderWithProviders(<StudentApplicationsPage />);

    await waitFor(() => {
      expect(screen.getByText('Backend Intern')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Withdraw/i }));
    expect(screen.getByRole('heading', { name: 'Withdraw Application' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Withdraw Application' }));

    await waitFor(() => {
      expect(screen.getByText('No applications submitted yet')).toBeInTheDocument();
    });
  });

  it('paginates notifications and toggles read/unread in NotificationsPage', async () => {
    mockApiRequest.mockImplementation(async (path, opts) => {
      if (path === '/auth/me') return { user: { _id: 'r1', name: 'Recruiter', role: 'recruiter' } };
      if (path === '/notifications?limit=1') return { unreadCount: 1, notifications: [] };
      if (path.startsWith('/notifications?page=')) {
        return {
          notifications: [
            { _id: 'n1', title: 'New Application', message: 'Student applied', type: 'application_submitted', isRead: false, createdAt: '2026-04-01T00:00:00.000Z' },
          ],
          unreadCount: 1,
          pagination: { total: 20, page: 1, limit: 15, pages: 2 },
        };
      }
      if (path === '/notifications/n1/read' && opts?.method === 'PATCH') {
        return { notification: { _id: 'n1', isRead: true } };
      }
      return {};
    });

    renderWithProviders(<NotificationsPage role="recruiter" />);

    await waitFor(() => {
      expect(screen.getByText('New Application')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Mark read/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith('/notifications/n1/read', { method: 'PATCH' });
    });
  });
});

describe('Recruiter & Admin Workflows', () => {
  it('submits complete backend fields on PostJobPage', async () => {
    mockApiRequest.mockImplementation(async (path, opts) => {
      if (path === '/auth/me') return { user: { _id: 'r1', name: 'Recruiter', role: 'recruiter' } };
      if (path === '/notifications?limit=1') return { unreadCount: 0, notifications: [] };
      if (path === '/public/categories-skills') {
        return { jobCategories: [{ name: 'Software Engineering' }], internshipCategories: [{ name: 'Web Development Intern' }] };
      }
      if (path === '/recruiter/jobs' && opts?.method === 'POST') {
        return { job: { _id: 'j99', ...opts.body } };
      }
      return {};
    });

    renderWithProviders(<PostJobPage />);

    await waitFor(() => {
      expect(screen.getByLabelText('Role Title')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Role Title'), { target: { value: 'Platform Engineer' } });
    fireEvent.change(screen.getByLabelText('Min Experience (Years)'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Eligible Graduation Years'), { target: { value: '2025, 2026' } });
    fireEvent.change(screen.getByLabelText('Role Description'), { target: { value: 'Build resilient APIs and distributed services across HireTrack.' } });

    fireEvent.click(screen.getByRole('button', { name: /Publish Opening/i }));

    await waitFor(() => {
      const postCall = mockApiRequest.mock.calls.find(([p, o]) => p === '/recruiter/jobs' && o?.method === 'POST');
      expect(postCall).toBeTruthy();
      expect(postCall[1].body.eligibilityCriteria.minExperienceYears).toBe(2);
      expect(postCall[1].body.eligibilityCriteria.graduationYears).toEqual([2025, 2026]);
    });
  });

  it('respects privacy-hidden student profile and confirms Reject in ApplicantsPage', async () => {
    mockApiRequest.mockImplementation(async (path, opts) => {
      if (path === '/auth/me') return { user: { _id: 'r1', name: 'Recruiter', role: 'recruiter' } };
      if (path === '/notifications?limit=1') return { unreadCount: 0, notifications: [] };
      if (path === '/recruiter/jobs') return { jobs: [{ _id: 'j1', title: 'Frontend Engineer' }] };
      if (path.startsWith('/recruiter/applicants?')) {
        return {
          applicants: [
            {
              _id: 'app9',
              status: 'applied',
              aiMatchScore: 91,
              profileHiddenByPrivacy: true,
              studentProfile: null,
              student: { name: 'Private Student', email: 'priv@example.com' },
              job: { _id: 'j1', title: 'Frontend Engineer' },
            },
          ],
          pagination: { total: 1, page: 1, limit: 15, pages: 1 },
        };
      }
      if (path === '/recruiter/applicants/app9/status' && opts?.method === 'PATCH') {
        return { message: 'Updated' };
      }
      return {};
    });

    renderWithProviders(<ApplicantsPage />);

    await waitFor(() => {
      expect(screen.getByText('Private Student')).toBeInTheDocument();
      expect(screen.getByText(/Profile restricted by student privacy settings/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Reject/i }));
    expect(screen.getByRole('heading', { name: 'Confirm Candidate Rejection' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Rejection' }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith('/recruiter/applicants/app9/status', {
        method: 'PATCH',
        body: { status: 'rejected' },
      });
    });
  });

  it('paginates users with confirmation in AdminUsersPage and handles empty/error AdminReportsPage', async () => {
    let failReports = true;
    mockApiRequest.mockImplementation(async (path, opts) => {
      if (path === '/auth/me') return { user: { _id: 'a1', name: 'Admin', role: 'admin' } };
      if (path === '/notifications?limit=1') return { unreadCount: 0, notifications: [] };
      if (path.startsWith('/admin/users?')) {
        return {
          users: [{ _id: 'u2', name: 'Student User', email: 'stu@example.com', role: 'student', isEmailVerified: true, status: 'active' }],
          pagination: { total: 30, page: 1, limit: 15, pages: 2 },
        };
      }
      if (path === '/admin/users/u2' && opts?.method === 'PATCH') {
        return { user: { _id: 'u2', status: 'blocked' } };
      }
      if (path === '/reports/analytics') {
        if (failReports) {
          failReports = false;
          throw new Error('Analytics timeout');
        }
        return { summary: { totalPostings: 0, totalApplications: 0, shortlisted: 0, selected: 0 }, monthlyTrends: [] };
      }
      return {};
    });

    const { unmount } = renderWithProviders(<AdminUsersPage />);

    await waitFor(() => {
      expect(screen.getByText('Student User')).toBeInTheDocument();
      expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Showing page 1 of 2 (30 total)');
    });

    fireEvent.click(screen.getByRole('button', { name: /Block/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Block Account' }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith('/admin/users/u2', {
        method: 'PATCH',
        body: { status: 'blocked' },
      });
    });

    unmount();

    renderWithProviders(<AdminReportsPage />);

    await waitFor(() => {
      expect(screen.getByText('Analytics timeout')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('No monthly application activity recorded yet.')).toBeInTheDocument();
    });
  });

  it('gates 1-click demo login controls to development or explicit opt-in', () => {
    expect(isDemoLoginEnabled({ DEV: false })).toBe(false);
    expect(isDemoLoginEnabled({ DEV: false, VITE_ENABLE_DEMO_LOGIN: 'false' })).toBe(false);
    expect(isDemoLoginEnabled({ DEV: true })).toBe(true);
    expect(isDemoLoginEnabled({ DEV: false, VITE_ENABLE_DEMO_LOGIN: 'true' })).toBe(true);
  });
});
