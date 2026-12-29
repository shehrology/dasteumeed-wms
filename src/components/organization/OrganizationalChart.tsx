import React, { useEffect, useState } from "react";
import { supabase, supabasePublic } from "../../lib/supabase/client";

export type OrgChartCategory = "president" | "office_bearer" | "general_member";

export interface OrgChartMember {
  id: string;
  full_name: string;
  designation: string;
  description: string;
  category: OrgChartCategory;
  display_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

interface OrganizationalChartProps {
  /** Pass members directly (e.g. Admin live preview). If omitted, component fetches & subscribes to Supabase. */
  members?: OrgChartMember[];
  /** Use anonymous public Supabase client on public website */
  usePublicClient?: boolean;
  /** Optional wrapper class */
  className?: string;
}

export function OrganizationalChart({
  members: externalMembers,
  usePublicClient = false,
  className = "",
}: OrganizationalChartProps) {
  const [fetchedMembers, setFetchedMembers] = useState<OrgChartMember[]>([]);
  const [loading, setLoading] = useState(!externalMembers);

  const client = usePublicClient ? supabasePublic : supabase;

  useEffect(() => {
    if (externalMembers) {
      setLoading(false);
      return;
    }

    let active = true;

    const loadMembers = async () => {
      try {
        const { data, error } = await client
          .from("organizational_chart")
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true })
          .order("created_at", { ascending: true });

        if (!active) return;
        if (!error && Array.isArray(data)) {
          setFetchedMembers(data as OrgChartMember[]);
        }
      } catch (err) {
        console.error("Failed to load organizational chart:", err);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadMembers();

    // Realtime subscription for automatic live sync
    const channel = client
      .channel(`org-chart-sync-${usePublicClient ? "public" : "auth"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "organizational_chart" },
        () => {
          void loadMembers();
        }
      )
      .subscribe();

    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [externalMembers, client, usePublicClient]);

  const source = (externalMembers || fetchedMembers)
    .filter((m) => m.is_active)
    .slice()
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));

  const presidents = source.filter((m) => m.category === "president");
  const officeBearers = source.filter((m) => m.category === "office_bearer");
  const generalMembers = source.filter((m) => m.category === "general_member");

  if (loading) {
    return (
      <div className={`rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-sm ${className}`}>
        <div className="mx-auto h-14 w-64 animate-pulse rounded-2xl bg-emerald-100/70" />
        <div className="mx-auto mt-6 h-32 max-w-md animate-pulse rounded-2xl bg-slate-100" />
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (source.length === 0) {
    return (
      <div className={`rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 ${className}`}>
        No active organizational chart members found.
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-3xl border border-emerald-900/10 bg-white shadow-sm ${className}`}>
      {/* Top accent bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-emerald-950 via-amber-400 to-emerald-950" />

      <div className="px-4 py-8 sm:px-8 sm:py-12">
        {/* Top: Organization Name + President */}
        <div className="flex flex-col items-center">
          <div className="inline-flex flex-col items-center rounded-2xl border border-amber-400/50 bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 px-8 py-4 text-center shadow-md">
            <span className="text-[10px] font-semibold uppercase tracking-[0.28em] text-amber-300">
              Organizational Chart
            </span>
            <h2 className="mt-1 text-xl font-extrabold tracking-wide text-white sm:text-2xl">
              DAST-E-UMEED WELFARE
            </h2>
          </div>

          {presidents.map((president, pIdx) => (
            <React.Fragment key={president.id || pIdx}>
              {/* Vertical line: Organization -> President */}
              <div className="h-7 w-[2px] bg-emerald-800/35" />

              {/* President Card */}
              <div className="w-full max-w-md rounded-2xl border border-emerald-800/15 bg-gradient-to-b from-emerald-50/40 via-white to-white p-6 text-center shadow-md ring-1 ring-amber-400/35 transition-shadow duration-300 hover:shadow-lg sm:p-7">
                <div className="mx-auto mb-3 h-0.5 w-14 rounded-full bg-gradient-to-r from-emerald-800 via-amber-400 to-emerald-800" />
                <h3 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">
                  {president.full_name}
                </h3>
                <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-amber-700">
                  {president.designation}
                </p>
                {president.description && (
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {president.description}
                  </p>
                )}
              </div>
            </React.Fragment>
          ))}

          {/* Single vertical stem: President -> Horizontal branch (Desktop) */}
          {officeBearers.length > 0 && (
            <div className="hidden h-7 w-[2px] bg-emerald-800/35 lg:block" />
          )}
        </div>

        {/* Office Bearers: Dynamic Columns with Self-Aligning Continuous CSS Branch Connectors */}
        {officeBearers.length > 0 && (
          <div
            className={`mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:mt-0 lg:gap-0 ${
              officeBearers.length === 1
                ? "lg:grid-cols-1"
                : officeBearers.length === 2
                ? "lg:grid-cols-2"
                : officeBearers.length === 3
                ? "lg:grid-cols-3"
                : officeBearers.length === 4
                ? "lg:grid-cols-4"
                : "lg:grid-cols-5"
            }`}
          >
            {officeBearers.map((bearer, idx, arr) => {
              const isFirst = idx === 0;
              const isLast = idx === arr.length - 1;
              return (
                <div key={bearer.id} className="relative flex flex-col items-center">
                  {/* Desktop self-aligning continuous horizontal + vertical connector */}
                  <div className="relative hidden h-7 w-full items-end justify-center lg:flex">
                    {!isFirst && (
                      <span className="absolute left-0 top-0 h-[2px] w-1/2 bg-emerald-800/35" />
                    )}
                    {!isLast && (
                      <span className="absolute right-0 top-0 h-[2px] w-1/2 bg-emerald-800/35" />
                    )}
                    <span className="h-full w-[2px] bg-emerald-800/35" />
                  </div>

                  {/* Card wrapper with horizontal padding so connector stays continuous */}
                  <div className="h-full w-full lg:px-2">
                    <div className="flex h-full w-full flex-col items-center rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-400/70 hover:shadow-md">
                      <div className="mb-3 h-0.5 w-8 rounded-full bg-amber-400" />
                      <h4 className="text-base font-bold leading-snug text-emerald-950">
                        {bearer.full_name}
                      </h4>
                      <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        {bearer.designation}
                      </p>
                      {bearer.description && (
                        <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                          {bearer.description}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Separate Section: General Members with Self-Aligning Continuous Connectors */}
        {generalMembers.length > 0 && (
          <div className="mt-10 border-t border-slate-200/80 pt-8">
            <div className="flex flex-col items-center">
              <span className="inline-flex items-center rounded-full border border-amber-300/70 bg-emerald-950 px-5 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
                General Members
              </span>
              {/* Single vertical stem: Badge -> Horizontal branch (Desktop) */}
              <div className="hidden h-6 w-[2px] bg-emerald-800/35 lg:block" />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:mt-0 lg:grid-cols-5 lg:gap-0">
              {generalMembers.map((member, idx, arr) => {
                const isFirst = idx === 0;
                const isLast = idx === arr.length - 1;
                return (
                  <div key={member.id} className="relative flex flex-col items-center">
                    {/* Desktop self-aligning continuous horizontal + vertical connector */}
                    <div className="relative hidden h-6 w-full items-end justify-center lg:flex">
                      {!isFirst && (
                        <span className="absolute left-0 top-0 h-[2px] w-1/2 bg-emerald-800/35" />
                      )}
                      {!isLast && (
                        <span className="absolute right-0 top-0 h-[2px] w-1/2 bg-emerald-800/35" />
                      )}
                      <span className="h-full w-[2px] bg-emerald-800/35" />
                    </div>

                    <div className="h-full w-full lg:px-2">
                      <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-slate-50/70 px-3 py-4 text-center transition-all duration-200 hover:border-amber-400/60 hover:bg-white hover:shadow-sm">
                        <p className="text-sm font-bold text-emerald-950">{member.full_name}</p>
                        <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                          {member.designation}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}