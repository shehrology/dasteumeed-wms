import { Select } from "../../components/ui/Select";
import { cn } from "../../lib/utils/helpers";;
import React, { useState, useEffect } from 'react';
import { getAllProfiles, createProfile, updateProfile } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatDate, formatNumber } from "../../lib/utils/helpers";;
import { Plus, Edit, User, Shield, XCircle, CheckCircle } from 'lucide-react';
import { Profile } from '../../types';

export function AdminUsersPage() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [formData, setFormData] = useState({
    email: '',
    full_name: '',
    mobile: '',
    cnic: '',
    role: 'finance' as 'admin' | 'finance' | 'president',
    position: '',
    status: 'active' as 'active' | 'disabled',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const data = await getAllProfiles();
        setUsers(data);
      } catch (err) {
        console.error('Failed to fetch users:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Please enter a valid email address';

    if (!formData.full_name.trim()) newErrors.full_name = 'Full name is required';

    if (!formData.mobile.trim()) newErrors.mobile = 'Mobile number is required';
    else if (!/^03\d{2}-\d{7}$/.test(formData.mobile)) newErrors.mobile = 'Format: 03XX-XXXXXXX (e.g., 0300-1234567)';

    if (!formData.cnic.trim()) newErrors.cnic = 'CNIC is required';
    else if (!/^\d{5}-\d{7}-\d{1}$/.test(formData.cnic)) newErrors.cnic = 'Format: XXXXX-XXXXXXX-X (e.g., 12345-1234567-1)';

    if (!['admin', 'finance', 'president'].includes(formData.role)) newErrors.role = 'Role must be admin, finance, or president';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const profile: Omit<Profile, 'created_at' | 'updated_at' | 'last_login_at'> = {
        id: editingUser?.id || crypto.randomUUID(),
        email: formData.email,
        full_name: formData.full_name,
        cnic: formData.cnic,
        mobile: formData.mobile,
        role: formData.role,
        position: formData.position || null,
        avatar_url: editingUser?.avatar_url || null,
        status: formData.status,
      };

      if (editingUser) {
        await updateProfile(editingUser.id, profile);
      } else {
        // Note: In production, would create user in Supabase Auth first
        await createProfile(profile);
        alert('User created in database. Remember to create the auth user in Supabase Dashboard.');
      }

      setShowCreateModal(false);
      setEditingUser(null);
      setFormData({
        email: '',
        full_name: '',
        mobile: '',
        cnic: '',
        role: 'finance',
        position: '',
        status: 'active',
      });
      // Refresh users
      const data = await getAllProfiles();
      setUsers(data);
    } catch (err) {
      console.error('Failed to save user:', err);
      alert('Failed to save user. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (user: Profile) => {
    setEditingUser(user);
    setFormData({
      email: user.email,
      full_name: user.full_name,
      mobile: user.mobile,
      cnic: user.cnic,
      role: user.role,
      position: user.position || '',
      status: user.status,
    });
    setShowCreateModal(true);
  };

  const handleNew = () => {
    setEditingUser(null);
    setFormData({
      email: '',
      full_name: '',
      mobile: '',
      cnic: '',
      role: 'finance',
      position: '',
      status: 'active',
    });
    setShowCreateModal(true);
  };

  const handleDeactivate = async (user: Profile) => {
    if (!confirm(`Are you sure you want to ${user.status === 'active' ? 'deactivate' : 'activate'} ${user.full_name}?`)) return;
    try {
      await updateProfile(user?.id || '', { status: user.status === 'active' ? 'disabled' : 'active' });
      const data = await getAllProfiles();
      setUsers(data);
    } catch (err) {
      console.error('Failed to update user status:', err);
      alert('Failed to update user status.');
    }
  };

  if (loading) {
    return <div className="py-12 text-center">Loading users...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-600">Create and manage Finance & President accounts</p>
        </div>
        <Button onClick={handleNew}>
          <Plus className="h-4 w-4 mr-2" /> Create New User
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Registered Users ({formatNumber(users.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          {users.length === 0 ? (
            <p className="text-gray-500">No users found.</p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Account Status</th>
                    <th>Created Date</th>
                    <th>Last Activity</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user?.id || ''}>
                      <td className="font-medium text-gray-900">{user.full_name}</td>
                      <td className="text-sm text-gray-500 truncate">{user.email}</td>
                      <td>
                        <span className={cn('px-2 py-1 rounded text-xs font-medium', cn(
                          user.role === 'admin' && 'bg-purple-100 text-purple-800',
                          user.role === 'finance' && 'bg-blue-100 text-blue-800',
                          user.role === 'president' && 'bg-green-100 text-green-800'
                        ))}>
                          {user.role === 'admin' ? 'Administrator' :
                           user.role === 'finance' ? 'Finance Secretary' :
                           'President (president)'}
                        </span>
                      </td>
                      <td>
                        <span className={cn('px-2 py-1 rounded text-xs', user.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800')}>
                          {user.status === 'active' ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="text-sm text-gray-500">{user.created_at ? formatDate(user.created_at) : '-'}</td>
                      <td className="text-sm text-gray-500">{user.last_login_at ? formatDate(user.last_login_at) : 'Never'}</td>
                      <td>
                        <div className="flex items-center gap-1">
                          <Button variant="outline" size="sm" onClick={() => handleEdit(user)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant={user.status === 'active'  ? 'outline' : 'primary'}
                            size="sm"
                            className={user.status === 'active' ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'}
                            onClick={() => handleDeactivate(user)}
                          >
                            {user.status === 'active' ? <XCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Modal */}
      {(showCreateModal || editingUser) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white p-6 rounded-xl max-w-lg w-full mx-4 border border-gray-200 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-gray-900 mb-6">
              {editingUser ? 'Edit User' : 'Create New User'}
            </h3>
            <form onSubmit={(e: React.FormEvent) => { e.preventDefault(); handleSave(); }} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                required
                value={formData.email}
                onChange={e => setFormData({ ...formData, email: e.target.value })}
                error={errors.email}
                disabled={!!editingUser} // Can't change email after creation
              />
              <Input
                label="Full Name"
                required
                value={formData.full_name}
                onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                error={errors.full_name}
              />
              <Input
                label="Mobile Number"
                type="tel"
                required
                value={formData.mobile}
                onChange={e => setFormData({ ...formData, mobile: e.target.value })}
                error={errors.mobile}
                placeholder="03XX-XXXXXXX"
              />
              <Input
                label="CNIC Number"
                required
                value={formData.cnic}
                onChange={e => setFormData({ ...formData, cnic: e.target.value })}
                error={errors.cnic}
                placeholder="XXXXX-XXXXXXX-X"
              />
              <Select
                label="Role"
                required
                options={[
                  { value: 'admin', label: 'Administrator' },
                  { value: 'finance', label: 'Finance Secretary' },
                  { value: 'president', label: 'President (president)' },
                ]}
                value={formData.role}
                onChange={e => setFormData({ ...formData, role: e.target.value as 'admin' | 'finance' | 'president' })}
              />
              <Input
                label="Position / Title"
                value={formData.position}
                onChange={e => setFormData({ ...formData, position: e.target.value })}
                placeholder="e.g., Finance Officer, President"
              />
              <Select
                label="Status"
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'disabled', label: 'Disabled' },
                ]}
                value={formData.status}
                onChange={e => setFormData({ ...formData, status: e.target.value as 'active' | 'disabled' })}
              />
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => { setShowCreateModal(false); setEditingUser(null); }}>Cancel</Button>
                <Button type="submit" loading={submitting} disabled={submitting}>
                  {editingUser ? 'Save Changes' : 'Create Account'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
