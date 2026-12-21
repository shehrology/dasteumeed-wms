import React, { useState } from 'react';
import { History, X } from 'lucide-react';
import {
  SYSTEM_NAME,
  CURRENT_VERSION,
  LAST_UPDATED,
  DEVELOPER_NAME,
  DEVELOPER_URL,
  COPYRIGHT_HOLDER,
  COPYRIGHT_YEAR,
  VERSION_HISTORY,
} from '../../config/version';

export function AppFooter() {
  const [showHistory, setShowHistory] = useState(false);

  return (
    <>
      <footer className="mt-auto w-full border-t border-gray-200 bg-white/80 backdrop-blur-sm px-4 py-3 text-xs text-gray-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-1.5 sm:flex-row sm:gap-4">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center sm:justify-start sm:text-left">
            <span className="font-medium text-gray-700">{SYSTEM_NAME}</span>
            <span className="hidden sm:inline text-gray-300">|</span>
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors cursor-pointer"
              title="View Version History"
            >
              v{CURRENT_VERSION}
            </button>
            <span className="text-gray-300">|</span>
            <span>Last Updated: {LAST_UPDATED}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center sm:justify-end sm:text-right">
            <span>
              Developed by{' '}
              <a
                href={DEVELOPER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-emerald-700 hover:text-emerald-800 hover:underline transition-colors"
              >
                {DEVELOPER_NAME}
              </a>
            </span>
            <span className="hidden sm:inline text-gray-300">|</span>
            <span>&copy; {COPYRIGHT_YEAR} {COPYRIGHT_HOLDER}. All Rights Reserved.</span>
          </div>
        </div>
      </footer>

      {showHistory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowHistory(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-gray-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-emerald-600" />
                <h3 className="text-sm font-semibold text-gray-900">Version History</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
                aria-label="Close version history"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto px-4 py-3">
              <ul className="divide-y divide-gray-100">
                {VERSION_HISTORY.map((entry, idx) => (
                  <li key={entry.version} className="flex items-center justify-between py-2 text-xs">
                    <span className="font-mono font-semibold text-emerald-700">
                      v{entry.version}
                      {idx === 0 && (
                        <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-emerald-700">
                          Latest
                        </span>
                      )}
                    </span>
                    <span className="text-gray-500">{entry.date}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
