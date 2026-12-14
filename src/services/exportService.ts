import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { Account, Category, Transaction } from '../types/domain';
import { formatINR } from '../utils/money';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function writeCacheTextFile(filename: string, content: string): string {
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(content);
  return file.uri;
}

/** Exports filtered transactions to a CSV file and opens the OS share sheet. */
export async function exportTransactionsCsv(
  transactions: readonly Transaction[],
  accounts: readonly Account[],
  categories: readonly Category[],
): Promise<string> {
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const header = [
    'Date',
    'Type',
    'Amount (INR)',
    'Account',
    'To Account',
    'Category',
    'Merchant',
    'Payment Method',
    'Description',
    'Source',
    'Reference ID',
  ].join(',');

  const rows = transactions.map((tx) =>
    [
      tx.transaction_date.slice(0, 10),
      tx.type,
      (tx.amount / 100).toFixed(2),
      accountMap.get(tx.account_id) ?? '',
      tx.to_account_id ? (accountMap.get(tx.to_account_id) ?? '') : '',
      tx.category_id ? (categoryMap.get(tx.category_id) ?? '') : '',
      tx.merchant ?? '',
      tx.payment_method ?? '',
      tx.description ?? '',
      tx.source,
      tx.reference_id ?? '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  const csvContent = [header, ...rows].join('\n');
  const fileUri = writeCacheTextFile(`finance-report-${Date.now()}.csv`, csvContent);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'text/csv',
      dialogTitle: 'Export Financial Report (CSV)',
    });
  }

  return fileUri;
}

/** Generates a styled PDF financial summary report and opens the OS share sheet. */
export async function exportFinancialPdf(params: {
  title: string;
  periodLabel: string;
  incomePaise: number;
  expensePaise: number;
  netSavingsPaise: number;
  transactions: readonly Transaction[];
  accounts: readonly Account[];
  categories: readonly Category[];
}): Promise<string> {
  const accountMap = new Map(params.accounts.map((a) => [a.id, a.name]));
  const categoryMap = new Map(params.categories.map((c) => [c.id, c.name]));

  const rowsHtml = params.transactions
    .slice(0, 200)
    .map(
      (tx) => `
      <tr>
        <td>${tx.transaction_date.slice(0, 10)}</td>
        <td style="text-transform:capitalize;">${tx.type}</td>
        <td>${tx.merchant || tx.description || '-'}</td>
        <td>${tx.category_id ? (categoryMap.get(tx.category_id) ?? '-') : '-'}</td>
        <td>${accountMap.get(tx.account_id) ?? '-'}</td>
        <td style="text-align:right;font-weight:600;color:${
          tx.type === 'income' ? '#16a34a' : tx.type === 'expense' ? '#dc2626' : '#0A66C2'
        };">${formatINR(tx.amount)}</td>
      </tr>`,
    )
    .join('');

  const html = `
  <!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: Helvetica, Arial, sans-serif; padding: 24px; color: #0f172a; }
        h1 { color: #0A66C2; margin-bottom: 4px; }
        .sub { color: #64748b; font-size: 13px; margin-bottom: 20px; }
        .grid { display: flex; gap: 12px; margin-bottom: 24px; }
        .card { flex: 1; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; }
        .label { font-size: 11px; color: #64748b; text-transform: uppercase; }
        .val { font-size: 18px; font-weight: bold; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { text-align: left; border-bottom: 2px solid #0A66C2; padding: 8px 6px; color: #0A66C2; }
        td { border-bottom: 1px solid #e2e8f0; padding: 7px 6px; }
      </style>
    </head>
    <body>
      <h1>${params.title}</h1>
      <div class="sub">Period: ${params.periodLabel} · Generated ${new Date().toLocaleDateString()}</div>
      <div class="grid">
        <div class="card"><div class="label">Income</div><div class="val" style="color:#16a34a">${formatINR(params.incomePaise)}</div></div>
        <div class="card"><div class="label">Expenses</div><div class="val" style="color:#dc2626">${formatINR(params.expensePaise)}</div></div>
        <div class="card"><div class="label">Net Savings</div><div class="val" style="color:#0A66C2">${formatINR(params.netSavingsPaise)}</div></div>
      </div>
      <table>
        <thead>
          <tr><th>Date</th><th>Type</th><th>Merchant / Note</th><th>Category</th><th>Account</th><th style="text-align:right">Amount</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </body>
  </html>`;

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Export Financial Report (PDF)',
    });
  }
  return uri;
}

/** Exports a JSON backup snapshot of local accounts, categories, and transactions. */
export async function exportJsonBackup(payload: Record<string, unknown>): Promise<string> {
  const fileUri = writeCacheTextFile(
    `finance-backup-${Date.now()}.json`,
    JSON.stringify(payload, null, 2),
  );

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'Export JSON Backup',
    });
  }
  return fileUri;
}
