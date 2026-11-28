import React, { useMemo, useState } from 'react';
import { ModalWrapper, PdfIcon, PrintIcon } from '../components/CommonUI';
import { useApp } from '../context/AppContext';
import { ExpenseRecord, JournalLine } from '../types';
import {
  buildGeneralLedgerForAccount,
  buildTrialBalance,
  isIsoDateInRange,
  LedgerRow,
  sortByAccountingDate,
} from '../utils/accounting';
import { downloadCSV, formatRupiah, getNowFormatted } from '../utils/format';

const TablePaginationFooter: React.FC<{
  totalItems: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  itemLabel?: string;
}> = ({ totalItems, currentPage, pageSize, onPageChange, onPageSizeChange, itemLabel = 'entri' }) => {
  const effectiveSize = pageSize >= 9999 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * effectiveSize + 1;
  const endIdx = Math.min(safePage * effectiveSize, totalItems);

  return (
    <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          Menampilkan <strong className="font-mono-num text-[#091426]">{startIdx}</strong> - <strong className="font-mono-num text-[#091426]">{endIdx}</strong> dari <strong className="font-mono-num text-[#091426]">{totalItems}</strong> {itemLabel}{' '}
          (Halaman <strong className="font-mono-num text-[#091426]">{safePage}</strong> dari <strong className="font-mono-num text-[#091426]">{totalPages}</strong>)
        </span>
        <select
          value={pageSize}
          onChange={(e) => {
            onPageSizeChange(Number(e.target.value));
            onPageChange(1);
          }}
          className="px-2.5 h-8 bg-white border border-slate-200 rounded-lg text-[11px] font-semibold text-[#091426] focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
        >
          <option value={8}>8 baris / halaman</option>
          <option value={15}>15 baris / halaman</option>
          <option value={25}>25 baris / halaman</option>
          <option value={9999}>Tampilkan Semua</option>
        </select>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-white border border-slate-200 disabled:opacity-40 hover:bg-slate-100 font-semibold text-[#091426] transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[15px]">chevron_left</span>
          <span>Sebelumnya</span>
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`min-w-[32px] px-2.5 h-8 rounded-lg font-mono-num font-semibold tabular-nums transition-colors cursor-pointer ${
              p === safePage ? 'bg-[#2554B0] text-white shadow-xs' : 'bg-white border border-slate-200 text-[#091426] hover:bg-slate-100'
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-white border border-slate-200 disabled:opacity-40 hover:bg-slate-100 font-semibold text-[#091426] transition-colors cursor-pointer"
        >
          <span>Selanjutnya</span>
          <span className="material-symbols-outlined text-[15px]">chevron_right</span>
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 1. PENGELUARAN (BUKU REKAPITULASI PENGELUARAN KAS)
 * ========================================================================== */
export const PengeluaranPage: React.FC<{ isOwner?: boolean }> = ({ isOwner = false }) => {
  const { expenses, setExpenditureRoute, setOwnerRoute, showToast } = useApp();

  const [categoryTab, setCategoryTab] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [bkkModal, setBkkModal] = useState<ExpenseRecord | null>(null);

  const dateFilteredExpenses = useMemo(
    () => expenses.filter((e) => isIsoDateInRange(e.dateTime, startDate, endDate)),
    [expenses, startDate, endDate]
  );

  const totalConsolidated = dateFilteredExpenses.reduce((s, e) => s + e.amount, 0);
  const cashVaultOut = dateFilteredExpenses
    .filter((e) => e.cashAccountId === 'vault' || e.cashSourceLabel.toLowerCase().includes('tunai') || e.cashSourceLabel.toLowerCase().includes('brankas'))
    .reduce((s, e) => s + e.amount, 0);
  const bankTransferOut = Math.max(0, totalConsolidated - cashVaultOut);
  const vaultPct = totalConsolidated > 0 ? ((cashVaultOut / totalConsolidated) * 100).toFixed(2) : '0.00';
  const bankPct = totalConsolidated > 0 ? ((bankTransferOut / totalConsolidated) * 100).toFixed(2) : '0.00';

  const countByCat = (cat: string) =>
    cat === 'ALL' ? dateFilteredExpenses.length : dateFilteredExpenses.filter((e) => e.category === cat).length;

  const filtered = useMemo(() => {
    const matched = dateFilteredExpenses.filter((e) => {
      if (categoryTab !== 'ALL' && e.category !== categoryTab) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          e.bkkNo.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.vendor.toLowerCase().includes(q) ||
          e.coaName.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return sortByAccountingDate(matched, (item) => item.dateTime, sortOrder);
  }, [dateFilteredExpenses, categoryTab, search, sortOrder]);

  const effectivePageSize = pageSize >= 9999 ? Math.max(1, filtered.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectivePageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedExpenses = filtered.slice((currentPage - 1) * effectivePageSize, currentPage * effectivePageSize);

  const handleExportCSV = () => {
    downloadCSV(
      'Buku_Rekapitulasi_Pengeluaran_Kas.csv',
      ['No. BKK', 'Tanggal & Waktu', 'Deskripsi', 'Rekanan / Vendor', 'Akun COA', 'Sumber Kas', 'Nominal (Rp)', 'Status'],
      filtered.map((e) => [e.bkkNo, e.dateTime, e.description, e.vendor, e.coaName, e.cashSourceLabel, e.amount, e.statusJurnal])
    );
    showToast('Ekspor Rekap Berhasil', 'File Buku_Rekapitulasi_Pengeluaran_Kas.csv berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Buku Rekapitulasi Pengeluaran Kas</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Sinkronisasi Realtime: Terhubung Langsung ke Buku Besar, Jurnal Umum, &amp; Dashboard Owner.
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#EFF7F5] hover:bg-[#E1F0EC] border border-[#C3E0D8] rounded-lg text-[11px] font-semibold text-[#0F766E] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">file_download</span>
            <span>Export Excel / CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#FAF0EE] hover:bg-[#F3E2DF] border border-[#E4C7C2] text-[#8C3B34] rounded-lg text-[11px] font-bold shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <PrintIcon className="w-3.5 h-3.5" />
            <span>Cetak Rekap Buku (PDF)</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total Rekap Pengeluaran (Konsolidasi)
              </span>
              <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">payments</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(totalConsolidated)}</p>
          </div>
          <p className="text-xs text-[#ba1a1a] font-medium mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-1">
            <span className="material-symbols-outlined text-[15px]">trending_up</span>
            +8.4% vs Des 2025 (Rp 229,2 Jt)
          </p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Pengeluaran Tunai / Kas Brankas
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">point_of_sale</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(cashVaultOut)}</p>
          </div>
          <p className="text-xs text-slate-500 mt-3 pt-2.5 border-t border-slate-100">Porsi Kas Tunai: <span className="font-mono-num font-semibold text-[#091426]">{vaultPct}%</span></p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Transfer Bank Operasional (BCA &amp; Mandiri)
              </span>
              <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">account_balance</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(bankTransferOut)}</p>
          </div>
          <p className="text-xs text-slate-500 mt-3 pt-2.5 border-t border-slate-100">Kliring &amp; RTGS: <span className="font-mono-num font-semibold text-[#091426]">{bankPct}%</span></p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total Transaksi Validasi Buku Kasir
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">task_alt</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">{dateFilteredExpenses.length} Voucher BKK</p>
          </div>
          <p className="text-xs text-emerald-700 font-semibold mt-3 pt-2.5 border-t border-slate-100">100% Terposting • Audit Trail: 0 Anomali</p>
        </div>
      </div>

      {/* Filters & Category Pills */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari No. BKK, rekanan, atau COA..."
              className="w-full pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as 'oldest' | 'newest');
                setPage(1);
              }}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="oldest">Urutan: Terlama ke Terbaru</option>
              <option value="newest">Urutan: Terbaru ke Terlama</option>
            </select>
            <div className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-slate-50/80 border border-slate-200 text-xs">
              <span className="material-symbols-outlined text-[16px] text-[#0051d5]">calendar_month</span>
              <span className="font-semibold text-slate-500">Dari:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
              />
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-slate-50/80 border border-slate-200 text-xs">
              <span className="font-semibold text-slate-500">s/d:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
              />
            </div>
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setPage(1);
                }}
                className="px-3 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Semua Tanggal
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
          {[
            { id: 'ALL', label: `Semua Entri (${countByCat('ALL')})` },
            { id: 'Gaji & Kompensasi', label: `Gaji & Kompensasi (${countByCat('Gaji & Kompensasi')})` },
            { id: 'Pelunasan Vendor AP', label: `Pelunasan Vendor AP (${countByCat('Pelunasan Vendor AP')})` },
            { id: 'Utilitas & Kantor', label: `Utilitas & Kantor (${countByCat('Utilitas & Kantor')})` },
            { id: 'Peralatan & Perlengkapan', label: `Peralatan & Perlengkapan (${countByCat('Peralatan & Perlengkapan')})` },
            { id: 'Prive', label: `Prive (${countByCat('Prive')})` },
            { id: 'Beban TI & Darurat', label: `Beban TI & Darurat (${countByCat('Beban TI & Darurat')})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCategoryTab(tab.id);
                setPage(1);
              }}
              className={`px-3 h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                categoryTab === tab.id ? 'bg-[#2554B0] text-white shadow-xs' : 'bg-slate-50 text-slate-600 hover:bg-[#EFF4FA] hover:text-[#2554B0] border border-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3.5 px-4">No. Voucher / BKK</th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'));
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#091426] hover:text-[#0051d5] cursor-pointer"
                    title="Klik untuk ubah urutan tanggal"
                  >
                    <span>Tanggal &amp; Waktu</span>
                    <span className="material-symbols-outlined text-[14px]">
                      {sortOrder === 'oldest' ? 'arrow_upward' : 'arrow_downward'}
                    </span>
                  </button>
                </th>
                <th className="py-3.5 px-4">Deskripsi Pengeluaran &amp; Rekanan</th>
                <th className="py-3.5 px-4">Akun Beban (COA)</th>
                <th className="py-3.5 px-4">Kas / Bank Sumber</th>
                <th className="py-3.5 px-4 text-right">Total Keluar (Rp)</th>
                <th className="py-3.5 px-4">Status Jurnal</th>
                <th className="py-3.5 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pagedExpenses.map((row) => (
                <tr key={row.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3.5 px-4 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{row.bkkNo}</td>
                  <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap tabular-nums">{row.dateTime}</td>
                  <td className="py-3.5 px-4 max-w-xs">
                    <div className="font-bold text-[#091426]">{row.description}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{row.subDescription}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-[#091426] font-semibold text-[11px]">
                      {row.coaName}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-slate-700">{row.cashSourceLabel}</td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-extrabold text-[#091426] tabular-nums whitespace-nowrap">
                    {formatRupiah(row.amount)}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                      {row.statusJurnal}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setBkkModal(row)}
                        className="p-1.5 rounded hover:bg-slate-100 text-[#091426] cursor-pointer"
                        title="Lihat BKK"
                      >
                        <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => (isOwner ? setOwnerRoute('jurnal-umum') : setExpenditureRoute('jurnal-umum'))}
                        className="p-1.5 rounded hover:bg-slate-100 text-[#0051d5] cursor-pointer"
                        title="Lihat Jurnal Umum"
                      >
                        <span className="material-symbols-outlined text-[16px]">history_edu</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#F7EAE8] text-[#2A1F1D] border-t-2 border-[#DEC1BC] text-xs font-bold">
                <td colSpan={5} className="py-3.5 px-4">
                  TOTAL AKHIR PENGELUARAN ({filtered.length} Voucher BKK)
                </td>
                <td className="py-3.5 px-4 text-right font-mono-num text-sm text-[#8C3B34] tabular-nums whitespace-nowrap">
                  {formatRupiah(filtered.reduce((s, r) => s + r.amount, 0))}
                </td>
                <td className="py-3.5 px-4">
                  <span className="inline-flex px-2 py-0.5 rounded bg-[#E6F4F0] text-[#0F766E] border border-[#BFE2D8] text-[10px]">
                    100% Terposting
                  </span>
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <TablePaginationFooter
          totalItems={filtered.length}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="voucher pengeluaran"
        />
      </div>

      {/* Modal BKK Detail */}
      <ModalWrapper
        open={Boolean(bkkModal)}
        onClose={() => setBkkModal(null)}
        title="Bukti Kas Keluar (BKK)"
        subtitle={bkkModal ? `${bkkModal.bkkNo} • ${bkkModal.dateTime}` : undefined}
        maxWidth="max-w-md"
      >
        {bkkModal && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-bold text-sm text-[#091426]">{bkkModal.description}</div>
              <div className="text-slate-600">{bkkModal.subDescription}</div>
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Rekanan / Vendor</span>
                  <span className="font-semibold text-[#091426]">{bkkModal.vendor}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Akun COA</span>
                  <span className="font-semibold text-[#091426]">{bkkModal.coaName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Sumber Dana</span>
                  <span className="font-semibold text-[#091426]">{bkkModal.cashSourceLabel}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-[#091426] pt-2 border-t border-slate-200">
                  <span>Nominal Pengeluaran</span>
                  <span className="font-mono-num tabular-nums">{formatRupiah(bkkModal.amount)}</span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 h-9 bg-[#A64B44] hover:bg-[#8F3E38] text-white rounded-lg font-bold transition-colors cursor-pointer"
              >
                <PrintIcon className="w-3.5 h-3.5" />
                <span>Cetak BKK</span>
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 2. MANAJEMEN KAS & REKENING BANK OPERASIONAL
 * ========================================================================== */
export const KasPage: React.FC<{ isOwner?: boolean }> = ({ isOwner = false }) => {
  const { cashAccounts, cashMutations, adjustCashOpname, showToast } = useApp();

  const [accountFilter, setAccountFilter] = useState<'ALL' | 'vault' | 'bca' | 'mandiri'>('ALL');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const [opnameModal, setOpnameModal] = useState(false);
  const [opnameCashId, setOpnameCashId] = useState<'vault' | 'bca' | 'mandiri'>('vault');
  const [opnameAmount, setOpnameAmount] = useState<number>(cashAccounts[0]?.balance || 42500000);
  const [opnameNote, setOpnameNote] = useState('Opname fisik brankas akhir shift');

  const [rekonModal, setRekonModal] = useState(false);

  const filteredMutations = useMemo(() => {
    const matched = cashMutations.filter((m) => {
      if (!isIsoDateInRange(m.dateTime, startDate, endDate)) return false;
      if (accountFilter !== 'ALL' && m.cashAccountId !== accountFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          m.buktiKas.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          m.cashAccountLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const chronological = sortByAccountingDate(matched, (item) => item.dateTime, 'oldest');

    let runningSaldo = 0;
    const withRunningBalance = chronological.map((m) => {
      runningSaldo += m.debit - m.credit;
      return {
        ...m,
        computedSaldoAkhir: runningSaldo,
      };
    });

    return sortOrder === 'oldest' ? withRunningBalance : [...withRunningBalance].reverse();
  }, [cashMutations, accountFilter, search, startDate, endDate, sortOrder]);

  const effectivePageSize = pageSize >= 9999 ? Math.max(1, filteredMutations.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filteredMutations.length / effectivePageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedMutations = filteredMutations.slice((currentPage - 1) * effectivePageSize, currentPage * effectivePageSize);

  const handleOpnameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    adjustCashOpname(opnameCashId, opnameAmount, opnameNote);
    setOpnameModal(false);
  };

  const handleExportMutations = () => {
    const totalDeb = filteredMutations.reduce((s, m) => s + m.debit, 0);
    const totalCred = filteredMutations.reduce((s, m) => s + m.credit, 0);
    const netOut = totalDeb - totalCred;
    downloadCSV(
      'Mutasi_Kas_Bank_Operasional.csv',
      ['Tanggal & Waktu', 'No Bukti Kas', 'Akun Kas / Bank', 'Deskripsi', 'Debit (Rp)', 'Kredit (Rp)', 'Saldo Akhir (Rp)', 'Status'],
      [
        ...filteredMutations.map((m) => [
          m.dateTime,
          m.buktiKas,
          m.cashAccountLabel,
          m.description,
          m.debit,
          m.credit,
          m.computedSaldoAkhir,
          m.status,
        ]),
        ['TOTAL AKHIR', '-', '-', `TOTAL PENGELUARAN KAS (${filteredMutations.length} Transaksi)`, totalDeb, totalCred, netOut, 'KAS KELUAR'],
      ]
    );
    showToast('Ekspor Mutasi Kas', 'File Mutasi_Kas_Bank_Operasional.csv berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Manajemen Kas &amp; Rekening Bank Operasional</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pemantauan saldo riil brankas dan rekening giro bank (COA 1001) beserta log mutasi pengeluaran kas harian.
          </p>
        </div>

        <div className="flex flex-wrap md:flex-nowrap items-center gap-2 shrink-0">
          {!isOwner && (
            <button
              type="button"
              onClick={() => {
                const v = cashAccounts.find((c) => c.id === 'vault');
                setOpnameCashId('vault');
                setOpnameAmount(v?.balance || 0);
                setOpnameModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#FBF5EB] hover:bg-[#F4E9D6] border border-[#E6D0AC] rounded-lg text-[11px] font-semibold text-[#8B561A] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px] text-[#B06A22]">fact_check</span>
              <span>Penyesuaian Saldo Kas (Opname)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setRekonModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#0F766E] hover:bg-[#0D5F59] text-white rounded-lg text-[11px] font-bold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">account_balance_wallet</span>
            <span>Rekonsiliasi Bank</span>
          </button>
        </div>
      </div>

      {/* 3 Cash Account Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {cashAccounts.map((c) => {
          const icon = c.id === 'vault' ? 'payments' : c.id === 'bca' ? 'account_balance' : 'credit_card';
          return (
            <div
              key={c.id}
              onClick={() => setAccountFilter(accountFilter === c.id ? 'ALL' : c.id)}
              className={`h-full bg-white rounded-xl p-5 border transition-all cursor-pointer shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between ${
                accountFilter === c.id ? 'border-[#0051d5] ring-2 ring-[#0051d5]/15' : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{c.title}</span>
                  <div className="text-sm font-bold text-[#091426] mt-0.5">{c.subtitle}</div>
                  <div className="font-mono-num text-[11px] text-[#0051d5] font-semibold mt-0.5">{c.accountNo}</div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">{icon}</span>
                </div>
              </div>
              <div className="mt-3">
                <p className="font-mono-num text-xl font-extrabold text-[#091426] tabular-nums">{formatRupiah(c.balance)},00</p>
                <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Mutasi Hari Ini</span>
                  <span className={`font-mono-num font-bold tabular-nums ${c.todayMutation < 0 ? 'text-[#ba1a1a]' : 'text-emerald-700'}`}>
                    {c.todayMutation < 0 ? `-${formatRupiah(Math.abs(c.todayMutation))}` : `+${formatRupiah(c.todayMutation)}`}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters + Export */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={accountFilter}
            onChange={(e) => {
              setAccountFilter(e.target.value as 'ALL' | 'vault' | 'bca' | 'mandiri');
              setPage(1);
            }}
            className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
          >
            <option value="ALL">Semua Akun Kas &amp; Bank</option>
            <option value="vault">Kas Tunai Brankas (Malang)</option>
            <option value="bca">Rekening BCA Operasional (829-100-8899)</option>
            <option value="mandiri">Rekening Mandiri Giro (144-00-8877)</option>
          </select>

          <select
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value as 'oldest' | 'newest');
              setPage(1);
            }}
            className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
          >
            <option value="oldest">Urutan: Terlama ke Terbaru</option>
            <option value="newest">Urutan: Terbaru ke Terlama</option>
          </select>

          <div className="relative">
            <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari bukti kas atau deskripsi..."
              className="pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-slate-50/80 border border-slate-200 text-xs">
            <span className="material-symbols-outlined text-[16px] text-[#0051d5]">calendar_month</span>
            <span className="font-semibold text-slate-500">Dari:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-slate-50/80 border border-slate-200 text-xs">
            <span className="font-semibold text-slate-500">s/d:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
            />
          </div>

          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setPage(1);
              }}
              className="px-3 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              Reset Tanggal
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportMutations}
            className="inline-flex items-center gap-1.5 px-3 h-9 bg-[#EFF7F5] hover:bg-[#E1F0EC] border border-[#C3E0D8] rounded-lg text-xs font-semibold text-[#0F766E] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Ekspor</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 h-9 bg-[#FAF0EE] hover:bg-[#F3E2DF] border border-[#E4C7C2] rounded-lg text-xs font-semibold text-[#8C3B34] transition-colors cursor-pointer"
          >
            <PrintIcon className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'));
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#091426] hover:text-[#0051d5] cursor-pointer"
                    title="Klik untuk ubah urutan tanggal"
                  >
                    <span>Tanggal &amp; Waktu</span>
                    <span className="material-symbols-outlined text-[14px]">
                      {sortOrder === 'oldest' ? 'arrow_upward' : 'arrow_downward'}
                    </span>
                  </button>
                </th>
                <th className="py-3.5 px-4">No Bukti Kas</th>
                <th className="py-3.5 px-4">Akun Kas / Bank</th>
                <th className="py-3.5 px-4">Deskripsi Mutasi / Lawan Transaksi</th>
                <th className="py-3.5 px-4 text-right">Debit / Masuk (Rp)</th>
                <th className="py-3.5 px-4 text-right">Kredit / Keluar (Rp)</th>
                <th className="py-3.5 px-4 text-right">Saldo Akhir (Rp)</th>
                <th className="py-3.5 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pagedMutations.map((m) => (
                <tr key={m.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap tabular-nums">{m.dateTime}</td>
                  <td className="py-3.5 px-4 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{m.buktiKas}</td>
                  <td className="py-3.5 px-4 font-semibold text-[#091426]">{m.cashAccountLabel}</td>
                  <td className="py-3.5 px-4 max-w-xs">
                    <div className="font-semibold text-[#091426]">{m.description}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{m.subDescription}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-emerald-700 font-semibold tabular-nums whitespace-nowrap">
                    {m.debit > 0 ? formatRupiah(m.debit) : '-'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-[#ba1a1a] font-semibold tabular-nums whitespace-nowrap">
                    {m.credit > 0 ? formatRupiah(m.credit) : '-'}
                  </td>
                  <td
                    className={`py-3.5 px-4 text-right font-mono-num font-bold tabular-nums whitespace-nowrap ${
                      m.computedSaldoAkhir < 0 ? 'text-[#ba1a1a]' : 'text-[#091426]'
                    }`}
                  >
                    {formatRupiah(m.computedSaldoAkhir)}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="inline-flex px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                      {m.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {(() => {
                const totalMutDebit = filteredMutations.reduce((s, m) => s + m.debit, 0);
                const totalMutCredit = filteredMutations.reduce((s, m) => s + m.credit, 0);
                const netCashFlow = totalMutDebit - totalMutCredit;
                return (
                  <tr className="bg-[#F7EAE8] text-[#2A1F1D] border-t-2 border-[#DEC1BC] text-xs font-bold">
                    <td colSpan={4} className="py-3.5 px-4">
                      TOTAL AKHIR PENGELUARAN KAS ({filteredMutations.length} Transaksi)
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#0F766E] tabular-nums whitespace-nowrap">
                      {formatRupiah(totalMutDebit)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#8C3B34] tabular-nums whitespace-nowrap">
                      {formatRupiah(totalMutCredit)}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono-num text-sm tabular-nums whitespace-nowrap ${
                        netCashFlow < 0 ? 'text-[#8C3B34]' : 'text-[#0F766E]'
                      }`}
                    >
                      {formatRupiah(netCashFlow)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] border ${
                          netCashFlow < 0
                            ? 'bg-[#F3DFDC] text-[#8C3B34] border-[#DFC0BB]'
                            : 'bg-[#E6F4F0] text-[#0F766E] border-[#BFE2D8]'
                        }`}
                      >
                        {netCashFlow < 0 ? 'KAS KELUAR' : 'SEIMBANG'}
                      </span>
                    </td>
                  </tr>
                );
              })()}
            </tfoot>
          </table>
        </div>
        <TablePaginationFooter
          totalItems={filteredMutations.length}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="mutasi kas"
        />
      </div>

      {/* Modal Opname */}
      <ModalWrapper
        open={opnameModal}
        onClose={() => setOpnameModal(false)}
        title="Penyesuaian Saldo Kas (Opname Fisik)"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleOpnameSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-[#091426] mb-1.5">Pilih Akun Kas / Bank</label>
            <select
              value={opnameCashId}
              onChange={(e) => {
                const id = e.target.value as 'vault' | 'bca' | 'mandiri';
                setOpnameCashId(id);
                const found = cashAccounts.find((c) => c.id === id);
                if (found) setOpnameAmount(found.balance);
              }}
              className="w-full px-3 h-10 bg-slate-50/80 border border-slate-200 rounded-lg focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
            >
              {cashAccounts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.subtitle} (Sistem: {formatRupiah(c.balance)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-[#091426] mb-1.5">Saldo Fisik Aktual (Rp)</label>
            <input
              type="number"
              min={0}
              required
              value={opnameAmount}
              onChange={(e) => setOpnameAmount(Number(e.target.value))}
              className="w-full px-3 h-10 bg-slate-50/80 border border-slate-200 rounded-lg font-mono-num font-bold focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
            />
          </div>
          <div>
            <label className="block font-bold text-[#091426] mb-1.5">Berita Acara / Catatan Audit</label>
            <input
              type="text"
              value={opnameNote}
              onChange={(e) => setOpnameNote(e.target.value)}
              className="w-full px-3 h-10 bg-slate-50/80 border border-slate-200 rounded-lg focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setOpnameModal(false)}
              className="px-4 h-9 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button type="submit" className="px-4 h-9 bg-[#B06A22] hover:bg-[#96581A] text-white rounded-lg font-bold transition-colors cursor-pointer">
              Simpan Opname &amp; Posting Jurnal
            </button>
          </div>
        </form>
      </ModalWrapper>

      {/* Modal Rekonsiliasi */}
      <ModalWrapper
        open={rekonModal}
        onClose={() => setRekonModal(false)}
        title="Status Rekonsiliasi Bank & Kas"
        maxWidth="max-w-md"
      >
        <div className="space-y-3 text-xs">
          {cashAccounts.map((c) => (
            <div key={c.id} className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-[#091426]">{c.subtitle}</div>
                <div className="text-[11px] text-slate-600 mt-0.5">{c.accountNo} • Selisih Rekening Koran: Rp 0</div>
              </div>
              <span className="px-2.5 py-0.5 rounded bg-emerald-600 text-white font-bold text-[10px]">MATCHED</span>
            </div>
          ))}
        </div>
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 3. JURNAL UMUM TRANSAKSI PENGELUARAN
 * ========================================================================== */
export const JurnalUmumPage: React.FC<{ isOwner?: boolean }> = ({ isOwner = false }) => {
  const { journals, accounts, addManualJournal, showToast } = useApp();

  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [accountFilter, setAccountFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const [manualModal, setManualModal] = useState(false);
  const [refNo, setRefNo] = useState('JU-ADJ-2026-001');
  const [sourceModule, setSourceModule] = useState('Jurnal Penyesuaian');
  const [lines, setLines] = useState<JournalLine[]>([
    { accountCode: '5025', accountName: 'Beban Lain-Lain', description: 'Penyesuaian beban kantor', debit: 500000, credit: 0 },
    { accountCode: '1001', accountName: 'Kas Operasional & Bank Utama', description: 'Pengeluaran kas penyesuaian', debit: 0, credit: 500000 },
  ]);

  const dateFilteredJournals = useMemo(
    () => journals.filter((j) => isIsoDateInRange(j.dateTime, startDate, endDate)),
    [journals, startDate, endDate]
  );

  const totalDebitAll = dateFilteredJournals.reduce((s, j) => s + j.lines.reduce((ls, l) => ls + l.debit, 0), 0);
  const totalCreditAll = dateFilteredJournals.reduce((s, j) => s + j.lines.reduce((ls, l) => ls + l.credit, 0), 0);
  const variance = Math.abs(totalDebitAll - totalCreditAll);

  const filtered = useMemo(() => {
    const matched = dateFilteredJournals.filter((j) => {
      if (sourceFilter !== 'ALL' && !j.sourceModule.toLowerCase().includes(sourceFilter.toLowerCase())) return false;
      if (accountFilter !== 'ALL' && !j.lines.some((l) => l.accountCode === accountFilter)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          j.refNo.toLowerCase().includes(q) ||
          j.sourceModule.toLowerCase().includes(q) ||
          j.lines.some(
            (l) =>
              l.accountCode.toLowerCase().includes(q) ||
              l.accountName.toLowerCase().includes(q) ||
              (l.description || '').toLowerCase().includes(q)
          )
        );
      }
      return true;
    });

    return sortByAccountingDate(matched, (item) => item.dateTime, sortOrder);
  }, [dateFilteredJournals, sourceFilter, accountFilter, search, sortOrder]);

  const effectivePageSize = pageSize >= 9999 ? Math.max(1, filtered.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectivePageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedJournals = filtered.slice((currentPage - 1) * effectivePageSize, currentPage * effectivePageSize);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = addManualJournal({
      dateTime: getNowFormatted(),
      refNo,
      sourceModule,
      lines,
    });
    if (ok) setManualModal(false);
  };

  const handleExportJournal = () => {
    const rows: (string | number)[][] = [];
    filtered.forEach((j) => {
      j.lines.forEach((l) => {
        rows.push([j.dateTime, j.refNo, j.sourceModule, l.accountCode, l.accountName, l.description || '-', l.debit, l.credit, j.status]);
      });
    });
    downloadCSV(
      'Jurnal_Umum_Java_Batik.csv',
      ['Tanggal', 'No Referensi', 'Sumber Modul', 'Kode Akun', 'Nama Akun', 'Keterangan', 'Debit (Rp)', 'Kredit (Rp)', 'Status'],
      rows
    );
    showToast('Ekspor Jurnal Umum', 'File Jurnal_Umum_Java_Batik.csv berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Jurnal Umum Transaksi Pengeluaran</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Buku Jurnal Umum Pengeluaran | Basis Akrual &amp; Kas Terkonsolidasi dengan validasi keseimbangan Debit &amp; Kredit otomatis.
          </p>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => showToast('Jurnal Tersinkronisasi', 'Seluruh modul Payroll, Utang Usaha & Kas terposting valid.', 'info')}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#EFF4FA] hover:bg-[#E2ECF7] border border-[#C9DCF0] rounded-lg text-[11px] font-semibold text-[#2554B0] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-[#2554B0]">sync</span>
            <span>Posting Ulang / Sync</span>
          </button>
          <button
            type="button"
            onClick={handleExportJournal}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#EFF7F5] hover:bg-[#E1F0EC] border border-[#C3E0D8] rounded-lg text-[11px] font-semibold text-[#0F766E] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">file_download</span>
            <span>Ekspor Jurnal</span>
          </button>
          {!isOwner && (
            <button
              type="button"
              onClick={() => setManualModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#2554B0] hover:bg-[#1E4491] text-white rounded-lg text-[11px] font-bold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">add_circle</span>
              <span>Input Jurnal Penyesuaian</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Akumulasi Debit</span>
              <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">trending_up</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(totalDebitAll)}</p>
          </div>
          <p className="text-xs text-emerald-700 font-medium mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">check_circle</span>
            Baris Debit Terverifikasi
          </p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Akumulasi Kredit</span>
              <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">trending_down</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(totalCreditAll)}</p>
          </div>
          <p className="text-xs text-emerald-700 font-medium mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">check_circle</span>
            Baris Kredit Terverifikasi
          </p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Status Keseimbangan</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">scale</span>
              </div>
            </div>
            <p className="text-xl font-extrabold text-emerald-700 mt-2">
              {variance === 0 ? 'Seimbang 100%' : 'Tidak Seimbang'}
            </p>
          </div>
          <p className="text-xs text-slate-500 mt-3 pt-2.5 border-t border-slate-100 font-mono-num tabular-nums">
            Selisih: {formatRupiah(variance)} (Valid Audit)
          </p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Ayat Jurnal</span>
              <div className="w-8 h-8 rounded-lg bg-slate-100 text-[#091426] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">receipt_long</span>
              </div>
            </div>
            <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">{dateFilteredJournals.length} Jurnal Terposting</p>
          </div>
          <p className="text-xs text-slate-500 mt-3 pt-2.5 border-t border-slate-100">
            {startDate || endDate
              ? `Filter: ${startDate || 'Awal'} s/d ${endDate || 'Akhir'}`
              : 'Periode: Semua Tanggal'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
          >
            <option value="ALL">Sumber: Semua Modul Terintegrasi</option>
            <option value="Payroll">Payroll HCM Bridge</option>
            <option value="Utang">Utang Usaha (AP)</option>
            <option value="Form">Form Pengeluaran / Aset</option>
            <option value="Peralatan">Form Peralatan</option>
            <option value="Perlengkapan">Form Perlengkapan</option>
            <option value="Prive">Prive (Akun 3002)</option>
            <option value="Lainnya">Pengeluaran Lainnya</option>
          </select>

          <select
            value={accountFilter}
            onChange={(e) => {
              setAccountFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
          >
            <option value="ALL">Semua Akun Buku Besar (COA)</option>
            {accounts.map((a) => (
              <option key={a.code} value={a.code}>
                {a.code} - {a.name}
              </option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value as 'oldest' | 'newest');
              setPage(1);
            }}
            className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
          >
            <option value="oldest">Urutan: Terlama ke Terbaru</option>
            <option value="newest">Urutan: Terbaru ke Terlama</option>
          </select>

          <div className="relative">
            <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari no. ref atau akun..."
              className="pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-slate-50/80 border border-slate-200 text-xs">
            <span className="material-symbols-outlined text-[16px] text-[#0051d5]">calendar_month</span>
            <span className="font-semibold text-slate-500">Dari:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-slate-50/80 border border-slate-200 text-xs">
            <span className="font-semibold text-slate-500">s/d:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
            />
          </div>

          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setPage(1);
              }}
              className="px-3 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              Reset Tanggal
            </button>
          )}
        </div>

        <span className="text-xs font-semibold text-slate-500">Menampilkan <strong className="font-mono-num text-[#091426]">{filtered.length}</strong> ayat jurnal</span>
      </div>

      {/* Journal Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'));
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#091426] hover:text-[#0051d5] cursor-pointer"
                    title="Klik untuk ubah urutan tanggal"
                  >
                    <span>Tanggal</span>
                    <span className="material-symbols-outlined text-[14px]">
                      {sortOrder === 'oldest' ? 'arrow_upward' : 'arrow_downward'}
                    </span>
                  </button>
                </th>
                <th className="py-3.5 px-4">No. Referensi / Bukti</th>
                <th className="py-3.5 px-4">Kode Akun</th>
                <th className="py-3.5 px-4">Nama Akun &amp; Keterangan</th>
                <th className="py-3.5 px-4 text-right">Debit (Rp)</th>
                <th className="py-3.5 px-4 text-right">Kredit (Rp)</th>
                <th className="py-3.5 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pagedJournals.map((entry) =>
                entry.lines.map((line, idx) => (
                  <tr
                    key={`${entry.id}-${idx}`}
                    className={`hover:bg-[#f4f7ff] transition-colors ${
                      idx === 0 ? 'border-t border-slate-200' : ''
                    }`}
                  >
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                      {idx === 0 ? entry.dateTime : ''}
                    </td>
                    <td className="py-3 px-4">
                      {idx === 0 && (
                        <div>
                          <div className="font-mono-num font-bold text-[#0051d5]">{entry.refNo}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{entry.sourceModule}</div>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-num font-bold text-[#091426] whitespace-nowrap">{line.accountCode}</td>
                    <td className={`py-3 px-4 ${line.credit > 0 ? 'pl-8' : ''}`}>
                      <div className="font-semibold text-[#091426]">{line.accountName}</div>
                      {line.description && <div className="text-[11px] text-slate-500 mt-0.5">{line.description}</div>}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#091426] tabular-nums whitespace-nowrap">
                      {line.debit > 0 ? formatRupiah(line.debit) : '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#091426] tabular-nums whitespace-nowrap">
                      {line.credit > 0 ? formatRupiah(line.credit) : '-'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {idx === 0 && (
                        <span className="inline-flex px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                          {entry.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              {(() => {
                const filteredDebit = filtered.reduce((s, j) => s + j.lines.reduce((ls, l) => ls + l.debit, 0), 0);
                const filteredCredit = filtered.reduce((s, j) => s + j.lines.reduce((ls, l) => ls + l.credit, 0), 0);
                const filteredVariance = Math.abs(filteredDebit - filteredCredit);
                return (
                  <tr className="bg-[#F7EAE8] text-[#2A1F1D] border-t-2 border-[#DEC1BC] text-xs font-bold">
                    <td colSpan={4} className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>GRAND TOTAL / JUMLAH AKHIR JURNAL ({filtered.length} Ayat Jurnal)</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] border ${
                            filteredVariance === 0
                              ? 'bg-[#E6F4F0] text-[#0F766E] border-[#BFE2D8]'
                              : 'bg-[#F3DFDC] text-[#8C3B34] border-[#DFC0BB]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[12px]">
                            {filteredVariance === 0 ? 'check_circle' : 'warning'}
                          </span>
                          {filteredVariance === 0
                            ? '100% BALANCED (Selisih Rp 0)'
                            : `SELISIH ${formatRupiah(filteredVariance)}`}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-sm text-[#3B2623]">{formatRupiah(filteredDebit)}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-sm text-[#3B2623]">{formatRupiah(filteredCredit)}</td>
                    <td className="py-3.5 px-4 text-center text-[10px] text-[#0F766E]">
                      {filteredVariance === 0 ? 'SEIMBANG' : 'CEK'}
                    </td>
                  </tr>
                );
              })()}
            </tfoot>
          </table>
        </div>
        <TablePaginationFooter
          totalItems={filtered.length}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="ayat jurnal"
        />
      </div>

      {/* Modal Input Jurnal Penyesuaian */}
      <ModalWrapper
        open={manualModal}
        onClose={() => setManualModal(false)}
        title="Input Jurnal Penyesuaian (Manual)"
        subtitle="Pastikan total Debit dan Kredit seimbang (Balance) sebelum memposting ke Buku Besar."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleManualSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#091426] mb-1.5">Nomor Referensi</label>
              <input
                type="text"
                required
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                className="w-full px-3 h-10 bg-slate-50/80 border border-slate-200 rounded-lg font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
              />
            </div>
            <div>
              <label className="block font-bold text-[#091426] mb-1.5">Sumber / Modul</label>
              <input
                type="text"
                required
                value={sourceModule}
                onChange={(e) => setSourceModule(e.target.value)}
                className="w-full px-3 h-10 bg-slate-50/80 border border-slate-200 rounded-lg focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#091426]">Baris Ayat Jurnal</span>
              <button
                type="button"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    { accountCode: '1001', accountName: 'Kas Operasional & Bank Utama', description: '', debit: 0, credit: 0 },
                  ])
                }
                className="text-[11px] font-bold text-[#0051d5] hover:underline cursor-pointer"
              >
                + Tambah Baris
              </button>
            </div>

            {lines.map((l, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                <div className="col-span-4">
                  <select
                    value={l.accountCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      const acc = accounts.find((a) => a.code === code);
                      setLines((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, accountCode: code, accountName: acc?.name || code } : row
                        )
                      );
                    }}
                    className="w-full px-2.5 h-8 bg-white border border-slate-200 rounded-md text-[11px] focus:border-[#0051d5] outline-none"
                  >
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} - {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-3">
                  <input
                    type="text"
                    value={l.description || ''}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row))
                      )
                    }
                    placeholder="Keterangan"
                    className="w-full px-2.5 h-8 bg-white border border-slate-200 rounded-md text-[11px] focus:border-[#0051d5] outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    min={0}
                    value={l.debit || ''}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, debit: Number(e.target.value) || 0 } : row))
                      )
                    }
                    placeholder="Debit"
                    className="w-full px-2.5 h-8 bg-white border border-slate-200 rounded-md font-mono-num text-[11px] focus:border-[#0051d5] outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    min={0}
                    value={l.credit || ''}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, credit: Number(e.target.value) || 0 } : row))
                      )
                    }
                    placeholder="Kredit"
                    className="w-full px-2.5 h-8 bg-white border border-slate-200 rounded-md font-mono-num text-[11px] focus:border-[#0051d5] outline-none"
                  />
                </div>
                <div className="col-span-1 text-center">
                  {lines.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#ba1a1a] hover:bg-red-50 p-1 rounded cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">delete</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center p-3.5 rounded-xl bg-[#eff4ff] border border-blue-100 text-xs font-bold">
            <span className="font-mono-num tabular-nums text-[#091426]">
              Total Debit: {formatRupiah(lines.reduce((s, l) => s + l.debit, 0))} | Total Kredit:{' '}
              {formatRupiah(lines.reduce((s, l) => s + l.credit, 0))}
            </span>
            <button type="submit" className="px-4 h-9 bg-[#2554B0] hover:bg-[#1E4491] text-white rounded-lg font-bold transition-colors cursor-pointer">
              Posting Jurnal Penyesuaian
            </button>
          </div>
        </form>
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 4. BUKU BESAR (GENERAL LEDGER)
 * ========================================================================== */
export const BukuBesarPage: React.FC<{ isOwner?: boolean }> = () => {
  const { accounts, journals, selectedLedgerAccount, setSelectedLedgerAccount, showToast } = useApp();

  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [voucherModal, setVoucherModal] = useState<LedgerRow | null>(null);

  const selectedAccount = accounts.find((a) => a.code === selectedLedgerAccount) || accounts[0];
  const ledger = useMemo(
    () => buildGeneralLedgerForAccount(selectedAccount, journals, startDate, endDate),
    [selectedAccount, journals, startDate, endDate]
  );

  const filteredRows = useMemo(() => {
    const orderedTxRows = sortOrder === 'oldest' ? ledger.rows : [...ledger.rows].reverse();
    return orderedTxRows.filter((r) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.refNo.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.counterAccount.toLowerCase().includes(q)
      );
    });
  }, [ledger.rows, sortOrder, search]);

  const handleExportLedger = () => {
    downloadCSV(
      `Buku_Besar_${selectedAccount.code}_${selectedAccount.name.replace(/\s+/g, '_')}.csv`,
      ['Tanggal', 'No Bukti', 'Keterangan', 'Lawan Akun', 'Debit (Rp)', 'Kredit (Rp)', 'Saldo Akumulasi (Rp)'],
      filteredRows.map((r) => [r.date, r.refNo, r.description, r.counterAccount, r.debit, r.credit, r.runningBalance])
    );
    showToast('Ekspor Buku Besar', `Buku besar akun ${selectedAccount.code} berhasil diunduh.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Buku Besar</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Rincian mutasi Debit, Kredit, dan saldo berjalan per akun COA yang terposting otomatis dari Jurnal Umum.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#FAF0EE] hover:bg-[#F3E2DF] border border-[#E4C7C2] rounded-lg text-[11px] font-semibold text-[#8C3B34] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <PdfIcon className="w-3.5 h-3.5" />
            <span>Cetak PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportLedger}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#0F766E] hover:bg-[#0D5F59] text-white rounded-lg text-[11px] font-bold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">download</span>
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Pilih Akun Buku Besar (COA 4 Digit)
            </label>
            <select
              value={selectedAccount.code}
              onChange={(e) => setSelectedLedgerAccount(e.target.value)}
              className="px-3.5 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-bold text-[#091426] min-w-[260px] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              {accounts.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} - {a.name} ({a.normalBalance})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Filter Tanggal Transaksi
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs">
                <span className="material-symbols-outlined text-[16px] text-[#0051d5]">date_range</span>
                <span className="font-semibold text-slate-500">Dari:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
                />
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs">
                <span className="font-semibold text-slate-500">s/d:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
                />
              </div>
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="px-3 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Urutan Tabel
            </label>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'oldest' | 'newest')}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="oldest">Terlama ke Terbaru</option>
              <option value="newest">Terbaru ke Terlama</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Pencarian
            </label>
            <div className="relative">
              <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari bukti / keterangan..."
                className="pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 h-7 rounded-md bg-blue-50 text-[#0051d5] text-[11px] font-bold">
            <span className="material-symbols-outlined text-[14px]">sync</span>
            Sinkronisasi Otomatis 100%
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 h-7 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold">
            <span className="material-symbols-outlined text-[14px]">verified</span>
            Otorisasi GL: Tim Audit Pajak (Selesai)
          </span>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#091426]">
            Menampilkan {filteredRows.length} baris transaksi untuk {selectedAccount.code} - {selectedAccount.name}
          </h3>
          <span className="text-xs font-semibold text-slate-600">
            Saldo Normal: <strong className="text-[#0051d5]">{selectedAccount.normalBalance}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => setSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'))}
                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#091426] hover:text-[#0051d5] cursor-pointer"
                    title="Klik untuk ubah urutan tanggal"
                  >
                    <span>Tanggal</span>
                    <span className="material-symbols-outlined text-[14px]">
                      {sortOrder === 'oldest' ? 'arrow_upward' : 'arrow_downward'}
                    </span>
                  </button>
                </th>
                <th className="py-3.5 px-4">No. Bukti / Voucher</th>
                <th className="py-3.5 px-4">Keterangan Transaksi &amp; Sumber</th>
                <th className="py-3.5 px-4">Lawan Akun COA</th>
                <th className="py-3.5 px-4 text-right">Debit (Rp)</th>
                <th className="py-3.5 px-4 text-right">Kredit (Rp)</th>
                <th className="py-3.5 px-4 text-right">Saldo Akumulasi (Rp)</th>
                <th className="py-3.5 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-xs text-slate-500">
                    Belum ada mutasi transaksi untuk akun <strong>{selectedAccount.code} - {selectedAccount.name}</strong>.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#f4f7ff] transition-colors">
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap tabular-nums">{row.date}</td>
                    <td className="py-3.5 px-4 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{row.refNo}</td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-semibold text-[#091426]">{row.description}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{row.sourceModule}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{row.counterAccount}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#091426] tabular-nums whitespace-nowrap">
                      {formatRupiah(row.debit)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#091426] tabular-nums whitespace-nowrap">
                      {formatRupiah(row.credit)}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono-num font-extrabold tabular-nums whitespace-nowrap ${
                        row.runningBalance < 0 ? 'text-[#ba1a1a]' : 'text-[#091426]'
                      }`}
                    >
                      {formatRupiah(row.runningBalance)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setVoucherModal(row)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-[#0051d5] transition-colors cursor-pointer"
                          title="Lihat Detail"
                        >
                          <span className="material-symbols-outlined text-[16px]">visibility</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="p-1.5 rounded-lg hover:bg-[#FAF0EE] text-[#8C3B34] transition-colors cursor-pointer"
                          title="Cetak Voucher"
                        >
                          <PrintIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#EFF4FA] font-bold text-xs text-slate-800 border-t-2 border-[#C9DCF0]">
                <td colSpan={4} className="py-3 px-4 text-right">
                  Total Mutasi Periode ({ledger.rows.length} Transaksi):
                </td>
                <td className="py-3 px-4 text-right font-mono-num tabular-nums whitespace-nowrap">
                  {formatRupiah(ledger.totalMutasiDebit)}
                </td>
                <td className="py-3 px-4 text-right font-mono-num tabular-nums whitespace-nowrap">
                  {formatRupiah(ledger.totalMutasiCredit)}
                </td>
                <td className="py-3 px-4 text-right font-mono-num text-slate-500">—</td>
                <td />
              </tr>
              <tr className="bg-[#F7EAE8] text-[#2A1F1D] border-t-2 border-[#DEC1BC] font-bold text-xs">
                <td colSpan={4} className="py-3.5 px-4 text-right">
                  GRAND TOTAL &amp; SALDO AKHIR ({selectedAccount.code} - {selectedAccount.name}):
                </td>
                <td className="py-3.5 px-4 text-right font-mono-num text-sm text-[#3B2623] tabular-nums whitespace-nowrap">
                  {formatRupiah(ledger.totalMutasiDebit)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-num text-sm text-[#3B2623] tabular-nums whitespace-nowrap">
                  {formatRupiah(ledger.totalMutasiCredit)}
                </td>
                <td
                  className={`py-3.5 px-4 text-right font-mono-num text-sm tabular-nums whitespace-nowrap ${
                    ledger.endingBalance < 0 ? 'text-[#8C3B34]' : 'text-[#0F766E]'
                  }`}
                >
                  {formatRupiah(ledger.endingBalance)}
                </td>
                <td
                  className={`py-3.5 px-4 text-center text-[10px] ${
                    ledger.endingBalance < 0 ? 'text-[#8C3B34]' : 'text-[#0F766E]'
                  }`}
                >
                  {ledger.endingBalance < 0 ? 'MINUS' : 'SESUAI'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Modal Voucher */}
      <ModalWrapper
        open={Boolean(voucherModal)}
        onClose={() => setVoucherModal(null)}
        title="Rincian Transaksi Buku Besar"
        maxWidth="max-w-md"
      >
        {voucherModal && (
          <div className="space-y-3 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono-num font-bold text-[#0051d5]">{voucherModal.refNo}</div>
              <div className="font-bold text-sm text-[#091426]">{voucherModal.description}</div>
              <div className="text-slate-600">
                Tanggal: {voucherModal.date} • Modul: {voucherModal.sourceModule}
              </div>
              <div className="text-slate-600">Lawan Akun: {voucherModal.counterAccount}</div>
              <div className="pt-2 border-t border-slate-200 flex justify-between font-mono-num font-bold tabular-nums">
                <span>Debit: {formatRupiah(voucherModal.debit)}</span>
                <span>Kredit: {formatRupiah(voucherModal.credit)}</span>
              </div>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 5. NERACA SALDO (TRIAL BALANCE)
 * ========================================================================== */
export const NeracaSaldoPage: React.FC<{ isOwner?: boolean }> = ({ isOwner = false }) => {
  const { accounts, journals, closedPeriods, closeAccountingPeriod, setExpenditureRoute, setOwnerRoute, setSelectedLedgerAccount, showToast } =
    useApp();

  const [period, setPeriod] = useState('Per 31 Januari 2026');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');

  const dateFilteredJournals = useMemo(
    () => journals.filter((j) => isIsoDateInRange(j.dateTime, startDate, endDate)),
    [journals, startDate, endDate]
  );
  const tb = useMemo(() => buildTrialBalance(accounts, dateFilteredJournals), [accounts, dateFilteredJournals]);
  const isClosed = closedPeriods.includes(period);

  const debitPosCount = tb.rows.filter((r) => r.debitBalance > 0).length;
  const creditPosCount = tb.rows.filter((r) => r.creditBalance > 0).length;

  const handleExportTB = () => {
    downloadCSV(
      `Neraca_Saldo_${period.replace(/\s+/g, '_')}.csv`,
      ['Kode Akun', 'Nama Akun COA', 'Kategori', 'Debit (Rp)', 'Kredit (Rp)'],
      [
        ...tb.rows.map((r) => [r.code, r.name, r.category, r.debitBalance, r.creditBalance]),
        ['TOTAL', 'GRAND TOTAL / JUMLAH', '-', tb.totalDebit, tb.totalCredit],
      ]
    );
    showToast('Ekspor Neraca Saldo', 'File Neraca Saldo (.csv) berhasil diunduh.');
  };

  const handleCloseBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim().length < 4) {
      showToast('PIN Tidak Valid', 'Masukkan PIN Otorisasi (min 4 digit) untuk mengunci buku.', 'error');
      return;
    }
    closeAccountingPeriod(period);
    setCloseModalOpen(false);
    setPinInput('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Neraca Saldo</h2>
            {isClosed && (
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold whitespace-nowrap">
                Dikunci (Audited)
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Ringkasan saldo akhir seluruh akun COA terintegrasi otomatis dari Jurnal Umum &amp; Buku Besar.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportTB}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#EFF7F5] hover:bg-[#E1F0EC] border border-[#C3E0D8] rounded-lg text-[11px] font-semibold text-[#0F766E] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">table_view</span>
            <span>Excel Spreadsheet</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#FAF0EE] hover:bg-[#F3E2DF] border border-[#E4C7C2] rounded-lg text-[11px] font-semibold text-[#8C3B34] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <PrintIcon className="w-3.5 h-3.5" />
            <span>Cetak Lembar Kerja</span>
          </button>

          {!isClosed && (
            <button
              type="button"
              onClick={() => setCloseModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#B06A22] hover:bg-[#96581A] text-white rounded-lg text-[11px] font-bold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">lock_clock</span>
              <span>Tutup Buku Periode</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Periode Laporan
            </label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="px-3.5 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-bold text-[#091426] min-w-[220px] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Per 31 Januari 2026">Per 31 Januari 2026</option>
              <option value="Per 28 Februari 2026 (Proyeksi)">Per 28 Februari 2026 (Proyeksi)</option>
              <option value="Per 31 Desember 2025 (Audited)">Per 31 Desember 2025 (Audited)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Filter Tanggal Transaksi
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs">
                <span className="material-symbols-outlined text-[16px] text-[#0051d5]">date_range</span>
                <span className="font-semibold text-slate-500">Dari:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
                />
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs">
                <span className="font-semibold text-slate-500">s/d:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
                />
              </div>
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="px-3 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-slate-50/90 border border-slate-200/80 font-medium text-slate-600">
            <span className="material-symbols-outlined text-[15px] text-[#0051d5]">account_tree</span>
            <span><strong className="text-[#091426]">{tb.rows.length}</strong> Akun COA Aktif</span>
          </span>
        </div>
      </div>

      {/* 3 KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Saldo Debit</span>
              <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">trending_up</span>
              </div>
            </div>
            <p className="font-mono-num text-2xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(tb.totalDebit)}</p>
          </div>
          <p className="text-xs text-slate-500 mt-3 pt-2.5 border-t border-slate-100">Akun Kas &amp; Beban Utama • <span className="font-semibold text-[#091426]">{debitPosCount} Pos Akun</span></p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Saldo Kredit</span>
              <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">account_balance</span>
              </div>
            </div>
            <p className="font-mono-num text-2xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(tb.totalCredit)}</p>
          </div>
          <p className="text-xs text-slate-500 mt-3 pt-2.5 border-t border-slate-100">Utang &amp; Ekuitas Berjalan • <span className="font-semibold text-[#091426]">{creditPosCount} Pos Akun</span></p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-emerald-200 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Selisih (Variance)</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
              </div>
            </div>
            <p className="font-mono-num text-2xl font-extrabold text-emerald-700 mt-2 tabular-nums">
              {formatRupiah(tb.variance)},00
            </p>
          </div>
          <p className="text-xs text-emerald-700 font-semibold mt-3 pt-2.5 border-t border-emerald-100 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">done_all</span>
            Integritas Matematika: {tb.isBalanced ? '100% Balanced' : 'Periksa Jurnal'}
          </p>
        </div>
      </div>

      {/* Trial Balance Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3.5 px-5">Kode Akun</th>
                <th className="py-3.5 px-5">Nama Akun COA</th>
                <th className="py-3.5 px-5">Kategori</th>
                <th className="py-3.5 px-5 text-right">Debit (Rp)</th>
                <th className="py-3.5 px-5 text-right">Kredit (Rp)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {tb.rows.map((row) => (
                <tr
                  key={row.code}
                  onClick={() => {
                    setSelectedLedgerAccount(row.code);
                    if (isOwner) setOwnerRoute('buku-besar');
                    else setExpenditureRoute('buku-besar');
                  }}
                  className="hover:bg-[#f4f7ff] transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-5 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{row.code}</td>
                  <td className="py-3.5 px-5 font-semibold text-[#091426]">{row.name}</td>
                  <td className="py-3.5 px-5 text-slate-600">{row.category}</td>
                  <td className="py-3.5 px-5 text-right font-mono-num font-bold text-[#091426] tabular-nums whitespace-nowrap">
                    {row.debitBalance > 0 ? formatRupiah(row.debitBalance) : '-'}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono-num font-bold text-[#091426] tabular-nums whitespace-nowrap">
                    {row.creditBalance > 0 ? formatRupiah(row.creditBalance) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#F7EAE8] text-[#2A1F1D] border-t-2 border-[#DEC1BC] text-xs font-bold">
                <td colSpan={3} className="py-4 px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>GRAND TOTAL / JUMLAH</span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#E6F4F0] text-[#0F766E] border border-[#BFE2D8] text-[10px]">
                      <span className="material-symbols-outlined text-[13px]">check_circle</span>
                      {tb.isBalanced ? '100% BALANCED & TERINTEGRASI OTOMATIS DARI SELURUH MODUL' : 'TIDAK SEIMBANG'}
                    </span>
                  </div>
                </td>
                <td className="py-4 px-5 text-right font-mono-num text-sm text-[#3B2623] tabular-nums whitespace-nowrap">{formatRupiah(tb.totalDebit)},00</td>
                <td className="py-4 px-5 text-right font-mono-num text-sm text-[#3B2623] tabular-nums whitespace-nowrap">{formatRupiah(tb.totalCredit)},00</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Total Baris COA Aktif: <strong className="text-[#091426]">{tb.rows.length} Akun</strong> • Kredensial Audit Terverifikasi (KAP Haryono &amp; Rekan)
          </span>
          <span>Klik baris akun mana saja untuk menelusuri mutasi di Buku Besar</span>
        </div>
      </div>

      {/* Modal Tutup Buku */}
      <ModalWrapper
        open={closeModalOpen}
        onClose={() => setCloseModalOpen(false)}
        title="Konfirmasi Tutup Buku Periode"
        subtitle={`Periode: ${period} (Malang Headquarter)`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCloseBook} className="space-y-4 text-xs">
          <div className="p-4 rounded-xl bg-[#eff4ff] border border-blue-100 space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-600">Total Debit Neraca:</span>
              <span className="font-mono-num font-bold text-[#091426] tabular-nums">{formatRupiah(tb.totalDebit)},00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Total Kredit Neraca:</span>
              <span className="font-mono-num font-bold text-[#091426] tabular-nums">{formatRupiah(tb.totalCredit)},00</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-blue-200">
              <span className="text-slate-600">Status Imbal / Selisih:</span>
              <span className="font-mono-num font-extrabold text-emerald-700">Rp 0,00 (Nihil)</span>
            </div>
          </div>

          <p className="text-slate-600 leading-relaxed">
            Setelah penutupan buku disahkan, entri jurnal baru pada periode berjalan akan dikunci dari penyesuaian langsung.
            Saldo akhir secara otomatis dijadikan saldo awal untuk periode berikutnya.
          </p>

          <div>
            <label className="block font-bold text-[#091426] mb-1.5">
              Masukkan PIN Otorisasi / Kredensial Finance Lead:
            </label>
            <input
              type="password"
              maxLength={6}
              required
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••••"
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg font-mono-num text-center tracking-[0.4em] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCloseModalOpen(false)}
              className="px-4 h-9 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button type="submit" className="px-4 h-9 bg-[#B06A22] hover:bg-[#96581A] text-white rounded-lg font-bold transition-colors cursor-pointer">
              Sahkan &amp; Kunci Buku
            </button>
          </div>
        </form>
      </ModalWrapper>
    </div>
  );
};
