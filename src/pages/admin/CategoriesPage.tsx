import { Select } from "../../components/ui/Select";
import { cn } from "../../lib/utils/helpers";;
import React, { useState, useEffect } from 'react';
import { getAllExpenseCategories, createExpenseCategory, updateExpenseCategory } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatNumber } from "../../lib/utils/helpers";;
import { Plus, Edit, Trash2, CheckCircle, XCircle } from 'lucide-react';
import { ExpenseCategory } from '../../types';

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    name_en: '',
    description: '',
    is_active: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      try {
        const data = await getAllExpenseCategories();
        setCategories(data);
      } catch (err) {
        console.error('Failed to fetch categories:', err);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) newErrors.name = 'Category name (Urdu/Arabic) is required';
    else if (formData.name.length < 2) newErrors.name = 'Name must be at least 2 characters';

    if (!formData.name_en.trim()) newErrors.name_en = 'English name is required';
    else if (formData.name_en.length < 2) newErrors.name_en = 'English name must be at least 2 characters';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      if (editingCategory) {
        await updateExpenseCategory(editingCategory.id, {
          name: formData.name,
          name_en: formData.name_en,
          description: formData.description,
          is_active: formData.is_active,
        });
      } else {
        await createExpenseCategory({
          name: formData.name,
          name_en: formData.name_en,
          description: formData.description || 'Welfare aid category',
          is_active: formData.is_active,
          created_by: null, // Will be set when first admin is established
        });
      }
      setShowCreateModal(false);
      setEditingCategory(null);
      setFormData({
        name: '',
        name_en: '',
        description: '',
        is_active: true,
      });
      // Refresh
      const data = await getAllExpenseCategories();
      setCategories(data);
    } catch (err) {
      console.error('Failed to save category:', err);
      alert('Failed to save category. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (category: ExpenseCategory) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      name_en: category.name_en,
      description: category.description || '',
      is_active: category.is_active,
    });
    setShowCreateModal(true);
  };

  const handleNew = () => {
    setEditingCategory(null);
    setFormData({
      name: '',
      name_en: '',
      description: '',
      is_active: true,
    });
    setShowCreateModal(true);
  };

  const handleToggleActive = async (category: ExpenseCategory) => {
    if (!confirm(`Are you sure you want to ${category.is_active ? 'deactivate' : 'activate'} this category?`)) return;
    try {
      await updateExpenseCategory(category.id, { is_active: !category.is_active });
      const data = await getAllExpenseCategories();
      setCategories(data);
    } catch (err) {
      console.error('Failed to update category status:', err);
      alert('Failed to update category status.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category? This action cannot be undone.')) return;
    try {
      // Soft delete by deactivating
      await updateExpenseCategory(id, { is_active: false });
      const data = await getAllExpenseCategories();
      setCategories(data);
    } catch (err) {
      console.error('Failed to delete category:', err);
      alert('Failed to delete category.');
    }
  };

  if (loading) {
    return <div className="py-12 text-center">Loading categories...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Expense Categories</h1>
          <p className="text-gray-600">Manage welfare aid categories (used in Finance Welfare Aid form)</p>
        </div>
        <Button onClick={handleNew}>
          <Plus className="h-4 w-4 mr-2" /> Add New Category
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Categories ({categories.length} total, {categories.filter(c => c.is_active).length} active)</CardTitle>
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <p className="text-gray-500">No categories found.</p>
          ) : (
            <div className="table-container w-full max-w-full overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                <th>#</th>
                    <th>Name</th>
                    <th>English Name</th>
                    <th>Description</th>
                    <th>Active</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat, __i) => (
                    <tr key={cat.id}>
                    <td>{__i + 1}</td>
                      <td className="font-medium text-gray-900">{cat.name}</td>
                      <td className="text-sm text-gray-500">{cat.name_en}</td>
                      <td className="text-sm text-gray-500">{cat.description || '-'}</td>
                      <td>
                        <span className={cn('px-2 py-1 rounded text-xs', cat.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800')}>
                          {cat.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <Button variant="outline" size="sm" onClick={() => handleEdit(cat)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant={cat.is_active  ? 'outline' : 'primary'}
                            size="sm"
                            className={cat.is_active ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'}
                            onClick={() => handleToggleActive(cat)}
                          >
                            {cat.is_active ? <XCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                          </Button>
                          <Button variant="outline" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => handleDelete(cat.id)}>
                            <Trash2 className="h-4 w-4" />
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
      {(showCreateModal || editingCategory) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white p-6 rounded-xl max-w-md w-full mx-4 border border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-6">
              {editingCategory ? 'Edit Category' : 'Add New Category'}
            </h3>
            <form onSubmit={(e: React.FormEvent) => { e.preventDefault(); handleSave(); }} className="space-y-4">
              <Input
                label="Category Name (Urdu/Arabic)"
                required
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                error={errors.name}
              />
              <Input
                label="English Name"
                required
                value={formData.name_en}
                onChange={e => setFormData({ ...formData, name_en: e.target.value })}
                error={errors.name_en}
                placeholder="e.g., Ration"
              />
              <Input
                label="Description"
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
              />
              <Select
                label="Active"
                options={[
                  { value: 'true', label: 'Active' },
                  { value: 'false', label: 'Inactive' },
                ]}
                value={formData.is_active.toString()}
                onChange={e => setFormData({ ...formData, is_active: e.target.value === 'true' })}
              />
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => { setShowCreateModal(false); setEditingCategory(null); }}>Cancel</Button>
                <Button type="submit" loading={submitting} disabled={submitting}>
                  {editingCategory ? 'Save Changes' : 'Save Category'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}