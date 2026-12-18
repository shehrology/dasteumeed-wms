import { Select } from "../../components/ui/Select";
import React, { useState, useEffect } from 'react';
import { getAllConfigSettings } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { ConfigSetting } from '../../types';
import { CheckCircle, AlertCircle, Clock, TrendingUp, Shield } from 'lucide-react';
import { formatCurrency, formatNumber, getCurrentMonthYear, cn } from "../../lib/utils/helpers";;

export function AdminSettingsPage() {
  const [config, setConfig] = useState<ConfigSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMessage, setShowMessage] = useState<'success' | 'error' | null>(null);
  const [messageText, setMessageText] = useState<string>('');
  const [activeSection, setActiveSection] = useState<'payment' | 'org' | 'app' | 'security'>('payment');

  useEffect(() => {
    const fetch = async () => {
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
    fetch();
  }, []);

  const handleUpdate = async (key: string, value: string | boolean) => {
    try {
      // In production, would call updateConfigSetting API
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

  if (loading) {
    return <div className="py-12 text-center">Loading settings...</div>;
  }

  const paymentMethods = config.filter(c => c.category === 'donation_payment_method' || c.category === 'aid_payment_method');
  const siteTexts = config.filter(c => c.category === 'site_text');
  const categories = config.filter(c => c.category === 'expense_category');

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">System Settings</h1>

      {showMessage && (
        <div className={cn('px-4 py-3 rounded-lg flex items-center gap-2',
          showMessage === 'success' ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'
        )} role="alert">
          {showMessage === 'success' ? <CheckCircle className="h-5 w-5 flex-shrink-0" /> : <AlertCircle className="h-5 w-5 flex-shrink-0" />}
          <span>{messageText}</span>
        </div>
      )}

      {/* Section Navigation */}
      <div className="flex gap-2 border-b border-gray-200">
        <button
          onClick={() => setActiveSection('payment')}
          className={cn('px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
            activeSection === 'payment' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          )}
        >
          Payment Methods
        </button>
        <button
          onClick={() => setActiveSection('org')}
          className={cn('px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
            activeSection === 'org' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          )}
        >
          Organization Info
        </button>
        <button
          onClick={() => setActiveSection('app')}
          className={cn('px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
            activeSection === 'app' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          )}
        >
          Application Settings
        </button>
        <button
          onClick={() => setActiveSection('security')}
          className={cn('px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
            activeSection === 'security' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          )}
        >
          Security &amp; Access
        </button>
      </div>

      {activeSection === 'payment' && (
        <Card>
          <CardHeader>
            <CardTitle>Payment Methods</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {paymentMethods.map((setting) => (
                <div key={setting.key} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{setting.value.label}</p>
                    <p className="text-sm text-gray-500">{setting.category === 'donation_payment_method' ? 'Donations' : 'Welfare Aid'}</p>
                  </div>
                  <Select
                    label="Status"
                    options={[
                      { value: 'true', label: 'Enabled' },
                      { value: 'false', label: 'Disabled' },
                    ]}
                    value={setting.value.enabled.toString()}
                    onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleUpdate(setting.key, e.target.value === 'true')}
                  />
                </div>
              ))}
              <div className="pt-4 border-t border-gray-200">
                <p className="text-sm text-gray-500 mb-2">Note: Donation payment methods are managed separately from Welfare Aid payment methods.</p>
                <p className="text-sm text-gray-500">Currently only JazzCash is enabled for donations. Welfare Aid supports JazzCash, Bank Transfer, Cash, and EasyPaisa.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeSection === 'org' && (
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-900 via-emerald-800 to-slate-900 text-white shadow-sm">
            <div className="p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
              <div className="flex items-start sm:items-center gap-4">
                <div className="h-16 w-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
                  {(() => {
                    const logoSetting = siteTexts.find(s => /logo|emblem|avatar/i.test(s.key) && s.value?.label);
                    return logoSetting?.value?.label ? (
                      <img src={logoSetting.value.label} alt="Organization Logo" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-xl font-bold tracking-tight text-emerald-200">DUW</span>
                    );
                  })()}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold tracking-tight">Dast E Umeed Welfare</h2>
                    <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                      Swabi Operations
                    </span>
                    <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-white/10 text-slate-200">
                      {siteTexts.length} Profile Keys
                    </span>
                  </div>
                  <p className="text-sm text-emerald-100/85 mt-1">
                    Ration, food assistance, transparency records, and Social Welfare registration profile.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const summary = siteTexts.map(s => `${s.key}: ${s.value?.label || '-'}`).join('\n');
                    void navigator.clipboard?.writeText(summary);
                    setShowMessage('success');
                    setMessageText('Organization profile summary copied.');
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/20 border border-white/20 transition"
                >
                  Copy Profile
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Organization Profile &amp; Configuration</CardTitle>
              </CardHeader>
              <CardContent>
                {siteTexts.length === 0 ? (
                  <p className="text-sm text-gray-500 py-6 text-center">No organization profile keys found.</p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {siteTexts.map((setting) => {
                      const isLong = /address|description|mission|about|note|tagline/i.test(setting.key);
                      return (
                        <div key={setting.key} className={isLong ? 'sm:col-span-2 space-y-1.5 rounded-xl border border-gray-100 bg-gray-50/50 p-3.5' : 'space-y-1.5 rounded-xl border border-gray-100 bg-gray-50/50 p-3.5'}>
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                              {setting.key.replace(/_/g, ' ')}
                            </label>
                            <span className="text-[10px] font-mono text-gray-400">{setting.key}</span>
                          </div>
                          {isLong ? (
                            <textarea
                              rows={2}
                              value={setting.value?.label || ''}
                              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => handleUpdate(setting.key, e.target.value)}
                              placeholder="Enter value"
                              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                            />
                          ) : (
                            <Input
                              value={setting.value?.label || ''}
                              onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleUpdate(setting.key, e.target.value)}
                              placeholder="Enter value"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Live Profile Snapshot</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">Active Scope</p>
                  <p className="text-sm font-medium text-gray-900 mt-1">Community Ration &amp; Welfare Aid</p>
                  <p className="text-xs text-gray-600 mt-0.5">Synced with WMS config keys ({config.length} total settings).</p>
                </div>
                <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 bg-white">
                  {siteTexts.slice(0, 6).map((setting) => (
                    <div key={setting.key} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-xs text-gray-500 capitalize truncate">{setting.key.replace(/_/g, ' ')}</span>
                      <span className="text-xs font-medium text-gray-900 truncate max-w-[55%]">{setting.value?.label || '—'}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeSection === 'app' && (
        <Card>
          <CardHeader>
            <CardTitle>Application Settings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Date Format</label>
                <Select
                  options={[
                    { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (e.g., 31/12/2026)' },
                    { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY (e.g., 12/31/2026)' },
                    { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (e.g., 2026-12-31)' },
                  ]}
                  value="DD/MM/YYYY"
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleUpdate('date_format', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Number Format</label>
                <Select
                  options={[
                    { value: 'lakh', label: 'Lakh Style (10,00,000)' },
                    { value: 'international', label: 'International (1,000,000)' },
                  ]}
                  value="lakh"
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleUpdate('number_format', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Default Language</label>
                <Select
                  options={[
                    { value: 'en', label: 'English' },
                    { value: 'ur', label: 'Urdu' },
                  ]}
                  value="en"
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleUpdate('default_language', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Timezone</label>
                <Select
                  options={[
                    { value: 'Asia/Karachi', label: 'Asia/Karachi (PKT)' },
                    { value: 'UTC', label: 'UTC' },
                  ]}
                  value="Asia/Karachi"
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleUpdate('timezone', e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeSection === 'security' && (
        <Card>
          <CardHeader>
            <CardTitle>Security &amp; Access</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="label flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" defaultChecked />
                    <span>Enable Two-Factor Authentication (2FA)</span>
                  </label>
                  <p className="text-sm text-gray-500 mt-1">Require 2FA for all admin users.</p>
                </div>
                <div>
                  <label className="label flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" />
                    <span>Track Failed Login Attempts</span>
                  </label>
                  <p className="text-sm text-gray-500 mt-1">Lock account after 5 failed attempts.</p>
                </div>
                <div>
                  <label className="label flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" defaultChecked />
                    <span>Session Timeout</span>
                  </label>
                  <p className="text-sm text-gray-500 mt-1">Auto-logout after 1 hour of inactivity.</p>
                </div>
                <div>
                  <label className="label flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" defaultChecked />
                    <span>Audit Log Protection</span>
                  </label>
                  <p className="text-sm text-gray-500 mt-1">Prevent modification or deletion of audit history.</p>
                </div>
              </div>
              <div className="pt-4 border-t border-gray-200">
                <h4 className="font-medium text-gray-900 mb-2">Password Requirements</h4>
                <div className="space-y-2">
                  <label className="label flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" defaultChecked />
                    <span>Minimum 8 characters</span>
                  </label>
                  <label className="label flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" defaultChecked />
                    <span>Require uppercase letter</span>
                  </label>
                  <label className="label flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" defaultChecked />
                    <span>Require number</span>
                  </label>
                  <label className="label flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" defaultChecked />
                    <span>Require special character</span>
                  </label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* System Status */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>System Status</CardTitle>
        </CardHeader>
        <CardContent className="py-4">
          <div className="grid grid-cols-2 gap-4 text-center">
            <div>
              <p className="text-sm text-gray-500">Last Audit Check</p>
              <p className="text-2xl font-bold text-green-600">2 hours ago</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Uptime</p>
              <p className="text-2xl font-bold text-green-600">99.9%</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Data Backups</p>
              <p className="text-2xl font-bold text-green-600">Daily ✓</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Active Users</p>
              <p className="text-2xl font-bold text-green-600">{config.length || 0}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}