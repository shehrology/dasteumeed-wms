import { useEffect, useState } from 'react';
import { getAllProfiles } from '../../lib/supabase/queries';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../../contexts/AuthContext';
import type { Profile, UserRole } from '../../types';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { RoleBadge, UserRoleBadge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { isValidMobile } from '../../lib/utils/helpers';
import { getRoleDisplayName } from '../../lib/utils/roleColors';
import { UserPlus, ShieldCheck, Ban, CheckCircle2, Trash2, AlertTriangle, KeyRound } from 'lucide-react';
import { PasswordRequirements, isPasswordStrong } from '../../components/ui/PasswordRequirements';

const SINGLE_SEAT_ROLES: UserRole[] = ['admin', 'president', 'finance', 'information_secretary', 'chairman_committee'];

export function AdminUsersPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [pendingDeleteUser, setPendingDeleteUser] = useState<Profile | null>(null);
  const [pendingReplaceHolder, setPendingReplaceHolder] = useState<Profile | null>(null);

  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('');
  const [mobile, setMobile] = useState('');
  const [role, setRole] = useState<UserRole>('verification');
  const { profile: actorProfile, signOut } = useAuth();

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
    void loadUsers();
  }, []);

  const executeCreateOrReplace = async (replaceExisting: boolean) => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const { data, error: fnError } = await supabase.functions.invoke('admin-create-user', {
        body: {
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          mobile: mobile.trim(),
          position: position.trim(),
          role,
          password,
          replace_existing: replaceExisting,
        },
      });

      if (fnError) {
        let msg = fnError.message || 'Failed to create user account.';
        try {
          const ctx = (fnError as any).context;
          if (ctx && typeof ctx.json === 'function') {
            const parsed = await ctx.json();
            if (parsed?.error) msg = parsed.error;
          }
        } catch {}
        throw new Error(msg);
      }
      if ((data as any)?.error) {
        throw new Error((data as any).error);
      }

      const wasSelfReplaced = Boolean((data as any)?.replacedSelf);
      const wasReplaced = Boolean((data as any)?.replaced);

      setFullName('');
      setEmail('');
      setPosition('');
      setMobile('');
      setPassword('');
      setRole('verification');
      setPendingReplaceHolder(null);

      if (wasSelfReplaced) {
        await signOut();
        window.location.replace('/login');
        return;
      }

      setSuccess(
        wasReplaced
          ? `${getRoleDisplayName(role)} account replaced successfully. Previous holder's login access is disabled while all historical records and creator names remain preserved.`
          : 'User account created successfully. They can now log in with their email and password.'
      );
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user account.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email.trim() || !fullName.trim()) {
      setError('Full name and email address are required.');
      return;
    }
    if (!isValidMobile(mobile.trim())) {
      setError('Mobile must match format 0300-0000000.');
      return;
    }
    if (!isPasswordStrong(password)) {
      setError('Password must meet all security requirements (8+ chars, uppercase, number, special character).');
      return;
    }

    if (SINGLE_SEAT_ROLES.includes(role)) {
      const activeHolder = profiles.find((p) => p.role === role && p.status === 'active');
      if (activeHolder) {
        setPendingReplaceHolder(activeHolder);
        return;
      }
    }

    await executeCreateOrReplace(false);
  };

  const handleToggleStatus = async (user: Profile) => {
    setError('');
    setSuccess('');
    setBusyUserId(user.id);
    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    try {
      const { data, error: fnError } = await supabase.functions.invoke('admin-manage-user-status', {
        body: { userId: user.id, status: nextStatus },
      });
      if (fnError) {
        let msg = fnError.message || 'Failed to update account status.';
        try {
          const ctx = (fnError as any).context;
          if (ctx && typeof ctx.json === 'function') {
            const parsed = await ctx.json();
            if (parsed?.error) msg = parsed.error;
          }
        } catch {}
        throw new Error(msg);
      }
      if ((data as any)?.error) throw new Error((data as any).error);

      setSuccess(
        nextStatus === 'disabled'
          ? `${user.full_name} (${user.email}) has been disabled. Login access is revoked and all historical data remains intact.`
          : `${user.full_name} (${user.email}) has been enabled and can log in again.`
      );
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSendResetLink = async (user: Profile) => {
    setError('');
    setSuccess('');
    setBusyUserId(user.id);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) throw resetError;
      setSuccess(`Secure password reset link sent to ${user.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send password reset link.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (target: Profile) => {
    setError('');
    setSuccess('');
    setBusyUserId(target.id);
    try {
      const { data, error: fnError } = await supabase.functions.invoke('admin-delete-user', {
        body: { userId: target.id, email: target.email },
      });
      if (fnError) {
        let msg = fnError.message || 'Failed to delete user.';
        try {
          const ctx = (fnError as any).context;
          if (ctx && typeof ctx.json === 'function') {
            const parsed = await ctx.json();
            if (parsed?.error) msg = parsed.error;
          }
        } catch {}
        throw new Error(msg);
      }
      if ((data as any)?.error) throw new Error((data as any).error);

      setProfiles((prev) => prev.filter((item) => item.id !== target.id));
      setSuccess(`Permanently deleted Verification account ${target.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggle2FA = async (user: Profile) => {
    setError('');
    setSuccess('');
    const current = Boolean((user as any).two_factor_enabled);
    const next = !current;
    try {
      const { error: updErr } = await supabase
        .from('profiles')
        .update({ two_factor_enabled: next })
        .eq('id', user.id);
      if (updErr) throw updErr;
      setSuccess(`Updated 2FA for ${user.email} to ${next ? 'ENABLED' : 'DISABLED'}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update 2FA setting.');
    }
  };

  if (loading) {
    return <LoadingSpinner message="Loading user profiles..." />;
  }

  const activeHolderForSelectedRole = SINGLE_SEAT_ROLES.includes(role)
    ? profiles.find((p) => p.role === role && p.status === 'active')
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-sm text-gray-500">
            Single active seat for Admin, President, Finance, Information Secretary &amp; Chairman Committee (replace safely without losing history); multiple accounts allowed for Verification.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded bg-primary-50 text-primary-700 text-xs font-medium">
          {profiles.length} Users
        </span>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>}
      {success && <div className="p-3 rounded-lg bg-green-50 text-green-700 text-sm border border-green-200">{success}</div>}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="h-4 w-4" />
            Create / Replace User Account
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateProfile} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Input
                label="Password"
                type="password"
                placeholder="Min 8 chars, A-Z, 0-9, !@#"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <div className="mt-2"><PasswordRequirements password={password} /></div>
            </div>
            <Input label="Email" type="email" placeholder="officer@dasteumeed.org" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="Full Name" placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="Designation (Optional)" placeholder="Finance Secretary" value={position} onChange={(e) => setPosition(e.target.value)} />
            <Input label="Mobile (0300-0000000)" placeholder="0300-0000000" value={mobile} onChange={(e) => setMobile(e.target.value)} />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="verification">Verification (Multiple Allowed)</option>
                <option value="information_secretary">Information Secretary (Single Active Seat)</option>
                <option value="chairman_committee">Chairman Committee (Single Active Seat)</option>
                <option value="finance">Finance Officer (Single Active Seat)</option>
                <option value="president">President (Single Active Seat)</option>
                <option value="admin">Administrator (Single Active Seat)</option>
              </select>
              {activeHolderForSelectedRole && (
                <p className="mt-1 text-[11px] text-amber-700">
                  Active holder: <strong>{activeHolderForSelectedRole.full_name}</strong> — submitting will prompt to safely replace them.
                </p>
              )}
            </div>
            <div className="md:col-span-3 flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving
                  ? 'Processing...'
                  : activeHolderForSelectedRole
                    ? `Replace Active ${getRoleDisplayName(role)}`
                    : 'Create User Account'}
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
          <table className="min-w-[680px] w-full divide-y divide-gray-200 text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-4">Name / Email</th>
                <th className="py-2 pr-4">Mobile</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">2FA</th>
                <th className="py-2 pr-4">Last Activity</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {profiles.map((p, idx) => {
                const isProtectedRole = SINGLE_SEAT_ROLES.includes(p.role);
                const isSelf = p.id === actorProfile?.id;
                const isBusy = busyUserId === p.id;
                const hasOtherActiveSeatHolder =
                  p.status === 'disabled' &&
                  isProtectedRole &&
                  profiles.some((other) => other.role === p.role && other.status === 'active' && other.id !== p.id);
                return (
                  <tr key={p.id} className={p.status === 'disabled' ? 'bg-gray-50/70' : ''}>
                    <td className="py-3 pr-3 text-xs text-gray-500">{idx + 1}</td>
                    <td className="py-3 pr-4">
                      <div className="mb-0.5"><UserRoleBadge name={p.full_name} role={p.role} /></div>
                      <div className="text-xs text-gray-500">{p.email}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-gray-600">{p.mobile}</td>
                    <td className="py-3 pr-4">
                      <RoleBadge role={p.role} />
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          p.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => void handleToggle2FA(p)}
                        className={`px-2 py-0.5 rounded text-xs font-semibold border transition ${
                          (p as any).two_factor_enabled
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                            : 'bg-gray-50 text-gray-600 border-gray-300 hover:bg-gray-100'
                        }`}
                        title="Click to enable/disable Email 2FA for this account"
                      >
                        {(p as any).two_factor_enabled ? '2FA: ON' : '2FA: OFF'}
                      </button>
                    </td>
                    <td className="py-3 pr-4 text-xs text-gray-600 whitespace-nowrap">
                      {((p as any).last_seen_at || p.last_login_at)
                        ? new Date((p as any).last_seen_at || p.last_login_at).toLocaleString()
                        : 'Never'}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy || p.status === 'disabled'}
                          onClick={() => { void handleSendResetLink(p); }}
                          title={p.status === 'disabled' ? 'Enable account before sending a reset link' : 'Send password reset link'}
                        >
                          <KeyRound className="h-3.5 w-3.5 mr-1" />
                          Reset Link
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy || isProtectedRole || isSelf}
                          onClick={() => setPendingDeleteUser(p)}
                          className="border-red-300 text-red-700 hover:bg-red-50 disabled:opacity-40"
                          title={
                            isProtectedRole
                              ? 'Permanent deletion is disabled for Admin, President, Finance, Information Secretary & Chairman Committee to preserve historical records. Use Replace or Disable instead.'
                              : 'Permanently delete this Verification account'
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          Delete
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy || (isSelf && p.status === 'active') || hasOtherActiveSeatHolder}
                          onClick={() => { void handleToggleStatus(p); }}
                          title={isSelf && p.status === 'active' ? 'Cannot disable your own active Admin account' : hasOtherActiveSeatHolder ? 'Another active user already holds this seat. Use Replace to switch holders.' : ''}
                        >
                          {p.status === 'active' ? (
                            <span className="inline-flex items-center gap-1 text-red-600">
                              <Ban className="h-3.5 w-3.5" /> Disable
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Enable
                            </span>
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Replace Account Confirmation Modal */}
      {pendingReplaceHolder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-amber-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-gray-900">
                  Replace Active {getRoleDisplayName(role)} Account?
                </h3>
                <p className="text-sm text-gray-600">
                  <strong>{pendingReplaceHolder.full_name}</strong> ({pendingReplaceHolder.email}) is currently the active{' '}
                  <strong>{getRoleDisplayName(role)}</strong>.
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-950 space-y-1.5">
              <p className="font-semibold">What will happen safely &amp; atomically:</p>
              <ul className="list-disc pl-4 space-y-1">
                <li><strong>{pendingReplaceHolder.full_name}</strong> will immediately lose login access (marked Disabled, never deleted).</li>
                <li><strong>{fullName}</strong> ({email}) will become the new active {getRoleDisplayName(role)} with full access to all existing {getRoleDisplayName(role)} operational data and notifications.</li>
                <li>All historical records, transactions, notifications, and audit logs will remain 100% intact and continue showing <strong>{pendingReplaceHolder.full_name}</strong> as their original author.</li>
              </ul>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" disabled={saving} onClick={() => setPendingReplaceHolder(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => { void executeCreateOrReplace(true); }}
                className="bg-amber-600 text-white hover:bg-amber-700"
              >
                {saving ? 'Replacing...' : `Confirm & Replace ${getRoleDisplayName(role)}`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal (Verification Only) */}
      {pendingDeleteUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-semibold text-gray-900">Permanently Delete Verification User</h3>
                <p className="mt-1 text-sm text-gray-600">
                  Delete <span className="font-medium text-gray-900">{pendingDeleteUser.full_name} ({pendingDeleteUser.email})</span>? This permanently removes their login and profile. Shared organization records are not affected.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busyUserId === pendingDeleteUser.id} onClick={() => setPendingDeleteUser(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={busyUserId === pendingDeleteUser.id}
                onClick={() => {
                  const target = pendingDeleteUser;
                  setPendingDeleteUser(null);
                  void handleDeleteUser(target);
                }}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                {busyUserId === pendingDeleteUser.id ? 'Deleting...' : 'Delete Permanently'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}