import React, { useEffect, useState } from 'react';
import { Ban, CheckCircle, Edit, Users } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import {
  ConfirmModal,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  PaginationControls,
  StatusBadge,
} from '../../components/Common.jsx';

export default function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, pages: 1 });
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [confirmUser, setConfirmUser] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = (targetPage = page) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(targetPage), limit: '15' });
    if (roleFilter) params.set('role', roleFilter);
    if (statusFilter) params.set('status', statusFilter);
    if (q.trim()) params.set('q', q.trim());

    apiRequest(`/admin/users?${params.toString()}`)
      .then((d) => {
        setUsers(d.users || []);
        setPagination(d.pagination || { total: d.users?.length || 0, page: targetPage, limit: 15, pages: 1 });
      })
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(page);
  }, [roleFilter, statusFilter, page]);

  const confirmToggleBlock = async () => {
    if (!confirmUser) return;
    const next = confirmUser.status === 'active' ? 'blocked' : 'active';
    setBusy(true);
    try {
      await apiRequest(`/admin/users/${confirmUser._id}`, { method: 'PATCH', body: { status: next } });
      showToast(`User ${confirmUser.email} marked ${next}.`);
      setConfirmUser(null);
      load(page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest(`/admin/users/${editing._id}`, {
        method: 'PATCH',
        body: { name: editing.name, phone: editing.phone, isEmailVerified: editing.isEmailVerified },
      });
      showToast('User details updated.');
      setEditing(null);
      load(page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell role="admin" title="User Management" subtitle="Manage student and recruiter accounts, edit details, or block/activate accounts.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          load(1);
        }}
        className="card mb-6 grid gap-3 p-4 sm:grid-cols-4"
      >
        <div>
          <label htmlFor="admin-user-q" className="sr-only">Search users</label>
          <input id="admin-user-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email..." className="input-field" />
        </div>
        <div>
          <label htmlFor="admin-user-role" className="sr-only">Filter by role</label>
          <select id="admin-user-role" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="">All Roles</option>
            <option value="student">Students</option>
            <option value="recruiter">Recruiters</option>
            <option value="admin">Admins</option>
          </select>
        </div>
        <div>
          <label htmlFor="admin-user-status" className="sr-only">Filter by status</label>
          <select id="admin-user-status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
        <button type="submit" className="btn-primary">Search</button>
      </form>

      {loading ? (
        <LoadingState label="Loading platform users..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(page)} />
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="No matching users" description="Adjust your search or role filters to find users." />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Verified</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 capitalize">{u.role}</td>
                    <td className="px-4 py-3 text-xs">{u.isEmailVerified ? 'Yes' : 'No'}</td>
                    <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button type="button" onClick={() => setEditing(u)} className="btn-secondary py-1 text-xs">
                        <Edit className="h-3.5 w-3.5" /> Edit
                      </button>
                      {u.role !== 'admin' && (
                        <button type="button" onClick={() => setConfirmUser(u)} className="btn-secondary py-1 text-xs">
                          {u.status === 'active' ? (
                            <><Ban className="h-3.5 w-3.5 text-rose-500" /> Block</>
                          ) : (
                            <><CheckCircle className="h-3.5 w-3.5 text-emerald-500" /> Activate</>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit User Details">
        {editing && (
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <label htmlFor="edit-user-name" className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
              <input id="edit-user-name" required minLength={2} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input-field" />
            </div>
            <div>
              <label htmlFor="edit-user-phone" className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
              <input id="edit-user-phone" value={editing.phone || ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} className="input-field" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(editing.isEmailVerified)} onChange={(e) => setEditing({ ...editing, isEmailVerified: e.target.checked })} />
              Email Verified
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={busy} className="btn-primary">Save</button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(confirmUser)}
        onClose={() => setConfirmUser(null)}
        onConfirm={confirmToggleBlock}
        title={confirmUser?.status === 'active' ? 'Block User Account' : 'Activate User Account'}
        message={
          confirmUser?.status === 'active'
            ? `Block ${confirmUser?.name} (${confirmUser?.email})? This immediately revokes all active sessions.`
            : `Re-activate ${confirmUser?.name} (${confirmUser?.email})?`
        }
        confirmLabel={confirmUser?.status === 'active' ? 'Block Account' : 'Activate Account'}
        danger={confirmUser?.status === 'active'}
        busy={busy}
      />
    </DashboardShell>
  );
}
