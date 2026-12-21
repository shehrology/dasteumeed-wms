import React, { useEffect, useState } from 'react';
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  Lock,
  FileText,
  Phone,
  Globe,
  Landmark,
  Share2,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

export type SectionTheme = 'emerald' | 'blue' | 'purple' | 'amber' | 'rose';
export type SectionIcon = 'building' | 'contact' | 'social' | 'bank' | 'document' | 'globe';

export interface OrgField {
  id: string;
  label: string;
  value: string;
}

export interface OrgSection {
  id: string;
  title: string;
  description?: string;
  theme?: SectionTheme;
  icon?: SectionIcon;
  fields: OrgField[];
}

const DEFAULT_SECTIONS: OrgSection[] = [
  {
    id: 'general-info',
    title: 'General Organization Details',
    description: 'Core identity, mission, and Social Welfare registration info.',
    theme: 'emerald',
    icon: 'building',
    fields: [
      { id: 'org-name', label: 'Organization Name', value: 'Dast-e-Umeed Welfare' },
      { id: 'org-area', label: 'Operational Area', value: 'Swabi, Khyber Pakhtunkhwa, Pakistan' },
      { id: 'org-reg', label: 'Registration Status', value: 'In Progress — Social Welfare Department' },
      { id: 'org-mission', label: 'Mission', value: 'Providing ration and food assistance to deserving families with full financial transparency.' },
    ],
  },
  {
    id: 'contact-info',
    title: 'Contact & Office Details',
    description: 'Official channels for donors, volunteers, and beneficiaries.',
    theme: 'blue',
    icon: 'contact',
    fields: [
      { id: 'org-email', label: 'Official Email', value: '' },
      { id: 'org-phone', label: 'Phone / WhatsApp', value: '' },
      { id: 'org-address', label: 'Office Address', value: 'Swabi, KPK, Pakistan' },
      { id: 'org-hours', label: 'Office Hours', value: 'Mon – Sat, 9:00 AM – 5:00 PM' },
    ],
  },
  {
    id: 'social-links',
    title: 'Social Media & Web Links',
    description: 'Official pages and public transparency portals.',
    theme: 'purple',
    icon: 'social',
    fields: [
      { id: 'soc-web', label: 'Website / Public Dashboard', value: '' },
      { id: 'soc-fb', label: 'Facebook Page', value: '' },
      { id: 'soc-ig', label: 'Instagram', value: '' },
      { id: 'soc-yt', label: 'YouTube Channel', value: '' },
    ],
  },
  {
    id: 'bank-accounts',
    title: 'Bank & Donation Accounts',
    description: 'Verified official accounts for receiving welfare donations.',
    theme: 'amber',
    icon: 'bank',
    fields: [
      { id: 'bnk-jazz', label: 'JazzCash Number', value: '' },
      { id: 'bnk-easy', label: 'EasyPaisa Number', value: '' },
      { id: 'bnk-name', label: 'Bank Name', value: '' },
      { id: 'bnk-title', label: 'Account Title', value: 'Dast-e-Umeed Welfare' },
      { id: 'bnk-iban', label: 'Account / IBAN', value: '' },
    ],
  },
];

const THEME_MAP: Record<SectionTheme, { border: string; iconBg: string; topBar: string; headerBg: string }> = {
  emerald: {
    border: 'border-emerald-200/80',
    iconBg: 'bg-emerald-100 text-emerald-700',
    topBar: 'bg-emerald-500',
    headerBg: 'bg-emerald-50/40',
  },
  blue: {
    border: 'border-blue-200/80',
    iconBg: 'bg-blue-100 text-blue-700',
    topBar: 'bg-blue-500',
    headerBg: 'bg-blue-50/40',
  },
  purple: {
    border: 'border-purple-200/80',
    iconBg: 'bg-purple-100 text-purple-700',
    topBar: 'bg-purple-500',
    headerBg: 'bg-purple-50/40',
  },
  amber: {
    border: 'border-amber-200/80',
    iconBg: 'bg-amber-100 text-amber-700',
    topBar: 'bg-amber-500',
    headerBg: 'bg-amber-50/40',
  },
  rose: {
    border: 'border-rose-200/80',
    iconBg: 'bg-rose-100 text-rose-700',
    topBar: 'bg-rose-500',
    headerBg: 'bg-rose-50/40',
  },
};

function renderIcon(icon?: SectionIcon) {
  switch (icon) {
    case 'contact':
      return <Phone className="h-4 w-4" />;
    case 'social':
      return <Share2 className="h-4 w-4" />;
    case 'bank':
      return <Landmark className="h-4 w-4" />;
    case 'globe':
      return <Globe className="h-4 w-4" />;
    case 'document':
      return <FileText className="h-4 w-4" />;
    default:
      return <Building2 className="h-4 w-4" />;
  }
}

function isUrl(val: string): boolean {
  const v = val.trim();
  return /^https?:\/\/\S+/i.test(v) || /^www\.\S+/i.test(v);
}

function normalizeUrl(val: string): string {
  const v = val.trim();
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

const SETTING_CATEGORY = 'organization_info';
const SETTING_KEY = 'sections_json';

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function OrganizationInfoPage() {
  const { profile } = useAuth();
  const isAdmin = String((profile as any)?.role || '').toLowerCase() === 'admin';

  const [sections, setSections] = useState<OrgSection[]>(DEFAULT_SECTIONS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftSection, setDraftSection] = useState<OrgSection | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('config_settings')
          .select('id, category, key, value')
          .eq('category', SETTING_CATEGORY)
          .eq('key', SETTING_KEY)
          .maybeSingle();

        if (!active) return;

        if (!error && data?.value) {
          const parsed = typeof data.value === 'string' ? JSON.parse(data.value) : data.value;
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSections(parsed as OrgSection[]);
            setLoading(false);
            return;
          }
        }
        const cached = localStorage.getItem('deu_org_info_sections');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSections(parsed as OrgSection[]);
          }
        }
      } catch (err) {
        console.error('Failed to load organization info:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const persistSections = async (next: OrgSection[]) => {
    if (!isAdmin) return;
    setSaving(true);
    try {
      const payloadValue = JSON.stringify(next);
      const { data: existing } = await supabase
        .from('config_settings')
        .select('id')
        .eq('category', SETTING_CATEGORY)
        .eq('key', SETTING_KEY)
        .maybeSingle();

      let dbError = null;
      if (existing?.id) {
        const { error } = await supabase
          .from('config_settings')
          .update({ value: payloadValue })
          .eq('id', existing.id);
        dbError = error;
      } else {
        const { error } = await supabase
          .from('config_settings')
          .insert({
            category: SETTING_CATEGORY,
            key: SETTING_KEY,
            value: payloadValue,
          });
        dbError = error;
      }

      if (dbError) throw dbError;

      setSections(next);
      localStorage.setItem('deu_org_info_sections', payloadValue);
      showToast('success', 'Organization information saved successfully.');
    } catch (err: any) {
      console.error('Failed to save organization info:', err);
      showToast('error', err?.message || 'Failed to save changes to database.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (id: string, value: string) => {
    if (!value.trim()) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      /* ignore */
    }
  };

  const handleAddSection = () => {
    if (!isAdmin) return;
    const newSec: OrgSection = {
      id: uid('sec'),
      title: 'New Information Section',
      description: 'Add a short description for this section.',
      theme: 'blue',
      icon: 'document',
      fields: [{ id: uid('fld'), label: 'Field Name', value: '' }],
    };
    setSections((prev) => [...prev, newSec]);
    setEditingId(newSec.id);
    setDraftSection(JSON.parse(JSON.stringify(newSec)));
  };

  const startEdit = (sec: OrgSection) => {
    if (!isAdmin) return;
    setEditingId(sec.id);
    setDraftSection(JSON.parse(JSON.stringify(sec)));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftSection(null);
  };

  const saveEdit = async () => {
    if (!isAdmin || !draftSection) return;
    const cleaned: OrgSection = {
      ...draftSection,
      title: draftSection.title.trim() || 'Untitled Section',
      fields: draftSection.fields.filter((f) => f.label.trim() || f.value.trim()),
    };
    const next = sections.map((s) => (s.id === cleaned.id ? cleaned : s));
    await persistSections(next);
    setEditingId(null);
    setDraftSection(null);
  };

  const deleteSection = async (id: string) => {
    if (!isAdmin) return;
    if (!confirm('Are you sure you want to remove this information section?')) return;
    const next = sections.filter((s) => s.id !== id);
    await persistSections(next);
    if (editingId === id) {
      setEditingId(null);
      setDraftSection(null);
    }
  };

  const updateDraftField = (fieldId: string, key: 'label' | 'value', val: string) => {
    if (!draftSection) return;
    setDraftSection({
      ...draftSection,
      fields: draftSection.fields.map((f) => (f.id === fieldId ? { ...f, [key]: val } : f)),
    });
  };

  const addDraftField = () => {
    if (!draftSection) return;
    setDraftSection({
      ...draftSection,
      fields: [...draftSection.fields, { id: uid('fld'), label: '', value: '' }],
    });
  };

  const removeDraftField = (fieldId: string) => {
    if (!draftSection) return;
    setDraftSection({
      ...draftSection,
      fields: draftSection.fields.filter((f) => f.id !== fieldId),
    });
  };

  return (
    <div className="space-y-6">
      {/* Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 p-6 text-white shadow-sm">
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm border border-white/25">
              <img src="/logo.png" alt="Dast-e-Umeed Welfare Logo" className="h-9 w-9 rounded-lg bg-white object-contain p-0.5 shadow-sm" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">Organization Info</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold border border-white/20">
                  <ShieldCheck className="h-3 w-3" /> Official Profile
                </span>
              </div>
              <p className="mt-1 text-sm text-emerald-50/90">
                {isAdmin
                  ? 'Manage Dast-e-Umeed Welfare identity, contacts, social media links, and donation accounts.'
                  : 'Official Dast-e-Umeed Welfare details (read-only access for President).'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isAdmin && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-3 py-1.5 text-xs font-semibold text-white">
                <Lock className="h-3.5 w-3.5" /> View Only
              </span>
            )}
            {isAdmin && (
              <Button
                onClick={handleAddSection}
                disabled={saving}
                className="bg-white text-emerald-800 hover:bg-emerald-50 font-semibold shadow-sm"
              >
                <Plus className="mr-1.5 h-4 w-4" /> Add New Section
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sections Grid */}
      {loading ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-60 animate-pulse rounded-2xl bg-gray-100" />
          ))}
        </div>
      ) : sections.length === 0 ? (
        <Card className="border-dashed border-gray-300">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <FileText className="h-10 w-10 text-gray-300" />
            <p className="mt-3 text-sm font-semibold text-gray-900">No organization sections yet</p>
            <p className="mt-1 text-xs text-gray-500">
              {isAdmin
                ? 'Click "Add New Section" above to create your first information box.'
                : 'The Administrator has not added any organization details yet.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {sections.map((sec, idx) => {
            const themeKey: SectionTheme =
              sec.theme && THEME_MAP[sec.theme]
                ? sec.theme
                : (['emerald', 'blue', 'purple', 'amber', 'rose'][idx % 5] as SectionTheme);
            const t = THEME_MAP[themeKey];
            const isEditing = isAdmin && editingId === sec.id && draftSection;

            return (
              <Card
                key={sec.id}
                className={`flex flex-col overflow-hidden border ${t.border} shadow-sm transition hover:shadow-md`}
              >
                <div className={`h-1 w-full ${t.topBar}`} />
                <CardHeader className={`flex flex-row items-start justify-between gap-3 border-b border-gray-100 ${t.headerBg} pb-3.5`}>
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${t.iconBg}`}>
                      {renderIcon(sec.icon)}
                    </div>
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            value={draftSection.title}
                            onChange={(e) => setDraftSection({ ...draftSection, title: e.target.value })}
                            placeholder="Section Title"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-gray-900 focus:border-emerald-500 focus:outline-none"
                          />
                          <input
                            value={draftSection.description || ''}
                            onChange={(e) => setDraftSection({ ...draftSection, description: e.target.value })}
                            placeholder="Short description (optional)"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1 text-xs text-gray-600 focus:border-emerald-500 focus:outline-none"
                          />
                          <div className="flex flex-wrap gap-2 pt-1">
                            <select
                              value={draftSection.theme || themeKey}
                              onChange={(e) => setDraftSection({ ...draftSection, theme: e.target.value as SectionTheme })}
                              className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700"
                            >
                              <option value="emerald">Emerald Color</option>
                              <option value="blue">Blue Color</option>
                              <option value="purple">Purple Color</option>
                              <option value="amber">Amber Color</option>
                              <option value="rose">Rose Color</option>
                            </select>
                            <select
                              value={draftSection.icon || 'building'}
                              onChange={(e) => setDraftSection({ ...draftSection, icon: e.target.value as SectionIcon })}
                              className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700"
                            >
                              <option value="building">Building Icon</option>
                              <option value="contact">Contact Icon</option>
                              <option value="social">Social Icon</option>
                              <option value="bank">Bank Icon</option>
                              <option value="globe">Web Icon</option>
                              <option value="document">Document Icon</option>
                            </select>
                          </div>
                        </div>
                      ) : (
                        <>
                          <CardTitle className="text-base font-bold text-gray-900">{sec.title}</CardTitle>
                          {sec.description && (
                            <p className="mt-0.5 text-xs text-gray-600">{sec.description}</p>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {isEditing ? (
                        <>
                          <Button size="sm" onClick={() => void saveEdit()} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            <Save className="mr-1 h-3.5 w-3.5" /> Save
                          </Button>
                          <Button variant="outline" size="sm" onClick={cancelEdit} disabled={saving}>
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button variant="outline" size="sm" onClick={() => startEdit(sec)} title="Edit section" className="bg-white">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void deleteSection(sec.id)}
                            className="bg-white text-red-600 hover:bg-red-50"
                            title="Delete section"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </CardHeader>

                <CardContent className="flex-1 bg-white p-5">
                  {isEditing ? (
                    <div className="space-y-3">
                      {draftSection.fields.map((f) => (
                        <div key={f.id} className="flex items-start gap-2 rounded-xl border border-gray-200 bg-gray-50/60 p-2.5">
                          <div className="grid flex-1 gap-2 sm:grid-cols-2">
                            <input
                              value={f.label}
                              onChange={(e) => updateDraftField(f.id, 'label', e.target.value)}
                              placeholder="Label (e.g., Facebook)"
                              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-900 focus:border-emerald-500 focus:outline-none"
                            />
                            <input
                              value={f.value}
                              onChange={(e) => updateDraftField(f.id, 'value', e.target.value)}
                              placeholder="Value or https:// link..."
                              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => removeDraftField(f.id)}
                            className="mt-1 rounded-md p-1 text-red-500 hover:bg-red-50"
                            title="Remove field"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <Button variant="outline" size="sm" onClick={addDraftField} className="w-full border-dashed border-gray-300">
                        <Plus className="mr-1 h-3.5 w-3.5" /> Add Field
                      </Button>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-1">
                      {sec.fields.map((f) => {
                        const val = (f.value || '').trim();
                        const linkable = val && isUrl(val);
                        return (
                          <div
                            key={f.id}
                            className="flex flex-col gap-1 rounded-xl border border-gray-100 bg-gray-50/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                                {f.label}
                              </p>
                              {val ? (
                                linkable ? (
                                  <a
                                    href={normalizeUrl(val)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline break-all"
                                  >
                                    {val} <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                  </a>
                                ) : (
                                  <p className="mt-0.5 text-sm font-medium text-gray-900 break-words">
                                    {val}
                                  </p>
                                )
                              ) : (
                                <p className="mt-0.5 text-xs italic text-gray-400">
                                  {isAdmin ? 'Not set — click edit to add' : 'Not available'}
                                </p>
                              )}
                            </div>

                            {val && (
                              <button
                                type="button"
                                onClick={() => void handleCopy(f.id, val)}
                                title="Copy value"
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                              >
                                {copiedId === f.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}