import { PlaceholderPage } from "../components/ui/PlaceholderPage";
import React from 'react';
import { DataTable, Column } from '../components/ui/DataTable';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { formatDateTime } from "../lib/utils/helpers";;

export function AdminAuditPage() {
  return (
    <PlaceholderPage
      title="Audit Logs"
      description="View all system activity and generate reports"
      icon={<svg className="h-8 w-8 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}
    />
  );
}