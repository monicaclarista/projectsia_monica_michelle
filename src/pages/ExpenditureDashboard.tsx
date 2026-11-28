import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { AccountCOA, ExpenseRecord } from '../types';
import {
  buildTrialBalance,
  calculatePayrollDerived,
  parseAccountingDateToIso,
  sortByAccountingDate,
} from '../utils/accounting';
import { downloadCSV, formatCompactJt, formatRupiah } from '../utils/format';

const SHORT_MONTH_LABELS: Record<string, string> = {
  '01': 'Jan',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'Mei',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Agu',
  '09': 'Sep',
  '10': 'Okt',
  '11': 'Nov',
  '12': 'Des',
};

function formatShortIsoDate(iso: string): string {
  const [, mm, dd] = iso.split('-');
  if (!mm || !dd) return iso;
  return `${Number(dd)} ${SHORT_MONTH_LABELS[mm] || mm}`;
}

// Bright, fresh, tasteful palette (cerah tapi tidak norak)
const REFINED_PALETTE = [
  { hex: '#4F8DF5', bgClass: 'bg-[#4F8DF5]' },
  { hex: '#34B3A0', bgClass: 'bg-[#34B3A0]' },
  { hex: '#F0A44B', bgClass: 'bg-[#F0A44B]' },
  { hex: '#E57A77', bgClass: 'bg-[#E57A77]' },
  { hex: '#7B8CDE', bgClass: 'bg-[#7B8CDE]' },
  { hex: '#5EC2D6', bgClass: 'bg-[#5EC2D6]' },
  { hex: '#E2B74B', bgClass: 'bg-[#E2B74B]' },
  { hex: '#A984DC', bgClass: 'bg-[#A984DC]' },
];

function resolveExpenseCategoryLabel(exp: ExpenseRecord, accounts: AccountCOA[]): string {
  const code = exp.coaCode?.trim();
  const desc = `${exp.description || ''} ${exp.subDescription || ''}`.toLowerCase();

  if (code === '1210') return 'Peralatan';
  if (code === '1140') return 'Perlengkapan';
  if (code === '3002' || exp.category === 'Prive') return 'Prive Pemilik';
  if (code === '2010') return 'Pelunasan Utang Usaha';
  if (code === '5010') return 'Beban Gaji & Upah';
  if (code === '5015') return 'Beban Tunjangan Makan';
  if (code === '5020') return 'Beban Bahan Baku';
  if (code === '5030') return 'Beban Sewa Kantor & Gedung';
  if (code === '5040') return 'Beban Utilitas & Internet';
  if (code === '5050') return 'Beban Transportasi & BBM';
  if (code === '5060') return 'Beban TI & Cloud Server';

  // For 5025 or non-routine entries, classify by actual expense nature (never "Lainnya")
  if (desc.includes('peralatan') || desc.includes('mesin') || desc.includes('komputer') || desc.includes('laptop') || desc.includes('meja') || desc.includes('rak display')) {
    return 'Peralatan';
  }
  if (desc.includes('perlengkapan') || desc.includes('atk') || desc.includes('kertas') || desc.includes('tinta') || desc.includes('kemasan') || desc.includes('plastik')) {
    return 'Perlengkapan';
  }
  if (desc.includes('bensin') || desc.includes('parkir') || desc.includes('bbm') || desc.includes('tol') || desc.includes('transport') || desc.includes('ekspedisi')) {
    return 'Beban Transportasi & BBM';
  }
  if (desc.includes('izin') || desc.includes('legal') || desc.includes('notaris') || desc.includes('retribusi') || desc.includes('domisili')) {
    return 'Beban Perizinan & Legal';
  }
  if (desc.includes('jamuan') || desc.includes('tamu') || desc.includes('klien') || desc.includes('konsumsi') || desc.includes('workshop') || desc.includes('rapat') || desc.includes('catering')) {
    return 'Beban Jamuan & Konsumsi';
  }
  if (desc.includes('listrik') || desc.includes('air') || desc.includes('internet') || desc.includes('telkom') || desc.includes('wifi')) {
    return 'Beban Utilitas & Internet';
  }
  if (desc.includes('sewa') || desc.includes('gedung') || desc.includes('kantor')) {
    return 'Beban Sewa Kantor & Gedung';
  }
  if (desc.includes('cloud') || desc.includes('server') || desc.includes('hosting') || desc.includes('software')) {
    return 'Beban TI & Cloud Server';
  }

  const coaAcc = accounts.find((a) => a.code === code);
  if (coaAcc && !coaAcc.name.toLowerCase().includes('lain')) {
    return coaAcc.name;
  }
  return 'Beban Operasional Non-Rutin';
}

export const ExpenditureDashboard: React.FC<{ isOwner?: boolean }> = ({ isOwner = false }) => {
  const {
    expenses,
    payables,
    cashAccounts,
    cashMutations,
    accounts,
    journals,
    payrollItems,
    activePayrollPeriod,
    setExpenditureRoute,
    setOwnerRoute,
    showToast,
  } = useApp();

  const [recentSortOrder, setRecentSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [hoveredBarIso, setHoveredBarIso] = useState<string | null>(null);
  const [hoveredCatLabel, setHoveredCatLabel] = useState<string | null>(null);

  // 1. Real Expense Totals (100% synchronized with PengeluaranPage)
  const totalExpenses = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
  const cashVaultOut = useMemo(
    () =>
      expenses
        .filter(
          (e) =>
            e.cashAccountId === 'vault' ||
            e.cashSourceLabel.toLowerCase().includes('tunai') ||
            e.cashSourceLabel.toLowerCase().includes('brankas')
        )
        .reduce((s, e) => s + e.amount, 0),
    [expenses]
  );
  const bankTransferOut = Math.max(0, totalExpenses - cashVaultOut);

  // 2. Real Cash Liquidity (100% synchronized with KasPage)
  const totalCashLiquidity = useMemo(() => cashAccounts.reduce((s, c) => s + c.balance, 0), [cashAccounts]);
  const vaultCash = cashAccounts.find((c) => c.id === 'vault')?.balance || 0;
  const bankCash = Math.max(0, totalCashLiquidity - vaultCash);

  // 3. Real Payables (100% synchronized with UtangUsahaPage)
  const totalPayablesRemaining = useMemo(
    () => payables.reduce((s, p) => s + Math.max(0, p.totalDebt - p.paidAmount), 0),
    [payables]
  );
  const totalPayablesPaid = useMemo(
    () => payables.reduce((s, p) => s + p.paidAmount, 0),
    [payables]
  );
  const unpaidPayables = useMemo(
    () => payables.filter((p) => p.totalDebt - p.paidAmount > 0),
    [payables]
  );
  const urgentPayables = useMemo(
    () => unpaidPayables.filter((p) => p.isUrgent || p.dueNote.includes('H-')),
    [unpaidPayables]
  );

  // 4. Real Expenditure Payroll Queue (only items sent by HR to Expenditure)
  const expenditurePayrollQueue = useMemo(
    () =>
      payrollItems.filter(
        (p) => (p.period || 'Oktober 2026') === activePayrollPeriod && p.statusExpenditure !== 'Belum Dikirim'
      ),
    [payrollItems, activePayrollPeriod]
  );
  const waitingAdminPayroll = useMemo(
    () => expenditurePayrollQueue.filter((p) => p.statusExpenditure === 'Menunggu Admin'),
    [expenditurePayrollQueue]
  );
  const paidAdminPayroll = useMemo(
    () => expenditurePayrollQueue.filter((p) => p.statusExpenditure === 'Lunas Ditransfer'),
    [expenditurePayrollQueue]
  );
  const waitingAdminThp = useMemo(
    () => waitingAdminPayroll.reduce((s, p) => s + calculatePayrollDerived(p).totalThp, 0),
    [waitingAdminPayroll]
  );
  const paidAdminThp = useMemo(
    () => paidAdminPayroll.reduce((s, p) => s + calculatePayrollDerived(p).totalThp, 0),
    [paidAdminPayroll]
  );

  // 5. Real Accounting / Trial Balance Status
  const trialBalance = useMemo(() => buildTrialBalance(accounts, journals), [accounts, journals]);
  const activeCoaCount = useMemo(() => accounts.filter((a) => a.active).length, [accounts]);

  // 6. Real Daily Expenses Bar Chart Data (chronological oldest -> newest, up to latest 8 dates)
  const dailyChartData = useMemo(() => {
    const byDate = new Map<string, { iso: string; amount: number; count: number }>();
    for (const exp of expenses) {
      const iso = parseAccountingDateToIso(exp.dateTime);
      if (!iso) continue;
      const existing = byDate.get(iso);
      if (existing) {
        existing.amount += exp.amount;
        existing.count += 1;
      } else {
        byDate.set(iso, { iso, amount: exp.amount, count: 1 });
      }
    }
    const sorted = Array.from(byDate.values()).sort((a, b) => a.iso.localeCompare(b.iso));
    return sorted.slice(-8);
  }, [expenses]);

  const maxDailyAmount = useMemo(() => {
    const rawMax = Math.max(...dailyChartData.map((d) => d.amount), 10000000);
    return Math.ceil(rawMax / 40000000) * 40000000;
  }, [dailyChartData]);

  // 7. Real Category Donut Chart Data (grouped by actual cost accounts, Peralatan & Perlengkapan, never "Lainnya")
  const { categoryComposition, compositionTotal, equipmentTotal, suppliesTotal } = useMemo(() => {
    const totals = new Map<string, number>();

    for (const exp of expenses) {
      const key = resolveExpenseCategoryLabel(exp, accounts);
      totals.set(key, (totals.get(key) || 0) + exp.amount);
    }

    // Also include Peralatan (1210) & Perlengkapan (1140) recorded via Modal or Kredit/Tempo journals
    for (const ju of journals) {
      const mod = (ju.sourceModule || '').toLowerCase();
      if ((mod.includes('peralatan') || mod.includes('perlengkapan')) && (mod.includes('modal') || mod.includes('kredit'))) {
        for (const line of ju.lines) {
          if (line.accountCode === '1210' && line.debit > 0) {
            totals.set('Peralatan', (totals.get('Peralatan') || 0) + line.debit);
          } else if (line.accountCode === '1140' && line.debit > 0) {
            totals.set('Perlengkapan', (totals.get('Perlengkapan') || 0) + line.debit);
          }
        }
      }
    }

    const sorted = Array.from(totals.entries())
      .filter(([, amount]) => amount > 0)
      .map(([label, amount]) => ({ label, amount }))
      .sort((a, b) => b.amount - a.amount);

    const compTotal = sorted.reduce((s, item) => s + item.amount, 0);
    const circumference = 2 * Math.PI * 46; // ~289.03
    let offsetAcc = 0;

    const slices = sorted.map((item, idx) => {
      const pct = compTotal > 0 ? (item.amount / compTotal) * 100 : 0;
      const rawDash = compTotal > 0 ? (item.amount / compTotal) * circumference : 0;
      const gap = sorted.length > 1 && rawDash > 3 ? 2 : 0;
      const dashLen = Math.max(0, rawDash - gap);
      const offset = -offsetAcc;
      offsetAcc += rawDash;
      const palette = REFINED_PALETTE[idx % REFINED_PALETTE.length];
      return {
        ...item,
        pct,
        dashLen,
        circumference,
        offset,
        hex: palette.hex,
        bgClass: palette.bgClass,
      };
    });

    return {
      categoryComposition: slices,
      compositionTotal: compTotal,
      equipmentTotal: totals.get('Peralatan') || 0,
      suppliesTotal: totals.get('Perlengkapan') || 0,
    };
  }, [expenses, accounts, journals]);

  const activeCategory = useMemo(
    () => categoryComposition.find((c) => c.label === hoveredCatLabel) || null,
    [categoryComposition, hoveredCatLabel]
  );

  // 8. Real Recent Transactions
  const sortedAllExpenses = useMemo(
    () => sortByAccountingDate(expenses, (e) => e.dateTime, recentSortOrder),
    [expenses, recentSortOrder]
  );

  const displayedRecentExpenses = useMemo(() => {
    const latestSix = sortByAccountingDate(expenses, (e) => e.dateTime, 'newest').slice(0, 6);
    return sortByAccountingDate(latestSix, (e) => e.dateTime, recentSortOrder);
  }, [expenses, recentSortOrder]);

  const dateRangeLabel = useMemo(() => {
    if (dailyChartData.length === 0) return 'Belum ada transaksi';
    if (dailyChartData.length === 1) return formatShortIsoDate(dailyChartData[0].iso);
    return `${formatShortIsoDate(dailyChartData[0].iso)} – ${formatShortIsoDate(dailyChartData[dailyChartData.length - 1].iso)}`;
  }, [dailyChartData]);

  const handleExportRekap = () => {
    downloadCSV(
      'Rekap_Pengeluaran_Kas_Java_Batik.csv',
      ['No Voucher BKK', 'Tanggal', 'Deskripsi', 'Vendor / Penerima', 'COA', 'Sumber Kas', 'Nominal (Rp)', 'Status'],
      sortedAllExpenses.map((e) => [
        e.bkkNo,
        e.dateTime,
        e.description,
        e.vendor,
        e.coaName,
        e.cashSourceLabel,
        e.amount,
        e.statusJurnal,
      ])
    );
    showToast('Ekspor Rekap Berhasil', 'File Rekap_Pengeluaran_Kas_Java_Batik.csv berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            {isOwner ? 'Dashboard Expenditure & Kas (Owner View)' : 'Dashboard Expenditure & Pembukuan'}
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
            Ringkasan realisasi pengeluaran, saldo kas operasional, kewajiban utang usaha, dan status pembukuan COA.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportRekap}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#EAF9F6] hover:bg-[#D9F3EE] border border-[#B5E6DD] rounded-lg text-[11px] font-semibold text-[#1D7E70] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-[#299D8C]">file_download</span>
            <span>Ekspor Rekap (CSV)</span>
          </button>

          {!isOwner && (
            <button
              type="button"
              onClick={() => setExpenditureRoute('form-pengeluaran')}
              className="inline-flex items-center gap-1.5 px-3 h-8 bg-[#4F8DF5] hover:bg-[#3A78E0] text-white rounded-lg text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">add_circle</span>
              <span>Catat Pengeluaran Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Real KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <div
          onClick={() => (isOwner ? setOwnerRoute('pengeluaran') : setExpenditureRoute('pengeluaran'))}
          className="h-full flex flex-col justify-between bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] hover:border-[#4F8DF5]/50 transition-all cursor-pointer"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Pengeluaran Kas
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">{expenses.length} Transaksi Terposting</p>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#FEF0EF] text-[#E06B68] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">payments</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-3 tabular-nums tracking-tight">
              {formatRupiah(totalExpenses)}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="truncate">Tunai: {formatCompactJt(cashVaultOut)}</span>
            <span className="font-semibold text-[#091426] shrink-0">Bank: {formatCompactJt(bankTransferOut)}</span>
          </div>
        </div>

        <div
          onClick={() => (isOwner ? setOwnerRoute('kas') : setExpenditureRoute('kas'))}
          className="h-full flex flex-col justify-between bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] hover:border-[#34B3A0]/50 transition-all cursor-pointer"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Saldo Kas &amp; Bank Aktif
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">{cashAccounts.length} Akun Kas Operasional</p>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#EAF9F6] text-[#299D8C] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">account_balance</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-3 tabular-nums tracking-tight">
              {formatRupiah(totalCashLiquidity)}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="truncate">Brankas: {formatCompactJt(vaultCash)}</span>
            <span className="font-semibold text-[#1D7E70] shrink-0">Bank: {formatCompactJt(bankCash)}</span>
          </div>
        </div>

        <div
          onClick={() => (isOwner ? setOwnerRoute('pengeluaran') : setExpenditureRoute('utang-usaha'))}
          className="h-full flex flex-col justify-between bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] hover:border-[#F0A44B]/60 transition-all cursor-pointer"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Sisa Utang Usaha
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {unpaidPayables.length} Belum Lunas dari {payables.length} Faktur
                </p>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#FFF5E8] text-[#E08D2F] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">receipt_long</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-3 tabular-nums tracking-tight">
              {formatRupiah(totalPayablesRemaining)}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="truncate">Terbayar: {formatCompactJt(totalPayablesPaid)}</span>
            <span className="font-semibold text-[#C8771E] shrink-0">
              {urgentPayables.length > 0 ? `${urgentPayables.length} Faktur Prioritas` : 'Terkendali'}
            </span>
          </div>
        </div>

        <div
          onClick={() => (isOwner ? setOwnerRoute('pembayaran-gaji') : setExpenditureRoute('pembayaran-gaji'))}
          className="h-full flex flex-col justify-between bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] hover:border-[#4F8DF5]/50 transition-all cursor-pointer"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Antrean Transfer Gaji
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Periode {activePayrollPeriod}</p>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#EEF5FF] text-[#4F8DF5] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-3 tabular-nums tracking-tight">
              {formatRupiah(waitingAdminThp)}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="truncate">
              {waitingAdminPayroll.length > 0
                ? `${waitingAdminPayroll.length} Karyawan Menunggu`
                : 'Tidak ada antrean pending'}
            </span>
            <span className="font-semibold text-[#1D7E70] shrink-0">
              {paidAdminPayroll.length > 0 ? `${paidAdminPayroll.length} Lunas (${formatCompactJt(paidAdminThp)})` : 'Sinkron Payroll'}
            </span>
          </div>
        </div>
      </div>

      {/* Bento 2-Col Real Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Chart: Realisasi Pengeluaran Harian (Crisp HTML/CSS Interactive Column Chart) */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-6 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#091426] tracking-tight">
                  Realisasi Pengeluaran per Tanggal Transaksi
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Akumulasi kas keluar harian berdasarkan catatan buku pengeluaran ({dateRangeLabel})
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EEF5FF] text-[#3B76E1] text-[11px] font-semibold shrink-0">
                <span className="w-2 h-2 rounded-full bg-[#4F8DF5]" />
                {dailyChartData.length} Hari Aktif
              </span>
            </div>

            {dailyChartData.length === 0 ? (
              <div className="h-60 flex items-center justify-center text-xs text-slate-400 mt-4">
                Belum ada data pengeluaran tercatat.
              </div>
            ) : (
              <div className="mt-6">
                <div className="relative flex gap-3">
                  {/* Y-Axis Labels */}
                  <div className="flex flex-col justify-between h-52 pb-1 text-right shrink-0 w-10 select-none">
                    {[1, 0.75, 0.5, 0.25, 0].map((ratio) => {
                      const val = maxDailyAmount * ratio;
                      return (
                        <span key={ratio} className="text-[10px] font-mono-num text-slate-400 leading-none">
                          {val === 0 ? '0' : `${Math.round(val / 1000000)} Jt`}
                        </span>
                      );
                    })}
                  </div>

                  {/* Plot Area */}
                  <div className="relative flex-1 h-52 min-w-0">
                    {/* Horizontal Dashed Gridlines */}
                    <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                      {[0, 1, 2, 3, 4].map((line) => (
                        <div
                          key={line}
                          className={`w-full border-b ${
                            line === 4 ? 'border-slate-200' : 'border-dashed border-slate-200/80'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Columns */}
                    <div className="relative z-10 h-full flex items-end justify-around gap-2 px-1">
                      {dailyChartData.map((bar, idx) => {
                        const heightPct = Math.max(4, (bar.amount / maxDailyAmount) * 100);
                        const isHovered = hoveredBarIso === bar.iso;
                        const isDimmed = hoveredBarIso !== null && !isHovered;
                        const tooltipAlign =
                          idx <= 1 ? 'left-0' : idx >= dailyChartData.length - 2 ? 'right-0' : 'left-1/2 -translate-x-1/2';

                        return (
                          <div
                            key={bar.iso}
                            onMouseEnter={() => setHoveredBarIso(bar.iso)}
                            onMouseLeave={() => setHoveredBarIso(null)}
                            className={`group relative flex-1 h-full flex flex-col items-center justify-end cursor-pointer transition-opacity duration-150 ${
                              isDimmed ? 'opacity-55' : 'opacity-100'
                            }`}
                          >
                            {/* Hover Tooltip */}
                            {isHovered && (
                              <div
                                className={`absolute -top-2 -translate-y-full z-30 ${tooltipAlign} bg-white border border-slate-200 shadow-lg rounded-lg px-3 py-2 text-[11px] whitespace-nowrap pointer-events-none`}
                              >
                                <div className="font-bold text-[#091426]">{formatShortIsoDate(bar.iso)} 2026</div>
                                <div className="font-mono-num font-bold text-[#3B76E1] mt-0.5">
                                  {formatRupiah(bar.amount)}
                                </div>
                                <div className="text-[10px] text-slate-500">{bar.count} transaksi tercatat</div>
                              </div>
                            )}

                            {/* Value Label Above Bar */}
                            <span className="text-[10px] font-mono-num font-bold text-[#091426] mb-1.5 whitespace-nowrap">
                              {formatCompactJt(bar.amount).replace('Rp ', '')}
                            </span>

                            {/* Bar Column (Unified Bright Sky Blue) */}
                            <div
                              className={`w-full max-w-[40px] rounded-t-lg transition-all duration-300 bg-gradient-to-t from-[#4F8DF5] to-[#7FB0FA] ${
                                isHovered ? 'ring-2 ring-offset-1 ring-[#4F8DF5]/40 brightness-105' : ''
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* X-Axis Labels */}
                <div className="flex gap-3 mt-2.5">
                  <div className="w-10 shrink-0" />
                  <div className="flex-1 flex justify-around gap-2 px-1">
                    {dailyChartData.map((bar) => (
                      <div key={bar.iso} className="flex-1 text-center min-w-0">
                        <div className="text-[11px] font-semibold text-[#091426] truncate">
                          {formatShortIsoDate(bar.iso)}
                        </div>
                        <div className="text-[10px] text-slate-400">{bar.count} trx</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 bg-slate-50/90 border border-slate-200/70 rounded-lg px-4 py-3 text-xs text-[#091426]">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[17px] text-[#34B3A0]">verified</span>
              <span>
                Total <strong className="font-mono-num">{expenses.length}</strong> bukti kas keluar terposting senilai{' '}
                <strong className="font-mono-num">{formatRupiah(totalExpenses)}</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={() => (isOwner ? setOwnerRoute('pengeluaran') : setExpenditureRoute('pengeluaran'))}
              className="text-xs font-bold text-[#3B76E1] hover:underline cursor-pointer whitespace-nowrap"
            >
              Lihat Buku Pengeluaran &rarr;
            </button>
          </div>
        </div>

        {/* Right Chart: Komposisi Pengeluaran Real per Pos Biaya, Peralatan & Perlengkapan */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-6 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between min-w-0 overflow-hidden">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#091426] tracking-tight">Komposisi per Kategori</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Rincian berdasarkan pos beban biaya, peralatan &amp; perlengkapan
                </p>
              </div>
              <button
                type="button"
                onClick={() => (isOwner ? setOwnerRoute('pengeluaran') : setExpenditureRoute('pengeluaran'))}
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                title="Lihat detail pengeluaran"
              >
                <span className="material-symbols-outlined text-[18px]">open_in_new</span>
              </button>
            </div>

            {/* Centered Donut on Top (Zero text clipping) */}
            <div className="flex justify-center my-5">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#F1F5F9" strokeWidth="15" />
                  {categoryComposition.map((seg) => {
                    const isHovered = hoveredCatLabel === seg.label;
                    const isDimmed = hoveredCatLabel !== null && !isHovered;
                    return (
                      <circle
                        key={seg.label}
                        cx="60"
                        cy="60"
                        r="46"
                        fill="none"
                        stroke={seg.hex}
                        strokeWidth={isHovered ? 18 : 15}
                        strokeDasharray={`${seg.dashLen} ${seg.circumference}`}
                        strokeDashoffset={seg.offset}
                        opacity={isDimmed ? 0.35 : 1}
                        className="transition-all duration-200 cursor-pointer"
                        onMouseEnter={() => setHoveredCatLabel(seg.label)}
                        onMouseLeave={() => setHoveredCatLabel(null)}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate max-w-[100px]">
                    {activeCategory ? activeCategory.pct.toFixed(1) + '%' : 'Total Biaya'}
                  </span>
                  <span className="text-sm font-extrabold text-[#091426] font-mono-num mt-0.5">
                    {formatCompactJt(activeCategory ? activeCategory.amount : compositionTotal)}
                  </span>
                  <span className="text-[10px] text-[#3B76E1] font-semibold truncate max-w-[104px]">
                    {activeCategory ? activeCategory.label : `${categoryComposition.length} Pos Biaya`}
                  </span>
                </div>
              </div>
            </div>

            {/* Full-width Clean Legend List Underneath */}
            <div className="w-full space-y-2">
              {categoryComposition.map((item) => {
                const isHovered = hoveredCatLabel === item.label;
                return (
                  <div
                    key={item.label}
                    onMouseEnter={() => setHoveredCatLabel(item.label)}
                    onMouseLeave={() => setHoveredCatLabel(null)}
                    className={`rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer ${
                      isHovered ? 'bg-slate-50' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.bgClass}`} />
                        <span className="text-[#091426] font-medium truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                        <span className="font-bold text-[#091426]">{formatRupiah(item.amount)}</span>
                        <span className="text-[11px] text-slate-500 w-11 text-right">
                          ({item.pct.toFixed(1)}%)
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden mt-1.5">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(2, item.pct)}%`, backgroundColor: item.hex }}
                      />
                    </div>
                  </div>
                );
              })}

              {(equipmentTotal === 0 || suppliesTotal === 0) && (
                <div className="px-2.5 pt-1 text-[11px] text-slate-400">
                  Pos belum tercatat:{' '}
                  {[
                    equipmentTotal === 0 ? 'Peralatan (Rp 0)' : null,
                    suppliesTotal === 0 ? 'Perlengkapan (Rp 0)' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              Arahkan kursor untuk sorot pos biaya
            </span>
            <button
              type="button"
              onClick={() => (isOwner ? setOwnerRoute('neraca-saldo') : setExpenditureRoute('neraca-saldo'))}
              className="text-xs font-bold text-[#3B76E1] hover:underline shrink-0 cursor-pointer"
            >
              Cek Neraca Saldo &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Real Cash Accounts & Accounting Ledger Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Cash Accounts Breakdown */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)]">
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-[#091426]">Posisi Rekening Kas &amp; Bank (COA 1001)</h3>
              <p className="text-xs text-slate-500 mt-0.5">{cashMutations.length} mutasi kas tercatat</p>
            </div>
            <button
              type="button"
              onClick={() => (isOwner ? setOwnerRoute('kas') : setExpenditureRoute('kas'))}
              className="text-xs font-bold text-[#3B76E1] hover:underline cursor-pointer whitespace-nowrap"
            >
              Kelola Kas &rarr;
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
            {cashAccounts.map((acc) => (
              <div
                key={acc.id}
                onClick={() => (isOwner ? setOwnerRoute('kas') : setExpenditureRoute('kas'))}
                className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200/70 hover:border-[#4F8DF5]/50 transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{acc.subtitle}</p>
                <p className="text-[11px] font-mono-num text-[#3B76E1] font-semibold mt-0.5">{acc.accountNo}</p>
                <p className="font-mono-num text-sm font-extrabold text-[#091426] mt-2 tabular-nums">
                  {formatRupiah(acc.balance)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 font-mono-num">
                  Mutasi: {acc.todayMutation < 0 ? `-${formatCompactJt(Math.abs(acc.todayMutation))}` : `+${formatCompactJt(acc.todayMutation)}`}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Integrated Bookkeeping Summary */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-[#091426]">Integritas Pembukuan COA</h3>
                <p className="text-xs text-slate-500 mt-0.5">Sinkronisasi Jurnal Umum, Buku Besar &amp; Neraca</p>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-bold whitespace-nowrap ${
                  trialBalance.isBalanced
                    ? 'bg-[#EAF9F6] text-[#1D7E70] border border-[#B5E6DD]'
                    : 'bg-[#FEF0EF] text-[#D4625F] border border-[#F5C6C4]'
                }`}
              >
                {trialBalance.isBalanced ? '100% Balanced' : 'Perlu Cek'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50/80 border border-slate-200/70">
                <span className="text-[11px] text-slate-500">Jurnal Terposting</span>
                <p className="font-mono-num text-base font-extrabold text-[#091426] mt-0.5">{journals.length} Entri</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50/80 border border-slate-200/70">
                <span className="text-[11px] text-slate-500">Akun COA Aktif</span>
                <p className="font-mono-num text-base font-extrabold text-[#091426] mt-0.5">{activeCoaCount} Akun</p>
              </div>
              <div className="col-span-2 p-3 rounded-lg bg-[#EEF5FF]/80 border border-[#D4E4FC] flex items-center justify-between gap-2">
                <span className="text-slate-600 font-medium">Total Imbang Neraca Saldo:</span>
                <span className="font-mono-num font-extrabold text-[#091426] tabular-nums">
                  {formatRupiah(trialBalance.totalDebit)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => (isOwner ? setOwnerRoute('jurnal-umum') : setExpenditureRoute('jurnal-umum'))}
              className="font-bold text-[#3B76E1] hover:underline cursor-pointer"
            >
              Buka Jurnal Umum &rarr;
            </button>
            <button
              type="button"
              onClick={() => (isOwner ? setOwnerRoute('buku-besar') : setExpenditureRoute('buku-besar'))}
              className="font-bold text-[#299D8C] hover:underline cursor-pointer"
            >
              Buka Buku Besar &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Live Quick Recent Transactions Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#091426] tracking-tight">Transaksi Pengeluaran Terbaru (Real-Time)</h3>
            <p className="text-xs text-slate-500 mt-0.5">Entri terbaru yang terposting ke Buku Pengeluaran &amp; Jurnal Umum</p>
          </div>
          <button
            type="button"
            onClick={() => (isOwner ? setOwnerRoute('pengeluaran') : setExpenditureRoute('pengeluaran'))}
            className="text-xs font-bold text-[#3B76E1] hover:underline cursor-pointer whitespace-nowrap"
          >
            Buka Buku Rekap Pengeluaran &rarr;
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3 px-4 whitespace-nowrap">No. Voucher / BKK</th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setRecentSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'))}
                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#091426] hover:text-[#3B76E1] cursor-pointer"
                    title="Klik untuk ubah urutan tanggal"
                  >
                    <span>Tanggal</span>
                    <span className="material-symbols-outlined text-[14px]">
                      {recentSortOrder === 'oldest' ? 'arrow_upward' : 'arrow_downward'}
                    </span>
                  </button>
                </th>
                <th className="py-3 px-4">Deskripsi &amp; Rekanan</th>
                <th className="py-3 px-4">Akun COA</th>
                <th className="py-3 px-4">Sumber Kas</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Total Keluar (Rp)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {displayedRecentExpenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3 px-4 font-mono-num font-bold text-[#3B76E1] whitespace-nowrap">{exp.bkkNo}</td>
                  <td className="py-3 px-4 text-slate-500 font-mono-num whitespace-nowrap">{exp.dateTime}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#091426]">{exp.description}</div>
                    <div className="text-[11px] text-slate-500">{exp.vendor}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{exp.coaName}</td>
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{exp.cashSourceLabel}</td>
                  <td className="py-3 px-4 text-right font-mono-num font-bold text-[#091426] tabular-nums whitespace-nowrap">
                    {formatRupiah(exp.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
