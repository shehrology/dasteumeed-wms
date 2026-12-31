import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, STORAGE_BUCKETS } from '../lib/supabase/client';
import { updateProfile } from '../lib/supabase/queries';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { RoleBadge, UserRoleBadge } from '../components/ui/Badge';
import {
  PasswordRequirements,
  DEFAULT_PASSWORD_POLICY,
  PasswordPolicy,
  normalizePasswordPolicy,
  evaluatePasswordRules,
  isPasswordStrong,
} from '../components/ui/PasswordRequirements';
import { formatDate, getInitials, isValidMobile } from '../lib/utils/helpers';
import { Shield, Lock, Camera, Trash2 } from 'lucide-react';

export function ProfilePage() {
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [signedAvatarUrl, setSignedAvatarUrl] = useState<string>('');
  const { profile, user, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string>('');
  const [avatarSaving, setAvatarSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [passwordPolicy, setPasswordPolicy] = useState<PasswordPolicy>(DEFAULT_PASSWORD_POLICY);

  useEffect(() => {
    let active = true;
    const loadPolicy = async () => {
      try {
        const { data, error } = await supabase
          .from('config_settings')
          .select('value')
          .eq('category', 'security')
          .eq('key', 'password_policy')
          .maybeSingle();
        if (error) return;
        if (active && data?.value) {
          setPasswordPolicy(normalizePasswordPolicy(data.value));
        }
      } catch {
        // ignore policy fetch failure
      }
    };
    void loadPolicy();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setMobile(profile.mobile || '');
    }
  }, [profile]);

  const currentAvatarUrl = ((profile as any)?.avatar_url || '') as string;

  useEffect(() => {
    return () => {
      if (avatarPreview && avatarPreview.startsWith('blob:')) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    setSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, or WEBP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Profile picture must be 2 MB or smaller.');
      return;
    }
    if (avatarPreview && avatarPreview.startsWith('blob:')) {
      URL.revokeObjectURL(avatarPreview);
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleAvatarUpload = async () => {
    setError('');
    setSuccess('');
    if (!user?.id) {
      setError('User session not found.');
      return;
    }
    if (!avatarFile) {
      setError('Please choose an image first.');
      return;
    }
    setAvatarSaving(true);
    try {
      const ext = (avatarFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const filePath = `${user.id}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKETS.AVATARS)
        .upload(filePath, avatarFile, { upsert: true, contentType: avatarFile.type });
      if (uploadError) throw uploadError;

      const { data: pubData } = supabase.storage
        .from(STORAGE_BUCKETS.AVATARS)
        .getPublicUrl(filePath);
      const publicUrl = `${pubData.publicUrl}?t=${Date.now()}`;

      await updateProfile(user.id, { avatar_url: publicUrl } as any);
      await refreshProfile();
      setAvatarFile(null);
      setAvatarPreview('');
      setSuccess('Profile picture updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload profile picture.');
    } finally {
      setAvatarSaving(false);
    }
  };

  const handleAvatarRemove = async () => {
    setError('');
    setSuccess('');
    if (!user?.id) return;
    setAvatarSaving(true);
    try {
      await updateProfile(user.id, { avatar_url: null } as any);
      await refreshProfile();
      setAvatarFile(null);
      setAvatarPreview('');
      setSuccess('Profile picture removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove profile picture.');
    } finally {
      setAvatarSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!user?.id) {
      setError('User session not found.');
      return;
    }
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!isValidMobile(mobile.trim())) {
      setError('Please enter a valid mobile number (0300-0000000).');
      return;
    }

    setSaving(true);
    try {
      await updateProfile(user.id, {
        full_name: fullName.trim(),
        mobile: mobile.trim(),
      });
      await refreshProfile();
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    const email = profile?.email || user?.email;
    if (!currentPassword) {
      setPwError('Current password is required.');
      return;
    }
    if (!email) {
      setPwError('User email not found.');
      return;
    }
    const failedRule = evaluatePasswordRules(newPassword, passwordPolicy).find((r) => !r.passed);
    if (failedRule) {
      setPwError(`Password requirement not met: ${failedRule.label}.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
      if (verifyError) {
        setPwError('Current password is incorrect.');
        return;
      }
      const { error: authError } = await supabase.auth.updateUser({ password: newPassword });
      if (authError) throw authError;
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess('Password updated successfully.');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const passwordStrong = isPasswordStrong(newPassword, passwordPolicy);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Profile Settings</h1>
        <p className="text-sm text-gray-500">Manage your account contact details and password (email is locked).</p>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>}
      {success && <div className="p-3 rounded-lg bg-green-50 text-green-700 text-sm border border-green-200">{success}</div>}

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            {(avatarPreview || currentAvatarUrl) && !avatarBroken ? (
              <img
                src={signedAvatarUrl || (avatarPreview || currentAvatarUrl)}
                alt={profile?.full_name || 'Profile avatar'}
                className="h-16 w-16 rounded-full object-cover border border-gray-200"
                onError={async (e) => {
                  const el = e.currentTarget;
                  if (!el.dataset.triedSigned) {
                    el.dataset.triedSigned = '1';
                    try {
                      const raw = String(avatarPreview || currentAvatarUrl || '').split('?')[0];
                      const marker = '/avatars/';
                      const idx = raw.indexOf(marker);
                      const objPath = idx >= 0 ? decodeURIComponent(raw.slice(idx + marker.length)) : '';
                      if (objPath) {
                        const { data } = await supabase.storage.from(STORAGE_BUCKETS.AVATARS).createSignedUrl(objPath, 3600);
                        if (data?.signedUrl) {
                          setSignedAvatarUrl(data.signedUrl);
                          return;
                        }
                      }
                    } catch {}
                  }
                  setAvatarBroken(true);
                }}
              />
            ) : (
              <div className="h-16 w-16 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-lg">
                {getInitials(profile?.full_name || user?.email || 'U')}
              </div>
            )}
            <div>
              <CardTitle className="text-base"><UserRoleBadge name={profile?.full_name || "User Profile"} role={profile?.role} className="text-sm px-3 py-1" /></CardTitle>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-xs text-gray-500">{profile?.email || user?.email}</span>
                {profile?.role && <RoleBadge role={profile.role} />}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
              <Camera className="h-3.5 w-3.5" />
              <span>Choose Photo</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarChange} className="hidden" />
            </label>
            {avatarFile && (
              <Button type="button" size="sm" onClick={handleAvatarUpload} disabled={avatarSaving}>
                {avatarSaving ? 'Uploading...' : 'Save Photo'}
              </Button>
            )}
            {currentAvatarUrl && !avatarFile && (
              <Button type="button" variant="outline" size="sm" onClick={handleAvatarRemove} disabled={avatarSaving}>
                <Trash2 className="h-3.5 w-3.5 mr-1" />
                Remove
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label="Email (Locked)" value={profile?.email || user?.email || ''} disabled />
            <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="Mobile" placeholder="0300-0000000" value={mobile} onChange={(e) => setMobile(e.target.value)} />
            <div className="flex items-center justify-between pt-2 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1">
                <Shield className="h-3.5 w-3.5" />
                Account Status: {profile?.status || 'active'} | Joined: {profile?.created_at ? formatDate(profile.created_at) : '-'}
              </span>
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <Lock className="h-4 w-4 text-gray-600" />
          <CardTitle className="text-base">Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          {pwError && <div className="mb-3 p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{pwError}</div>}
          {pwSuccess && <div className="mb-3 p-3 rounded-lg bg-green-50 text-green-700 text-sm border border-green-200">{pwSuccess}</div>}
          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              placeholder="Enter current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              label="New Password"
              type="password"
              placeholder={`Minimum ${passwordPolicy.min_length} characters`}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              label="Confirm New Password"
              type="password"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <PasswordRequirements password={newPassword} policy={passwordPolicy} />
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={pwSaving || (newPassword.length > 0 && !passwordStrong)}>
                {pwSaving ? 'Updating...' : 'Update Password'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
