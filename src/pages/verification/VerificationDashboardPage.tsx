import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase, supabasePublic } from '../../lib/supabase/client';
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

  const [orgInfo, setOrgInfo] = useState<Record<string, any> | null>(null);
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
          supabasePublic.from('public_welfare_aid').select('*'),
          supabasePublic.from('public_statements').select('*').order('Period End', { ascending: false }),
          Promise.resolve({ data: null, error: null } as any),
        ]);

        if (!active) return;
        if (donRes.error) throw donRes.error;
        if (aidRes.error) throw aidRes.error;
        if (stmtRes.error) throw stmtRes.error;

        setDonations((donRes.data ?? []).map((r: any, i: number) => ({
          ...r,
          id: r.id ?? r['Donation ID'] ?? `don-${i}`,
          donation_number: r.donation_number ?? r['Donation ID'] ?? '',
          reference_number: r.reference_number ?? r['Reference Number'] ?? '',
          donor_name: r.donor_name ?? r['Donor Name'] ?? r['Donor'] ?? 'Anonymous',
          donation_date: r.donation_date ?? r.received_date ?? r['Date Received'] ?? '',
          amount: Number(r.amount ?? r['Amount'] ?? 0),
        })));
        setAidRows((aidRes.data ?? []).map((r: any, i: number) => ({
          ...r,
          id: r.id ?? r['Aid ID'] ?? \id-\0\,
          aid_number: r.aid_number ?? r['Aid ID'] ?? '',
          category: r.category ?? r.description ?? r['Description'] ?? r['Category'] ?? 'Aid',
          aid_date: r.aid_date ?? r.date ?? r['Date'] ?? '',
          amount: Number(r.amount ?? r['Amount'] ?? 0),
        })));
        setStatements((stmtRes.data ?? []).map((r: any, i: number) => ({
          ...r,
          id: r.id ?? r['Statement ID'] ?? `stmt-${i}`,
          statement_number: r.statement_number ?? r['Statement ID'] ?? '',
          title: r.title ?? r['Title'] ?? 'Statement',
          period_start: r.period_start ?? r['Period Start'] ?? '',
          period_end: r.period_end ?? r['Period End'] ?? '',
          file_url: r.file_url ?? r['Download URL'] ?? '',
        })));
        if (!orgRes.error && orgRes.data) setOrgInfo(orgRes.data);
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
      const raw = r.donation_date || r.aid_date || r.distribution_date || r.period_start || r.created_at;
      if (raw) set.add(String(raw).slice(0, 4));
    });
    return Array.from(set).sort().reverse();
  }, [donations, aidRows, statements]);

  const filterByQueryAndYear = (rows: any[], dateField: string) => {
    const needle = search.trim().toLowerCase();
    return rows.filter((r) => {
      const d = String(r[dateField] || r.created_at || '');
      if (yearFilter !== 'all' && !d.startsWith(yearFilter)) return false;
      if (!needle) return true;
      return JSON.stringify(r).toLowerCase().includes(needle);
    });
  };

  const filteredDonations = useMemo(() => filterByQueryAndYear(donations, 'donation_date'), [donations, search, yearFilter]);
  const filteredAid = useMemo(() => filterByQueryAndYear(aidRows, 'aid_date'), [aidRows, search, yearFilter]);
  const filteredStatements = useMemo(() => filterByQueryAndYear(statements, 'period_start'), [statements, search, yearFilter]);

  const totalDonations = filteredDonations.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const totalAid = filteredAid.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const balance = totalDonations - totalAid;

  if (section === 'queries') {
    return <VerificationQueryHistoryPage />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Verification Dashboard</h1>
          <p className="text-sm text-gray-500">
            Read-only independent verification of approved records. Report discrepancies without modifying source data.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, donor, category..."
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="all">All Years</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {banner && <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{banner}</div>}
      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">{error}</div>}

      {(section === 'dashboard' || section === 'summary' || section === 'reporting') && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-white border border-gray-200 p-5">
            <p className="text-xs font-medium uppercase text-gray-500">Approved Donations</p>
            <p className="mt-2 text-2xl font-bold text-emerald-700">Rs {totalDonations.toLocaleString()}</p>
            <p className="mt-1 text-xs text-gray-500">{filteredDonations.length} approved entries</p>
          </div>
          <div className="rounded-xl bg-white border border-gray-200 p-5">
            <p className="text-xs font-medium uppercase text-gray-500">Approved Welfare Aid</p>
            <p className="mt-2 text-2xl font-bold text-rose-700">Rs {totalAid.toLocaleString()}</p>
            <p className="mt-1 text-xs text-gray-500">{filteredAid.length} approved entries</p>
          </div>
          <div className="rounded-xl bg-white border border-gray-200 p-5">
            <p className="text-xs font-medium uppercase text-gray-500">Net Approved Balance</p>
            <p className="mt-2 text-2xl font-bold text-gray-900">Rs {balance.toLocaleString()}</p>
            <p className="mt-1 text-xs text-gray-500">{filteredStatements.length} approved statements</p>
          </div>
        </div>
      )}

      {(section === 'org' || section === 'dashboard') && (
        <div className="rounded-xl bg-white border border-gray-200 p-5 space-y-2">
          <h2 className="text-base font-semibold text-gray-900">Organization Info (Read-Only)</h2>
          {orgInfo ? (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {Object.entries(orgInfo)
                .filter(([k]) => !['id', 'created_at', 'updated_at'].includes(k))
                .slice(0, 8)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs uppercase text-gray-400">{k.replace(/_/g, ' ')}</dt>
                    <dd className="text-gray-800">{String(v ?? '-')}</dd>
                  </div>
                ))}
            </dl>
          ) : (
            <p className="text-sm text-gray-500">Using existing organization profile settings.</p>
          )}
        </div>
      )}

      {(section === 'donations' || section === 'dashboard' || section === 'reporting') && (
        <div className="rounded-xl bg-white border border-gray-200 overflow-x-auto">
          <div className="px-5 py-3 border-b border-gray-200 font-semibold text-gray-900">
            Approved Donations
          </div>
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Donor</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">Loading...</td></tr>
              ) : filteredDonations.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">No approved donations.</td></tr>
              ) : (
                filteredDonations.map((row) => {
                  const ref = row.donation_number || row.reference_number || row.id;
                  return (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-medium">{ref}</td>
                      <td className="px-4 py-3">{row.donor_name || 'Anonymous'}</td>
                      <td className="px-4 py-3">Rs {Number(row.amount || 0).toLocaleString()}</td>
                      <td className="px-4 py-3">{String(row.donation_date || row.created_at || '').slice(0, 10)}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            setIssueTarget({
                              recordType: 'donation',
                              recordId: row.id,
                              recordRef: String(ref),
                              recordSummary: `Donor: ${row.donor_name || 'Anonymous'} | Amount: Rs ${Number(row.amount || 0).toLocaleString()}`,
                            })
                          }
                          className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                        >
                          Report an Issue
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {(section === 'aid' || section === 'dashboard' || section === 'reporting') && (
        <div className="rounded-xl bg-white border border-gray-200 overflow-x-auto">
          <div className="px-5 py-3 border-b border-gray-200 font-semibold text-gray-900">
            Approved Welfare Aid
          </div>
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">Loading...</td></tr>
              ) : filteredAid.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">No approved welfare aid records.</td></tr>
              ) : (
                filteredAid.map((row) => {
                  const ref = row.aid_number || row.reference_number || row.id;
                  return (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-medium">{ref}</td>
                      <td className="px-4 py-3">{row.category || row.aid_type || 'Aid'}</td>
                      <td className="px-4 py-3">Rs {Number(row.amount || 0).toLocaleString()}</td>
                      <td className="px-4 py-3">{String(row.aid_date || row.created_at || '').slice(0, 10)}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            setIssueTarget({
                              recordType: 'welfare_aid',
                              recordId: row.id,
                              recordRef: String(ref),
                              recordSummary: `Category: ${row.category || row.aid_type || 'Aid'} | Amount: Rs ${Number(row.amount || 0).toLocaleString()}`,
                            })
                          }
                          className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                        >
                          Report an Issue
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {(section === 'statements' || section === 'dashboard' || section === 'reporting') && (
        <div className="rounded-xl bg-white border border-gray-200 overflow-x-auto">
          <div className="px-5 py-3 border-b border-gray-200 font-semibold text-gray-900">
            Approved Statements
          </div>
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-500">Loading...</td></tr>
              ) : filteredStatements.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-500">No approved statements.</td></tr>
              ) : (
                filteredStatements.map((row) => {
                  const ref = row.statement_number || row.title || row.id;
                  return (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-medium">{ref}</td>
                      <td className="px-4 py-3">{row.title || 'Statement'}</td>
                      <td className="px-4 py-3">{String(row.period_start || '').slice(0, 10)} to {String(row.period_end || '').slice(0, 10)}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            setIssueTarget({
                              recordType: 'statement',
                              recordId: row.id,
                              recordRef: String(ref),
                              recordSummary: `Title: ${row.title || 'Statement'} | Period: ${String(row.period_start || '').slice(0, 10)} - ${String(row.period_end || '').slice(0, 10)}`,
                            })
                          }
                          className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                        >
                          Report an Issue
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <ReportIssueModal
        open={Boolean(issueTarget)}
        onClose={() => setIssueTarget(null)}
        recordType={issueTarget?.recordType || 'donation'}
        recordId={issueTarget?.recordId || ''}
        recordRef={issueTarget?.recordRef || ''}
        recordSummary={issueTarget?.recordSummary || ''}
        onSubmitted={(code) => setBanner(`Issue submitted (${code}). Administrator, President, and Finance have been notified.`)}
      />
    </div>
  );
}