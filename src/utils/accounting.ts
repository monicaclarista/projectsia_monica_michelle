import {
  AccountCOA,
  JournalEntry,
  LatePenaltyPolicy,
  PayrollItem,
  PtkpStatus,
  TerRule,
} from '../types';

export function getTerCategory(ptkp: PtkpStatus): 'TER A' | 'TER B' | 'TER C' {
  if (ptkp === 'TK/0' || ptkp === 'TK/1' || ptkp === 'K/0') return 'TER A';
  if (ptkp === 'K/1' || ptkp === 'K/2') return 'TER B';
  return 'TER C';
}

export function calculatePph21Ter(
  bruto: number,
  ptkp: PtkpStatus,
  rules: TerRule[]
): { ratePercent: number; taxAmount: number; terCategory: string } {
  const terCategory = getTerCategory(ptkp);
  const sorted = [...rules].sort((a, b) => a.minBruto - b.minBruto);
  let matched = sorted[0];
  for (const r of sorted) {
    const withinMin = bruto >= r.minBruto;
    const withinMax = r.maxBruto === null ? true : bruto <= r.maxBruto;
    if (withinMin && withinMax) {
      matched = r;
      break;
    }
  }
  const ratePercent = matched ? matched.ratePercent : 0;
  const taxAmount = Math.round((bruto * ratePercent) / 100);
  return { ratePercent, taxAmount, terCategory };
}

export function calculatePayrollDerived(item: PayrollItem) {
  const gajiPokokEfektif = Math.round((item.gajiPokokStandar * item.hariHadir) / (item.totalHari || 26));
  const bruto = gajiPokokEfektif + item.tunjMakan + item.lembur + item.bonus;
  const pph21 = item.pph21Override !== undefined ? item.pph21Override : Math.round(bruto * 0.015);
  const totalPotongan = item.dendaTelat + item.bpjs + pph21;
  const totalThp = Math.max(0, bruto - totalPotongan);
  return {
    gajiPokokEfektif,
    bruto,
    pph21,
    totalPotongan,
    totalThp,
  };
}

export function calculateLatePenalty(
  lateMinutes: number,
  dailyWage: number,
  policy: LatePenaltyPolicy
): number {
  if (lateMinutes <= policy.graceMinutes) return 0;
  if (lateMinutes <= policy.tier1MaxMinutes) return policy.tier1Amount;
  if (lateMinutes <= policy.tier2MaxMinutes) return policy.tier2Amount;
  return Math.round(dailyWage * 0.5);
}

const MONTH_NAME_MAP: Record<string, string> = {
  jan: '01',
  januari: '01',
  feb: '02',
  februari: '02',
  peb: '02',
  pebruari: '02',
  mar: '03',
  maret: '03',
  apr: '04',
  april: '04',
  mei: '05',
  may: '05',
  jun: '06',
  juni: '06',
  jul: '07',
  juli: '07',
  agu: '08',
  agust: '08',
  aug: '08',
  agustus: '08',
  sep: '09',
  sept: '09',
  september: '09',
  okt: '10',
  oct: '10',
  oktober: '10',
  nov: '11',
  nop: '11',
  november: '11',
  nopember: '11',
  des: '12',
  dec: '12',
  desember: '12',
};

export function parseAccountingDateToIso(dateStr: string): string | null {
  if (!dateStr) return null;
  const s = dateStr.trim();

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // DD/MM/YYYY
  const dmyMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }

  // DD-MM-YYYY
  const dmyDashMatch = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (dmyDashMatch) {
    return `${dmyDashMatch[3]}-${dmyDashMatch[2].padStart(2, '0')}-${dmyDashMatch[1].padStart(2, '0')}`;
  }

  // DD.MM.YYYY
  const dmyDotMatch = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (dmyDotMatch) {
    return `${dmyDotMatch[3]}-${dmyDotMatch[2].padStart(2, '0')}-${dmyDotMatch[1].padStart(2, '0')}`;
  }

  // DD Mmm YYYY
  const textMatch = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (textMatch) {
    const mm = MONTH_NAME_MAP[textMatch[2].toLowerCase()];
    if (mm) {
      return `${textMatch[3]}-${mm}-${textMatch[1].padStart(2, '0')}`;
    }
  }

  return null;
}

export function parseAccountingTimestamp(dateStr: string): number {
  if (!dateStr) return 0;
  const trimmed = dateStr.trim();
  const iso = parseAccountingDateToIso(trimmed);
  if (!iso) {
    const fallback = Date.parse(trimmed);
    return Number.isNaN(fallback) ? 0 : fallback;
  }
  const withoutDatePrefix = trimmed.replace(
    /^(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/,
    ''
  );
  const timeMatch = withoutDatePrefix.match(/(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?/);
  const hh = timeMatch ? timeMatch[1].padStart(2, '0') : '00';
  const mm = timeMatch ? timeMatch[2].padStart(2, '0') : '00';
  const ss = timeMatch && timeMatch[3] ? timeMatch[3].padStart(2, '0') : '00';
  const ts = Date.parse(`${iso}T${hh}:${mm}:${ss}`);
  return Number.isNaN(ts) ? 0 : ts;
}

export function sortByAccountingDate<T>(
  items: T[],
  getDate: (item: T) => string,
  order: 'oldest' | 'newest' = 'oldest'
): T[] {
  const chronological = items
    .map((item, idx) => ({ item, idx, ts: parseAccountingTimestamp(getDate(item)) }))
    .sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : b.idx - a.idx))
    .map((entry) => entry.item);

  return order === 'oldest' ? chronological : [...chronological].reverse();
}

export function isIsoDateInRange(dateStr: string, startDate?: string, endDate?: string): boolean {
  if (!startDate && !endDate) return true;
  const iso = parseAccountingDateToIso(dateStr);
  if (!iso) return false;
  if (startDate && iso < startDate) return false;
  if (endDate && iso > endDate) return false;
  return true;
}

export interface LedgerRow {
  id: string;
  date: string;
  refNo: string;
  description: string;
  sourceModule: string;
  counterAccount: string;
  debit: number;
  credit: number;
  runningBalance: number;
  isOpening?: boolean;
}

export function buildGeneralLedgerForAccount(
  account: AccountCOA,
  journals: JournalEntry[],
  startDate?: string,
  endDate?: string
): {
  rows: LedgerRow[];
  totalMutasiDebit: number;
  totalMutasiCredit: number;
  endingBalance: number;
} {
  let running = 0;
  let totalMutasiDebit = 0;
  let totalMutasiCredit = 0;

  // Iterate journals chronologically (oldest to newest) using parsed timestamp + original reverse order tie-break
  const chronological = journals
    .map((j, idx) => ({ j, idx, ts: parseAccountingTimestamp(j.dateTime) }))
    .sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : b.idx - a.idx))
    .map((item) => item.j);
  const txRows: LedgerRow[] = [];

  for (const j of chronological) {
    const jIso = parseAccountingDateToIso(j.dateTime);
    const matchingLines = j.lines.filter((l) => l.accountCode === account.code);
    if (matchingLines.length === 0) continue;

    if (startDate && jIso && jIso < startDate) {
      continue;
    }

    if (endDate && jIso && jIso > endDate) {
      continue;
    }

    for (const line of matchingLines) {
      totalMutasiDebit += line.debit;
      totalMutasiCredit += line.credit;
      if (account.normalBalance === 'Debit') {
        running += line.debit - line.credit;
      } else {
        running += line.credit - line.debit;
      }
      const counter = j.lines.find((l) => l.accountCode !== account.code);
      txRows.push({
        id: `${j.id}-${account.code}-${txRows.length + 1}`,
        date: j.dateTime.split(' ')[0],
        refNo: j.refNo,
        description: line.description || j.sourceModule,
        sourceModule: j.sourceModule,
        counterAccount: counter ? `${counter.accountCode} ${counter.accountName}` : 'Multi-Akun',
        debit: line.debit,
        credit: line.credit,
        runningBalance: running,
      });
    }
  }

  return {
    rows: txRows,
    totalMutasiDebit,
    totalMutasiCredit,
    endingBalance: running,
  };
}

export interface TrialBalanceRow {
  code: string;
  name: string;
  category: string;
  normalBalance: 'Debit' | 'Kredit';
  debitBalance: number;
  creditBalance: number;
}

export function buildTrialBalance(
  accounts: AccountCOA[],
  journals: JournalEntry[]
): {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  variance: number;
  isBalanced: boolean;
} {
  const rows: TrialBalanceRow[] = [];
  let totalDebit = 0;
  let totalCredit = 0;

  for (const acc of accounts) {
    if (!acc.active) continue;
    const ledger = buildGeneralLedgerForAccount(acc, journals);
    let debitBalance = 0;
    let creditBalance = 0;

    if (acc.normalBalance === 'Debit') {
      if (ledger.endingBalance >= 0) {
        debitBalance = ledger.endingBalance;
      } else {
        creditBalance = Math.abs(ledger.endingBalance);
      }
    } else {
      if (ledger.endingBalance >= 0) {
        creditBalance = ledger.endingBalance;
      } else {
        debitBalance = Math.abs(ledger.endingBalance);
      }
    }

    if (debitBalance !== 0 || creditBalance !== 0 || ledger.rows.length > 0) {
      rows.push({
        code: acc.code,
        name: acc.name,
        category: acc.category,
        normalBalance: acc.normalBalance,
        debitBalance,
        creditBalance,
      });
      totalDebit += debitBalance;
      totalCredit += creditBalance;
    }
  }

  const variance = Math.abs(totalDebit - totalCredit);
  return {
    rows,
    totalDebit,
    totalCredit,
    variance,
    isBalanced: variance === 0,
  };
}
