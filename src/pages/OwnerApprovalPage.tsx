import React, { useState } from 'react';
import { ModalWrapper, PayIcon, PdfIcon } from '../components/CommonUI';
import { parsePeriodMeta, useApp } from '../context/AppContext';
import { OwnerApprovalItem } from '../types';
import { calculatePayrollDerived } from '../utils/accounting';
import { downloadCSV, formatRupiah } from '../utils/format';

export const OwnerApprovalPage: React.FC = () => {
  const {
    ownerApprovals,
    payrollItems,
    activePayrollPeriod,
    approveOwnerRequest,
    rejectOwnerRequest,
    setOwnerRoute,
    showToast,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [moduleFilter, setModuleFilter] = useState<string>('Semua Sistem');
  const [searchQuery, setSearchQuery] = useState('');

  const [authModalReq, setAuthModalReq] = useState<OwnerApprovalItem | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [previewReq, setPreviewReq] = useState<OwnerApprovalItem | null>(null);
  const [rejectModalReq, setRejectModalReq] = useState<OwnerApprovalItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const allCount = ownerApprovals.length;
  const pendingCount = ownerApprovals.filter((r) => r.status === 'Menunggu Approval').length;
  const approvedCount = ownerApprovals.filter(
    (r) => r.status === 'Disetujui Owner' || r.status === 'Selesai Dibukukan'
  ).length;
  const rejectedCount = ownerApprovals.filter((r) => r.status === 'Ditolak (Revisi RAB)').length;

  const urgentCards = ownerApprovals.filter(
    (r) =>
      r.status === 'Menunggu Approval' &&
      (moduleFilter === 'Semua Sistem' ||
        (moduleFilter === 'Payroll HCM' && r.module === 'Payroll HCM') ||
        (moduleFilter === 'Master Skema Remunerasi' && r.module === 'Master Remunerasi'))
  );

  const filteredHistory = ownerApprovals.filter((r) => {
    if (statusFilter === 'PENDING' && r.status !== 'Menunggu Approval') return false;
    if (
      statusFilter === 'APPROVED' &&
      r.status !== 'Disetujui Owner' &&
      r.status !== 'Selesai Dibukukan'
    )
      return false;
    if (statusFilter === 'REJECTED' && r.status !== 'Ditolak (Revisi RAB)') return false;

    if (moduleFilter !== 'Semua Sistem') {
      if (moduleFilter === 'Payroll HCM' && r.module !== 'Payroll HCM') return false;
      if (moduleFilter === 'Master Skema Remunerasi' && r.module !== 'Master Remunerasi') return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.id.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.shortTitle.toLowerCase().includes(q) ||
        r.requesterName.toLowerCase().includes(q) ||
        r.module.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleConfirmPinApprove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authModalReq) return;
    if (pinInput.trim().length < 4) {
      showToast('PIN Tidak Valid', 'Masukkan minimal 4-6 digit PIN Otorisasi Owner (contoh: 123456).', 'error');
      return;
    }
    approveOwnerRequest(authModalReq.id);
    setAuthModalReq(null);
    setPinInput('');
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalReq) return;
    rejectOwnerRequest(rejectModalReq.id, rejectReason || 'Memerlukan revisi rincian RAB.');
    setRejectModalReq(null);
    setRejectReason('');
  };

  const handleExportLog = () => {
    downloadCSV(
      'Log_Approval_Otorisasi_Owner.csv',
      ['ID Pengajuan', 'Waktu Diajukan', 'Jenis Pengajuan', 'Divisi / Modul', 'Pemohon', 'Nilai / Dampak', 'Status Otorisasi'],
      filteredHistory.map((r) => [
        r.id,
        r.submittedAt,
        r.shortTitle,
        r.module,
        `${r.requesterName} (${r.requesterRole})`,
        r.amountDisplay,
        r.status,
      ])
    );
    showToast('Ekspor Log Approval', 'File Log_Approval_Otorisasi_Owner.csv berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            Pusat Approval &amp; Notifikasi Otorisasi Owner
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
            Panel otorisasi eksekutif untuk pengesahan batch payroll dan perubahan skema upah karyawan.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            showToast('Data Disinkronkan', `Terdapat ${pendingCount} pengajuan aktif menunggu otorisasi Owner.`, 'info')
          }
          className="inline-flex items-center gap-1.5 px-3 h-8 bg-[#EFF4FA] hover:bg-[#E2ECF7] border border-[#C9DCF0] rounded-lg text-[11px] font-semibold text-[#2554B0] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer self-start sm:self-auto shrink-0 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[15px] text-[#2554B0]">sync</span>
          <span>Perbarui Permintaan</span>
        </button>
      </div>

      {/* 4 Filter Tabs + Module Filter */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)]">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'ALL' as const, label: 'Semua Pengajuan', count: allCount },
            { key: 'PENDING' as const, label: 'Menunggu Approval Owner', count: pendingCount },
            { key: 'APPROVED' as const, label: 'Telah Disetujui', count: approvedCount },
            { key: 'REJECTED' as const, label: 'Ditolak / Dikembalikan', count: rejectedCount },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex items-center gap-2 px-3 h-8 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === tab.key
                  ? 'bg-[#2554B0] text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/70'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold tabular-nums ${
                  statusFilter === tab.key ? 'bg-white/20 text-white' : 'bg-slate-200 text-[#091426]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-slate-400">apps</span>
          <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">Modul:</span>
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="h-9 text-xs font-semibold text-[#091426] bg-slate-50/80 border border-slate-200 rounded-lg px-3 focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 cursor-pointer"
          >
            <option value="Semua Sistem">Semua Modul Payroll</option>
            <option value="Payroll HCM">Payroll HCM</option>
            <option value="Master Skema Remunerasi">Master Skema Remunerasi</option>
          </select>
        </div>
      </div>

      {/* Urgent Approval Section */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-[#091426]">Approval Mendesak Siap Ditandatangani</h3>
            <span className="px-2.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-bold">
              {urgentCards.length} Antrean Aktif
            </span>
          </div>
          <span className="text-xs font-semibold text-[#ba1a1a]">Batas SLA: Hari ini pukul 17:00 WIB</span>
        </div>

        {urgentCards.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200/80 p-8 text-center">
            <span className="material-symbols-outlined text-4xl text-emerald-600">verified</span>
            <h4 className="text-sm font-bold text-[#091426] mt-2">
              Seluruh Permintaan Approval Mendesak Telah Diproses
            </h4>
            <p className="text-xs text-[#434750] mt-1">
              Tidak ada pengajuan tertunda pada filter modul ini. Semua transaksi tervalidasi di log audit di bawah.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            {urgentCards.map((card) => {
              const iconName =
                card.module === 'Payroll HCM'
                  ? 'receipt_long'
                  : card.module === 'Master Remunerasi'
                    ? 'badge'
                    : 'account_balance_wallet';
              const approveBtnLabel =
                card.actionType === 'payroll'
                  ? 'Setujui Pembayaran Gaji'
                  : card.actionType === 'scheme'
                    ? 'Setujui Skema Gaji'
                    : 'Setujui Pengeluaran Kas';
              const previewBtnLabel =
                card.actionType === 'payroll'
                  ? 'Rincian Gaji'
                  : card.actionType === 'scheme'
                    ? 'Preview Skema'
                    : 'Review Faktur';

              return (
                <div
                  key={card.id}
                  className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] p-5 flex flex-col justify-between hover:border-[#0051d5]/40 transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0051d5]">
                        <span className="material-symbols-outlined text-[16px]">{iconName}</span>
                        {card.module}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold whitespace-nowrap">
                        Menunggu Approval Owner
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-[#091426] mt-3 leading-snug">{card.title}</h4>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-2">
                      <span className="material-symbols-outlined text-[15px] text-slate-400">person</span>
                      <span>
                        Diajukan oleh: <strong className="text-[#091426]">{card.requesterName}</strong> ({card.requesterRole})
                      </span>
                    </div>

                    <div className="mt-4 p-3.5 rounded-lg bg-slate-50/90 border border-slate-200/60">
                      {card.batchTag && (
                        <div className="flex items-center justify-between text-[11px] text-[#434750] mb-1">
                          <span>Batch / Ref:</span>
                          <span className="font-mono-num font-bold text-[#091426]">{card.batchTag}</span>
                        </div>
                      )}
                      {card.amountValue > 0 && (
                        <div className="flex items-baseline justify-between mb-2">
                          <span className="text-[11px] font-semibold text-[#434750]">Nominal Otorisasi</span>
                          <span className="font-mono-num text-lg font-extrabold text-[#091426]">
                            {card.amountDisplay}
                          </span>
                        </div>
                      )}
                      {card.highlights && card.highlights.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
                          {card.highlights.map((h) => (
                            <div key={h.label} className="flex items-center justify-between text-[11px]">
                              <span className="text-[#434750]">{h.label}</span>
                              <span className="font-mono-num font-bold text-[#091426]">{h.value}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalReq(card);
                        setPinInput('123456');
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F766E] hover:bg-[#0D5F59] text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      {card.actionType === 'payable' ? (
                        <PayIcon className="w-4 h-4" />
                      ) : (
                        <span className="material-symbols-outlined text-[16px]">
                          {card.actionType === 'scheme' ? 'how_to_reg' : 'check_circle'}
                        </span>
                      )}
                      <span>{approveBtnLabel}</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewReq(card)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[#091426] rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]">
                          {card.actionType === 'scheme'
                            ? 'table_chart'
                            : card.actionType === 'payable'
                              ? 'description'
                              : 'visibility'}
                        </span>
                        <span>{previewBtnLabel}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRejectModalReq(card);
                          setRejectReason('');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-red-50/70 hover:bg-red-100 border border-red-200 text-[#ba1a1a] rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]">undo</span>
                        <span>Tolak / Revisi</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Riwayat Approval & Log Audit */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#091426] tracking-tight">
              Semua Riwayat Approval &amp; Log Audit Otorisasi Owner
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Arsip komprehensif seluruh pengajuan otorisasi, status disposisi, dan jejak tanda tangan digital H. Sudirman.
            </p>
          </div>

          <div className="flex flex-wrap md:flex-nowrap items-center gap-2 shrink-0">
            <div className="relative">
              <span className="material-symbols-outlined text-[15px] text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari ID pengajuan / pemohon..."
                className="pl-8 pr-3 h-8 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 w-52"
              />
            </div>

            <button
              type="button"
              onClick={handleExportLog}
              className="inline-flex items-center gap-1.5 px-3 h-8 bg-[#EFF7F5] hover:bg-[#E1F0EC] border border-[#C3E0D8] rounded-lg text-[11px] font-semibold text-[#0F766E] cursor-pointer whitespace-nowrap transition-colors"
            >
              <span className="material-symbols-outlined text-[15px] text-[#0F766E]">download</span>
              <span>Ekspor Rekap (XLSX)</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3 px-4 whitespace-nowrap">ID Pengajuan</th>
                <th className="py-3 px-4 whitespace-nowrap">Waktu Diajukan</th>
                <th className="py-3 px-4">Jenis Pengajuan</th>
                <th className="py-3 px-4">Divisi / Modul</th>
                <th className="py-3 px-4">Pemohon</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Nilai / Dampak</th>
                <th className="py-3 px-4 whitespace-nowrap">Status Otorisasi</th>
                <th className="py-3 px-4 text-center whitespace-nowrap">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredHistory.map((row) => (
                <tr key={row.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3.5 px-4 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{row.id}</td>
                  <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">{row.submittedAt}</td>
                  <td className="py-3.5 px-4 font-semibold text-[#091426]">{row.shortTitle}</td>
                  <td className="py-3.5 px-4 text-slate-600">{row.module}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-[#091426]">{row.requesterName}</div>
                    <div className="text-[11px] text-slate-500">{row.requesterRole}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[#091426] tabular-nums whitespace-nowrap">
                    {row.amountDisplay}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex px-2.5 py-1 rounded text-[11px] font-bold ${
                        row.status === 'Menunggu Approval'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : row.status === 'Ditolak (Revisi RAB)'
                            ? 'bg-red-50 text-[#ba1a1a] border border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center gap-1.5">
                      {row.status === 'Menunggu Approval' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setAuthModalReq(row);
                              setPinInput('123456');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0F766E] hover:bg-[#0D5F59] text-white rounded text-[11px] font-semibold cursor-pointer transition-colors"
                            title="Setujui dengan PIN"
                          >
                            <span className="material-symbols-outlined text-[14px]">check</span>
                            {row.actionType === 'scheme' && <span>Setujui Skema</span>}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewReq(row)}
                            className="p-1.5 bg-[#FAF0EE] hover:bg-[#F3E2DF] text-[#8C3B34] border border-[#E4C7C2] rounded cursor-pointer transition-colors"
                            title="Preview Dokumen"
                          >
                            <PdfIcon className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : row.status === 'Selesai Dibukukan' ? (
                        <button
                          type="button"
                          onClick={() => setOwnerRoute('jurnal-umum')}
                          className="text-[11px] font-bold text-[#0051d5] hover:underline cursor-pointer"
                        >
                          Lihat Bukti Bank
                        </button>
                      ) : row.status === 'Disetujui Owner' ? (
                        <button
                          type="button"
                          onClick={() => setPreviewReq(row)}
                          className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Audit Trail
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPreviewReq(row)}
                          className="text-[11px] font-bold text-[#ba1a1a] hover:underline cursor-pointer"
                        >
                          Catatan Evaluasi
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal PIN Otorisasi Owner */}
      <ModalWrapper
        open={Boolean(authModalReq)}
        onClose={() => setAuthModalReq(null)}
        title="Verifikasi Otoritas Pemilik Perusahaan"
        subtitle={authModalReq ? `ID Pengajuan: ${authModalReq.id} • ${authModalReq.shortTitle}` : undefined}
        maxWidth="max-w-md"
      >
        {authModalReq && (
          <form onSubmit={handleConfirmPinApprove} className="space-y-4">
            <div className="p-4 rounded-xl bg-[#eff4ff] border border-blue-100 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#434750]">Dampak Pengeluaran Kas / Skema:</span>
                <span className="font-mono-num font-extrabold text-[#091426]">{authModalReq.amountDisplay}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#434750]">Modul Terintegrasi:</span>
                <span className="font-semibold text-[#0051d5]">{authModalReq.module}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#434750]">Otorisator:</span>
                <span className="font-bold text-[#091426]">H. Sudirman (Owner / Dirut)</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1.5">
                Masukkan PIN Keamanan Finansial Eksekutif (6-Digit)
              </label>
              <input
                type="password"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••••"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg font-mono-num text-center text-base tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-[#0051d5]"
              />
              <p className="text-[11px] text-[#737781] mt-1.5">
                Tindakan ini otomatis menandatangani dan memposting jurnal terkait secara real-time ke Host-to-Host Bank &amp; Buku Besar.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setAuthModalReq(null)}
                className="px-4 py-2 text-xs font-semibold text-[#434750] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Batalkan
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#0051d5] hover:bg-[#0044b5] rounded-lg cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">lock_open</span>
                <span>Tanda Tangani &amp; Eksekusi</span>
              </button>
            </div>
          </form>
        )}
      </ModalWrapper>

      {/* Modal Preview Rincian Dokumen */}
      <ModalWrapper
        open={Boolean(previewReq)}
        onClose={() => setPreviewReq(null)}
        title="Rincian Dokumen Pengajuan"
        subtitle={previewReq ? `${previewReq.id} • Diajukan ${previewReq.submittedAt}` : undefined}
        maxWidth="max-w-lg"
      >
        {previewReq && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="font-bold text-sm text-[#091426]">{previewReq.title}</div>
              <div className="text-[#434750]">
                Pemohon: <strong>{previewReq.requesterName}</strong> ({previewReq.requesterRole}) • Modul: {previewReq.module}
              </div>
              <div className="text-[#434750]">
                Status Saat Ini: <strong className="text-[#0051d5]">{previewReq.status}</strong>
              </div>
              {previewReq.rejectionNote && (
                <div className="p-2.5 rounded bg-red-50 border border-red-200 text-[#ba1a1a] mt-2">
                  Catatan Evaluasi Owner: {previewReq.rejectionNote}
                </div>
              )}
            </div>

            {previewReq.actionType === 'payroll' && (() => {
              const strictMatched = payrollItems.filter((p) => {
                const per = p.period || 'Oktober 2026';
                const m = parsePeriodMeta(per);
                return previewReq.title.includes(per) || previewReq.batchTag === `#PAY-${m.year}-${m.mm}-B1`;
              });
              const displayItems =
                strictMatched.length > 0
                  ? strictMatched
                  : payrollItems.filter((p) => (p.period || 'Oktober 2026') === activePayrollPeriod);
              return (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-50 px-4 py-2.5 text-xs font-bold text-[#091426] border-b border-slate-200">
                    Rekapitulasi Gaji {displayItems.length} Karyawan (Data Payroll Tervalidasi)
                  </div>
                  <div className="divide-y divide-slate-100 text-xs max-h-60 overflow-y-auto">
                    {displayItems.map((item, idx) => (
                      <div key={item.id} className="flex items-center justify-between px-4 py-2">
                        <span className="text-[#434750]">
                          {idx + 1}. {item.employeeName} ({item.jabatan})
                        </span>
                        <span className="font-mono-num font-bold text-[#091426]">
                          {formatRupiah(calculatePayrollDerived(item).totalThp)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {previewReq.highlights && previewReq.highlights.length > 0 && (
              <div className="border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="font-bold text-[#091426]">Rincian Pos Pengajuan</div>
                {previewReq.highlights.map((h) => (
                  <div key={h.label} className="flex justify-between py-1 border-b border-slate-100 last:border-none">
                    <span className="text-[#434750]">{h.label}</span>
                    <span className="font-mono-num font-bold text-[#091426]">{h.value}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              {previewReq.status === 'Menunggu Approval' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = previewReq;
                    setPreviewReq(null);
                    setAuthModalReq(target);
                    setPinInput('123456');
                  }}
                  className="px-4 py-2 bg-[#0051d5] hover:bg-[#0044b5] text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
                >
                  Lanjut ke Otorisasi PIN
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreviewReq(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#091426] rounded-lg text-xs font-semibold cursor-pointer"
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>

      {/* Modal Tolak / Revisi */}
      <ModalWrapper
        open={Boolean(rejectModalReq)}
        onClose={() => setRejectModalReq(null)}
        title="Tolak / Kembalikan untuk Revisi"
        subtitle={rejectModalReq ? `${rejectModalReq.id} • ${rejectModalReq.shortTitle}` : undefined}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">
              Catatan Revisi / Alasan Penolakan Owner
            </label>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Mohon lampirkan ulang penawaran vendor pembanding sebelum otorisasi."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ba1a1a]/30"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectModalReq(null)}
              className="px-4 py-2 text-xs font-semibold bg-slate-100 text-[#434750] rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold bg-[#ba1a1a] text-white rounded-lg cursor-pointer"
            >
              Kembalikan untuk Revisi
            </button>
          </div>
        </form>
      </ModalWrapper>
    </div>
  );
};
