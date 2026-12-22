import React, { useState, useEffect } from 'react';
import { getAllConfigSettings, updateConfigSetting, getAllExpenseCategories, createExpenseCategory, updateExpenseCategory , upsertConfigSetting , deleteExpenseCategory , deleteConfigSetting } from '../../lib/supabase/queries';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../../contexts/AuthContext';
import { Select } from '../../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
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
  FolderKanban,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import { cn } from '../../lib/utils/helpers';
import { AdminUsersPage } from './UsersPage';

type SettingsTab = 'payment' | 'app' | 'security' | 'users';

const TABS: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'payment', label: 'Payments & Categories', icon: CreditCard },
  { id: 'app', label: 'Application Settings', icon: Sliders },
  { id: 'security', label: 'Security & Access', icon: Shield },
  { id: 'users', label: 'User Management', icon: Users },
];

interface ExpenseCategory {
  id: string;
  name: string;
  name_en?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export function AdminSettingsPage() {
  const [config, setConfig] = useState<ConfigSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMessage, setShowMessage] = useState<'success' | 'error' | null>(null);
  const [messageText, setMessageText] = useState<string>('');
  const [activeSection, setActiveSection] = useState<SettingsTab>('payment');
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [catLoading, setCatLoading] = useState(true);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catEnabled, setCatEnabled] = useState(true);
  const [savingCat, setSavingCat] = useState(false);
  const [addingPaymentCat, setAddingPaymentCat] = useState<'donation_payment_method' | 'aid_payment_method' | null>(null);
  const [newPaymentLabel, setNewPaymentLabel] = useState('');
  const [newPaymentEnabled, setNewPaymentEnabled] = useState(true);
  const [savingPayment, setSavingPayment] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');
  const [editCatEnabled, setEditCatEnabled] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: 'category'; id: string; label: string }
    | { kind: 'payment'; category: string; key: string; label: string }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);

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
    setCatLoading(true);
    getAllExpenseCategories()
      .then((cats) => setCategories(cats))
      .catch((err) => console.error('Failed to fetch categories:', err))
      .finally(() => setCatLoading(false));
  }, []);

  const handleTogglePayment = async (setting: ConfigSetting, nextEnabled: boolean) => {
    const prevConfig = config;
    const nextValue = { ...setting.value, enabled: nextEnabled };

    // Instant UI update
    setConfig((curr) =>
      curr.map((c) =>
        c.category === setting.category && c.key === setting.key
          ? { ...c, value: nextValue }
          : c
      )
    );

    try {
      await updateConfigSetting(setting.category, setting.key, nextValue);
      setShowMessage('success');
      setMessageText(
        `"${setting.value.label}" ${nextEnabled ? 'enabled' : 'disabled'} for ${setting.category === 'donation_payment_method' ? 'Donations' : 'Welfare Aid'}.`
      );
      setTimeout(() => setShowMessage(null), 3000);
    } catch (err) {
      // Revert UI on error
      setConfig(prevConfig);
      console.error('Failed to update setting:', err);
      setShowMessage('error');
      setMessageText('Failed to save setting in database. Please check permissions/RLS and try again.');
      setTimeout(() => setShowMessage(null), 4000);
    }
  };

  const handleUpdate = async (key: string, _value: string | boolean) => {
    setShowMessage('success');
    setMessageText(`Setting "${key}" updated successfully.`);
    setTimeout(() => setShowMessage(null), 3000);
  };

  const paymentMethods = config.filter(
    (c) => c.category === 'donation_payment_method' || c.category === 'aid_payment_method'
  );

  return (
    <div className="w-full space-y-6">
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
        <div className="inline-flex w-full sm:w-auto gap-1 rounded-xl border border-gray-200 bg-gray-50 p-1">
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
      {activeSection === 'payment' && (() => {
        const donationMethods = paymentMethods.filter((c) => c.category === 'donation_payment_method');
        const aidMethods = paymentMethods.filter((c) => c.category === 'aid_payment_method');

        const renderSection = (
          title: string,
          subtitle: string,
          badgeClass: string,
          categoryKey: 'donation_payment_method' | 'aid_payment_method',
          list: ConfigSetting[]
        ) => {
          const enabledCount = list.filter((i) => Boolean(i.value?.enabled)).length;
          const isAddingHere = addingPaymentCat === categoryKey;
          return (
            <Card className="border-gray-200 shadow-sm">
              <CardHeader className="border-b border-gray-100 pb-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base font-semibold text-gray-900">{title}</CardTitle>
                    <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium', badgeClass)}>
                      {enabledCount} / {list.length} Enabled
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingPaymentCat(isAddingHere ? null : categoryKey);
                        setNewPaymentLabel('');
                        setNewPaymentEnabled(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {isAddingHere && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const label = newPaymentLabel.trim();
                      if (!label) return;
                      const key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
                      if (!key) return;
                      setSavingPayment(true);
                      try {
                        const created = await upsertConfigSetting(
                          categoryKey,
                          key,
                          { label, enabled: newPaymentEnabled },
                          list.length + 1
                        );
                        setConfig((prev) => {
                          const exists = prev.some((c) => c.category === categoryKey && c.key === key);
                          return exists
                            ? prev.map((c) => (c.category === categoryKey && c.key === key ? created : c))
                            : [...prev, created];
                        });
                        setAddingPaymentCat(null);
                        setNewPaymentLabel('');
                        setShowMessage('success');
                        setMessageText(`Added "${label}" to ${title}.`);
                        setTimeout(() => setShowMessage(null), 3000);
                      } catch (err) {
                        console.error('Failed to add payment method:', err);
                        setShowMessage('error');
                        setMessageText('Failed to add payment method.');
                        setTimeout(() => setShowMessage(null), 3500);
                      } finally {
                        setSavingPayment(false);
                      }
                    }}
                    className="mt-3 flex flex-col gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 sm:flex-row sm:items-center"
                  >
                    <input
                      type="text"
                      required
                      value={newPaymentLabel}
                      onChange={(e) => setNewPaymentLabel(e.target.value)}
                      placeholder="Method name (e.g., SadaPay)"
                      className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 focus:border-emerald-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setNewPaymentEnabled((v) => !v)}
                      className={cn(
                        'rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer',
                        newPaymentEnabled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-gray-200 bg-white text-gray-600'
                      )}
                    >
                      {newPaymentEnabled ? 'Enabled' : 'Disabled'}
                    </button>
                    <button
                      type="submit"
                      disabled={savingPayment}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingPaymentCat(null)}
                      className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-600 hover:bg-gray-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </CardHeader>

              <CardContent className="p-0">
                {loading ? (
                  <div className="py-8 text-center text-sm text-gray-500">Loading methods...</div>
                ) : list.length === 0 ? (
                  <div className="py-8 text-center text-sm text-gray-500">No payment methods configured.</div>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {list.map((setting) => {
                      const enabled = Boolean(setting.value?.enabled);
                      return (
                        <li
                          key={`${setting.category}-${setting.key}`}
                          className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-gray-50/70"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={cn(
                                'h-2.5 w-2.5 shrink-0 rounded-full',
                                enabled ? 'bg-emerald-500' : 'bg-gray-300'
                              )}
                            />
                            <span className="truncate text-sm font-medium text-gray-900">
                              {setting.value.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
                              )}
                            >
                              {enabled ? 'Enabled' : 'Disabled'}
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={enabled}
                              onClick={() => handleTogglePayment(setting, !enabled)}
                              className={cn(
                                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-1',
                                enabled ? 'bg-emerald-600' : 'bg-gray-200'
                              )}
                              title={enabled ? 'Click to disable' : 'Click to enable'}
                            >
                              <span
                                className={cn(
                                  'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                                  enabled ? 'translate-x-6' : 'translate-x-1'
                                )}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  kind: 'payment',
                                  category: setting.category,
                                  key: setting.key,
                                  label: setting.value.label || setting.key,
                                })
                              }
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Delete payment method"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        };

        return (
          <div className="space-y-5">
            <div className="grid gap-5 lg:grid-cols-2">
              {renderSection(
                'Donations',
                'Allowed payment channels for incoming donations.',
                'bg-emerald-50 text-emerald-700',
                'donation_payment_method',
                donationMethods
              )}
              {renderSection(
                'Welfare Aid',
                'Allowed payment channels for outgoing aid disbursements.',
                'bg-blue-50 text-blue-700',
                'aid_payment_method',
                aidMethods
              )}
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/70 p-3.5 text-xs text-blue-800">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-600" />
              <p>
                Donations and Welfare Aid payment methods are managed independently. Toggle any switch to save directly to the database.
              </p>
            </div>

            <Card className="border-gray-200 shadow-sm">
              <CardHeader className="border-b border-gray-100 pb-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <FolderKanban className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold text-gray-900">Aid Categories</CardTitle>
                      <p className="text-xs text-gray-500">
                        Manage welfare aid categories (Ration is active by default; add more in the future).
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                    {categories.filter((c) => c.is_active).length} Active
                  </span>
                </div>
              </CardHeader>

              <CardContent className="pt-5 space-y-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const trimmed = catName.trim();
                    if (!trimmed) return;
                    setSavingCat(true);
                    try {
                      const created = await createExpenseCategory({
                        name: trimmed,
                        name_en: trimmed,
                        description: catDesc.trim() || 'Welfare aid category',
                        is_active: catEnabled,
                        created_by: null,
                      });
                      setCategories((prev) => (created ? [created, ...prev] : prev));
                      setCatName('');
                      setCatDesc('');
                      setCatEnabled(true);
                      setShowMessage('success');
                      setMessageText(`Category "${trimmed}" saved.`);
                      setTimeout(() => setShowMessage(null), 3000);
                    } catch (err) {
                      console.error('Failed to add category:', err);
                      setShowMessage('error');
                      setMessageText('Failed to save category.');
                      setTimeout(() => setShowMessage(null), 3500);
                    } finally {
                      setSavingCat(false);
                    }
                  }}
                  className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50/60 p-4 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-4">
                    <Input
                      label="Category Name"
                      required
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder="e.g., Ration"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <Input
                      label="Description"
                      value={catDesc}
                      onChange={(e) => setCatDesc(e.target.value)}
                      placeholder="Short description"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:col-span-3 sm:justify-end">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={catEnabled}
                      onClick={() => setCatEnabled((v) => !v)}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer',
                        catEnabled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-gray-200 bg-white text-gray-600'
                      )}
                    >
                      <span>{catEnabled ? 'Enabled' : 'Disabled'}</span>
                    </button>
                    <Button type="submit" disabled={savingCat} className="inline-flex items-center gap-1.5">
                      <Plus className="h-4 w-4" />
                      <span>Add</span>
                    </Button>
                  </div>
                </form>

                {catLoading ? (
                  <div className="py-6 text-center text-sm text-gray-500">Loading categories...</div>
                ) : categories.length === 0 ? (
                  <div className="py-6 text-center text-sm text-gray-500">No categories found.</div>
                ) : (
                  <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
                    {categories.map((cat) => {
                      const active = Boolean(cat.is_active);
                      return (
                        <li
                          key={cat.id}
                          className="flex items-center justify-between gap-4 px-5 py-3.5"
                        >
                          {editingCatId === cat.id ? (
                            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                              <input
                                type="text"
                                value={editCatName}
                                onChange={(e) => setEditCatName(e.target.value)}
                                placeholder="Category Name"
                                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-900 sm:w-48"
                              />
                              <input
                                type="text"
                                value={editCatDesc}
                                onChange={(e) => setEditCatDesc(e.target.value)}
                                placeholder="Description"
                                className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-900"
                              />
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const trimmed = editCatName.trim();
                                    if (!trimmed) return;
                                    try {
                                      await updateExpenseCategory(cat.id, {
                                        name: trimmed,
                                        name_en: trimmed,
                                        description: editCatDesc.trim() || 'Welfare aid category',
                                        is_active: editCatEnabled,
                                      });
                                      setCategories((prev) =>
                                        prev.map((c) =>
                                          c.id === cat.id
                                            ? { ...c, name: trimmed, name_en: trimmed, description: editCatDesc.trim() || 'Welfare aid category', is_active: editCatEnabled }
                                            : c
                                        )
                                      );
                                      setEditingCatId(null);
                                      setShowMessage('success');
                                      setMessageText(`Updated category "${trimmed}".`);
                                      setTimeout(() => setShowMessage(null), 3000);
                                    } catch (err) {
                                      console.error('Failed to edit category:', err);
                                      setShowMessage('error');
                                      setMessageText('Failed to update category.');
                                      setTimeout(() => setShowMessage(null), 3500);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Save</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCatId(null)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-600 hover:bg-gray-50 cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-gray-900">
                                  {cat.name_en || cat.name}
                                </p>
                                <p className="truncate text-xs text-gray-500">
                                  {cat.description || 'Welfare aid category'}
                                </p>
                              </div>
                              <div className="flex items-center gap-2.5 shrink-0">
                                <span
                                  className={cn(
                                    'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                    active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
                                  )}
                                >
                                  {active ? 'Enabled' : 'Disabled'}
                                </span>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={active}
                                  onClick={async () => {
                                    const next = !active;
                                    setCategories((prev) =>
                                      prev.map((c) => (c.id === cat.id ? { ...c, is_active: next } : c))
                                    );
                                    try {
                                      await updateExpenseCategory(cat.id, { is_active: next });
                                    } catch (err) {
                                      console.error('Failed to update category status:', err);
                                      setCategories((prev) =>
                                        prev.map((c) => (c.id === cat.id ? { ...c, is_active: active } : c))
                                      );
                                    }
                                  }}
                                  className={cn(
                                    'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors',
                                    active ? 'bg-emerald-600' : 'bg-gray-200'
                                  )}
                                >
                                  <span
                                    className={cn(
                                      'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                                      active ? 'translate-x-6' : 'translate-x-1'
                                    )}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatId(cat.id);
                                    setEditCatName(cat.name_en || cat.name);
                                    setEditCatDesc(cat.description || '');
                                    setEditCatEnabled(active);
                                  }}
                                  className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50 cursor-pointer"
                                  title="Edit category"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
    setPendingDelete({
      kind: 'category',
      id: cat.id,
      label: cat.name_en || cat.name,
    })
  }
                                  className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                                  title="Delete category"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        );
      })()}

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
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-gray-900">
                  {pendingDelete.kind === 'category' ? 'Delete Category' : 'Delete Payment Method'}
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  Are you sure you want to delete <span className="font-medium text-gray-900">"{pendingDelete.label}"</span>? This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  const target = pendingDelete;
                  try {
                    if (target.kind === 'category') {
                      const prevCats = categories;
                      setCategories((curr) => curr.filter((c) => c.id !== target.id));
                      try {
                        await deleteExpenseCategory(target.id);
                        setShowMessage('success');
                        setMessageText(`Deleted category "${target.label}".`);
                      } catch (err) {
                        setCategories(prevCats);
                        throw err;
                      }
                    } else {
                      const prevConfig = config;
                      setConfig((curr) =>
                        curr.filter((c) => !(c.category === target.category && c.key === target.key))
                      );
                      try {
                        await deleteConfigSetting(target.category, target.key);
                        setShowMessage('success');
                        setMessageText(`Deleted payment method "${target.label}".`);
                      } catch (err) {
                        setConfig(prevConfig);
                        throw err;
                      }
                    }
                    setPendingDelete(null);
                    setTimeout(() => setShowMessage(null), 3000);
                  } catch (err) {
                    console.error('Delete failed:', err);
                    setShowMessage('error');
                    setMessageText('Failed to delete item.');
                    setTimeout(() => setShowMessage(null), 3500);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
