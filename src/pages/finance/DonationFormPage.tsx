import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { createDonation } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { getCurrentMonthYear } from '../../lib/auth/auth';

export function FinanceDonationFormPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    received_date: new Date().toISOString().split('T')[0],
    amount: '',
    payment_method: 'jazzcash',
    reference_number: '',
    note: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    const { month, year } = getCurrentMonthYear();

    try {
      await createDonation({
        received_date: formData.received_date,
        month,
        year,
        amount: parseFloat(formData.amount),
        payment_method: formData.payment_method,
        reference_number: formData.reference_number || null,
        note: formData.note || null,
        status: 'pending',
        created_by: user?.id || '',
        approved_by: null,
        rejection_reason: null,
      });
      navigate('/finance/donations');
    } catch (err) {
      console.error('Failed to create donation:', err);
      alert('Failed to save donation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Add New Donation</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Received Date"
              type="date"
              required
              value={formData.received_date}
              onChange={e => setFormData({ ...formData, received_date: e.target.value })}
            />
            <Input
              label="Amount (PKR)"
              type="number"
              required
              min="1"
              value={formData.amount}
              onChange={e => setFormData({ ...formData, amount: e.target.value })}
            />
            <Select
              label="Payment Method"
              required
              options={[{ value: 'jazzcash', label: 'JazzCash' }]} // Add more as Admin configures them
              value={formData.payment_method}
              onChange={e => setFormData({ ...formData, payment_method: e.target.value })}
            />
            <Input
              label="Reference Number (Transaction ID)"
              value={formData.reference_number}
              onChange={e => setFormData({ ...formData, reference_number: e.target.value })}
            />
            <Textarea
              label="Note"
              value={formData.note}
              onChange={e => setFormData({ ...formData, note: e.target.value })}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => navigate('/finance/donations')}>Cancel</Button>
              <Button type="submit" loading={loading}>Save Donation</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}