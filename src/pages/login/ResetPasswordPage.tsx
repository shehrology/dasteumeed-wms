import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { OrgLogo } from '../../components/ui/OrgLogo';
import {
  PasswordRequirements,
  DEFAULT_PASSWORD_POLICY,
  PasswordPolicy,
  normalizePasswordPolicy,
  evaluatePasswordRules,
  isPasswordStrong,
} from '../../components/ui/PasswordRequirements';
import { Lock, CheckCircle2, AlertCircle } from 'lucide-react';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [hasValidSession, setHasValidSession] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [passwordPolicy, setPasswordPolicy] = useState<PasswordPolicy>(DEFAULT_PASSWORD_POLICY);

  useEffect(() => {
    let active = true;

    const loadPolicy = async () => {
      try {
        const { data } = await supabase
          .from('config_settings')
          .select('value')
          .eq('category', 'security')
          .eq('key', 'password_policy')
          .maybeSingle();
        if (active && data?.value) {
          setPasswordPolicy(normalizePasswordPolicy(data.value));
        }
      } catch {
        // fallback to default policy
      }
    };
    void loadPolicy();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setHasValidSession(true);
        setChecking(false);
      }
    });

    const verifySession = async () => {
      try {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const urlErr = hashParams.get('error_description') || hashParams.get('error');
        if (urlErr) {
          if (active) {
            setError('This password reset link is invalid, expired, or has already been used. Please request a new reset link.');
            setHasValidSession(false);
            setChecking(false);
          }
          return;
        }
        const { data: { session } } = await supabase.auth.getSession();
        if (active) {
          setHasValidSession(Boolean(session));
          setChecking(false);
        }
      } catch {
        if (active) {
          setHasValidSession(false);
          setChecking(false);
        }
      }
    };

    const timer = window.setTimeout(() => { void verifySession(); }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const failedRule = evaluatePasswordRules(newPassword, passwordPolicy).find((r) => !r.passed);
    if (failedRule) {
      setError(`Password requirement not met: ${failedRule.label}.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setSaving(true);
    try {
      const { error: updErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updErr) throw updErr;
      await supabase.auth.signOut({ scope: 'local' });
      setSuccess(true);
      window.setTimeout(() => navigate('/login', { replace: true }), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password. The reset link may have expired.');
    } finally {
      setSaving(false);
    }
  };

  const strong = isPasswordStrong(newPassword, passwordPolicy);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="flex justify-center">
            <OrgLogo className="h-14 w-14 rounded-xl shadow-sm" />
          </div>
          <h1 className="mt-3 text-2xl font-bold text-gray-900">Dast-e-Umeed WMS</h1>
          <p className="mt-1 text-sm text-gray-600">Set a new secure password for your account</p>
        </div>

        <Card className="shadow-md border-gray-200">
          <CardHeader className="border-b border-gray-100">
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4 text-emerald-700" />
              Reset Password
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            {checking ? (
              <p className="text-sm text-gray-500 text-center py-6">Verifying reset link...</p>
            ) : success ? (
              <div className="text-center py-4 space-y-3">
                <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-gray-900">Password Updated Successfully</p>
                <p className="text-xs text-gray-600">Redirecting you to the login page...</p>
                <Link to="/login" className="inline-block text-xs font-semibold text-emerald-700 hover:underline">
                  Go to Login now
                </Link>
              </div>
            ) : !hasValidSession ? (
              <div className="text-center py-4 space-y-3">
                <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
                <p className="text-sm font-semibold text-gray-900">Invalid or Expired Reset Link</p>
                <p className="text-xs text-gray-600">
                  {error || 'This password reset link is invalid, expired, or has already been used. Please ask the Administrator to send a new reset link.'}
                </p>
                <Link to="/login" className="inline-block rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
                  Back to Login
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="p-3 rounded-lg bg-red-50 text-red-700 text-xs border border-red-200">{error}</div>
                )}
                <Input
                  label="New Password"
                  type="password"
                  placeholder={`Minimum ${passwordPolicy.min_length} characters`}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <PasswordRequirements password={newPassword} policy={passwordPolicy} />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={saving || (newPassword.length > 0 && !strong)}
                >
                  {saving ? 'Updating Password...' : 'Update Password'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}