import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { cn } from '../../lib/utils/helpers';
import { Eye, EyeOff, Loader2, ShieldCheck, ArrowLeft, RefreshCw } from 'lucide-react';
import { OrgLogo } from '../../components/ui/OrgLogo';

export function LoginPage() {
  const navigate = useNavigate();
  const { signIn, signOut, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  // 2FA state
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Live countdown timer for Resend Code button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => {
        const next = prev - 1;
        if (next <= 0) {
          setError((cur) => (cur.includes('Please wait') ? '' : cur));
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const sendOtpEmail = async () => {
    const { data, error: fnError } = await supabase.functions.invoke('send-2fa-otp');
    if (fnError) {
      let msg = fnError.message || 'Failed to send verification code.';
      try {
        const ctx = (fnError as { context?: Response }).context;
        if (ctx) {
          if (ctx.status === 429) {
            msg = 'Please wait 15 seconds before requesting a new code.';
          }
          const body = await ctx.clone().json();
          if (body?.error) {
            msg = body.error;
            const waitMatch = String(body.error).match(/(\d+)\s*seconds?/i);
            if (waitMatch) {
              setResendCooldown(Number(waitMatch[1]));
            }
          }
        }
      } catch {
        // Keep fallback message
      }
      throw new Error(msg);
    }
    if ((data as { error?: string } | null)?.error) {
      const errMsg = (data as { error: string }).error;
      const waitMatch = String(errMsg).match(/(\d+)\s*seconds?/i);
      if (waitMatch) {
        setResendCooldown(Number(waitMatch[1]));
      }
      throw new Error(errMsg);
    }
    setResendCooldown(15);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      try { sessionStorage.removeItem('deu_2fa_verified'); } catch {}
      const { error: signInError } = await signIn(email, password);
      if (signInError) {
        setError(signInError.message);
        return;
      }

      // Check if 2FA is enabled on this profile
      const { data: { session: s } } = await supabase.auth.getSession();
      const user = s?.user ?? null;
      if (user) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('two_factor_enabled')
          .eq('id', user.id)
          .maybeSingle();

        if (prof?.two_factor_enabled) {
          try {
            await sendOtpEmail();
            setInfo('A 6-digit verification code has been sent to your registered email.');
          } catch (otpErr) {
            setError(otpErr instanceof Error ? otpErr.message : 'Could not send 2FA code.');
          }
          setOtpStep(true);
          return;
        }
      }

      navigate('/dashboard', { replace: true });
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const clean = otpCode.trim();
    if (!/^\d{6}$/.test(clean)) {
      setError('Please enter a valid 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const { data, error: fnError } = await supabase.functions.invoke('verify-2fa-otp', {
        body: { code: clean },
      });
      if (fnError) {
        throw new Error(fnError.message || 'Verification failed.');
      }
      if ((data as { error?: string } | null)?.error) {
        throw new Error((data as { error: string }).error);
      }
      const { data: { session: vs } } = await supabase.auth.getSession();
      const vu = vs?.user ?? null;
      if (vu) sessionStorage.setItem('deu_2fa_verified', vu.id);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resending) return;
    setError('');
    setInfo('');
    setResending(true);
    try {
      await sendOtpEmail();
      setInfo('A new 6-digit code has been sent to your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend code.');
    } finally {
      setResending(false);
    }
  };

  const handleCancelOtp = async () => {
    try { sessionStorage.removeItem('deu_2fa_verified'); } catch {}
    await signOut();
    setOtpStep(false);
    setOtpCode('');
    setResendCooldown(0);
    setError('');
    setInfo('');
  };

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-gray-50 flex flex-col justify-center py-6 px-4 sm:py-8 sm:px-6 lg:py-10 lg:px-8">
      <div className="w-full max-w-lg lg:max-w-[520px] mx-auto">
        <div className="flex flex-col items-center text-center">
          <div className="h-36 w-36 sm:h-44 sm:w-44 lg:h-52 lg:w-52 shrink-0 flex items-center justify-center rounded-full overflow-hidden">
            <OrgLogo className="h-full w-full object-contain select-none mix-blend-multiply scale-110 brightness-105 contrast-110" />
          </div>
          <h2 className="mt-3 sm:mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">
            Dast-e-Umeed WMS
          </h2>
          <p className="mt-1.5 text-base sm:text-lg text-gray-600">
            Welfare Management System
          </p>
        </div>

        <div className="mt-5 sm:mt-7 w-full">
          <div className="bg-white py-7 px-6 sm:py-10 sm:px-10 shadow-md rounded-2xl border border-gray-100">
            {otpStep ? (
              <form className="space-y-4 sm:space-y-5" onSubmit={handleVerifyOtp}>
                <div className="text-center space-y-1">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">Two-Factor Verification</h3>
                  <p className="text-xs text-gray-500">
                    Enter the 6-digit code sent to <strong>{email}</strong>
                  </p>
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 mt-2">
                    Didn&apos;t see the email? Please check your <strong>Spam / Junk</strong> folder and mark it as <strong>Not spam</strong> so future codes arrive directly in your inbox.
                  </p>
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm" role="alert">
                    {resendCooldown > 0 && error.includes('Please wait')
                      ? `Please wait ${resendCooldown} seconds before requesting a new code.`
                      : error}
                  </div>
                )}
                {info && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm">
                    {info}
                  </div>
                )}

                <div>
                  <Input
                    label="6-Digit Verification Code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    disabled={loading}
                    className="min-h-[44px] text-center text-xl tracking-[0.4em] font-mono"
                  />
                </div>

                <Button type="submit" className="w-full min-h-[54px] text-base sm:text-lg font-semibold" size="lg" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    'Verify & Sign In'
                  )}
                </Button>

                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() => void handleCancelOtp()}
                    className="inline-flex items-center gap-1 text-gray-600 hover:text-gray-900"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back to login
                  </button>
                  <button
                    type="button"
                    disabled={resending || resendCooldown > 0}
                    onClick={() => void handleResendOtp()}
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className={cn('h-3.5 w-3.5', resending && 'animate-spin')} />
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                  </button>
                </div>
              </form>
            ) : (
              <form className="space-y-4 sm:space-y-5" onSubmit={handleSubmit}>
                {error && (
                  <div
                    className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm break-words"
                    role="alert"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <Input
                    label="Email Address"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@organization.org"
                    disabled={loading || authLoading}
                    className="min-h-[52px] text-base px-4"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="label">
                    Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      disabled={loading || authLoading}
                      className={cn(
                        'input min-h-[52px] text-base px-4 pr-12',
                        'placeholder:text-gray-400'
                      )}
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-gray-400 hover:text-gray-600 focus:outline-none"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full min-h-[54px] text-base sm:text-lg font-semibold"
                  size="lg"
                  loading={loading || authLoading}
                  disabled={loading || authLoading}
                >
                  {loading || authLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    'Sign In'
                  )}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}