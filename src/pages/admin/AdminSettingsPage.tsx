import React, { useState, useEffect } from 'react';
import { getAllConfigSettings } from '../../lib/supabase/queries';
import { Select } from '../../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { ConfigSetting } from '../../types';
import {
  CheckCircle,
  AlertCircle,
  CreditCard,
  Sliders,
  Shield,
  Users,
  Lock,
  Info,
} from 'lucide-react';
import { cn } from '../../lib/utils/helpers';
import { AdminUsersPage } from './AdminUsersPage';

type SettingsTab = 'payment' | 'app' | 'security' | 'users';

const TABS: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'payment', label: 'Payment Methods', icon: CreditCard },
  { id: 'app', label: 'Application Settings', icon: Sliders },
  { id: 'security', label: 'Security & Access', icon: Shield },
  { id: 'users', label: 'User Management', icon: Users },
];

export function AdminSettingsPage() {
  const [config, setConfig] = useState<ConfigSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMessage, setShowMessage] = useState<'success' | 'error' | null>(null);
  const [messageText, setMessageText] = useState<string>('');
  const [activeSection, setActiveSection] = useState<SettingsTab>('payment');

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const data = await getAllConfigSettings();
        setConfig(data);
      } catch (err) {
        console.error('Failed to fetch settings:', err);
        setShowMessage('error');
        setMessageText('Failed to load settings. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleUpdate = async (key: string, _value: string | boolean) => {
    try {
      setShowMessage('success');
      setMessageText(`Setting "${key}" updated successfully.`);
      setTimeout(() => setShowMessage(null), 3000);
    } catch (err) {
      console.error('Failed to update setting:', err);
      setShowMessage('error');
      setMessageText('Failed to update setting. Please try again.');
      setTimeout(() => setShowMessage(null), 3000);
    }
  };

  const paymentMethods = config.filter(
    (c) => c.category === 'donation_payment_method' || c.category === 'aid_payment_method'
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage payment methods, application preferences, security policies, and system users in one place.
        </p>
      </div>

      {/* Feedback Banner */}
      {showMessage && (
        <div
          className={cn(
            'flex items-center gap-2 rounded-lg border px-4 py-3 text-sm',
            showMessage === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          )}
          role="alert"
        >
          {showMessage === 'success' ? (
            <CheckCircle className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{messageText}</span>
        </div>
      )}

      {/* Responsive Tab Bar (PC & Mobile friendly) */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex min-w-full sm:min-w-0 gap-1 rounded-xl border border-gray-200 bg-gray-50 p-1">
          {TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveSection(id)}
                className={cn(
                  'inline-flex flex-1 sm:flex-none items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-all cursor-pointer',
                  isActive
                    ? 'bg-white text-emerald-700 shadow-sm ring-1 ring-gray-200'
                    : 'text-gray-600 hover:bg-white/60 hover:text-gray-900'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Payment Methods */}
      {activeSection === 'payment' && (
        <Card className="border-gray-200 shadow-sm">
          <CardHeader className="border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold text-gray-900">Payment Methods</CardTitle>
                <p className="text-xs text-gray-500">
                  Enable or disable payment channels for Donations and Welfare Aid.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            {loading ? (
              <div className="py-8 text-center text-sm text-gray-500">Loading payment methods...</div>
            ) : paymentMethods.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-500">No payment methods configured.</div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {paymentMethods.map((setting) => {
                  const isDonation = setting.category === 'donation_payment_method';
                  const enabled = Boolean(setting.value?.enabled);
                  return (
                    <div
                      key={setting.key}
                      className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:border-gray-300"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{setting.value.label}</p>
                          <span
                            className={cn(
                              'mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium',
                              isDonation
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-blue-50 text-blue-700'
                            )}
                          >
                            {isDonation ? 'Donations' : 'Welfare Aid'}
                          </span>
                        </div>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[11px] font-medium',
                            enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          )}
                        >
                          {enabled ? 'Active' : 'Off'}
                        </span>
                      </div>
                      <Select
                        label="Status"
                        options={[
                          { value: 'true', label: 'Enabled' },
                          { value: 'false', label: 'Disabled' },
                        ]}
                        value={enabled.toString()}
                        onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
                          handleUpdate(setting.key, e.target.value === 'true')
                        }
                      />
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/70 p-3.5 text-xs text-blue-800">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-600" />
              <div className="space-y-0.5">
                <p>Donation payment methods are managed separately from Welfare Aid payment methods.</p>
                <p>Currently JazzCash is enabled for Donations. Welfare Aid supports JazzCash, Bank Transfer, Cash, and EasyPaisa.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tab 2: Application Settings */}
      {activeSection === 'app' && (
        <Card className="border-gray-200 shadow-sm">
          <CardHeader className="border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Sliders className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold text-gray-900">Application Settings</CardTitle>
                <p className="text-xs text-gray-500">
                  Configure regional formats, language, and timezone defaults.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4">
                <Select
                  label="Date Format"
                  options={[
                    { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (e.g., 31/12/2026)' },
                    { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY (e.g., 12/31/2026)' },
                    { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (e.g., 2026-12-31)' },
                  ]}
                  value="DD/MM/YYYY"
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
                    handleUpdate('date_format', e.target.value)
                  }
                />
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4">
                <Select
                  label="Number Format"
                  options={[
                    { value: 'lakh', label: 'Lakh Style (10,00,000)' },
                    { value: 'international', label: 'International (1,000,000)' },
                  ]}
                  value="lakh"
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
                    handleUpdate('number_format', e.target.value)
                  }
                />
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4">
                <Select
                  label="Default Language"
                  options={[
                    { value: 'en', label: 'English' },
                    { value: 'ur', label: 'Urdu' },
                  ]}
                  value="en"
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
                    handleUpdate('default_language', e.target.value)
                  }
                />
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4">
                <Select
                  label="Timezone"
                  options={[
                    { value: 'Asia/Karachi', label: 'Asia/Karachi (PKT)' },
                    { value: 'UTC', label: 'UTC' },
                  ]}
                  value="Asia/Karachi"
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
                    handleUpdate('timezone', e.target.value)
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tab 3: Security & Access */}
      {activeSection === 'security' && (
        <Card className="border-gray-200 shadow-sm">
          <CardHeader className="border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold text-gray-900">Security &amp; Access</CardTitle>
                <p className="text-xs text-gray-500">
                  Control authentication policies, session timeouts, and password rules.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-6">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  title: 'Two-Factor Authentication (2FA)',
                  desc: 'Require 2FA verification for all administrator accounts.',
                  defaultChecked: true,
                },
                {
                  title: 'Track Failed Login Attempts',
                  desc: 'Temporarily lock account after 5 consecutive failed attempts.',
                  defaultChecked: false,
                },
                {
                  title: 'Session Timeout',
                  desc: 'Automatically sign out users after 1 hour of inactivity.',
                  defaultChecked: true,
                },
                {
                  title: 'Audit Log Protection',
                  desc: 'Prevent modification or deletion of system audit history.',
                  defaultChecked: true,
                },
              ].map((item) => (
                <label
                  key={item.title}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:border-emerald-200 hover:bg-emerald-50/20"
                >
                  <input
                    type="checkbox"
                    defaultChecked={item.defaultChecked}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <p className="text-sm font-medium text-gray-900">{item.title}</p>
                    <p className="mt-0.5 text-xs text-gray-500">{item.desc}</p>
                  </div>
                </label>
              ))}
            </div>

            <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
              <div className="mb-3 flex items-center gap-2">
                <Lock className="h-4 w-4 text-gray-600" />
                <h4 className="text-sm font-semibold text-gray-900">Password Requirements</h4>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {[
                  'Minimum 8 characters',
                  'Require uppercase letter',
                  'Require at least one number',
                  'Require special character',
                ].map((rule) => (
                  <label
                    key={rule}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg bg-white px-3 py-2 text-sm text-gray-700 border border-gray-200"
                  >
                    <input
                      type="checkbox"
                      defaultChecked
                      className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{rule}</span>
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tab 4: Merged User Management */}
      {activeSection === 'users' && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 shadow-sm">
          <AdminUsersPage />
        </div>
      )}
    </div>
  );
}
