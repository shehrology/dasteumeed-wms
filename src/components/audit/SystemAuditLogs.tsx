import React, { useState, useEffect, useMemo } from 'react';
import { getAuditLogs } from '../../lib/supabase/queries';
import { supabase } from '../../lib/supabase/client';
import { loadPdfStudioAuditLogs } from '../../modules/pdf-studio/utils/signatureStorage';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { RoleBadge, UserRoleBadge } from '../ui/Badge';
import { AuditLog } from '../../types';
import { formatDateTime, formatNumber } from '../../lib/utils/helpers';
import { ChevronLeft, ChevronRight, Eye, X, RefreshCw, ArrowRight, Shield, FileText } from 'lucide-react';

const ACTION_LABELS: Record<string, string> = {
  create_donation: 'Added Donation',
  update_donation: 'Edited Donation',
  approve_donation: 'Approved Donation',
  reject_donation: 'Rejected Donation',
  request_correction_donation: 'Requested Correction (Donation)',
  update_donation_status: 'Changed Donation Status',
  delete_donation: 'Deleted Donation',
  create_aid: 'Added Welfare Aid',
  update_aid: 'Edited Welfare Aid',
  approve_aid: 'Approved Welfare Aid',
  reject_aid: 'Rejected Welfare Aid',
  request_correction_aid: 'Requested Correction (Aid)',
  update_aid_status: 'Changed Aid Status',
  delete_aid: 'Deleted Welfare Aid',
  upload_statement: 'Uploaded Statement',
  create_statement: 'Uploaded Statement',
  update_statement: 'Edited Statement',
  approve_statement: 'Approved Statement',
  reject_statement: 'Rejected Statement',
  request_correction_statement: 'Requested Correction (Statement)',
  update_statement_status: 'Changed Statement Status',
  delete_statement: 'Deleted Statement',
  create_member: 'Added Member',
  update_member: 'Edited Member',
  delete_member: 'Deleted Member',
  create_category: 'Added Category',
  update_category: 'Edited Category',
  delete_category: 'Deleted Category',
  create_setting: 'Added Setting',
  update_setting: 'Updated Setting',
  delete_setting: 'Deleted Setting',
  create_profile: 'Created User Account',
  update_profile: 'Updated User Profile',
  delete_profile: 'Deleted User Account',
  password_reset_link_sent: 'Sent Password Reset Link',
  submit_for_approval: 'Submitted for Approval',
  resubmit_after_correction: 'Resubmitted After Correction',
  login: 'User Logged In',
  logout: 'User Logged Out',
};

const ENTITY_LABELS: Record<string, string> = {
  donations: 'Donation',
  donation: 'Donation',
  welfare_aid: 'Welfare Aid',
  statements: 'Statement',
  statement: 'Statement',
  profiles: 'User Profile',
  profile: 'User Profile',
  config_settings: 'System Setting',
  expense_categories: 'Expense Category',
  beneficiaries: 'Beneficiary',
  members: 'Member',
  monthly_closings: 'Monthly Closing',
  reconciliations: 'Reconciliation',
};

const FIELD_LABELS: Record<string, string> = {
  full_name: 'Full Name',
  email: 'Email',
  phone: 'Phone',
  mobile: 'Mobile',
  role: 'Role',
  status: 'Status',
  account_status: 'Account Status',
  two_factor_enabled: '2FA Security',
  last_login_at: 'Last Login',
  amount: 'Amount',
  donor_name: 'Donor Name',
  donation_number: 'Donation #',
  aid_number: 'Aid #',
  statement_number: 'Statement #',
  beneficiary_name: 'Beneficiary',
  received_date: 'Received Date',
  donation_date: 'Donation Date',
  distribution_date: 'Distribution Date',
  date: 'Date',
  period_start: 'Period Start',
  period_end: 'Period End',
  title: 'Title',
  description: 'Description',
  notes: 'Notes',
  reason: 'Reason',
  rejection_reason: 'Rejection Reason',
  correction_notes: 'Correction Notes',
  payment_method: 'Payment Method',
  reference_number: 'Reference #',
  category: 'Category',
  name: 'Name',
};

const IGNORED_FIELDS = new Set([
  'id',
  'created_at',
  'updated_at',
  'last_active_at',
  'last_seen_at',
  'password_hash',
  'created_by',
  'approved_by',
  'uploaded_by',
  'approved_at',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

type ExtendedAuditLog = AuditLog & { details?: Record<string, unknown> | null };

function humanize(str?: string | null): string {
  if (!str) return '-';
  return str.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDateTimeWithSeconds(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-US', {
      timeZone: 'Asia/Karachi',
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

function getActionLabel(action: string): string {
  return ACTION_LABELS[action] || humanize(action);
}

function getEntityLabel(entity?: string | null): string {
  if (!entity) return '-';
  return ENTITY_LABELS[entity] || humanize(entity);
}

function getFieldLabel(key: string): string {
  return FIELD_LABELS[key] || humanize(key);
}

function formatVal(val: unknown, fieldKey?: string, includeSeconds = false): string {
  if (val === null || val === undefined || val === '') return 'Empty';
  if (typeof val === 'boolean') return val ? 'Enabled' : 'Disabled';
  if (typeof val === 'number') {
    if (fieldKey === 'amount') return `PKR ${val.toLocaleString('en-PK')}`;
    return val.toLocaleString('en-PK');
  }
  if (typeof val === 'string') {
    if (ISO_DATE_RE.test(val)) {
      return includeSeconds ? formatDateTimeWithSeconds(val) : formatDateTime(val);
    }
    if (fieldKey === 'amount' && !Number.isNaN(Number(val))) {
      return `PKR ${Number(val).toLocaleString('en-PK')}`;
    }
    if (!includeSeconds && val.length > 60) return val.slice(0, 57) + '...';
    return val;
  }
  try {
    const s = JSON.stringify(val);
    return !includeSeconds && s.length > 60 ? s.slice(0, 57) + '...' : s;
  } catch {
    return String(val);
  }
}

function getActionBadgeClass(action: string): string {
  const a = action.toLowerCase();
  if (a.includes('delete') || a.includes('reject')) return 'bg-red-50 text-red-700 border-red-200';
  if (a.includes('approve') || a.includes('create') || a.includes('upload') || a.includes('restore'))
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (a.includes('correction') || a.includes('password') || a.includes('2fa') || a.includes('reset'))
    return 'bg-amber-50 text-amber-800 border-amber-200';
  if (a.includes('update') || a.includes('submit') || a.includes('resubmit'))
    return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-gray-100 text-gray-700 border-gray-200';
}

function getRoleBadgeClass(role?: string | null): string {
  const r = (role || '').toLowerCase();
  if (r === 'admin') return 'bg-emerald-100 text-emerald-800';
  if (r === 'president') return 'bg-amber-100 text-amber-800';
  if (r === 'finance_officer') return 'bg-blue-100 text-blue-800';
  return 'bg-gray-100 text-gray-700';
}

interface DiffItem {
  field: string;
  label: string;
  before?: unknown;
  after?: unknown;
}

function extractDiffs(log: ExtendedAuditLog): DiffItem[] {
  const oldObj = (log.old_values && typeof log.old_values === 'object' ? log.old_values : null) as Record<string, unknown> | null;
  const newObj = (log.new_values && typeof log.new_values === 'object' ? log.new_values : null) as Record<string, unknown> | null;
  const metaObj = (log.metadata && typeof log.metadata === 'object' ? log.metadata : null) as Record<string, unknown> | null;
  const detailsObj = (log.details && typeof log.details === 'object' ? log.details : null) as Record<string, unknown> | null;

  const diffs: DiffItem[] = [];

  if (oldObj && newObj) {
    const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);
    keys.forEach((key) => {
      if (IGNORED_FIELDS.has(key)) return;
      const b = oldObj[key];
      const a = newObj[key];
      if (JSON.stringify(b) !== JSON.stringify(a)) {
        diffs.push({ field: key, label: getFieldLabel(key), before: b, after: a });
      }
    });
  } else if (newObj) {
    const priority = ['donation_number', 'aid_number', 'statement_number', 'donor_name', 'beneficiary_name', 'title', 'full_name', 'name', 'amount', 'status', 'payment_method', 'description'];
    const orderedKeys = [...priority.filter((k) => k in newObj), ...Object.keys(newObj).filter((k) => !priority.includes(k))];
    orderedKeys.forEach((key) => {
      if (IGNORED_FIELDS.has(key)) return;
      if (newObj[key] !== null && newObj[key] !== undefined && newObj[key] !== '') {
        diffs.push({ field: key, label: getFieldLabel(key), after: newObj[key] });
      }
    });
  } else if (oldObj) {
    const priority = ['donation_number', 'aid_number', 'statement_number', 'donor_name', 'beneficiary_name', 'title', 'full_name', 'name', 'amount', 'status', 'description'];
    const orderedKeys = [...priority.filter((k) => k in oldObj), ...Object.keys(oldObj).filter((k) => !priority.includes(k))];
    orderedKeys.forEach((key) => {
      if (IGNORED_FIELDS.has(key)) return;
      if (oldObj[key] !== null && oldObj[key] !== undefined && oldObj[key] !== '') {
        diffs.push({ field: key, label: getFieldLabel(key), before: oldObj[key] });
      }
    });
  }

  if (diffs.length === 0) {
    const extra = metaObj || detailsObj;
    if (extra) {
      Object.keys(extra).forEach((key) => {
        if (IGNORED_FIELDS.has(key)) return;
        diffs.push({ field: key, label: getFieldLabel(key), after: extra[key] });
      });
    }
  }

  return diffs;
}

function getEffectiveAction(log: ExtendedAuditLog): { label: string; badgeKey: string } {
  const diffs = extractDiffs(log);
  if (log.action === 'update_profile' && diffs.length === 1) {
    if (diffs[0].field === 'last_login_at') {
      return { label: 'User Logged In', badgeKey: 'login' };
    }
    if (diffs[0].field === 'two_factor_enabled') {
      return { label: 'Updated 2FA Security', badgeKey: '2fa' };
    }
  }
  return { label: getActionLabel(log.action), badgeKey: log.action };
}

function getTargetLabel(log: ExtendedAuditLog): string | null {
  const src = (log.new_values || log.old_values) as Record<string, unknown> | null;
  if (!src) return null;
  const candidateKeys = ['donation_number', 'aid_number', 'statement_number', 'full_name', 'donor_name', 'beneficiary_name', 'title', 'name', 'email'];
  for (const k of candidateKeys) {
    const v = src[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

function buildSummary(log: ExtendedAuditLog): string {
  const diffs = extractDiffs(log);
  if (diffs.length > 0) {
    if (diffs.length === 1 && diffs[0].field === 'last_login_at') {
      return `Logged in at ${formatVal(diffs[0].after, 'last_login_at', true)}`;
    }

    const top = diffs.slice(0, 2).map((d) => {
      if (d.before !== undefined && d.after !== undefined) {
        return `${d.label}: ${formatVal(d.before, d.field)} -> ${formatVal(d.after, d.field)}`;
      }
      if (d.after !== undefined) {
        return `${d.label}: ${formatVal(d.after, d.field)}`;
      }
      return `Deleted ${d.label}: ${formatVal(d.before, d.field)}`;
    });
    const more = diffs.length > 2 ? ` (+${diffs.length - 2} more)` : '';
    return top.join(' | ') + more;
  }

  if (log.entity_type && log.entity_id) {
    return `${getEntityLabel(log.entity_type)} (${log.entity_id.slice(0, 8)}...)`;
  }
  return 'Activity recorded';
}

export function SystemAuditLogs() {
  const [data, setData] = useState<ExtendedAuditLog[]>([]);
  const [allUsers, setAllUsers] = useState<{ value: string; label: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);

  const [userFilter, setUserFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedLog, setSelectedLog] = useState<ExtendedAuditLog | null>(null);
  const [pdfAuditLogs, setPdfAuditLogs] = useState<Awaited<ReturnType<typeof loadPdfStudioAuditLogs>>>([]);

  useEffect(() => {
    const loadAllUsers = async () => {
      try {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name, role')
          .order('full_name', { ascending: true });
        if (profiles) {
          setAllUsers(
            profiles.map((p: { id: string; full_name: string | null; role: string | null }) => ({
              value: p.id,
              label: `${p.full_name || 'Unnamed User'}${p.role ? ` (${humanize(p.role)})` : ''}`,
            }))
          );
        }
      } catch (err) {
        console.error('Failed to load users for audit filter:', err);
      }
    };
    void loadAllUsers();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await getAuditLogs({
        page,
        page_size: pageSize,
        start_date: dateFrom || null,
        end_date: dateTo ? `${dateTo}T23:59:59.999Z` : null,
        user_id: userFilter || undefined,
        action: actionFilter || undefined,
        month: null,
        year: null,
      });
      setData(response.data as ExtendedAuditLog[]);
      setTotalPages(Math.max(1, response.total_pages));
      setTotalCount(response.count);
      const pdfLogs = await loadPdfStudioAuditLogs(50);
      setPdfAuditLogs(pdfLogs);
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [page, pageSize, userFilter, actionFilter, dateFrom, dateTo]);

  const actionOptions = useMemo(() => {
    const map = new Map<string, string>();
    Object.entries(ACTION_LABELS).forEach(([k, v]) => map.set(k, v));
    data.forEach((l) => {
      if (l.action && !map.has(l.action)) map.set(l.action, getActionLabel(l.action));
    });
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [data]);

  const entityOptions = useMemo(() => {
    const map = new Map<string, string>([
      ['donations', 'Donation'],
      ['welfare_aid', 'Welfare Aid'],
      ['statements', 'Statement'],
      ['profiles', 'User Profile'],
      ['members', 'Member'],
      ['expense_categories', 'Expense Category'],
      ['config_settings', 'System Setting'],
    ]);
    data.forEach((l) => {
      if (l.entity_type && !map.has(l.entity_type)) {
        map.set(l.entity_type, getEntityLabel(l.entity_type));
      }
    });
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [data]);

  const filteredData = useMemo(() => {
    if (!entityFilter) return data;
    return data.filter((l) => l.entity_type === entityFilter);
  }, [data, entityFilter]);

  const resetFilters = () => {
    setUserFilter('');
    setActionFilter('');
    setEntityFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Shield className="h-6 w-6 text-emerald-700" />
            System Audit Logs
          </h1>
          <p className="text-sm text-gray-600 mt-0.5">
            Complete activity history across all users and roles with field-level change details.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={resetFilters}>
            Clear Filters
          </Button>
          <Button variant="outline" size="sm" onClick={() => void fetchData()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <Select
                label="User"
                options={[{ value: '', label: 'All Users' }, ...allUsers]}
                value={userFilter}
                onChange={(e) => { setUserFilter(e.target.value); setPage(1); }}
              />
            </div>
            <div>
              <Select
                label="Action"
                options={[{ value: '', label: 'All Actions' }, ...actionOptions]}
                value={actionFilter}
                onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
              />
            </div>
            <div>
              <Select
                label="Entity"
                options={[{ value: '', label: 'All Entities' }, ...entityOptions]}
                value={entityFilter}
                onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}
              />
            </div>
            <div>
              <Input
                label="Date From"
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              />
            </div>
            <div>
              <Input
                label="Date To"
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">
            Activity History ({formatNumber(totalCount)})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 w-12">#</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">Date & Time</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">User</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">Role</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">Action</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">Entity</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">What Changed</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                      Loading audit logs...
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                      No activity logs found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredData.map((log, idx) => {
                    const serial = (page - 1) * pageSize + idx + 1;
                    const summary = buildSummary(log);
                    const effAction = getEffectiveAction(log);
                    return (
                      <tr
                        key={log.id}
                        onClick={() => setSelectedLog(log)}
                        className="cursor-pointer transition hover:bg-emerald-50/40"
                      >
                        <td className="px-3 py-3 text-xs font-medium text-gray-500">{serial}</td>
                        <td className="px-3 py-3 text-xs text-gray-700 whitespace-nowrap">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap"><UserRoleBadge name={log.user_profile?.full_name || "System"} role={log.user_role} /></td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <RoleBadge role={log.user_role} />
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${getActionBadgeClass(effAction.badgeKey)}`}>
                            {effAction.label}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-xs font-medium text-gray-700 whitespace-nowrap">
                          {getEntityLabel(log.entity_type)}
                        </td>
                        <td className="px-3 py-3 text-xs text-gray-700 max-w-md truncate" title={summary}>
                          {summary}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setSelectedLog(log); }}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mt-4 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">Show</span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="input w-auto py-1 text-sm"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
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


      {/* PDF Studio Export & Audit Logs */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">
            PDF Studio Exports & Activity ({formatNumber(pdfAuditLogs.length)})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">Date & Time</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">Role</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">Action</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">Entity</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {pdfAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-gray-500">
                      No PDF Studio export logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  pdfAuditLogs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-3 py-2.5 text-xs text-gray-700 whitespace-nowrap">{formatDateTime(entry.created_at)}</td>
                      <td className="px-3 py-2.5 text-xs text-gray-700 whitespace-nowrap">{entry.actor_role || 'system'}</td>
                      <td className="px-3 py-2.5 text-xs font-medium text-gray-900 whitespace-nowrap">{humanize(entry.action)}</td>
                      <td className="px-3 py-2.5 text-xs text-gray-700 whitespace-nowrap">{entry.entity_type}: {entry.entity_id}</td>
                      <td className="px-3 py-2.5 text-xs text-gray-700 whitespace-nowrap">{entry.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      {/* Details Modal */}
      {selectedLog && (() => {
        const effAction = getEffectiveAction(selectedLog);
        const diffs = extractDiffs(selectedLog);
        const targetLabel = getTargetLabel(selectedLog);
        const hasBefore = diffs.some((d) => d.before !== undefined);
        const hasAfter = diffs.some((d) => d.after !== undefined);
        const isUpdate = hasBefore && hasAfter;
        const isDeleteOnly = hasBefore && !hasAfter;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setSelectedLog(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-gray-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-gray-100 bg-emerald-50/70 px-6 py-4">
                <div>
                  <h3 className="text-lg font-bold text-emerald-950 flex items-center gap-2">
                    <FileText className="h-5 w-5 text-emerald-700" />
                    Audit Log Details
                  </h3>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {formatDateTimeWithSeconds(selectedLog.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="rounded-lg p-1.5 text-gray-500 hover:bg-white hover:text-gray-900"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {/* Human-readable Summary Banner */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-xs text-emerald-950">
                  <span className="font-bold">{selectedLog.user_profile?.full_name || 'System'}</span>{' '}
                  <span className="text-emerald-700 capitalize">({selectedLog.user_role || 'system'})</span>{' '}
                  performed <span className="font-semibold">{effAction.label}</span> on{' '}
                  <span className="font-semibold">{getEntityLabel(selectedLog.entity_type)}</span>
                  {targetLabel ? <> â€” <span className="font-semibold">{targetLabel}</span></> : null}.
                </div>

                {/* Meta Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-gray-50 p-3 border border-gray-100">
                    <div className="text-gray-500">Performed By</div>
                    <div className="mt-1"><UserRoleBadge name={selectedLog.user_profile?.full_name || "System"} role={selectedLog.user_role} /></div>
                  </div>
                  <div className="rounded-xl bg-gray-50 p-3 border border-gray-100">
                    <div className="text-gray-500">Role</div>
                    <div className="mt-1"><RoleBadge role={selectedLog.user_role} /></div>
                  </div>
                  <div className="rounded-xl bg-gray-50 p-3 border border-gray-100">
                    <div className="text-gray-500">Action</div>
                    <div className="font-semibold text-emerald-800 mt-0.5">
                      {effAction.label}
                    </div>
                  </div>
                  <div className="rounded-xl bg-gray-50 p-3 border border-gray-100">
                    <div className="text-gray-500">Entity</div>
                    <div className="font-semibold text-gray-900 mt-0.5">
                      {getEntityLabel(selectedLog.entity_type)}
                    </div>
                  </div>
                </div>

                {(targetLabel || selectedLog.entity_id) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600 bg-gray-50 rounded-lg px-3.5 py-2.5 border border-gray-100">
                    {targetLabel && (
                      <div>
                        <span className="font-semibold text-gray-700">Target Record:</span>{' '}
                        <span className="font-medium text-gray-900">{targetLabel}</span>
                      </div>
                    )}
                    {selectedLog.entity_id && (
                      <div className="text-[11px] text-gray-500 font-mono break-all">
                        ID: {selectedLog.entity_id}
                      </div>
                    )}
                  </div>
                )}

                {/* Adaptive Details Table */}
                <div>
                  <h4 className="text-sm font-bold text-gray-900 mb-2">
                    {isUpdate ? 'Field Changes (Before vs After)' : isDeleteOnly ? 'Deleted Record Details' : 'Recorded Activity Details'}
                  </h4>
                  {diffs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4 text-center text-xs text-gray-500">
                      No detailed field changes were recorded for this action.
                    </div>
                  ) : isUpdate ? (
                    <div className="overflow-x-auto rounded-xl border border-gray-200">
                      <table className="min-w-full divide-y divide-gray-200 text-xs">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2.5 text-left font-semibold text-gray-600">Field</th>
                            <th className="px-3 py-2.5 text-left font-semibold text-gray-600">Previous Value</th>
                            <th className="px-2 py-2.5 text-center text-gray-400"></th>
                            <th className="px-3 py-2.5 text-left font-semibold text-gray-600">New Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                          {diffs.map((d) => (
                            <tr key={d.field}>
                              <td className="px-3 py-2.5 font-semibold text-gray-800 whitespace-nowrap">{d.label}</td>
                              <td className="px-3 py-2.5 text-red-700 bg-red-50/40 break-words">
                                {formatVal(d.before, d.field, true)}
                              </td>
                              <td className="px-2 py-2.5 text-center text-gray-400">
                                <ArrowRight className="h-3.5 w-3.5 inline" />
                              </td>
                              <td className="px-3 py-2.5 text-emerald-800 bg-emerald-50/40 break-words font-medium">
                                {formatVal(d.after, d.field, true)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-gray-200">
                      <table className="min-w-full divide-y divide-gray-200 text-xs">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2.5 text-left font-semibold text-gray-600 w-1/3">Field</th>
                            <th className="px-3 py-2.5 text-left font-semibold text-gray-600">
                              {isDeleteOnly ? 'Deleted Value' : 'Value'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                          {diffs.map((d) => (
                            <tr key={d.field}>
                              <td className="px-3 py-2.5 font-semibold text-gray-800 whitespace-nowrap">{d.label}</td>
                              <td className={`px-3 py-2.5 break-words font-medium ${isDeleteOnly ? 'text-red-700 bg-red-50/30' : 'text-emerald-800 bg-emerald-50/30'}`}>
                                {formatVal(isDeleteOnly ? d.before : d.after, d.field, true)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end border-t border-gray-100 px-6 py-3 bg-gray-50">
                <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
