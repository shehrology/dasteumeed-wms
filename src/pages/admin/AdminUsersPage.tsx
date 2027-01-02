import { useEffect, useState } from 'react';
import { getAllProfiles, createProfile, updateProfile } from '../../lib/supabase/queries';
import { supabase } from '../../lib/supabase/client';
import type { Profile, UserRole, AccountStatus } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { canAssignRole, sendPasswordResetLinkOnly } from '../../lib/auth/sessionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { RoleBadge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { isValidMobile } from '../../lib/utils/helpers';
import { UserPlus, ShieldCheck, Ban, Trash2, CheckCircle2 } from 'lucide-react';

export function AdminUsersPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [authUserId, setAuthUserId] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('');
  const [mobile, setMobile] = useState('');
  const [role, setRole] = useState<UserRole>('finance_officer');
  const [status, setStatus] = useState<AccountStatus>('active');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAllProfiles();
      setProfiles(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!authUserId.trim()) {
      setError('Supabase Auth User UID is required.');
      return;
    }
    const cleanUid = authUserId.trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanUid)) {
      setError('Supabase Auth User UID must be a valid UUID (from Auth Users).');
      return;
    }
    if (!email.trim() || !fullName.trim()) {
      setError('Email and full name are required.');
      return;
    }
    if (!isValidMobile(mobile.trim())) {
      setError('Mobile must match format 0300-0000000.');
      return;
    }

    setSubmitting(true);
    try {
      await createProfile({
        id: authUserId.trim(),
        email: email.trim().toLowerCase(),
        full_name: fullName.trim(),
        position: position.trim() || null,
        avatar_url: null,
        mobile: mobile.trim(),
        role,
        status,
      });
      setAuthUserId('');
      setEmail('');
      setFullName('');
      setPosition('');
      setMobile('');
      setRole('finance_officer');
      setStatus('active');
      setSuccess('User profile created and linked to Auth UID.');
      await loadUsers();
    } catch (err) {
      setError((err as any)?.message || (err as any)?.details || 'Failed to create user profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: Profile) => {
    setError('');
    setSuccess('');
    const nextStatus: AccountStatus = user.status === 'active' ? 'disabled' : 'active';
    try {
      await updateProfile(user.id, { status: nextStatus });
      setSuccess(`Updated ${user.email} status to ${nextStatus}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

    const { user: actorUser, profile: actorProfile } = useAuth();
    const handleResetPasswordLink = async (target: Profile) => {
    setError(''); setSuccess('');
    try {
      await sendPasswordResetLinkOnly({
        email: target.email,
        targetUserId: target.id,
        actorId: actorUser?.id ?? null,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setSuccess(`Sent password reset link to ${target.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reset link.');
    }
  };
  const handleDeleteUser = async (target: Profile) => {
    const confirmed = window.confirm(
      "Delete user " + target.email + " permanently? This removes their Auth login and profile."
    );
    if (!confirmed) return;

    setError("");
    setSuccess("");
    setBusyUserId(target.id);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const baseUrl = (import.meta.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
      if (!baseUrl || !token) throw new Error("Missing active session or Supabase URL.");

      const res = await fetch(baseUrl + "/functions/v1/admin-delete-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
          apikey: anonKey,
        },
        body: JSON.stringify({ userId: target.id, email: target.email }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || payload?.error) {
        throw new Error(payload?.error || "Failed to delete user.");
      }

      setProfiles((prev) => prev.filter((item) => item.id !== target.id));
      setSuccess("Deleted user " + target.email + ".");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user.");
    } finally {
      setBusyUserId(null);
    }
  };
  const handleRoleChange = async (user: Profile, nextRole: UserRole) => {
    if (!canAssignRole(actorProfile?.role, user.role)) { setError('Role changes are restricted to administrators.'); return; }
    setError('');
    setSuccess('');
    try {
      await updateProfile(user.id, { role: nextRole });
      setSuccess(`Updated ${user.email} role to ${nextRole}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    }
  };

  if (loading) {
    return <LoadingSpinner message="Loading user profiles..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-sm text-gray-500">Assign roles, and manage account status.</p>
        </div>
        <span className="px-2.5 py-1 rounded bg-primary-50 text-primary-700 text-xs font-medium">{profiles.length} Users</span>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>}
      {success && <div className="p-3 rounded-lg bg-green-50 text-green-700 text-sm border border-green-200">{success}</div>}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="h-4 w-4" />
            Map Auth User to Profile
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateProfile} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input label="Supabase Auth User UID" placeholder="UUID from Auth Users" value={authUserId} onChange={(e) => setAuthUserId(e.target.value)} />
            <Input label="Email" type="email" placeholder="officer@dasteumeed.org" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="Full Name" placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="Designation (Optional)" placeholder="Finance Secretary" value={position} onChange={(e) => setPosition(e.target.value)} />
            <Input label="Mobile (0300-0000000)" placeholder="0300-0000000" value={mobile} onChange={(e) => setMobile(e.target.value)} />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                <option value="finance_officer">Finance</option>
                <option value="president">President</option>
                <option value="admin">Admin</option>
                  <option value="verification">Verification</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as AccountStatus)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                <option value="active">Active</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? 'Saving...' : 'Save Profile'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" />
            Registered Profiles
          </CardTitle>
        </CardHeader>
        <CardContent className="w-full max-w-full overflow-x-auto">
          <table className="min-w-[640px] w-full divide-y divide-gray-200 text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th>#</th>
                <th className="py-2 pr-4">Name / Email</th>
                <th className="py-2 pr-4">Mobile</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {profiles.map((p, __i) => (
                <tr key={p.id}>
                    <td>{__i + 1}</td>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-gray-900">{p.full_name}</div>
                    <div className="text-xs text-gray-500">{p.email}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="text-xs text-gray-500">{p.mobile}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <select
                      aria-label={`Role for ${p.email}`}
                      value={p.role}
                      disabled={!canAssignRole(actorProfile?.role, p.role)} onChange={(e) => handleRoleChange(p, e.target.value as UserRole)}
                      className="rounded border border-gray-300 px-2 py-1 text-xs"
                    >
                      <option value="finance_officer">finance</option>
                      <option value="president">President</option>
                  <option value="verification">Verification</option>
                      <option value="admin">admin</option>
                    </select>
                    <div className="mt-1"><RoleBadge role={p.role} /></div>
                  </td>
                  <td className="py-3 pr-4">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${p.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => handleToggleStatus(p)}>
                      {p.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 text-red-600"><Ban className="h-3.5 w-3.5" /> Disable</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-green-700"><CheckCircle2 className="h-3.5 w-3.5" /> Enable</span>
                      )}
                    </Button>
                      <button type="button" onClick={() => void handleResetPasswordLink(p)} className="ml-2 rounded border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50">Reset Link</button>
                    <button type="button" disabled={busyUserId === p.id || p.id === actorProfile?.id} onClick={() => void handleDeleteUser(p)} className="ml-2 inline-flex items-center gap-1 rounded border border-red-300 px-2 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );

}

