import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { updateProfile, getProfile } from '../lib/supabase/queries';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Badge, RoleBadge } from '../components/ui/Badge';
import { cn, formatDate, getInitials, isValidEmail, isValidCNIC, isValidMobile } from "../lib/utils/helpers";;
import { User, Mail, Phone, CreditCard, Shield, Loader2, CheckCircle, AlertCircle } from 'lucide-react';

export function ProfilePage() {
  const { profile, refreshProfile, user } = useAuth();
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    mobile: '',
    cnic: '',
    position: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Load profile data
  useEffect(() => {
    const loadProfile = async () => {
      if (user) {
        const profileData = await getProfile(user?.id || '');
        if (profileData) {
          setFormData({
            full_name: profileData.full_name || '',
            email: profileData.email || '',
            mobile: profileData.mobile || '',
            cnic: profileData.cnic || '',
            position: profileData.position || '',
          });
          setAvatarUrl(profileData.avatar_url);
        }
      }
    };
    loadProfile();
  }, [user]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!isValidEmail(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!formData.mobile.trim()) {
      newErrors.mobile = 'Mobile number is required';
    } else if (!isValidMobile(formData.mobile)) {
      newErrors.mobile = 'Format: 03XX-XXXXXXX (e.g., 0300-1234567)';
    }

    if (!formData.cnic.trim()) {
      newErrors.cnic = 'CNIC is required';
    } else if (!isValidCNIC(formData.cnic)) {
      newErrors.cnic = 'Format: XXXXX-XXXXXXX-X (e.g., 12345-1234567-1)';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validateForm() || !user) return;

    setSaving(true);
    setSuccess(false);

    try {
      await updateProfile(user?.id || '', {
        full_name: formData.full_name,
        mobile: formData.mobile,
        cnic: formData.cnic,
        position: formData.position,
        // Note: email and role cannot be changed here (security)
      });

      

      setSuccess(true);
      await refreshProfile();
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to update profile:', err);
      setErrors({ submit: 'Failed to save changes. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Profile Settings</h1>
          <p className="text-gray-600">Manage your account information</p>
        </div>
        <div className="flex items-center gap-3">
          <RoleBadge role={profile?.role as 'admin' | 'finance' | 'president'} />
        </div>
      </div>

      {/* Success message */}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-center gap-2" role="alert">
          <CheckCircle className="h-5 w-5 flex-shrink-0" />
          <span>Profile updated successfully!</span>
        </div>
      )}

      {/* Profile Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Personal Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Avatar & Name */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 p-4 bg-gray-50 rounded-lg">
              <div className="relative">
                <div className="h-24 w-24 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold text-3xl">
                  {getInitials(formData.full_name || profile?.full_name || '')}
                </div>
                {/* Avatar upload button - placeholder */}
                <label className="absolute bottom-0 right-0 p-2 bg-primary-600 text-white rounded-full hover:bg-primary-700 cursor-pointer transition-colors">
                  <input type="file" accept="image/*" className="sr-only" />
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </label>
              </div>
              <div className="flex-1">
                <Input
                  label="Full Name"
                  value={formData.full_name}
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleChange('full_name', e.target.value)}
                  error={errors.full_name}
                  placeholder="Enter your full name"
                  disabled={saving}
                />
              </div>
            </div>

            {/* Email (read-only for security) */}
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Email Address</label>
                <div className="input bg-gray-50 text-gray-600 cursor-not-allowed flex items-center gap-2">
                  <Mail className="h-5 w-5 text-gray-400" />
                  <span>{formData.email}</span>
                </div>
                <p className="mt-1 text-xs text-gray-500">Email cannot be changed. Contact Admin for changes.</p>
              </div>

              <div>
                <Input
                  label="Mobile Number"
                  value={formData.mobile}
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleChange('mobile', e.target.value)}
                  error={errors.mobile}
                  placeholder="03XX-XXXXXXX"
                  disabled={saving}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Input
                  label="CNIC Number"
                  value={formData.cnic}
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleChange('cnic', e.target.value)}
                  error={errors.cnic}
                  placeholder="XXXXX-XXXXXXX-X"
                  disabled={saving}
                />
              </div>

              <div>
                <Input
                  label="Position / Title"
                  value={formData.position}
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleChange('position', e.target.value)}
                  placeholder="e.g., Finance Officer, President"
                  disabled={saving}
                />
              </div>
            </div>

            {/* Role display (read-only) */}
            <div>
              <label className="label">Role</label>
              <div className="input bg-gray-50 flex items-center gap-3">
                <Shield className="h-5 w-5 text-gray-400" />
                <div>
                  <p className="font-medium text-gray-900">
                    {profile?.role === 'admin' ? 'Administrator' :
                     profile?.role === 'finance' ? 'Finance Officer' :
                     'President (president)'}
                  </p>
                  <p className="text-xs text-gray-500">Assigned by Administrator - cannot be changed</p>
                </div>
              </div>
            </div>

            {/* Account Info */}
            <div className="pt-4 border-t border-gray-200 grid gap-4 md:grid-cols-2 text-sm">
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-gray-500">Account Status</p>
                <p className="font-medium text-gray-900 capitalize">{profile?.status || 'active'}</p>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-gray-500">Member Since</p>
                <p className="font-medium text-gray-900">{profile?.created_at ? formatDate(profile.created_at) : '-'}</p>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-gray-500">Last Login</p>
                <p className="font-medium text-gray-900">{profile?.last_login_at ? formatDate(profile.last_login_at) : 'Never'}</p>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-gray-500">User ID</p>
                <p className="font-mono text-gray-900 truncate">{user?.id || '-'}</p>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end pt-4 border-t border-gray-200">
              <Button type="submit" loading={saving} disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Security Note */}
      <Card className="border-yellow-200 bg-yellow-50">
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-medium text-yellow-800">Security Notice</h4>
              <ul className="mt-2 text-sm text-yellow-700 space-y-1 list-disc list-inside">
                <li>Your CNIC and mobile number are stored securely and never displayed on the public website.</li>
                <li>Only Administrators can create, disable, or change user roles.</li>
                <li>Password changes are handled through Supabase Auth (not in this form).</li>
                <li>All profile changes are logged in the audit trail.</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
