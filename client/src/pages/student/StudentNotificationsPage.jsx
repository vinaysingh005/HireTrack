import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { EmptyState } from '../../components/Common.jsx';

export default function StudentNotificationsPage() {
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, pages: 1 });

  const load = (targetPage = page, onlyUnread = unreadOnly) => {
    const params = new URLSearchParams({ page: String(targetPage), limit: '15' });
    if (onlyUnread) params.set('unreadOnly', 'true');
    apiRequest(`/notifications?${params.toString()}`)
      .then((d) => {
        setNotifications(d.notifications || []);
        setUnreadCount(d.unreadCount || 0);
        setPagination(d.pagination || { total: 0, page: targetPage, limit: 15, pages: 1 });
      })
      .catch((err) => showToast(err.message, 'error'));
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
      role="student"
      title="Notification Center"
      subtitle={`${unreadCount} unread • Stay updated on job alerts, application views, shortlists, and interview schedules.`}
      actions={
        <>
          <button
            onClick={() => {
              setPage(1);
              setUnreadOnly((v) => !v);
            }}
            className="btn-secondary"
          >
            {unreadOnly ? 'Show All' : 'Unread Only'}
          </button>
          <button onClick={markAllRead} className="btn-secondary">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        </>
      }
    >
      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
          description="Alerts about applications and matching jobs will appear here."
        />
      ) : (
        <>
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n._id}
                className={`card flex items-start justify-between gap-4 p-4 ${
                  n.isRead ? 'opacity-75' : 'border-indigo-200 bg-indigo-50/30'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
                    <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                <button onClick={() => toggleRead(n)} className="btn-secondary py-1 text-xs">
                  {n.isRead ? 'Mark Unread' : 'Mark Read'}
                </button>
              </div>
            ))}
          </div>
          {pagination.pages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary py-1.5 text-xs"
              >
                Previous
              </button>
              <span className="text-xs font-semibold text-slate-600">
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.pages}
                onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                className="btn-secondary py-1.5 text-xs"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}
