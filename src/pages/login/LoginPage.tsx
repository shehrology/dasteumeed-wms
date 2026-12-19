import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { cn } from '../../lib/utils/helpers';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { OrgLogo } from '../../components/ui/OrgLogo';

export function LoginPage() {
  const navigate = useNavigate();
  const { signIn, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error: signInError } = await signIn(email, password);
      if (signInError) {
        setError(signInError.message);
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-gray-50 flex flex-col justify-center py-6 px-4 sm:py-8 sm:px-6 lg:py-10 lg:px-8">
      <div className="w-full max-w-md lg:max-w-[440px] mx-auto">
        <div className="flex flex-col items-center text-center">
          <div className="h-28 w-28 sm:h-32 sm:w-32 md:h-36 md:w-36 lg:h-40 lg:w-40 shrink-0 bg-white rounded-2xl flex items-center justify-center shadow-sm border border-gray-200 p-1.5 sm:p-2">
            <OrgLogo className="h-full w-full object-contain select-none" />
          </div>
          <h2 className="mt-4 sm:mt-5 text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
            Dast-e-Umeed WMS
          </h2>
          <p className="mt-1 sm:mt-1.5 text-sm sm:text-base text-gray-600">
            Welfare Management System
          </p>
        </div>

        <div className="mt-5 sm:mt-7 w-full">
          <div className="bg-white py-6 px-5 sm:py-8 sm:px-9 shadow-sm rounded-xl border border-gray-100">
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
                  className="min-h-[44px] text-base sm:text-sm"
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
                      'input min-h-[44px] text-base sm:text-sm pr-11',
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
                className="w-full min-h-[44px]"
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
          </div>
        </div>
      </div>
    </div>
  );
}
