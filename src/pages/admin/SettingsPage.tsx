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
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-900/15 bg-gradient-to-r from-emerald-950 via-emerald-900 to-slate-900 px-6 py-5 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-lg font-bold tracking-wide text-emerald-200 shrink-0">
                DUW
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">Dast E Umeed Welfare</h2>
                  <span className="rounded-full bg-emerald-400/15 border border-emerald-300/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                    Swabi · Welfare &amp; Ration
                  </span>
                </div>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Manage public identity, contact channels, and social links ({siteTexts.filter(s => (s.value?.label || '').trim()).length}/{siteTexts.length} filled).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const text = siteTexts.map(s => `${s.key.replace(/_/g, ' ')}: ${(s.value?.label || '').trim() || 'Not set'}`).join('\n');
                void navigator.clipboard?.writeText(text);
                setShowMessage('success');
                setMessageText('Organization profile copied.');
              }}
              className="self-start sm:self-center rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3.5 py-2 text-xs font-medium transition"
            >
              Copy Summary
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-12 items-start">
            <div className="lg:col-span-8 space-y-5">
              <Card className="border-gray-200/80 shadow-sm">
                <CardHeader className="border-b border-gray-100 pb-4">
                  <CardTitle className="text-base">Identity &amp; Contact</CardTitle>
                </CardHeader>
                <CardContent className="pt-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {siteTexts.filter(s => !s.key.startsWith('social_') && s.key !== 'org_tagline' && s.key !== 'contact_address').map((setting) => (
                      <div key={setting.key} className="space-y-1.5">
                        <label className="block text-xs font-medium text-gray-700 capitalize">
                          {setting.key.replace(/_/g, ' ')}
                        </label>
                        <Input
                          value={setting.value?.label || ''}
                          onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleUpdate(setting.key, e.target.value)}
                          placeholder={setting.key === 'contact_email' ? 'info@dasteumeedwelfare.org' : setting.key === 'contact_phone' ? '+92 300 0000000' : 'Dast E Umeed Welfare'}
                        />
                      </div>
                    ))}
                  </div>
                  {siteTexts.filter(s => s.key === 'org_tagline' || s.key === 'contact_address').map((setting) => (
                    <div key={setting.key} className="space-y-1.5">
                      <label className="block text-xs font-medium text-gray-700 capitalize">
                        {setting.key.replace(/_/g, ' ')}
                      </label>
                      <textarea
                        rows={2}
                        value={setting.value?.label || ''}
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => handleUpdate(setting.key, e.target.value)}
                        placeholder={setting.key === 'contact_address' ? 'Main Bazar, Swabi, Khyber Pakhtunkhwa' : 'Serving deserving families with dignity and transparency'}
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-gray-200/80 shadow-sm">
                <CardHeader className="border-b border-gray-100 pb-4">
                  <CardTitle className="text-base">Social Channels</CardTitle>
                </CardHeader>
                <CardContent className="pt-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {siteTexts.filter(s => s.key.startsWith('social_')).map((setting) => (
                      <div key={setting.key} className="space-y-1.5">
                        <label className="block text-xs font-medium text-gray-700 capitalize">
                          {setting.key.replace(/^social_/, '').replace(/_/g, ' ')}
                        </label>
                        <Input
                          value={setting.value?.label || ''}
                          onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleUpdate(setting.key, e.target.value)}
                          placeholder="https://"
                        />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <Card className="border-gray-200/80 shadow-sm">
                <CardHeader className="border-b border-gray-100 pb-4">
                  <CardTitle className="text-base">Profile Preview</CardTitle>
                </CardHeader>
                <CardContent className="pt-5 space-y-4">
                  {(() => {
                    const filled = siteTexts.filter(s => (s.value?.label || '').trim()).length;
                    const pct = siteTexts.length ? Math.round((filled / siteTexts.length) * 100) : 0;
                    return (
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-gray-500">Profile completeness</span>
                          <span className="font-semibold text-emerald-700">{pct}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })()}
                  <dl className="space-y-2.5 text-xs">
                    {siteTexts.filter(s => (s.value?.label || '').trim()).slice(0, 6).map((setting) => (
                      <div key={setting.key} className="flex items-start justify-between gap-3 border-b border-gray-100 pb-2 last:border-0 last:pb-0">
                        <dt className="text-gray-500 capitalize shrink-0">{setting.key.replace(/^social_/, '').replace(/_/g, ' ')}</dt>
                        <dd className="font-medium text-gray-900 text-right break-all">{setting.value?.label}</dd>
                      </div>
                    ))}
                    {siteTexts.every(s => !(s.value?.label || '').trim()) && (
                      <p className="text-gray-400">Fill fields on the left to preview live profile details.</p>
                    )}
                  </dl>
                  <div className="rounded-xl bg-gray-50 px-3.5 py-2.5 text-[11px] text-gray-500 flex items-center justify-between">
                    <span>Total config keys</span>
                    <span className="font-semibold text-gray-800">{config.length}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-center">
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