import { Select } from "../../components/ui/Select";
import React, { useState, useEffect, useMemo } from 'react';
import { getAllExpenseCategories, createExpenseCategory, updateExpenseCategory } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatNumber, cn } from "../../lib/utils/helpers";;
import { Plus, Edit, Trash2, CheckCircle, XCircle } from 'lucide-react';
import { ExpenseCategory } from '../../types';

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [newCategory, setNewCategory] = useState({
    name: '',
    name_en: 'Ration',
    description: '',
    is_active: true,
  });
  const [editing, setEditing] = useState<ExpenseCategory | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ categoryId: string } | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      try {
        const cats = await getAllExpenseCategories();
        setCategories(cats);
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
    if (!newCategory.name.trim()) newErrors.name = 'Name is required';
    else if (newCategory.name.length < 2) newErrors.name = 'Name must be at least 2 characters';
    if (!newCategory.name_en.trim()) newErrors.name_en = 'English name is required';
    else if (newCategory.name_en.length < 2) newErrors.name_en = 'English name must be at least 2 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;
    try {
      if (editing) {
        await updateExpenseCategory(editing.id, {
          name: newCategory.name,
          name_en: newCategory.name_en,
          description: newCategory.description,
          is_active: newCategory.is_active,
        });
      } else {
        await createExpenseCategory({
          name: newCategory.name,
          name_en: newCategory.name_en,
          description: newCategory.description || 'Welfare aid category',
          is_active: newCategory.is_active,
          created_by: null, // Will be set when first admin is established
        });
      }
      setNewCategory({
        name: '',
        name_en: 'Ration',
        description: '',
        is_active: true,
      });
    } catch (err) {
      console.error('Failed to save category:', err);
      alert('Failed to save category. Please try again.');
    }
  };

  const handleDelete = async (categoryId: string) => {
    if (!confirm('Are you sure you want to deactivate this category?')) return;
    try {
      await updateExpenseCategory(categoryId, { is_active: false });
      setShowDeleteConfirm(null);
    } catch (err) {
      console.error('Failed to deactivate category:', err);
      alert('Failed to deactivate category.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Expense Categories</h1>

      {/* Add New Category */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Add New Category</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e: React.FormEvent) => { e.preventDefault(); handleSave(); }} className="space-y-4">
            <Input
              label="Category Name (Urdu/Arabic)"
              required
              value={newCategory.name}
              onChange={e => setNewCategory({ ...newCategory, name: e.target.value })}
              error={errors.name}
            />
            <Input
              label="English Name"
              required
              value={newCategory.name_en}
              onChange={e => setNewCategory({ ...newCategory, name_en: e.target.value })}
              error={errors.name_en}
              placeholder="e.g., Ration"
            />
            <Input
              label="Description"
              value={newCategory.description}
              onChange={e => setNewCategory({ ...newCategory, description: e.target.value })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Select
                  label="Active"
                  options={[
                    { value: 'true', label: 'Active' },
                    { value: 'false', label: 'Inactive' },
                  ]}
                  value={newCategory.is_active.toString()}
                  onChange={e => setNewCategory({ ...newCategory, is_active: e.target.value === 'true' })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setNewCategory({ name: '', name_en: 'Ration', description: '', is_active: true })}>Cancel</Button>
              <Button type="submit">Save Category</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Categories Table */}
      <Card>
        <CardHeader>
          <CardTitle>Active Categories ({categories.filter(c => c.is_active).length} active)</CardTitle>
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
                    <th>English</th>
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
                      <td>
                        <span className={cn('px-2 py-1 rounded text-xs', cat.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800')}>
                          {cat.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <Button variant={cat.is_active  ? 'outline' : 'primary'} size="sm" onClick={() => setEditing(cat)}>
                          {cat.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button variant="outline" size="sm">Edit</Button>
                        <Button variant="danger" size="sm" onClick={() => setShowDeleteConfirm({ categoryId: cat.id })}>Delete</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white p-8 rounded-xl max-w-sm w-full border border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Confirm Deactivation</h3>
            <p className="text-gray-600 mb-6">Are you sure you want to deactivate category "{showDeleteConfirm.categoryId}"?</p>
            <p className="text-sm text-gray-500 mb-4">Inactive categories will not appear in Finance dropdowns.</p>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => setShowDeleteConfirm(null)}>Deactivate</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}