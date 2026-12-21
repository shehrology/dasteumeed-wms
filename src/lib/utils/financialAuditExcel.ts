import * as XLSX from 'xlsx';
import type { FinancialReportDataset } from './financialReportEngine';

export function exportFinancialAuditExcel(dataset: FinancialReportDataset): void {
  const wb = XLSX.utils.book_new();
  const s = dataset.summary;

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      { Description: 'Reporting Period', Value: s.periodLabel },
      { Description: 'Opening Balance (PKR)', Value: s.openingBalance },
      { Description: 'Total Donations (Income) (PKR)', Value: s.totalDonations },
      { Description: 'Total Welfare Aid Distributed (PKR)', Value: s.totalAid },
      { Description: 'Closing Balance (PKR)', Value: s.closingBalance },
      { Description: 'Current Available Organization Balance (PKR)', Value: s.currentAvailableBalance },
      { Description: 'Total Approved Transactions', Value: s.totalApprovedTransactions },
    ]),
    'Financial Summary'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      dataset.monthlyBreakdown.map((m) => ({
        'Month and Year': m.label,
        'Total Income (PKR)': m.income,
        'Total Welfare Aid / Expenses (PKR)': m.expense,
        'Net Movement (PKR)': m.netMovement,
        'Approved Transactions': m.txCount,
      }))
    ),
    'Monthly Breakdown'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      dataset.ledger.map((r) => ({
        'Transaction Date': r.date,
        'Transaction ID': r.txNumber,
        'Transaction Type': r.type,
        'Description / Beneficiary': r.description,
        'Payment Method': r.paymentMethod,
        'Income (PKR)': r.income,
        'Expense (PKR)': r.expense,
        'Running Balance (PKR)': r.runningBalance,
      }))
    ),
    'Transaction Ledger'
  );

  const safePeriod = s.periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  XLSX.writeFile(wb, `Dast-e-Umeed_Financial_Audit_${safePeriod}.xlsx`);
}