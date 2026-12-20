import { Button } from "../../components/ui/Button";
import { Select } from "../../components/ui/Select";
import { Input } from "../../components/ui/Input";
import React, { useState, useEffect, useMemo } from 'react';
import { getAuditLogs } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { AuditLog } from '../../types';
import { formatDateTime, formatNumber, getActionLabel, getEntityLabel } from "../../lib/utils/helpers";;
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { PlaceholderPage } from '../../components/ui/PlaceholderPage';

const actionLabels: Record<string, string> = {
  'create_donation': 'Created a Donation',
  'update_donation': 'Updated a Donation',
  'approve_donation': 'Approved a Donation',
  'reject_donation': 'Rejected a Donation',
  'request_correction_donation': 'Requested Correction for a Donation',
  'update_donation_status': 'Updated Donation Status',
  'delete_donation': 'Deleted a Donation',
  'create_aid': 'Created a Welfare Aid Entry',
  'update_aid': 'Updated a Welfare Aid Entry',
  'approve_aid': 'Approved Welfare Aid',
  'reject_aid': 'Rejected Welfare Aid',
  'request_correction_aid': 'Requested Correction for Welfare Aid',
  'update_aid_status': 'Updated Welfare Aid Status',
  'delete_aid': 'Deleted a Welfare Aid Entry',
  'upload_statement': 'Uploaded a Statement',
  'update_statement': 'Updated a Statement',
  'approve_statement': 'Approved a Statement',
  'reject_statement': 'Rejected a Statement',
  'request_correction_statement': 'Requested Correction for a Statement',
  'update_statement_status': 'Updated Statement Status',
  'delete_statement': 'Deleted a Statement',
  'create_profile': 'Created a User Profile',
  'update_profile': 'Updated a User Profile',
  'delete_profile': 'Deleted a User Profile',
  'submit_for_approval': 'Submitted an Entry for Approval',
  'resubmit_after_correction': 'Resubmitted an Entry after Correction',
  'login': 'User Login',
  'logout': 'User Logout',
};

const entityLabels: Record<string, string> = {
  'donations': 'Donation',
  'welfare_aid': 'Welfare Aid',
  'statements': 'Statement',
  'profiles': 'User Profile',
  'config_settings': 'System Setting',
  'expense_categories': 'Expense Category',
  'beneficiaries': 'Beneficiary',
  'members': 'Delivery Person',
  'monthly_closings': 'Monthly Closing',
  'reconciliations': 'Reconciliation',
};

export function AdminAuditPage() {
  const [data, setData] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState<string>('');
  const [actionFilter, setActionFilter] = useState<string>('');
  const [entityFilter, setEntityFilter] = useState<string>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'created_at', direction: 'desc' });

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await getAuditLogs({
        page,
        page_size: pageSize,
        start_date: dateFrom || null,
        end_date: dateTo || null,
        user_id: userFilter || undefined,
        action: actionFilter || undefined,
        month: null,
        year: null
      });
      setData(response.data);
      setTotalPages(response.total_pages);
      setTotalCount(response.count);
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, pageSize, userFilter, actionFilter, entityFilter, dateFrom, dateTo]);

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const getActionLabel = (action: string) => {
    return actionLabels[action] || action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const getEntityLabel = (entity: string) => {
    return entityLabels[entity] || entity.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const columns: Column<AuditLog>[] = useMemo(() => [
    { header: '#', cell: (_row: any, idx?: number) => (idx ?? 0) + 1 },
      {
      header: 'Date & Time',
      accessorKey: 'created_at',
      cell: (l: any) => formatDateTime(l.created_at),
      sortable: true,
      sortKey: 'created_at'
    },
    {
      header: 'User',
      accessorKey: 'user_profile',
      cell: (l: any) => l.user_profile?.full_name || 'System',
      sortable: true,
      sortKey: 'user_id'
    },
    {
      header: 'Role',
      accessorKey: 'user_role',
      cell: (l: any) => l.user_role.charAt(0).toUpperCase() + l.user_role.slice(1),
      sortable: true,
      sortKey: 'user_role'
    },
    {
      header: 'Action',
      accessorKey: 'action',
      cell: (l: any) => getActionLabel(l.action),
      sortable: true,
      sortKey: 'action'
    },
    {
      header: 'Entity',
      accessorKey: 'entity_type',
      cell: (l: any) => l.entity_type ? getEntityLabel(l.entity_type) : '-',
      sortable: true,
      sortKey: 'entity_type'
    },
    {
      header: 'Activity Details',
      cell: (l: any) => {
        if (l.entity_type && l.entity_id) {
          return `${getEntityLabel(l.entity_type)}: ${l.entity_id.slice(0, 8)}...`;
        }
        return '-';
      },
      sortable: false
    },
  ], []);

  // Get unique users for filter dropdown
  const uniqueUsers = useMemo(() => {
    const users = new Map<string, string>();
    data.forEach(l => {
      if (l.user_profile?.full_name && l.user_id) {
        users.set(l.user_id, l.user_profile.full_name);
      }
    });
    return Array.from(users.entries()).map(([id, name]) => ({ value: id, label: name }));
  }, [data]);

  // Get unique actions for filter dropdown
  const uniqueActions = useMemo(() => {
    const actions = new Set<string>();
    data.forEach(l => actions.add(l.action));
    return Array.from(actions).map(a => ({ value: a, label: getActionLabel(a) }));
  }, [data]);

  // Get unique entities for filter dropdown
  const uniqueEntities = useMemo(() => {
    const entities = new Set<string>();
    data.forEach(l => { if (l.entity_type) entities.add(l.entity_type); });
    return Array.from(entities).map(e => ({ value: e, label: getEntityLabel(e) }));
  }, [data]);

  // Filter data based on search
  const filteredData = useMemo(() => {
    let result = data;
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      result = result.filter(l =>
        (l.user_profile?.full_name?.toLowerCase().includes(searchLower)) ||
        (l.action?.toLowerCase().includes(searchLower)) ||
        (l.entity_type?.toLowerCase().includes(searchLower)) ||
        (l.entity_id?.toLowerCase().includes(searchLower))
      );
    }
    if (userFilter) {
      result = result.filter(l => l.user_id === userFilter);
    }
    if (actionFilter) {
      result = result.filter(l => l.action === actionFilter);
    }
    if (entityFilter) {
      result = result.filter(l => l.entity_type === entityFilter);
    }
    return result;
  }, [data, search, userFilter, actionFilter, entityFilter]);

  // Sort data
  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = a[sortConfig.key as keyof AuditLog];
      const bVal = b[sortConfig.key as keyof AuditLog];
      if (aVal === undefined || aVal === null) return 1;
      if (bVal === undefined || bVal === null) return -1;
      const direction = sortConfig.direction === 'asc' ? 1 : -1;
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal) * direction;
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * direction;
      }
      return 0;
    });
  }, [filteredData, sortConfig]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">System Audit Logs</h1>
          <p className="text-gray-600">Recent Activity History</p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Input
                label="Search"
                placeholder="Search by user, action, entity..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <div>
              <Select
                label="User"
                options={[{ value: '', label: 'All Users' }, ...uniqueUsers]}
                value={userFilter}
                onChange={e => { setUserFilter(e.target.value); setPage(1); }}
              />
            </div>
            <div>
              <Select
                label="Action"
                options={[{ value: '', label: 'All Actions' }, ...uniqueActions]}
                value={actionFilter}
                onChange={e => { setActionFilter(e.target.value); setPage(1); }}
              />
            </div>
            <div>
              <Select
                label="Entity"
                options={[{ value: '', label: 'All Entities' }, ...uniqueEntities]}
                value={entityFilter}
                onChange={e => { setEntityFilter(e.target.value); setPage(1); }}
              />
            </div>
            <div className="lg:col-span-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Date From"
                  type="date"
                  value={dateFrom}
                  onChange={e => { setDateFrom(e.target.value); setPage(1); }}
                />
                <Input
                  label="Date To"
                  type="date"
                  value={dateTo}
                  onChange={e => { setDateTo(e.target.value); setPage(1); }}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Activity History ({formatNumber(totalCount)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={sortedData}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            emptyMessage="No activity logs found."
          />

          {/* Pagination Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mt-4 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">Show</span>
              <select
                value={pageSize}
                onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="input w-auto py-1 text-sm"
              >
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={150}>150</option>
                <option value={200}>200</option>
                <option value={500}>500</option>
                <option value={999999}>All</option>
              </select>
              <span className="text-sm text-gray-500">entries</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">
                Page {page} of {totalPages} ({formatNumber(totalCount)} total)
              </span>
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}