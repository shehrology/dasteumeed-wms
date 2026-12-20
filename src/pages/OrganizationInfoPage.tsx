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
} from 'lucide-react';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

export interface OrgField {
  id: string;
  label: string;
  value: string;
}

export interface OrgSection {
  id: string;
  title: string;
  description?: string;
  fields: OrgField[];
}

const DEFAULT_SECTIONS: OrgSection[] = [
  {
    id: 'general-info',
    title: 'General Organization Details',
    description: 'Core registration and identity information.',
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
    description: 'Official contact channels for donors and beneficiaries.',
    fields: [
      { id: 'org-email', label: 'Official Email', value: 'Not set yet' },
      { id: 'org-phone', label: 'Phone / WhatsApp', value: 'Not set yet' },
      { id: 'org-address', label: 'Office Address', value: 'Swabi, KPK' },
    ],
  },
];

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
        // Fallback to localStorage only if DB has no record yet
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
      // Save to Supabase config_settings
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

      if (dbError) {
        throw dbError;
      }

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

  const handleAddSection = () => {
    if (!isAdmin) return;
    const newSec: OrgSection = {
      id: uid('sec'),
      title: 'New Information Section',
      description: 'Add a short description for this section.',
      fields: [{ id: uid('fld'), label: 'Field Label', value: 'Enter details here...' }],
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
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Organization Info</h1>
            <p className="text-sm text-gray-600">
              {isAdmin
                ? 'Manage official organizational details and add custom information sections.'
                : 'View official organizational details (read-only access).'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isAdmin && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-600">
              <Lock className="h-3.5 w-3.5" /> View Only
            </span>
          )}
          {isAdmin && (
            <Button onClick={handleAddSection} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              <Plus className="mr-1.5 h-4 w-4" /> Add New Section
            </Button>
          )}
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
          {[1, 2].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-gray-100" />
          ))}
        </div>
      ) : sections.length === 0 ? (
        <Card className="border-dashed border-gray-300">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <FileText className="h-10 w-10 text-gray-300" />
            <p className="mt-3 text-sm font-semibold text-gray-900">No organization sections yet</p>
            <p className="mt-1 text-xs text-gray-500">
              {isAdmin
                ? 'Click "Add New Section" to create your first information box.'
                : 'The Administrator has not added any organization details yet.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {sections.map((sec) => {
            const isEditing = isAdmin && editingId === sec.id && draftSection;

            return (
              <Card key={sec.id} className="flex flex-col border-gray-200 shadow-sm">
                <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-gray-100 bg-gray-50/60 pb-3">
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
                      </div>
                    ) : (
                      <>
                        <CardTitle className="text-base font-semibold text-gray-900">{sec.title}</CardTitle>
                        {sec.description && (
                          <p className="mt-0.5 text-xs text-gray-500">{sec.description}</p>
                        )}
                      </>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {isEditing ? (
                        <>
                          <Button size="sm" onClick={() => void saveEdit()} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            <Save className="h-3.5 w-3.5 mr-1" /> Save
                          </Button>
                          <Button variant="outline" size="sm" onClick={cancelEdit} disabled={saving}>
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button variant="outline" size="sm" onClick={() => startEdit(sec)} title="Edit section">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void deleteSection(sec.id)}
                            className="text-red-600 hover:bg-red-50"
                            title="Delete section"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </CardHeader>

                <CardContent className="flex-1 p-5">
                  {isEditing ? (
                    <div className="space-y-3">
                      {draftSection.fields.map((f) => (
                        <div key={f.id} className="flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-50/50 p-2.5">
                          <div className="grid flex-1 gap-2 sm:grid-cols-2">
                            <input
                              value={f.label}
                              onChange={(e) => updateDraftField(f.id, 'label', e.target.value)}
                              placeholder="Label (e.g., Bank Name)"
                              className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-900 focus:border-emerald-500 focus:outline-none"
                            />
                            <input
                              value={f.value}
                              onChange={(e) => updateDraftField(f.id, 'value', e.target.value)}
                              placeholder="Value"
                              className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => removeDraftField(f.id)}
                            className="mt-1 rounded p-1 text-red-500 hover:bg-red-50"
                            title="Remove field"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <Button variant="outline" size="sm" onClick={addDraftField} className="w-full border-dashed">
                        <Plus className="mr-1 h-3.5 w-3.5" /> Add Field
                      </Button>
                    </div>
                  ) : (
                    <dl className="divide-y divide-gray-100">
                      {sec.fields.map((f) => (
                        <div key={f.id} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <dt className="text-xs font-medium text-gray-500 sm:w-2/5">{f.label}</dt>
                          <dd className="text-sm font-medium text-gray-900 sm:w-3/5 sm:text-right break-words">
                            {f.value || '—'}
                          </dd>
                        </div>
                      ))}
                    </dl>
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