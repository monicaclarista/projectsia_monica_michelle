import React, { useEffect, useState } from 'react';
import { getNextPeriodLabel, parsePeriodMeta, useApp } from '../context/AppContext';
import { PayrollItem, TerRule } from '../types';
import { calculatePayrollDerived, calculatePph21Ter } from '../utils/accounting';
import { downloadCSV, formatNumericId, formatRupiah } from '../utils/format';
import { ModalWrapper, PayIcon, PdfIcon, PrintIcon } from '../components/CommonUI';

/* ============================================================================
   1. PEMBAYARAN GAJI KARYAWAN (pembayaran_gaji & pembayaran_gaji_owner)
============================================================================ */
export const PembayaranGajiPage: React.FC<{ isOwner?: boolean }> = ({ isOwner = false }) => {
  const {
    payrollItems,
    cashAccounts,
    positions,
    ownerApprovals,
    authorizedPayrollPeriods,
    activePayrollPeriod,
    availablePayrollPeriods,
    selectOrGeneratePayrollPeriod,
    updatePayrollItem,
    sendPayrollToExpenditure,
    submitPayrollForOwnerApproval,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [jabatanFilter, setJabatanFilter] = useState('Semua');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sourceCashId, setSourceCashId] = useState<'mandiri' | 'bca'>('mandiri');

  const [editItem, setEditItem] = useState<PayrollItem | null>(null);
  const [slipItem, setSlipItem] = useState<PayrollItem | null>(null);

  useEffect(() => {
    setSelectedIds([]);
  }, [activePayrollPeriod]);

  const periodItems = payrollItems.filter((p) => (p.period || 'Oktober 2026') === activePayrollPeriod);

  const latestPeriod = availablePayrollPeriods[availablePayrollPeriods.length - 1] || 'Oktober 2026';
  const latestPeriodItems = payrollItems.filter((p) => (p.period || 'Oktober 2026') === latestPeriod);
  const latestNotPaidByAdminCount = latestPeriodItems.filter(
    (p) => p.statusPayroll !== 'Selesai' || p.statusExpenditure !== 'Lunas Ditransfer'
  ).length;
  const canUnlockNextMonth = latestPeriodItems.length > 0 && latestNotPaidByAdminCount === 0;
  const nextPeriod = getNextPeriodLabel(latestPeriod);

  const filtered = periodItems.filter((p) => {
    const q = search.toLowerCase();
    const matchQ = !q || p.employeeName.toLowerCase().includes(q) || p.nik.includes(q) || p.rekening.includes(q);
    const matchJab = jabatanFilter === 'Semua' || p.jabatan === jabatanFilter;
    return matchQ && matchJab;
  });

  const paidItems = periodItems.filter((p) => p.statusPayroll === 'Selesai' && p.statusExpenditure === 'Lunas Ditransfer');
  const isAllPaidByAdmin = periodItems.length > 0 && paidItems.length === periodItems.length;

  const activePeriodMeta = parsePeriodMeta(activePayrollPeriod);
  const expectedBatchTag = `#PAY-${activePeriodMeta.year}-${activePeriodMeta.mm}-B1`;
  const matchingApproval = ownerApprovals.find(
    (r) => r.actionType === 'payroll' && (r.batchTag === expectedBatchTag || r.title.includes(activePayrollPeriod))
  );
  const isPeriodApproved =
    authorizedPayrollPeriods.includes(activePayrollPeriod) ||
    matchingApproval?.status === 'Disetujui Owner' ||
    isAllPaidByAdmin;
  const isPeriodWaiting = !isPeriodApproved && matchingApproval?.status === 'Menunggu Approval';
  const isPeriodRejected = !isPeriodApproved && !isPeriodWaiting && matchingApproval?.status === 'Ditolak (Revisi RAB)';

  const sentWaitingAdminItems = isPeriodApproved
    ? periodItems.filter(
        (p) =>
          p.statusPayroll !== 'Selesai' &&
          (p.statusPayroll === 'Dikirim ke Expenditure' || p.statusExpenditure === 'Menunggu Admin')
      )
    : [];
  const pendingItems = periodItems.filter(
    (p) =>
      p.statusPayroll !== 'Selesai' &&
      (!isPeriodApproved || (p.statusPayroll === 'Menunggu' && p.statusExpenditure !== 'Menunggu Admin'))
  );
  const isAllSentWaitingAdmin =
    isPeriodApproved && !isAllPaidByAdmin && pendingItems.length === 0 && sentWaitingAdminItems.length > 0;

  const totals = periodItems.reduce(
    (acc, item) => {
      const d = calculatePayrollDerived(item);
      acc.gajiPokok += d.gajiPokokEfektif;
      acc.tunjMakan += item.tunjMakan;
      acc.lembur += item.lembur;
      acc.bonus += item.bonus;
      acc.denda += item.dendaTelat;
      acc.bpjs += item.bpjs;
      acc.pph21 += d.pph21;
      acc.thp += d.totalThp;
      return acc;
    },
    { gajiPokok: 0, tunjMakan: 0, lembur: 0, bonus: 0, denda: 0, bpjs: 0, pph21: 0, thp: 0 }
  );

  const sourceAccount = cashAccounts.find((c) => c.id === sourceCashId) || cashAccounts[2];
  const nonMandiriCount = periodItems.filter((p) => p.bank !== 'Mandiri').length;
  const clearingFee = nonMandiriCount * 2500;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handlePaySingle = (item: PayrollItem) => {
    if (isOwner) {
      showToast(
        'Eksekusi oleh HR & Admin Expenditure',
        'Pengiriman data gaji dilakukan oleh HR Manager dan pencairan transfer dilakukan oleh Admin Expenditure.',
        'info'
      );
      return;
    }
    if (!isPeriodApproved) {
      showToast(
        isPeriodWaiting ? 'Menunggu ACC Owner' : 'Belum Di-ACC Owner',
        isPeriodWaiting
          ? `Pengajuan gaji periode ${activePayrollPeriod} masih menunggu persetujuan Owner. Data belum bisa dikirim ke Admin Expenditure.`
          : `Ajukan approval ke Owner dan tunggu ACC Owner terlebih dahulu sebelum mengirim gaji ke Admin Expenditure.`,
        'warning'
      );
      return;
    }
    sendPayrollToExpenditure([item.id]);
  };

  const handlePayBatch = () => {
    if (isOwner) {
      showToast(
        'Eksekusi oleh HR & Admin Expenditure',
        'Pengiriman data gaji dilakukan oleh HR Manager dan pembayaran akhir dilakukan oleh Admin Expenditure.',
        'info'
      );
      return;
    }
    if (!isPeriodApproved) {
      showToast(
        isPeriodWaiting ? 'Menunggu ACC Owner' : 'Belum Di-ACC Owner',
        isPeriodWaiting
          ? `Pengajuan gaji periode ${activePayrollPeriod} masih menunggu ACC Owner di Pusat Approval. Pengiriman ke Admin Expenditure masih terkunci.`
          : `Silakan klik "Ajukan Approval ke Owner" dan tunggu ACC Owner sebelum mengirim data gaji ke Admin Expenditure.`,
        'warning'
      );
      return;
    }

    const targetIds =
      selectedIds.length > 0 ? selectedIds : pendingItems.map((p) => p.id);
    if (targetIds.length === 0) {
      if (sentWaitingAdminItems.length > 0) {
        showToast(
          'Menunggu Pembayaran Admin',
          `Sebanyak ${sentWaitingAdminItems.length} karyawan sudah dikirim ke Admin Expenditure dan sedang menunggu proses transfer admin.`,
          'info'
        );
      } else {
        showToast('Batch Sudah Lunas', 'Seluruh karyawan pada periode ini sudah dibayarkan.', 'info');
      }
      return;
    }
    sendPayrollToExpenditure(targetIds);
    setSelectedIds([]);
  };

  const handleExportCsvMcm = () => {
    downloadCSV(
      `mcm_payroll_${activePayrollPeriod.replace(/\s+/g, '_').toLowerCase()}.csv`,
      ['NIK', 'Nama Karyawan', 'Jabatan', 'Bank', 'No. Rekening', 'Gaji Pokok', 'Tunj. Makan', 'Lembur', 'Bonus', 'Denda', 'BPJS', 'PPh 21', 'Total THP', 'Status'],
      filtered.map((p) => {
        const d = calculatePayrollDerived(p);
        return [p.nik, p.employeeName, p.jabatan, p.bank, p.rekening, d.gajiPokokEfektif, p.tunjMakan, p.lembur, p.bonus, -p.dendaTelat, -p.bpjs, -d.pph21, d.totalThp, p.statusPayroll];
      })
    );
    showToast('Ekspor CSV (MCM) Berhasil', `File transfer massal ${activePayrollPeriod} Mandiri Cash Management berhasil diunduh.`);
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <h1 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            Pembayaran Gaji Karyawan
          </h1>
          {isPeriodApproved ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
              <span className="material-symbols-outlined text-[14px]">verified</span>
              Disetujui Owner
            </span>
          ) : isPeriodWaiting ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
              <span className="material-symbols-outlined text-[14px]">schedule</span>
              Menunggu Approval Owner
            </span>
          ) : isPeriodRejected ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
              <span className="material-symbols-outlined text-[14px]">cancel</span>
              Perlu Revisi Owner
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
              <span className="material-symbols-outlined text-[14px]">pending_actions</span>
              Belum Diajukan Approval
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap xl:flex-nowrap shrink-0">
          {!isOwner && canUnlockNextMonth && (
            <button
              type="button"
              onClick={() => selectOrGeneratePayrollPeriod(nextPeriod)}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">calendar_month</span>
              <span>Next Bulan: {nextPeriod}</span>
              <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#FAF0EE] hover:bg-[#F3E2DF] text-[#8C3B34] text-[11px] font-semibold border border-[#E4C7C2] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <PrintIcon className="w-3.5 h-3.5" />
            <span>Cetak Semua Slip (PDF)</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsvMcm}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-[#EFF7F5] hover:bg-[#E1F0EC] text-[#0F766E] text-[11px] font-semibold border border-[#C3E0D8] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-[#0F766E]">download</span>
            <span>Unduh CSV (MCM)</span>
          </button>
          {!isOwner && (
            <button
              type="button"
              onClick={handlePayBatch}
              disabled={!isPeriodApproved || (pendingItems.length === 0 && selectedIds.length === 0)}
              title={
                !isPeriodApproved && !isAllPaidByAdmin
                  ? 'Terkunci: Penggajian harus di-ACC Owner terlebih dahulu sebelum dikirim ke Admin Expenditure'
                  : 'Kirim data gaji ke antrean Admin Expenditure'
              }
              className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                !isPeriodApproved && !isAllPaidByAdmin
                  ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                  : 'bg-[#0F766E] hover:bg-[#0D5F59] disabled:opacity-60 text-white shadow-sm cursor-pointer disabled:cursor-default'
              }`}
            >
              {!isPeriodApproved && !isAllPaidByAdmin ? (
                <span className="material-symbols-outlined text-[15px]">lock</span>
              ) : (
                <PayIcon className="w-3.5 h-3.5" />
              )}
              <span>
                {!isPeriodApproved && !isAllPaidByAdmin
                  ? 'Kirim ke Admin (Belum ACC Owner)'
                  : selectedIds.length > 0
                    ? `Kirim Terpilih ke Admin (${selectedIds.length})`
                    : pendingItems.length > 0
                      ? `Kirim Semua ke Admin (${pendingItems.length})`
                      : sentWaitingAdminItems.length > 0
                        ? `Menunggu Admin (${sentWaitingAdminItems.length})`
                        : `Sudah Dibayar Admin (${paidItems.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Owner Approval Gate Banner */}
      {!isOwner && periodItems.length > 0 && !isAllPaidByAdmin && !isPeriodApproved && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isPeriodWaiting
              ? 'bg-amber-50 border-amber-200'
              : isPeriodRejected
                ? 'bg-red-50 border-red-200'
                : 'bg-[#EFF4FA] border-[#C9DCF0]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <span
              className={`material-symbols-outlined text-[22px] mt-0.5 shrink-0 ${
                isPeriodWaiting
                  ? 'text-amber-700'
                  : isPeriodRejected
                    ? 'text-[#ba1a1a]'
                    : 'text-[#2554B0]'
              }`}
            >
              {isPeriodWaiting ? 'hourglass_top' : isPeriodRejected ? 'error' : 'info'}
            </span>
            <div>
              <div
                className={`text-xs font-bold ${
                  isPeriodWaiting
                    ? 'text-amber-900'
                    : isPeriodRejected
                      ? 'text-red-900'
                      : 'text-[#091426]'
                }`}
              >
                {isPeriodWaiting
                  ? `Menunggu Persetujuan (ACC) Owner • ${activePayrollPeriod}`
                  : isPeriodRejected
                    ? `Pengajuan Gaji ${activePayrollPeriod} Ditolak Owner (Perlu Revisi)`
                    : `Tahap 1: Pengajuan Approval ke Owner Diperlukan (${activePayrollPeriod})`}
              </div>
              <p
                className={`text-xs mt-0.5 leading-relaxed ${
                  isPeriodWaiting
                    ? 'text-amber-800'
                    : isPeriodRejected
                      ? 'text-red-800'
                      : 'text-slate-600'
                }`}
              >
                {isPeriodWaiting
                  ? `Pengajuan ${matchingApproval?.id || ''} senilai ${matchingApproval?.amountDisplay || formatRupiah(totals.thp)} telah masuk ke Pusat Approval Owner. Pengiriman gaji ke Admin Expenditure masih dikunci dan otomatis terbuka setelah Owner menekan Setujui.`
                  : isPeriodRejected
                    ? `${matchingApproval?.rejectionNote ? `Catatan Owner: "${matchingApproval.rejectionNote}". ` : ''}Silakan perbaiki rincian gaji bila perlu, lalu ajukan ulang approval ke Owner sebelum mengirim ke Admin Expenditure.`
                    : `Sesuai alur otorisasi, daftar gaji (${pendingItems.length} karyawan • Total THP ${formatRupiah(totals.thp)}) wajib diajukan & di-ACC oleh Owner terlebih dahulu sebelum dapat dikirim ke Admin Expenditure.`}
              </p>
            </div>
          </div>
          {!isPeriodWaiting && (
            <button
              type="button"
              onClick={submitPayrollForOwnerApproval}
              className={`inline-flex items-center gap-1.5 px-4 h-9 rounded-lg text-white text-xs font-semibold shadow-sm shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                isPeriodRejected
                  ? 'bg-[#C8771E] hover:bg-[#B06515]'
                  : 'bg-[#2554B0] hover:bg-[#1E4491]'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">
                {isPeriodRejected ? 'refresh' : 'send'}
              </span>
              <span>{isPeriodRejected ? 'Ajukan Ulang Approval ke Owner' : 'Ajukan Approval ke Owner'}</span>
            </button>
          )}
        </div>
      )}

      {/* Approved & Ready to Send to Admin Banner */}
      {!isOwner && isPeriodApproved && pendingItems.length > 0 && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-emerald-700 text-[22px] mt-0.5 shrink-0">verified</span>
            <div>
              <div className="text-xs font-bold text-emerald-900">
                Sudah Di-ACC Owner • Pengiriman ke Admin Expenditure Terbuka ({activePayrollPeriod})
              </div>
              <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                Owner telah menyetujui penggajian periode {activePayrollPeriod}. Anda dapat mengirim {pendingItems.length} data gaji karyawan ke antrean pembayaran Admin Expenditure.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePayBatch}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#0F766E] hover:bg-[#0D5F59] text-white text-xs font-semibold shadow-sm shrink-0 transition-colors cursor-pointer whitespace-nowrap"
          >
            <PayIcon className="w-3.5 h-3.5" />
            <span>Kirim Semua ke Admin ({pendingItems.length})</span>
          </button>
        </div>
      )}

      {/* Waiting Admin Expenditure Banner */}
      {!canUnlockNextMonth && isPeriodApproved && pendingItems.length === 0 && sentWaitingAdminItems.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
          <span className="material-symbols-outlined text-amber-700 text-[22px] mt-0.5">hourglass_top</span>
          <div>
            <div className="text-xs font-bold text-amber-900">
              Data Gaji {activePayrollPeriod} Terkirim • Menunggu Pembayaran Admin Expenditure
            </div>
            <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
              Sebanyak {sentWaitingAdminItems.length} data gaji karyawan telah masuk ke antrean Admin Expenditure. Opsi <strong>Next Bulan ({nextPeriod})</strong> akan terbuka setelah Admin Expenditure menyelesaikan pembayaran 100%.
            </p>
          </div>
        </div>
      )}

      {/* Next-Month Unlocked Banner */}
      {canUnlockNextMonth && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-emerald-700 text-[22px] mt-0.5">event_available</span>
            <div>
              <div className="text-xs font-bold text-emerald-900">
                Penggajian Periode {latestPeriod} Sudah Selesai Dibayar 100% oleh Admin
              </div>
              <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                Seluruh karyawan telah lunas ditransfer pada periode {latestPeriod}. Anda dapat membuka periode berikutnya ({nextPeriod}) lengkap dengan data presensi &amp; kalkulasi gaji bulan tersebut.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => selectOrGeneratePayrollPeriod(nextPeriod)}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm shrink-0 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Lanjut ke {nextPeriod}</span>
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </button>
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Dana Siap Transfer (Net THP)</span>
            <span className="material-symbols-outlined text-[#0051d5] text-[20px]">payments</span>
          </div>
          <div className="font-mono-num text-xl font-extrabold text-[#091426] tabular-nums">{formatRupiah(totals.thp)}</div>
          <div className="text-xs text-emerald-700 font-medium flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">sync_alt</span>
            <span>{periodItems.length} Karyawan Terverifikasi ({activePayrollPeriod})</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sumber Rekening Operasional</span>
            <span className="material-symbols-outlined text-[#091426] text-[20px]">account_balance</span>
          </div>
          <select
            value={sourceCashId}
            onChange={(e) => setSourceCashId(e.target.value as 'mandiri' | 'bca')}
            className="w-full font-semibold text-xs text-[#091426] bg-slate-50/80 border border-slate-200 rounded-lg px-2.5 h-9 focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
          >
            <option value="mandiri">Bank Mandiri Giro (144-00-8877)</option>
            <option value="bca">Bank BCA Operasional (829-100-8899)</option>
          </select>
          <div className="text-xs text-slate-500">
            Saldo Kas: <strong className="font-mono-num text-emerald-700 tabular-nums">{formatRupiah(sourceAccount.balance)}</strong> Likuid
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Biaya Transaksi &amp; Kliring</span>
            <span className="material-symbols-outlined text-slate-400 text-[20px]">receipt</span>
          </div>
          <div className="font-mono-num text-xl font-extrabold text-[#091426] tabular-nums">{formatRupiah(clearingFee)}</div>
          <div className="text-xs text-slate-500">
            {periodItems.length - nonMandiriCount} Mandiri (Gratis), {nonMandiriCount} BI-FAST (Rp 2.500)
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Status Workflow Persetujuan</span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap ${
                isAllPaidByAdmin
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : isAllSentWaitingAdmin
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : isPeriodApproved
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : isPeriodWaiting
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : isPeriodRejected
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {isAllPaidByAdmin
                ? '3/3 LUNAS ADMIN'
                : isAllSentWaitingAdmin
                ? 'MENUNGGU ADMIN'
                : isPeriodApproved
                ? '3/3 APPROVED'
                : isPeriodWaiting
                ? '2/3 APPROVAL'
                : isPeriodRejected
                ? 'REVISI'
                : '1/3 DRAFT'}
            </span>
          </div>
          <div className="text-xs space-y-1 text-slate-500">
            <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
              <span className="material-symbols-outlined text-[13px]">check</span>
              HR Manager (Ratna S.) •{' '}
              {isPeriodApproved
                ? 'Diajukan & Disetujui'
                : isPeriodWaiting
                  ? 'Sudah Diajukan ke Owner'
                  : isPeriodRejected
                    ? 'Perlu Pengajuan Ulang'
                    : 'Siap Diajukan ke Owner'}
            </div>
            <div
              className={`flex items-center gap-1.5 font-medium ${
                isPeriodApproved ? 'text-emerald-700' : isPeriodWaiting ? 'text-amber-700' : isPeriodRejected ? 'text-red-600' : 'text-slate-500'
              }`}
            >
              <span className="material-symbols-outlined text-[13px]">
                {isPeriodApproved ? 'check' : isPeriodWaiting ? 'schedule' : isPeriodRejected ? 'close' : 'radio_button_unchecked'}
              </span>
              Owner (H. Sudirman) •{' '}
              {isPeriodApproved
                ? 'Disetujui'
                : isPeriodWaiting
                ? 'Menunggu Approval'
                : isPeriodRejected
                ? 'Perlu Revisi'
                : 'Belum Diajukan'}
            </div>
            <div
              className={`flex items-center gap-1.5 font-medium ${
                isAllPaidByAdmin
                  ? 'text-emerald-700'
                  : sentWaitingAdminItems.length > 0
                  ? 'text-amber-700'
                  : 'text-slate-500'
              }`}
            >
              <span className="material-symbols-outlined text-[13px]">
                {isAllPaidByAdmin ? 'check' : sentWaitingAdminItems.length > 0 ? 'hourglass_top' : 'radio_button_unchecked'}
              </span>
              Admin Expenditure •{' '}
              {isAllPaidByAdmin
                ? 'Sudah Dibayar Admin (100%)'
                : sentWaitingAdminItems.length > 0
                ? `${paidItems.length}/${periodItems.length} Lunas, ${sentWaitingAdminItems.length} Menunggu`
                : `${paidItems.length}/${periodItems.length} Sudah Dibayar`}
            </div>
          </div>
          <div
            className={`text-[11px] font-bold pt-0.5 ${
              isAllPaidByAdmin
                ? 'text-emerald-700'
                : isAllSentWaitingAdmin || isPeriodWaiting
                ? 'text-amber-700'
                : isPeriodApproved
                ? 'text-emerald-700'
                : isPeriodRejected
                ? 'text-red-600'
                : 'text-[#0051d5]'
            }`}
          >
            {isAllPaidByAdmin
              ? 'SUDAH DIBAYAR ADMIN & TERPOSTING'
              : isAllSentWaitingAdmin
              ? `TERKIRIM KE ADMIN • ${sentWaitingAdminItems.length} MENUNGGU TRANSFER`
              : isPeriodApproved
              ? 'LEVEL 3: SIAP DIKIRIM KE ADMIN'
              : isPeriodWaiting
              ? 'LEVEL 2: MENUNGGU OTORISASI OWNER'
              : isPeriodRejected
              ? 'DITOLAK • PERLU PENGAJUAN ULANG'
              : 'LEVEL 1: BELUM DIAJUKAN APPROVAL'}
          </div>
        </div>
      </div>

      {/* Filters & API Status */}
      <div className="bg-white rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 overflow-hidden">
        <div className="p-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[16px]">search</span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari karyawan, NIK, atau rekening..."
                className="w-full pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
              />
            </div>

            <select
              value={activePayrollPeriod}
              onChange={(e) => selectOrGeneratePayrollPeriod(e.target.value)}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              {availablePayrollPeriods.map((per) => (
                <option key={per} value={per}>
                  Periode {per}
                </option>
              ))}
              {canUnlockNextMonth && (
                <option value={nextPeriod}>
                  + {nextPeriod} (Next Bulan • Siap Dibuka)
                </option>
              )}
            </select>

            <select
              value={jabatanFilter}
              onChange={(e) => setJabatanFilter(e.target.value)}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Jabatan</option>
              {positions.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            API: H2H Mandiri Cash Management (MCM 2.0) Active
          </span>
        </div>

        {/* 14-Column Scrollable Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1250px]">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3">
                  <input
                    type="checkbox"
                    disabled={!isPeriodApproved || pendingItems.length === 0}
                    checked={isPeriodApproved && pendingItems.length > 0 && pendingItems.every((p) => selectedIds.includes(p.id))}
                    onChange={(e) => setSelectedIds(e.target.checked ? pendingItems.map((p) => p.id) : [])}
                    title={!isPeriodApproved ? 'Terkunci: Menunggu ACC Owner' : 'Pilih semua karyawan'}
                    className="rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed accent-[#0051d5]"
                  />
                </th>
                <th className="py-3 px-3">KARYAWAN</th>
                <th className="py-3 px-3">JABATAN</th>
                <th className="py-3 px-3">ID &amp; PRESENSI</th>
                <th className="py-3 px-3">REKENING TUJUAN</th>
                <th className="py-3 px-3">ID GAJI</th>
                <th className="py-3 px-3 text-right">GAJI POKOK</th>
                <th className="py-3 px-3 text-right">TUNJ. MAKAN</th>
                <th className="py-3 px-3 text-right">LEMBUR</th>
                <th className="py-3 px-3 text-right">BONUS</th>
                <th className="py-3 px-3 text-right">DENDA TELAT</th>
                <th className="py-3 px-3 text-right">BPJS</th>
                <th className="py-3 px-3 text-right">PPH 21</th>
                <th className="py-3 px-3 text-right">TOTAL THP</th>
                <th className="py-3 px-3 text-right">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((item) => {
                const calc = calculatePayrollDerived(item);
                const isDone = item.statusPayroll === 'Selesai' && item.statusExpenditure === 'Lunas Ditransfer';
                const isWaitingAdmin = isPeriodApproved && !isDone && (item.statusPayroll === 'Dikirim ke Expenditure' || item.statusExpenditure === 'Menunggu Admin');
                return (
                  <tr key={item.id} className="hover:bg-[#f4f7ff] transition-colors">
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        disabled={!isPeriodApproved || isDone || (!isOwner && isWaitingAdmin)}
                        checked={isPeriodApproved && selectedIds.includes(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        title={!isPeriodApproved ? 'Terkunci sebelum ACC Owner' : undefined}
                        className="rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed accent-[#0051d5]"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#091426]">{item.employeeName}</div>
                      <div className="text-[11px] text-slate-500 font-mono-num">NIK: {item.nik}</div>
                    </td>
                    <td className="py-3 px-3 font-medium text-[#091426]">{item.jabatan}</td>
                    <td className="py-3 px-3">
                      <div className="font-mono-num font-semibold text-[#091426]">{item.presensiId}</div>
                      <div className="text-[11px] text-slate-500">{item.presensiSummary}</div>
                      {item.lateNote && <div className="text-[10px] text-red-600 font-semibold">{item.lateNote}</div>}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#091426]">{item.bank}</div>
                      <div className="font-mono-num text-[11px] text-slate-500">{item.rekening}</div>
                    </td>
                    <td className="py-3 px-3 font-mono-num text-[#0051d5] font-semibold whitespace-nowrap">{item.gajiId}</td>
                    <td className="py-3 px-3 text-right font-mono-num tabular-nums">
                      <div className="font-semibold text-[#091426]">{formatNumericId(calc.gajiPokokEfektif, false)}</div>
                      <div className="text-[10px] text-slate-500">
                        {item.hariHadir}/{item.totalHari} Hr ({Math.round((item.hariHadir / item.totalHari) * 100)}%)
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num tabular-nums text-[#091426]">{formatNumericId(item.tunjMakan, false)}</td>
                    <td className="py-3 px-3 text-right font-mono-num tabular-nums text-[#091426]">{formatNumericId(item.lembur, false)}</td>
                    <td className="py-3 px-3 text-right font-mono-num tabular-nums text-[#091426]">{formatNumericId(item.bonus, false)}</td>
                    <td className="py-3 px-3 text-right font-mono-num tabular-nums text-red-600">
                      {item.dendaTelat > 0 ? `-${formatNumericId(item.dendaTelat, false)}` : '0'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num tabular-nums text-red-600">-{formatNumericId(item.bpjs, false)}</td>
                    <td className="py-3 px-3 text-right font-mono-num tabular-nums text-red-600">-{formatNumericId(calc.pph21, false)}</td>
                    <td className="py-3 px-3 text-right font-mono-num tabular-nums font-bold text-[#091426]">
                      {formatNumericId(calc.totalThp, false)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {isDone ? (
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <div className="flex flex-col items-end">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px] whitespace-nowrap">
                              <span className="material-symbols-outlined text-[13px]">check_circle</span>
                              Sudah Dibayar Admin
                            </span>
                            {item.bkkRef && (
                              <span className="text-[10px] text-slate-500 font-mono-num mt-0.5">
                                {item.bkkRef}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSlipItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF0EE] hover:bg-[#F3E2DF] text-[#8C3B34] border border-[#E4C7C2] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            title="Lihat & Cetak Slip Gaji"
                          >
                            <PdfIcon className="w-3.5 h-3.5" />
                            <span>Slip</span>
                          </button>
                        </div>
                      ) : isWaitingAdmin ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px] whitespace-nowrap">
                          <span className="material-symbols-outlined text-[13px]">hourglass_top</span>
                          Menunggu Admin
                        </span>
                      ) : isOwner ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-semibold text-[11px] whitespace-nowrap">
                          Belum Dikirim HR
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!isPeriodApproved}
                            onClick={() => handlePaySingle(item)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                              isPeriodApproved
                                ? 'bg-[#0F766E] hover:bg-[#0D5F59] text-white cursor-pointer'
                                : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                            }`}
                            title={
                              isPeriodApproved
                                ? 'Kirim ke Antrean Pembayaran Admin Expenditure'
                                : 'Terkunci: Belum di-ACC Owner. Ajukan Approval ke Owner terlebih dahulu.'
                            }
                          >
                            {isPeriodApproved ? (
                              <PayIcon className="w-3.5 h-3.5" />
                            ) : (
                              <span className="material-symbols-outlined text-[14px]">lock</span>
                            )}
                            <span>Bayar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditItem({ ...item })}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#091426] hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Edit Komponen"
                          >
                            <span className="material-symbols-outlined text-[16px]">edit</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#F7EAE8] text-[#2A1F1D] font-bold text-xs border-t-2 border-[#DEC1BC]">
                <td colSpan={6} className="py-3.5 px-3">
                  <div className="flex items-center gap-2 text-[#2A1F1D]">
                    <span className="material-symbols-outlined text-[18px] text-[#0F766E]">done_all</span>
                    <span>
                      Total Batch {activePayrollPeriod} ({periodItems.length} Karyawan) • {paidItems.length} Sudah Dibayar Admin •{' '}
                      {isPeriodApproved
                        ? `${sentWaitingAdminItems.length} Menunggu Admin • ${pendingItems.length} Belum Dikirim`
                        : `${pendingItems.length} Menunggu ACC Owner`}
                    </span>
                  </div>
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num tabular-nums text-[#3B2623]">{formatNumericId(totals.gajiPokok, false)}</td>
                <td className="py-3.5 px-3 text-right font-mono-num tabular-nums text-[#3B2623]">{formatNumericId(totals.tunjMakan, false)}</td>
                <td className="py-3.5 px-3 text-right font-mono-num tabular-nums text-[#3B2623]">{formatNumericId(totals.lembur, false)}</td>
                <td className="py-3.5 px-3 text-right font-mono-num tabular-nums text-[#3B2623]">{formatNumericId(totals.bonus, false)}</td>
                <td className="py-3.5 px-3 text-right font-mono-num tabular-nums text-[#8C3B34]">-{formatNumericId(totals.denda, false)}</td>
                <td className="py-3.5 px-3 text-right font-mono-num tabular-nums text-[#8C3B34]">-{formatNumericId(totals.bpjs, false)}</td>
                <td className="py-3.5 px-3 text-right font-mono-num tabular-nums text-[#8C3B34]">-{formatNumericId(totals.pph21, false)}</td>
                <td className="py-3.5 px-3 text-right font-mono-num tabular-nums text-[#2A1F1D] font-extrabold text-sm">{formatRupiah(totals.thp)}</td>
                <td className="py-3.5 px-3 text-right text-[#0F766E] whitespace-nowrap">100% Match PPh 21</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Edit Payroll Component Modal */}
      <ModalWrapper open={Boolean(editItem)} onClose={() => setEditItem(null)} maxWidthClass="max-w-md">
        {editItem && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updatePayrollItem(editItem);
              setEditItem(null);
            }}
            className="p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <h3 className="text-base font-bold text-[#091426]">
                Edit Komponen Gaji • {editItem.employeeName}
              </h3>
              <button type="button" onClick={() => setEditItem(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Gaji Pokok Standar (Rp)</label>
                <input
                  type="number"
                  value={editItem.gajiPokokStandar}
                  onChange={(e) => setEditItem({ ...editItem, gajiPokokStandar: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Tunjangan Makan (Rp)</label>
                <input
                  type="number"
                  value={editItem.tunjMakan}
                  onChange={(e) => setEditItem({ ...editItem, tunjMakan: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Lembur (Rp)</label>
                <input
                  type="number"
                  value={editItem.lembur}
                  onChange={(e) => setEditItem({ ...editItem, lembur: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Bonus / Insentif (Rp)</label>
                <input
                  type="number"
                  value={editItem.bonus}
                  onChange={(e) => setEditItem({ ...editItem, bonus: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Potongan BPJS (Rp)</label>
                <input
                  type="number"
                  value={editItem.bpjs}
                  onChange={(e) => setEditItem({ ...editItem, bpjs: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Potongan PPh 21 (Rp)</label>
                <input
                  type="number"
                  value={editItem.pph21Override ?? 0}
                  onChange={(e) => setEditItem({ ...editItem, pph21Override: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/80 flex justify-between items-center text-xs">
              <span className="font-semibold text-[#091426]">Total Take Home Pay (THP):</span>
              <span className="font-mono-num font-bold text-[#0051d5] text-sm tabular-nums">
                {formatRupiah(calculatePayrollDerived(editItem).totalThp)}
              </span>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/80">
              <button type="button" onClick={() => setEditItem(null)} className="px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer">
                Batal
              </button>
              <button type="submit" className="px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer">
                Simpan Kalkulasi
              </button>
            </div>
          </form>
        )}
      </ModalWrapper>

      {/* Slip Gaji PDF Preview Modal */}
      <ModalWrapper open={Boolean(slipItem)} onClose={() => setSlipItem(null)} maxWidthClass="max-w-lg">
        {slipItem && (
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <div>
                <h3 className="text-base font-bold text-[#091426]">SLIP GAJI ELEKTRONIK • JAVA BATIK</h3>
                <p className="text-xs text-slate-500 mt-0.5">Periode {slipItem.period || activePayrollPeriod} • Ref: {slipItem.bkkRef || slipItem.id}</p>
              </div>
              <button type="button" onClick={() => setSlipItem(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3 text-xs">
              <div className="flex justify-between border-b border-slate-200 pb-2.5">
                <div>
                  <p className="font-bold text-[#091426] text-sm">{slipItem.employeeName}</p>
                  <p className="text-slate-500">NIK: {slipItem.nik} • {slipItem.jabatan}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-[#091426]">{slipItem.bank}</p>
                  <p className="font-mono-num text-slate-500">{slipItem.rekening}</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="font-bold text-[#091426] uppercase tracking-wider text-[10px]">Penerimaan (Pendapatan)</p>
                <div className="flex justify-between text-slate-700">
                  <span>Gaji Pokok ({slipItem.hariHadir}/{slipItem.totalHari} Hari)</span>
                  <span className="font-mono-num tabular-nums">{formatRupiah(calculatePayrollDerived(slipItem).gajiPokokEfektif)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Tunjangan Makan</span>
                  <span className="font-mono-num tabular-nums">{formatRupiah(slipItem.tunjMakan)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Upah Lembur</span>
                  <span className="font-mono-num tabular-nums">{formatRupiah(slipItem.lembur)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Bonus / Insentif</span>
                  <span className="font-mono-num tabular-nums">{formatRupiah(slipItem.bonus)}</span>
                </div>
              </div>
              <div className="space-y-1.5 pt-2.5 border-t border-slate-200">
                <p className="font-bold text-red-600 uppercase tracking-wider text-[10px]">Potongan Wajib &amp; Pajak</p>
                <div className="flex justify-between text-red-600">
                  <span>Denda Keterlambatan Presensi</span>
                  <span className="font-mono-num tabular-nums">-{formatRupiah(slipItem.dendaTelat)}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>Iuran BPJS Kesehatan &amp; TK</span>
                  <span className="font-mono-num tabular-nums">-{formatRupiah(slipItem.bpjs)}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>Pajak Penghasilan (PPh 21)</span>
                  <span className="font-mono-num tabular-nums">-{formatRupiah(calculatePayrollDerived(slipItem).pph21)}</span>
                </div>
              </div>
              <div className="flex justify-between items-center pt-3 border-t-2 border-slate-200 text-sm font-bold text-[#091426]">
                <span>TAKE HOME PAY (THP BERSIH)</span>
                <span className="font-mono-num text-[#0051d5] tabular-nums">{formatRupiah(calculatePayrollDerived(slipItem).totalThp)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#A64B44] hover:bg-[#8F3E38] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <PrintIcon className="w-3.5 h-3.5" />
                <span>Cetak / Unduh PDF</span>
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
   2. LAPORAN PAJAK PPH 21 & REKAP THP (laporan_pajak_pph_21_rekap_thp)
============================================================================ */
export const PajakPph21Page: React.FC = () => {
  const {
    payrollItems,
    employees,
    positions,
    terRules,
    activePayrollPeriod,
    availablePayrollPeriods,
    selectOrGeneratePayrollPeriod,
    saveTerRule,
    deleteTerRule,
    applyTerRulesToPayroll,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [terFilter, setTerFilter] = useState('Semua');
  const [ptkpFilter, setPtkpFilter] = useState('Semua');
  const [jabatanFilter, setJabatanFilter] = useState('Semua');
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [billingCode, setBillingCode] = useState<string | null>(null);
  const [preview1721Open, setPreview1721Open] = useState(false);

  const [newRule, setNewRule] = useState<TerRule>({
    id: Date.now(),
    name: '',
    minBruto: 0,
    maxBruto: 0,
    ratePercent: 0,
    kategori: 'TER A',
  });

  const periodMeta = parsePeriodMeta(activePayrollPeriod);
  const periodPayrollItems = payrollItems.filter((p) => (p.period || 'Oktober 2026') === activePayrollPeriod);

  const rows = periodPayrollItems.map((p) => {
    const emp = employees.find((e) => e.id === p.employeeId);
    const ptkp = emp?.ptkp || 'TK/0';
    const npwp = emp?.npwp || '00.000.000.0-000.000';
    const gajiPokokStandard = p.gajiPokokStandar;
    const bruto = gajiPokokStandard + p.tunjMakan + p.lembur;
    const terCalc = calculatePph21Ter(bruto, ptkp, terRules);
    const thpTaxView = bruto - terCalc.taxAmount - p.dendaTelat;
    return {
      item: p,
      ptkp,
      npwp,
      bruto,
      terCategory: terCalc.terCategory,
      ratePercent: terCalc.ratePercent,
      pph21: terCalc.taxAmount,
      thpTaxView,
    };
  });

  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    const matchQ = !q || r.item.employeeName.toLowerCase().includes(q) || r.npwp.includes(q) || r.item.nik.includes(q);
    const matchTer = terFilter === 'Semua' || r.terCategory === terFilter;
    const matchPtkp = ptkpFilter === 'Semua' || r.ptkp === ptkpFilter;
    const matchJab = jabatanFilter === 'Semua' || r.item.jabatan === jabatanFilter;
    return matchQ && matchTer && matchPtkp && matchJab;
  });

  const totalBruto = rows.reduce((s, r) => s + r.bruto, 0);
  const totalPph21 = rows.reduce((s, r) => s + r.pph21, 0);
  const totalThp = rows.reduce((s, r) => s + r.thpTaxView, 0);

  const handleExportEbupot = () => {
    downloadCSV(
      `ebupot_pph21_masa_${periodMeta.mm}_${periodMeta.year}.csv`,
      ['NIK', 'Nama', 'NPWP', 'PTKP', 'Jabatan', 'Penghasilan Bruto', 'Skema TER', 'Tarif (%)', 'Potongan PPh 21', 'THP Bersih'],
      filtered.map((r) => [
        r.item.nik,
        r.item.employeeName,
        r.npwp,
        r.ptkp,
        r.item.jabatan,
        r.bruto,
        r.terCategory,
        r.ratePercent,
        r.pph21,
        r.thpTaxView,
      ])
    );
    showToast('Ekspor e-Bupot 21/26', `Data pemotongan pajak PPh 21 (${activePayrollPeriod}) siap diunggah ke portal DJP.`);
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            Laporan Pajak PPh 21 &amp; Rekapitulasi Terintegrasi THP
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
            Rekonsiliasi pemotongan pajak sesuai PP 58/2023 &amp; PMK 168/2023
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap lg:flex-nowrap shrink-0">
          <button
            type="button"
            onClick={applyTerRulesToPayroll}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#EFF4FA] hover:bg-[#E2ECF7] text-[#2554B0] text-[11px] font-semibold border border-[#C9DCF0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">sync</span>
            <span>Sinkronisasi Slip Gaji</span>
          </button>
          <button
            type="button"
            onClick={handleExportEbupot}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#EFF7F5] hover:bg-[#E1F0EC] text-[#0F766E] text-[11px] font-semibold border border-[#C3E0D8] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-[#0F766E]">download</span>
            <span>Ekspor e-Bupot 21/26</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#FAF0EE] hover:bg-[#F3E2DF] text-[#8C3B34] border border-[#E4C7C2] text-[11px] font-semibold shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <PrintIcon className="w-3.5 h-3.5" />
            <span>Cetak Rekap SPT</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between">
          <div className="flex justify-between items-start gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total PPh 21 Terpotong</span>
            <span className="material-symbols-outlined text-[#0051d5] text-[20px]">receipt_long</span>
          </div>
          <div className="text-xl font-extrabold font-mono-num text-[#091426] mt-1.5 tabular-nums">{formatRupiah(totalPph21)}</div>
          <div className="text-xs text-emerald-700 font-medium mt-1.5">100% Terkonsiliasi ({rows.length} Karyawan)</div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between">
          <div className="flex justify-between items-start gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Penghasilan Bruto</span>
            <span className="material-symbols-outlined text-[#091426] text-[20px]">account_balance_wallet</span>
          </div>
          <div className="text-xl font-extrabold font-mono-num text-[#091426] mt-1.5 tabular-nums">{formatRupiah(totalBruto)}</div>
          <div className="text-xs text-slate-500 mt-1.5">Pokok + Tunj. Makan + Lembur</div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between">
          <div className="flex justify-between items-start gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Estimasi Setoran DJP</span>
            <span className="material-symbols-outlined text-amber-600 text-[20px]">assured_workload</span>
          </div>
          <div className="text-xl font-extrabold font-mono-num text-amber-700 mt-1.5 tabular-nums">{formatRupiah(totalPph21)}</div>
          <div className="text-xs text-slate-500 mt-1.5">Periode: {activePayrollPeriod} • Masa {periodMeta.mm}/{String(periodMeta.year).slice(-2)}</div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between">
          <div className="flex justify-between items-start gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Take Home Pay (THP)</span>
            <span className="material-symbols-outlined text-emerald-600 text-[20px]">payments</span>
          </div>
          <div className="text-xl font-extrabold font-mono-num text-emerald-700 mt-1.5 tabular-nums">{formatRupiah(totalThp)}</div>
          <div className="text-xs text-[#0051d5] font-medium mt-1.5">Selaras Otomatis Slip Gaji</div>
        </div>
      </div>

      {/* Skema Aturan Potongan Aktif */}
      <div className="bg-white rounded-xl p-6 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[#0051d5] text-[22px] mt-0.5 shrink-0">account_tree</span>
            <div>
              <h2 className="text-base font-bold text-[#091426]">
                Skema Aturan Potongan Aktif (TER PP 58/2023 &amp; PMK 168) • {terRules.length} Tingkatan Terverifikasi
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tarif efektif rata-rata (TER) bulanan otomatis diaplikasikan berdasarkan penghasilan bruto dan kategori PTKP.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRulesModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#EFF4FA] hover:bg-[#E2ECF7] text-[#2554B0] text-xs font-semibold border border-[#C9DCF0] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]">tune</span>
            <span>Kelola Aturan Potongan</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 items-stretch">
          {terRules.map((rule) => (
            <div key={rule.id} className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 flex flex-col justify-between space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">{rule.name}</div>
              <div className="font-mono-num text-xs font-semibold text-[#091426] tabular-nums">
                {rule.maxBruto === null
                  ? `> ${formatRupiah(rule.minBruto - 1)}`
                  : `${formatRupiah(rule.minBruto)} - ${formatRupiah(rule.maxBruto)}`}
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                <span className="text-[10px] text-[#0051d5] font-semibold">{rule.kategori}</span>
                <span className="font-mono-num font-bold text-xs text-[#091426] tabular-nums">{rule.ratePercent.toFixed(2)}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Consolidated Tax Table */}
      <div className="bg-white rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 overflow-hidden">
        <div className="p-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[16px]">search</span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIK, atau NPWP..."
                className="w-full pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
              />
            </div>
            <select
              value={activePayrollPeriod}
              onChange={(e) => selectOrGeneratePayrollPeriod(e.target.value)}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              {availablePayrollPeriods.map((per) => (
                <option key={per} value={per}>
                  Masa {per}
                </option>
              ))}
            </select>
            <select
              value={terFilter}
              onChange={(e) => setTerFilter(e.target.value)}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Kategori TER</option>
              <option value="TER A">Kategori TER A</option>
              <option value="TER B">Kategori TER B</option>
              <option value="TER C">Kategori TER C</option>
            </select>
            <select
              value={ptkpFilter}
              onChange={(e) => setPtkpFilter(e.target.value)}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Status PTKP</option>
              <option value="TK/0">TK/0</option>
              <option value="K/0">K/0</option>
              <option value="K/1">K/1</option>
              <option value="K/2">K/2</option>
            </select>
            <select
              value={jabatanFilter}
              onChange={(e) => setJabatanFilter(e.target.value)}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Jabatan</option>
              {positions.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#091426] whitespace-nowrap">
            <span className="material-symbols-outlined text-[16px] text-[#0051d5]">gavel</span>
            Regulasi: TER PP 58/2023 &amp; PMK 168/2023
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Karyawan &amp; Identitas Pajak</th>
                <th className="py-3 px-4">Jabatan</th>
                <th className="py-3 px-4">Rincian Slip Gaji</th>
                <th className="py-3 px-4 text-right">Penghasilan Bruto</th>
                <th className="py-3 px-4">Skema TER</th>
                <th className="py-3 px-4 text-right">Potongan PPh 21</th>
                <th className="py-3 px-4 text-right">THP Bersih</th>
                <th className="py-3 px-4 text-right">Bukti Potong / Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((r) => (
                <tr key={r.item.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#eff4ff] text-[#0051d5] border border-blue-200/70 font-bold flex items-center justify-center shrink-0 text-[11px]">
                        {r.item.initials}
                      </div>
                      <div>
                        <div className="font-semibold text-[#091426]">{r.item.employeeName}</div>
                        <div className="text-[11px] text-slate-500 font-mono-num">
                          NIK: {r.item.nik} • NPWP: {r.npwp}
                        </div>
                        <span className="text-[10px] font-bold text-[#0051d5]">PTKP: {r.ptkp}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-medium text-[#091426]">{r.item.jabatan}</td>
                  <td className="py-3 px-4 text-[11px] text-slate-500 font-mono-num tabular-nums">
                    <div>Pokok: {formatRupiah(r.item.gajiPokokStandar)}</div>
                    <div>Tunj. Makan: {formatRupiah(r.item.tunjMakan)}</div>
                    <div>Lembur: {formatRupiah(r.item.lembur)}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num font-bold text-[#091426] tabular-nums whitespace-nowrap">
                    {formatRupiah(r.bruto)}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-[#091426] font-mono-num font-bold whitespace-nowrap">
                      {r.terCategory} ({r.ratePercent.toFixed(2)}%)
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num tabular-nums whitespace-nowrap">
                    <div className="font-bold text-red-600">{formatRupiah(r.pph21)}</div>
                    <div className="text-[10px] text-slate-500">{r.pph21 > 0 ? 'Potong Gaji' : 'Nihil'}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num tabular-nums whitespace-nowrap">
                    <div className="font-bold text-emerald-700">{formatRupiah(r.thpTaxView)}</div>
                    <div className="text-[10px] text-slate-500">
                      {r.item.dendaTelat > 0 ? `Denda: ${formatRupiah(r.item.dendaTelat)}` : 'Slip Terbit'}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setPreview1721Open(true)}
                      className="inline-flex items-center gap-1 p-1.5 rounded-lg text-[#0051d5] hover:bg-[#eff4ff] transition-colors cursor-pointer"
                      title="Pratinjau Bukti Potong 1721-VIII"
                    >
                      <span className="material-symbols-outlined text-[18px]">description</span>
                      <span className="material-symbols-outlined text-[18px]">visibility</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#F7EAE8] text-[#2A1F1D] font-bold text-xs border-t-2 border-[#DEC1BC]">
                <td colSpan={3} className="py-3.5 px-4 text-[#2A1F1D]">
                  TOTAL KONSOLIDASI PAJAK ({rows.length} KARYAWAN)
                </td>
                <td className="py-3.5 px-4 text-right font-mono-num tabular-nums text-[#3B2623]">{formatRupiah(totalBruto)}</td>
                <td className="py-3.5 px-4 text-[#6B433E]">Rekap PP 58</td>
                <td className="py-3.5 px-4 text-right font-mono-num tabular-nums text-[#8C3B34]">{formatRupiah(totalPph21)}</td>
                <td className="py-3.5 px-4 text-right font-mono-num tabular-nums text-[#0F766E]">{formatRupiah(totalThp)}</td>
                <td className="py-3.5 px-4 text-right text-[#0F766E] whitespace-nowrap">100% Terkonsiliasi</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Kepatuhan Pajak Bulanan & Kode Billing DJP */}
      <div className="bg-white rounded-xl p-6 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-md bg-[#eff4ff] text-[#0051d5] border border-blue-200/70 text-[10px] font-bold">
              Kepatuhan Pajak Bulanan • Masa {periodMeta.mm}/{String(periodMeta.year).slice(-2)}
            </span>
            <h3 className="text-base font-bold text-[#091426]">SPT Masa &amp; Kode Billing DJP</h3>
          </div>
          <p className="text-xs text-slate-600">
            KAP: <strong className="text-[#091426]">411121 (PPh Pasal 21)</strong> • KJS: <strong className="text-[#091426]">100 (Masa PPh 21)</strong> • Setoran:{' '}
            <strong className="font-mono-num text-[#091426] tabular-nums">{formatRupiah(totalPph21)}</strong> • Periode: {activePayrollPeriod}
          </p>
          {billingCode && (
            <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-mono-num text-emerald-800 font-bold">
              <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
              <span>ID Billing DJP Aktif: {billingCode}</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const code = `0394${Math.floor(10000000000 + Math.random() * 89999999999)}`;
              setBillingCode(code);
              showToast('Kode Billing DJP Terbit', `ID Billing MPN ${code} siap disetor senilai ${formatRupiah(totalPph21)}.`);
            }}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#B06A22] hover:bg-[#96581A] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
            <span>Generate Kode Billing Pajak (DJP)</span>
          </button>
          <button
            type="button"
            onClick={() => setPreview1721Open(true)}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#091426] text-xs font-semibold shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px] text-slate-500">visibility</span>
            <span>Pratinjau Bukti Potong 1721-VIII Massal</span>
          </button>
        </div>
      </div>

      {/* Modal Kelola Aturan Potongan */}
      <ModalWrapper open={rulesModalOpen} onClose={() => setRulesModalOpen(false)} maxWidthClass="max-w-3xl">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
            <div>
              <h3 className="text-base font-bold text-[#091426]">Kelola Aturan Potongan Gaji &amp; Pajak</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Konfigurasi skema potongan bertingkat / progresif berdasarkan ambang batas penghasilan bruto
              </p>
            </div>
            <button type="button" onClick={() => setRulesModalOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer">
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveTerRule(
                {
                  ...newRule,
                  id: terRules.length + 1,
                },
                true
              );
              setNewRule({ id: Date.now(), name: '', minBruto: 0, maxBruto: 0, ratePercent: 0, kategori: 'TER A' });
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/80 text-xs"
          >
            <input
              type="text"
              placeholder="Nama Aturan"
              value={newRule.name}
              onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
              className="px-3 h-9 rounded-lg border border-slate-200 bg-white text-[#091426] focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
              required
            />
            <input
              type="number"
              placeholder="Min Bruto"
              value={newRule.minBruto}
              onChange={(e) => setNewRule({ ...newRule, minBruto: Number(e.target.value) })}
              className="px-3 h-9 rounded-lg border border-slate-200 bg-white text-[#091426] font-mono-num focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
              required
            />
            <input
              type="number"
              placeholder="Max Bruto"
              value={newRule.maxBruto ?? ''}
              onChange={(e) =>
                setNewRule({ ...newRule, maxBruto: e.target.value === '' ? null : Number(e.target.value) })
              }
              className="px-3 h-9 rounded-lg border border-slate-200 bg-white text-[#091426] font-mono-num focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
            />
            <input
              type="number"
              step="0.05"
              placeholder="Tarif (%)"
              value={newRule.ratePercent}
              onChange={(e) => setNewRule({ ...newRule, ratePercent: Number(e.target.value) })}
              className="px-3 h-9 rounded-lg border border-slate-200 bg-white text-[#091426] font-mono-num focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
              required
            />
            <button type="submit" className="px-3 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white font-semibold transition-colors cursor-pointer">
              + Simpan Aturan
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Nama Aturan</th>
                  <th className="py-2.5 px-3">Rentang Nominal Gaji</th>
                  <th className="py-2.5 px-3">Persentase</th>
                  <th className="py-2.5 px-3">Kategori</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {terRules.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[#f4f7ff] transition-colors">
                    <td className="py-2.5 px-3 font-mono-num text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-semibold text-[#091426]">{r.name}</td>
                    <td className="py-2.5 px-3 font-mono-num tabular-nums text-[#091426]">
                      {formatRupiah(r.minBruto)} s.d {r.maxBruto ? formatRupiah(r.maxBruto) : 'Tanpa Batas Atas'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num font-bold text-[#0051d5] tabular-nums">{r.ratePercent.toFixed(2)}%</td>
                    <td className="py-2.5 px-3 text-[#091426]">{r.kategori}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteTerRule(r.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/80">
            <button
              type="button"
              onClick={() => setRulesModalOpen(false)}
              className="px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                applyTerRulesToPayroll();
                setRulesModalOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">sync</span>
              <span>Terapkan ke Slip Gaji</span>
            </button>
          </div>
        </div>
      </ModalWrapper>

      {/* Modal Pratinjau 1721-VIII */}
      <ModalWrapper open={preview1721Open} onClose={() => setPreview1721Open(false)} maxWidthClass="max-w-lg">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
            <h3 className="text-base font-bold text-[#091426]">Formulir Bukti Potong 1721-VIII (Massal)</h3>
            <button type="button" onClick={() => setPreview1721Open(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer">
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          <div className="p-4 rounded-xl bg-slate-50/90 border border-slate-200/80 text-xs space-y-2 text-slate-600">
            <p className="font-bold text-[#091426]">KEMENTERIAN KEUANGAN RI • DIREKTORAT JENDERAL PAJAK</p>
            <p>Pemotong Pajak: <strong className="text-[#091426]">PT JAVA BATIK INDONESIA</strong> • Masa Pajak: <strong className="text-[#091426]">{periodMeta.mm} / {periodMeta.year}</strong></p>
            <p>Jumlah Penerima Penghasilan: <strong className="text-[#091426]">{rows.length} Karyawan</strong></p>
            <div className="flex justify-between pt-2 border-t border-slate-200 text-[#091426]">
              <span>Total Penghasilan Bruto:</span>
              <span className="font-mono-num font-bold tabular-nums">{formatRupiah(totalBruto)}</span>
            </div>
            <div className="flex justify-between text-red-600">
              <span>Total PPh Pasal 21 Dipotong:</span>
              <span className="font-mono-num font-bold tabular-nums">{formatRupiah(totalPph21)}</span>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#A64B44] hover:bg-[#8F3E38] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <PrintIcon className="w-3.5 h-3.5" />
              <span>Cetak Bukti Potong</span>
            </button>
          </div>
        </div>
      </ModalWrapper>
    </div>
  );
};
