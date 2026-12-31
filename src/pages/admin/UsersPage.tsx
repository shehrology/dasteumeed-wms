import { useEffect, useState } from 'react';
import { getAllProfiles, createProfile, updateProfile } from '../../lib/supabase/queries';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../../contexts/AuthContext';
import type { Profile, UserRole, AccountStatus } from '../../types';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { RoleBadge, UserRoleBadge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { isValidMobile } from '../../lib/utils/helpers';
import { UserPlus, ShieldCheck, Ban, CheckCircle2 , Trash2} from 'lucide-react';
import { PasswordRequirements, isPasswordStrong } from '../../components/ui/PasswordRequirements';

export function AdminUsersPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [pendingDeleteUser, setPendingDeleteUser] = useState<Profile | null>(null);

  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('');
  const [mobile, setMobile] = useState('');
  const [role, setRole] = useState<UserRole>('finance');
  const [status, setStatus] = useState<AccountStatus>('active');
  const { profile: actorProfile } = useAuth();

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

    setSaving(true);
    try {
      const { data, error: fnError } = await supabase.functions.invoke('admin-create-user', {
        body: {
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          mobile: mobile.trim(),
          position: position.trim(),
          role,
          password,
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

      setFullName('');
      setEmail('');
      setPosition('');
      setMobile('');
      setPassword('');
      setRole('finance');
      setSuccess('User account created successfully. They can now log in with their email and password.');
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user account.');
    } finally {
      setSaving(false);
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

  const handleSendResetLink = async (user: Profile) => {
    setError('');
    setSuccess('');
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (resetError) throw resetError;
      setSuccess(`Password reset link sent to ${user.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send password reset link.');
    }
  };

  const handleRoleChange = async (user: Profile, nextRole: UserRole) => {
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
  const handleDeleteUser = async (target: Profile) => {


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
            Create New User
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateProfile} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><Input label="Password" type="password" placeholder="Min 8 chars, A-Z, 0-9, !@#" value={password} onChange={(e) => setPassword(e.target.value)} /><div className="mt-2"><PasswordRequirements password={password} /></div></div>
            <Input label="Email" type="email" placeholder="officer@dasteumeed.org" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="Full Name" placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="Designation (Optional)" placeholder="Finance Secretary" value={position} onChange={(e) => setPosition(e.target.value)} />
            <Input label="Mobile (0300-0000000)" placeholder="0300-0000000" value={mobile} onChange={(e) => setMobile(e.target.value)} />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                <option value="finance">Finance</option>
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
                <th className="py-2 pr-4">2FA</th>
                <th className="py-2 pr-4">Last Activity</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {profiles.map((p, __i) => (
                <tr key={p.id}>
                    <td>{__i + 1}</td>
                  <td className="py-3 pr-4">
                    <div className="mb-0.5"><UserRoleBadge name={p.full_name} role={p.role} /></div>
                    <div className="text-xs text-gray-500">{p.email}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="text-xs text-gray-500">{p.mobile}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <select
                      aria-label={`Role for ${p.email}`}
                      value={p.role}
                      onChange={(e) => handleRoleChange(p, e.target.value as UserRole)}
                      className="rounded border border-gray-300 px-2 py-1 text-xs"
                    >
                      <option value="finance">Finance</option>
                      <option value="president">President</option>
                      <option value="admin">Admin</option>
                  <option value="verification">Verification</option>
                    </select>
                    <div className="mt-1"><RoleBadge role={p.role} /></div>
                  </td>
                  <td className="py-3 pr-4">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${p.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => void handleToggle2FA(p)}
                      className={`px-2 py-0.5 rounded text-xs font-semibold border transition ${(p as any).two_factor_enabled ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100' : 'bg-gray-50 text-gray-600 border-gray-300 hover:bg-gray-100'}`}
                      title="Click to enable/disable Email 2FA for this account"
                    >
                      {(p as any).two_factor_enabled ? '2FA: ON' : '2FA: OFF'}
                    </button>
                  </td>
                  <td className="py-3 pr-4 text-xs text-gray-600">
                    {((p as any).last_seen_at || p.last_login_at)
                      ? new Date((p as any).last_seen_at || p.last_login_at).toLocaleString()
                      : 'Never'}
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => { void handleSendResetLink(p); }}>
                      Reset Link
                    </Button>
                      <Button variant="outline" size="sm" disabled={busyUserId === p.id || p.id === actorProfile?.id} onClick={() => setPendingDeleteUser(p)} className="border-red-300 text-red-700 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5 mr-1" />Delete</Button>
                    <Button variant="outline" size="sm" onClick={() => handleToggleStatus(p)}>
                      {p.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 text-red-600"><Ban className="h-3.5 w-3.5" /> Disable</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-green-700"><CheckCircle2 className="h-3.5 w-3.5" /> Enable</span>
                      )}
                    </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      {pendingDeleteUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-semibold text-gray-900">Permanently Delete User</h3>
                <p className="mt-1 text-sm text-gray-600">
                  Delete <span className="font-medium text-gray-900">{pendingDeleteUser.email}</span>? This permanently removes their Supabase Auth login and profile.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busyUserId === pendingDeleteUser.id}
                onClick={() => setPendingDeleteUser(null)}
              >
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
                {busyUserId === pendingDeleteUser.id ? "Deleting..." : "Delete Permanently"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
