import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { StaffQueryPanel } from './StaffQueryPanel';

interface OpenQuery {
  id: string;
  query_code: string;
  record_type: string;
  record_ref: string;
  description: string;
}

const formatRecordType = (t: string) => {
  if (t === 'donation') return 'Donation';
  if (t === 'welfare_aid') return 'Welfare Aid';
  if (t === 'statement') return 'Statement';
  return t.replace(/_/g, ' ');
};

export function PendingQueryCard() {
  const [openQueries, setOpenQueries] = useState<OpenQuery[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const loadOpen = async () => {
    try {
      const { data } = await supabase
        .from('verification_queries')
        .select('id, query_code, record_type, record_ref, description')
        .eq('status', 'open')
        .order('created_at', { ascending: false });
      setOpenQueries((data as OpenQuery[]) || []);
    } catch {
      setOpenQueries([]);
    }
  };

  useEffect(() => {
    void loadOpen();
    const channel = supabase
      .channel('pending-query-card-' + Math.random().toString(36).slice(2, 10))
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'verification_queries' },
        () => {
          void loadOpen();
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  if (openQueries.length === 0) return null;

  const latest = openQueries[0];

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setModalOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setModalOpen(true);
        }}
        className="cursor-pointer rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 transition hover:bg-amber-100/70"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-200 text-amber-800">
              <AlertCircle className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">
                  {openQueries.length === 1
                    ? 'New Verification Query Received'
                    : `${openQueries.length} Verification Queries Pending`}
                </span>
                <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-semibold">
                  {latest.query_code}
                </span>
                <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-medium border border-amber-200">
                  {formatRecordType(latest.record_type)}
                </span>
              </div>
              <p className="mt-1 text-xs text-amber-900 line-clamp-1">
                {latest.record_ref}: {latest.description}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white">
            Review &amp; Reply
          </span>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="relative w-[96vw] max-w-6xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  void loadOpen();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-100"
              >
                <X className="h-3.5 w-3.5" /> Close
              </button>
            </div>
            <StaffQueryPanel />
          </div>
        </div>
      )}
    </>
  );
}