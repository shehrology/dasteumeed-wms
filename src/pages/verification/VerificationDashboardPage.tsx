import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase, supabasePublic } from '../../lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { formatCurrency, formatDate, formatNumber } from '../../lib/utils/helpers';
import { ReportIssueModal } from './ReportIssueModal';
import { VerificationQueryHistoryPage } from './QueryHistoryPage';
import { VerificationRecordType } from '../../lib/supabase/verificationQueries';

type SectionKey =
  | 'dashboard'
  | 'org'
  | 'donations'
  | 'aid'
  | 'statements'
  | 'summary'
  | 'reporting'
  | 'queries';

function sectionFromPath(pathname: string): SectionKey {
  if (pathname.includes('/organization-info')) return 'org';
  if (pathname.includes('/donations')) return 'donations';
  if (pathname.includes('/welfare-aid')) return 'aid';
  if (pathname.includes('/statements')) return 'statements';
  if (pathname.includes('/summary')) return 'summary';
  if (pathname.includes('/financial-reporting')) return 'reporting';
  if (pathname.includes('/query-history')) return 'queries';
  return 'dashboard';
}

export function VerificationDashboardPage() {
  const location = useLocation();
  const section = sectionFromPath(location.pathname);

  const [orgSections, setOrgSections] = useState<Record<string, any> | null>(null);
  const [donations, setDonations] = useState<any[]>([]);
  const [aidRows, setAidRows] = useState<any[]>([]);
  const [statements, setStatements] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const [issueTarget, setIssueTarget] = useState<{
    recordType: VerificationRecordType;
    recordId: string;
    recordRef: string;
    recordSummary: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [donRes, aidRes, stmtRes, orgRes] = await Promise.all([
          supabasePublic.from('public_donations').select('*').order('Date Received', { ascending: false }),
          supabasePublic.from('public_welfare_aid').select('*').order('Date', { ascending: false }),
          supabasePublic.from('public_statements').select('*').order('Period End', { ascending: false }),
          supabase
            .from('config_settings')
            .select('value')
            .eq('category', 'organization_info')
            .eq('key', 'sections_json')
            .maybeSingle(),
        ]);

        if (!active) return;
        if (donRes.error) throw donRes.error;
        if (aidRes.error) throw aidRes.error;
        if (stmtRes.error) throw stmtRes.error;

        setDonations(
          (donRes.data ?? []).map((r: any, i: number) => ({
            ...r,
            id: r.id ?? r['Donation ID'] ?? `don-${i}`,
            donation_number: r.donation_number ?? r['Donation ID'] ?? '',
            reference_number: r.reference_number ?? r['Reference Number'] ?? '',
            donor_name: r.donor_name ?? r['Donor Name'] ?? r['Donor'] ?? 'Anonymous',
            donation_date: r.donation_date ?? r.received_date ?? r['Date Received'] ?? '',
            amount: Number(r.amount ?? r['Amount'] ?? 0),
          }))
        );

        setAidRows(
          (aidRes.data ?? []).map((r: any, i: number) => ({
            ...r,
            id: r.id ?? r['Aid ID'] ?? `aid-${i}`,
            aid_number: r.aid_number ?? r['Aid ID'] ?? '',
            category: r.category ?? r.description ?? r['Description'] ?? r['Category'] ?? 'Aid',
            aid_date: r.aid_date ?? r.date ?? r['Date'] ?? '',
            amount: Number(r.amount ?? r['Amount'] ?? 0),
          }))
        );

        setStatements(
          (stmtRes.data ?? []).map((r: any, i: number) => ({
            ...r,
            id: r.id ?? r['Statement ID'] ?? `stmt-${i}`,
            statement_number: r.statement_number ?? r['Statement ID'] ?? '',
            title: r.title ?? r['Title'] ?? 'Statement',
            period_start: r.period_start ?? r['Period Start'] ?? '',
            period_end: r.period_end ?? r['Period End'] ?? '',
            file_url: r.file_url ?? r['Download URL'] ?? '',
          }))
        );

        if (!orgRes.error && orgRes.data?.value) {
          try {
            const parsed =
              typeof orgRes.data.value === 'string'
                ? JSON.parse(orgRes.data.value)
                : orgRes.data.value;
            if (parsed && typeof parsed === 'object') setOrgSections(parsed);
          } catch {
            // ignore malformed JSON
          }
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load approved records.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const years = useMemo(() => {
    const set = new Set<string>();
    [...donations, ...aidRows, ...statements].forEach((r) => {
      const raw = r.donation_date || r.aid_date || r.period_start || r.period_end;
      if (raw) set.add(String(raw).slice(0, 4));
    });
    return Array.from(set).sort().reverse();
  }, [donations, aidRows, statements]);

  const filterByQueryAndYear = (rows: any[], dateField: string) => {
    const needle = search.trim().toLowerCase();
    return rows.filter((r) => {
      const d = String(r[dateField] || '');
      if (yearFilter !== 'all' && !d.startsWith(yearFilter)) return false;
      if (!needle) return true;
      return JSON.stringify(r).toLowerCase().includes(needle);
    });
  };

  const filteredDonations = useMemo(
    () => filterByQueryAndYear(donations, 'donation_date'),
    [donations, search, yearFilter]
  );
  const filteredAid = useMemo(
    () => filterByQueryAndYear(aidRows, 'aid_date'),
    [aidRows, search, yearFilter]
  );
  const filteredStatements = useMemo(
    () => filterByQueryAndYear(statements, 'period_start'),
    [statements, search, yearFilter]
  );

  const totalDonations = filteredDonations.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const totalAid = filteredAid.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const balance = totalDonations - totalAid;

  const donationColumns: Column<any>[] = [
    { header: '#', cell: (r) => formatNumber(filteredDonations.indexOf(r) + 1) },
    { header: 'ID', cell: (r) => r.donation_number || r.id },
    { header: 'Date', cell: (r) => formatDate(r.donation_date) },
    { header: 'Donor', cell: (r) => r.donor_name || 'Anonymous' },
    { header: 'Amount', cell: (r) => formatCurrency(r.amount || 0) },
    { header: 'Reference Number', cell: (r) => r.reference_number || '-' },
    {
      header: 'Action',
      cell: (r) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setIssueTarget({
              recordType: 'donation',
              recordId: String(r.id),
              recordRef: String(r.donation_number || r.reference_number || r.id),
              recordSummary: `Donor: ${r.donor_name || 'Anonymous'} | Amount: ${formatCurrency(r.amount || 0)}`,
            })
          }
          className="border-amber-300 text-amber-800 hover:bg-amber-50"
        >
          Report an Issue
        </Button>
      ),
    },
  ];

  const aidColumns: Column<any>[] = [
    { header: '#', cell: (r) => formatNumber(filteredAid.indexOf(r) + 1) },
    { header: 'ID', cell: (r) => r.aid_number || r.id },
    { header: 'Date', cell: (r) => formatDate(r.aid_date) },
    { header: 'Description / Category', cell: (r) => r.category || 'Aid' },
    { header: 'Amount', cell: (r) => formatCurrency(r.amount || 0) },
    {
      header: 'Action',
      cell: (r) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setIssueTarget({
              recordType: 'welfare_aid',
              recordId: String(r.id),
              recordRef: String(r.aid_number || r.id),
              recordSummary: `Category: ${r.category || 'Aid'} | Amount: ${formatCurrency(r.amount || 0)}`,
            })
          }
          className="border-amber-300 text-amber-800 hover:bg-amber-50"
        >
          Report an Issue
        </Button>
      ),
    },
  ];

  const statementColumns: Column<any>[] = [
    { header: '#', cell: (r) => formatNumber(filteredStatements.indexOf(r) + 1) },
    { header: 'ID', cell: (r) => r.statement_number || r.id },
    { header: 'Title', cell: (r) => r.title || 'Statement' },
    {
      header: 'Period',
      cell: (r) => `${String(r.period_start || '').slice(0, 10)} to ${String(r.period_end || '').slice(0, 10)}`,
    },
    {
      header: 'Action',
      cell: (r) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setIssueTarget({
              recordType: 'statement',
              recordId: String(r.id),
              recordRef: String(r.statement_number || r.title || r.id),
              recordSummary: `Title: ${r.title || 'Statement'} | Period: ${String(r.period_start || '').slice(0, 10)} - ${String(r.period_end || '').slice(0, 10)}`,
            })
          }
          className="border-amber-300 text-amber-800 hover:bg-amber-50"
        >
          Report an Issue
        </Button>
      ),
    },
  ];

  if (section === 'queries') {
    return <VerificationQueryHistoryPage />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            {section === 'org' && 'Organization Info'}
            {section === 'donations' && 'Donations'}
            {section === 'aid' && 'Welfare Aid'}
            {section === 'statements' && 'Statements'}
            {section === 'summary' && 'Summary'}
            {section === 'reporting' && 'Financial Reporting'}
            {section === 'dashboard' && 'Verification Dashboard'}
          </h1>
          <p className="text-sm text-gray-500">
            Read-only approved records for independent verification. Report discrepancies without modifying source data.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, donor, category..."
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
          <Select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            options={[{ value: 'all', label: 'All Years' }, ...years.map((y) => ({ value: y, label: y }))]}
          />
        </div>
      </div>

      {banner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {banner}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {(section === 'dashboard' || section === 'summary' || section === 'reporting') && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Approved Donations</p>
              <p className="mt-2 text-2xl font-bold text-emerald-700">{formatCurrency(totalDonations)}</p>
              <p className="mt-1 text-xs text-gray-500">{filteredDonations.length} approved entries</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Approved Welfare Aid</p>
              <p className="mt-2 text-2xl font-bold text-rose-600">{formatCurrency(totalAid)}</p>
              <p className="mt-1 text-xs text-gray-500">{filteredAid.length} approved entries</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Net Approved Balance</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">{formatCurrency(balance)}</p>
              <p className="mt-1 text-xs text-gray-500">{filteredStatements.length} approved statements</p>
            </CardContent>
          </Card>
        </div>
      )}

      {(section === 'org' || section === 'dashboard') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Organization Info (Read-Only)</CardTitle>
          </CardHeader>
          <CardContent>
            {orgSections ? (
              <pre className="whitespace-pre-wrap rounded-md bg-gray-50 p-3 text-xs text-gray-700">
                {JSON.stringify(orgSections, null, 2)}
              </pre>
            ) : (
              <p className="text-sm text-gray-500">Using existing organization profile settings.</p>
            )}
          </CardContent>
        </Card>
      )}

      {(section === 'donations' || section === 'dashboard' || section === 'reporting') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Approved Donations ({filteredDonations.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={donationColumns}
              data={filteredDonations}
              loading={loading}
              emptyMessage="No approved donations."
            />
          </CardContent>
        </Card>
      )}

      {(section === 'aid' || section === 'dashboard' || section === 'reporting') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Approved Welfare Aid ({filteredAid.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={aidColumns}
              data={filteredAid}
              loading={loading}
              emptyMessage="No approved welfare aid records."
            />
          </CardContent>
        </Card>
      )}

      {(section === 'statements' || section === 'dashboard' || section === 'reporting') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Approved Statements ({filteredStatements.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={statementColumns}
              data={filteredStatements}
              loading={loading}
              emptyMessage="No approved statements."
            />
          </CardContent>
        </Card>
      )}

      <ReportIssueModal
        open={Boolean(issueTarget)}
        onClose={() => setIssueTarget(null)}
        recordType={issueTarget?.recordType || 'donation'}
        recordId={issueTarget?.recordId || ''}
        recordRef={issueTarget?.recordRef || ''}
        recordSummary={issueTarget?.recordSummary || ''}
        onSubmitted={(code) =>
          setBanner(`Issue submitted (${code}). Administrator, President, and Finance have been notified.`)
        }
      />
    </div>
  );
}
