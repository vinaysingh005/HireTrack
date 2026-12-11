import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { EmptyState, ErrorState, LoadingState, PaginationControls } from '../../components/Common.jsx';

export default function NotificationsPage({ role = 'student' }) {
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = (targetPage = page, onlyUnread = unreadOnly) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(targetPage), limit: '15' });
    if (onlyUnread) params.set('unreadOnly', 'true');
    apiRequest(`/notifications?${params.toString()}`)
      .then((d) => {
        setNotifications(d.notifications || []);
        setUnreadCount(d.unreadCount || 0);
        setPagination(d.pagination || { total: 0, page: targetPage, limit: 15, pages: 1 });
        window.dispatchEvent(new CustomEvent('notifications:updated'));
      })
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(page, unreadOnly);
  }, [page, unreadOnly]);

  const toggleRead = async (n) => {
    try {
      await apiRequest(`/notifications/${n._id}/${n.isRead ? 'unread' : 'read'}`, { method: 'PATCH' });
      load(page, unreadOnly);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      showToast('All notifications marked as read.');
      load(page, unreadOnly);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <DashboardShell
      role={role}
      title="Notification Center"
      subtitle={`${unreadCount} unread notifications`}
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setUnreadOnly((v) => !v);
            }}
            className="btn-secondary"
          >
            {unreadOnly ? 'Show All' : 'Unread Only'}
          </button>
          <button type="button" onClick={markAllRead} className="btn-secondary" disabled={unreadCount === 0}>
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        </>
      }
    >
      {loading ? (
        <LoadingState label="Loading notifications..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(page, unreadOnly)} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
          description="Alerts relevant to your workspace will appear here."
        />
      ) : (
        <>
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n._id}
                className={`card flex flex-wrap items-start justify-between gap-4 p-4 ${
                  n.isRead ? 'opacity-75' : 'border-indigo-200 bg-indigo-50/30'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="h-2 w-2 rounded-full bg-indigo-600" aria-hidden="true" />}
                    <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                <button type="button" onClick={() => toggleRead(n)} className="btn-secondary py-1 text-xs">
                  {n.isRead ? 'Mark Unread' : 'Mark Read'}
                </button>
              </div>
            ))}
          </div>
          <PaginationControls pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </DashboardShell>
  );
}
