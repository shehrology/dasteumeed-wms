import React, { useState, useEffect, useMemo } from 'react';
import { getMembers, createMember, updateMember, deleteMember, MemberRecord } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Plus, Edit2, Trash2, Check, X } from 'lucide-react';

export function AdminMembersPage({ readOnly = false }: { readOnly?: boolean }) {
  const [persons, setPersons] = useState<MemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    member_code: `M-001`,
    name: '',
    father_name: '',
    mobile_number: '',
    role_designation: '',
    notes: '',
  });

  const loadPersons = async () => {
    setLoading(true);
    try {
      const list = await getMembers();
      setPersons(list);
    } catch (err) {
      console.error('Failed to load members:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPersons();
  }, []);

  const nextCode = useMemo(() => {
      let maxNum = 0;
      for (const p of persons) {
        const m = /^M-(\d+)$/i.exec((p.member_code || '').trim());
        if (m) maxNum = Math.max(maxNum, Number(m[1]));
      }
      return `M-${String(maxNum + 1).padStart(3, '0')}`;
    }, [persons]);

  const handleSave = async (e: React.FormEvent) => {
    if (readOnly) return;
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingId) {
        await updateMember(editingId, {
          name: form.name.trim(),
          father_name: form.father_name.trim(),
          mobile_number: form.mobile_number.trim(),
          role_designation: form.role_designation.trim() || null,
          notes: form.notes.trim() || null,
        });
      } else {
        const duplicate = persons.find(
          p =>
            p.mobile_number.trim() === form.mobile_number.trim() &&
            p.name.trim().toLowerCase() === form.name.trim().toLowerCase()
        );
        if (duplicate) {
          alert(`Member already exists (${duplicate.member_code} - ${duplicate.name}).`);
          setSubmitting(false);
          return;
        }
        const existing = new Set(persons.map((p) => (p.member_code || '').trim().toUpperCase()));
                let maxNum = 0;
                for (const p of persons) {
                  const m = /^M-(\d+)$/i.exec((p.member_code || '').trim());
                  if (m) maxNum = Math.max(maxNum, Number(m[1]));
                }
                let candidate = nextCode;
                let n = maxNum + 1;
                while (existing.has(candidate.toUpperCase())) {
                  n += 1;
                  candidate = `M-${String(n).padStart(3, '0')}`;
                }
                const payload = {
                  name: form.name.trim(),
                  father_name: form.father_name.trim(),
                  mobile_number: form.mobile_number.trim(),
                  role_designation: form.role_designation.trim() || null,
                  notes: form.notes.trim() || null,
                };
                try {
                  await createMember({ ...payload, member_code: candidate });
                } catch (insertErr: unknown) {
                  const e = insertErr as { code?: string; message?: string };
                  const isDup = e?.code === '23505' || String(e?.message || '').includes('members_member_code_key');
                  if (!isDup) throw insertErr;
                  const fresh = await getMembers();
                  setPersons(fresh);
                  let freshMax = 0;
                  for (const p of fresh) {
                    const m = /^M-(\d+)$/i.exec((p.member_code || '').trim());
                    if (m) freshMax = Math.max(freshMax, Number(m[1]));
                  }
                  await createMember({ ...payload, member_code: `M-${String(freshMax + 1).padStart(3, '0')}` });
                }
      }

      setEditingId(null);
      setForm({
        member_code: `M-${String(persons.length + 1).padStart(3, '0')}`,
        name: '',
        father_name: '',
        mobile_number: '',
        role_designation: '',
        notes: '',
      });
      await loadPersons();
    } catch (err: unknown) {
      console.error('Failed to save member:', err);
      const anyErr = err as { message?: string; details?: string; hint?: string; code?: string };
      let detailText = [anyErr?.message, anyErr?.details, anyErr?.hint, anyErr?.code].filter(Boolean).join(' | ');
      if (!detailText && err && typeof err === 'object') {
        detailText = JSON.stringify(err);
      }
      alert(detailText || 'Failed to save member.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (dp: MemberRecord) => {
    setEditingId(dp.id);
    setForm({
      member_code: dp.member_code,
      name: dp.name,
      father_name: dp.father_name,
      mobile_number: dp.mobile_number,
      role_designation: dp.role_designation || '',
      notes: dp.notes || '',
    });
  };

  const handleDelete = async (dp: MemberRecord) => {
    if (readOnly) return;
    const confirmed = window.confirm(`Are you sure you want to delete member "${dp.name}" (${dp.member_code})?`);
    if (!confirmed) return;
    try {
      await deleteMember(dp.id);
      if (editingId === dp.id) {
        setEditingId(null);
      }
      await loadPersons();
    } catch (err) {
      console.error('Failed to delete member:', err);
      const pgErr = err as { code?: string; message?: string; details?: string };
      const detail = [pgErr?.code, pgErr?.message, pgErr?.details].filter(Boolean).join(' - ');
      alert(detail || 'Failed to delete member.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Members</h1>
        <p className="text-gray-600">Manage Dast-e-Umeed Welfare members directory (legacy DP IDs preserved)</p>
      </div>

      {!readOnly && (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{editingId ? 'Edit Member' : 'Register New Member'}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Member ID"
              value={editingId ? form.member_code : nextCode}
              disabled
            />
            <Input
              label="Member Name"
              required
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
            />
            <Input
              label="Father's Name"
              required
              value={form.father_name}
              onChange={e => setForm({ ...form, father_name: e.target.value })}
            />
            <Input
              label="Mobile Number"
              required
              value={form.mobile_number}
              onChange={e => setForm({ ...form, mobile_number: e.target.value })}
            />
            <Input
              label="Role/Designation"
              value={form.role_designation}
              onChange={e => setForm({ ...form, role_designation: e.target.value })}
            />
            <div className="md:col-span-2">
              <Textarea
                label="Additional Notes (optional)"
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div className="md:col-span-2 flex justify-end gap-2">
              {editingId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingId(null);
                    setForm({
                      member_code: nextCode,
                      name: '',
                      father_name: '',
                      mobile_number: '',
                      role_designation: '',
                      notes: '',
                    });
                  }}
                >
                  <X className="h-4 w-4 mr-1" /> Cancel Edit
                </Button>
              )}
              <Button type="submit" loading={submitting}>
                {editingId ? <Check className="h-4 w-4 mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
                {editingId ? 'Update Member' : 'Register Member'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Registered Members</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-gray-500">Loading members...</div>
          ) : persons.length === 0 ? (
            <div className="py-8 text-center text-gray-500">No members registered yet.</div>
          ) : (
            <div className="table-container w-full max-w-full overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                <th>#</th>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Father's Name</th>
                    <th>Mobile Number</th>
                    <th>Role/Designation</th>
                    {!readOnly && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {persons.map((dp, __i) => (
                    <tr key={dp.id}>
                    <td>{__i + 1}</td>
                      <td>{dp.member_code}</td>
                      <td>{dp.name}</td>
                      <td>{dp.father_name}</td>
                      <td>{dp.mobile_number || 'N/A'}</td>
                      <td>{dp.role_designation || 'N/A'}</td>
                      {!readOnly && (
                      <td>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" onClick={() => startEdit(dp)}>
                          <Edit2 className="h-4 w-4 mr-1" /> Edit
                        </Button>
                          <Button variant="outline" size="sm" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => void handleDelete(dp)}>
                            <Trash2 className="h-4 w-4 mr-1" /> Delete
                          </Button>
                        </div>
                      </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}


