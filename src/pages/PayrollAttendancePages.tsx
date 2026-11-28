import React, { useMemo, useState } from 'react';
import {
  getCalendarMonthStats,
  getMonthlyWorkingDays,
  getNextPeriodLabel,
  getScheduledDaysUpToDate,
  INDONESIAN_MONTHS,
  isSevenDayShiftRole,
  parsePeriodMeta,
  useApp,
} from '../context/AppContext';
import { AttendanceRecord, TimeRule } from '../types';
import { calculateLatePenalty } from '../utils/accounting';
import { downloadCSV, formatRupiah } from '../utils/format';
import { ModalWrapper, PrintIcon } from '../components/CommonUI';

/* ============================================================================
   1. TIME MANAGEMENT (time_management)
============================================================================ */
export const TimeManagementPage: React.FC = () => {
  const { timeRules, penaltyPolicy, positions, saveTimeRule, updatePenaltyPolicy, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('Semua');
  const [exportDropdown, setExportDropdown] = useState(false);

  const [penaltyModalOpen, setPenaltyModalOpen] = useState(false);
  const [policyDraft, setPolicyDraft] = useState(penaltyPolicy);
  const [ruleModal, setRuleModal] = useState<{ open: boolean; isNew: boolean; data: TimeRule } | null>(null);
  const [detailRule, setDetailRule] = useState<TimeRule | null>(null);

  const filtered = timeRules.filter((t) => {
    const q = search.toLowerCase();
    const matchQ = !q || t.id.toLowerCase().includes(q) || t.jabatanName.toLowerCase().includes(q);
    const matchType = typeFilter === 'Semua' || t.hariKerjaType === typeFilter;
    return matchQ && matchType;
  });

  const handleOpenAddRule = () => {
    const nextNum = String(timeRules.length + 1).padStart(3, '0');
    setRuleModal({
      open: true,
      isNew: true,
      data: {
        id: `TM-${nextNum}`,
        jabatanId: 'JBT-06',
        jabatanName: 'Programmer Staff',
        jamEfektif: '8 Jam / Hari',
        jamMinggu: '40 Jam per Minggu',
        hariKerja: '6 Hari (Senin - Sabtu)',
        hariKerjaType: '6 Hari',
        jamOperasional: '08:30 s/d 17:30',
        status: 'AKTIF',
      },
    });
  };

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleModal) return;
    saveTimeRule(ruleModal.data, ruleModal.isNew);
    setRuleModal(null);
  };

  const handleSavePenalty = (e: React.FormEvent) => {
    e.preventDefault();
    updatePenaltyPolicy(policyDraft);
    setPenaltyModalOpen(false);
  };

  const handleExport = (type: 'pdf' | 'xlsx') => {
    setExportDropdown(false);
    if (type === 'pdf') {
      window.print();
      showToast('Ekspor PDF Regulasi', 'Dokumen regulasi jadwal kerja dibuka untuk dicetak.');
      return;
    }
    downloadCSV(
      'master_time_management.csv',
      ['ID_TM', 'ID Jabatan', 'Nama Jabatan', 'Jam Efektif', 'Jam/Minggu', 'Hari Kerja', 'Jam Operasional', 'Status'],
      filtered.map((t) => [t.id, t.jabatanId, t.jabatanName, t.jamEfektif, t.jamMinggu, t.hariKerja, t.jamOperasional, t.status])
    );
    showToast('Ekspor Excel Berhasil', 'Kebijakan Time Management berhasil diunduh.');
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            Pengaturan Jadwal Kerja &amp; Shift Jabatan
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
            Sinkronisasi aturan MTM ke 14 mesin fingerprint cabang &amp; Cloud GPS
          </p>
        </div>
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPolicyDraft(penaltyPolicy);
              setPenaltyModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 rounded-lg bg-white hover:bg-slate-50 text-[#091426] text-[11px] font-semibold border border-slate-200 shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-amber-600">payments</span>
            <span>Atur Denda Keterlambatan</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportDropdown(!exportDropdown)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 rounded-lg bg-[#EFF7F5] hover:bg-[#E1F0EC] text-[#0F766E] text-[11px] font-semibold border border-[#C3E0D8] shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px] text-[#0F766E]">file_download</span>
              <span>Ekspor Kebijakan</span>
              <span className="material-symbols-outlined text-[15px] text-[#0F766E]">arrow_drop_down</span>
            </button>
            {exportDropdown && (
              <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl shadow-[0_10px_25px_rgba(9,20,38,0.12)] border border-slate-200 py-1.5 z-30">
                <button
                  type="button"
                  onClick={() => handleExport('pdf')}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#091426] hover:bg-slate-50 cursor-pointer text-left transition-colors"
                >
                  <span className="material-symbols-outlined text-red-600 text-[18px]">picture_as_pdf</span>
                  <span>Ekspor PDF Regulasi</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('xlsx')}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#091426] hover:bg-slate-50 cursor-pointer text-left transition-colors"
                >
                  <span className="material-symbols-outlined text-emerald-600 text-[18px]">table_view</span>
                  <span>Format Excel (.xlsx)</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleOpenAddRule}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#2554B0] hover:bg-[#1E4491] text-white text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">add_circle</span>
            <span>Tambah Aturan Jam Kerja</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Skema Terdefinisi</span>
            <div className="text-xl font-extrabold font-mono-num text-[#091426] mt-1.5 tabular-nums">{timeRules.length} Skema Jabatan</div>
            <div className="flex items-center gap-1 text-xs text-emerald-700 font-medium mt-1.5">
              <span className="material-symbols-outlined text-[14px]">verified</span>
              <span>Mencakup 100% Struktur Master</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">schedule</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Rata-Rata Jam / Minggu</span>
            <div className="text-xl font-extrabold font-mono-num text-[#091426] mt-1.5 tabular-nums">41.6 Jam Reguler</div>
            <div className="text-xs text-slate-500 mt-1.5">Sesuai PP No. 35/2021 Kemenaker</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#eff4ff] text-[#091426] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">pace</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Grace Period Toleransi</span>
            <div className="text-xl font-extrabold font-mono-num text-amber-700 mt-1.5 tabular-nums">{penaltyPolicy.graceMinutes} Menit Standar</div>
            <button
              type="button"
              onClick={() => {
                setPolicyDraft(penaltyPolicy);
                setPenaltyModalOpen(true);
              }}
              className="text-xs text-[#0051d5] font-semibold mt-1.5 inline-flex items-center gap-0.5 hover:underline cursor-pointer"
            >
              <span>Denda aktif mulai menit {penaltyPolicy.graceMinutes + 1} • Atur Denda</span>
              <span className="material-symbols-outlined text-[14px]">chevron_right</span>
            </button>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">gavel</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Status Biometrik &amp; GPS</span>
            <div className="text-xl font-extrabold text-emerald-700 mt-1.5">Online Active</div>
            <button
              type="button"
              onClick={() =>
                showToast('Sinkronisasi Biometrik', '14 Terminal Fingerprint & GPS berhasil disinkronkan.')
              }
              className="text-xs text-[#0051d5] font-semibold mt-1.5 hover:underline cursor-pointer"
            >
              14 Terminal • Sinkron Sekarang
            </button>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">fingerprint</span>
          </div>
        </div>
      </div>

      {/* Visualisasi Distribusi Jam Kerja */}
      <div className="bg-white rounded-xl p-6 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#091426]">
              Visualisasi Distribusi Jam Kerja &amp; Rentang Operasional
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Matriks jam kehadiran kantor vs fleksibilitas core hours dan pembagian shift toko.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[680px] space-y-2 text-xs">
            <div className="grid grid-cols-12 text-slate-500 font-mono-num text-[11px] pb-2 border-b border-slate-200/80">
              <div className="col-span-4 font-sans font-bold uppercase tracking-wider">Jabatan &amp; Skema</div>
              <div className="col-span-6 flex justify-between px-2 font-semibold">
                <span>08:00</span>
                <span>10:00</span>
                <span>12:00</span>
                <span>14:00</span>
                <span>16:00</span>
                <span>18:00</span>
                <span>20:00</span>
              </div>
              <div className="col-span-2 text-right font-sans font-bold uppercase tracking-wider">Durasi Efektif</div>
            </div>
            {timeRules.map((rule) => {
              const isSpg = rule.hariKerjaType === '7 Hari';
              const isMarketingSpec = rule.jabatanId === 'JBT-04';
              return (
                <div key={rule.id} className="grid grid-cols-12 items-center py-2 border-b border-slate-100 last:border-b-0">
                  <div className="col-span-4 pr-3">
                    <span className="font-semibold text-[#091426]">{rule.jabatanId} {rule.jabatanName}</span>
                    <div className="text-[11px] text-slate-500 mt-0.5">{rule.jamOperasional} ({rule.hariKerjaType})</div>
                  </div>
                  <div className="col-span-6 px-2">
                    <div className="h-7 bg-slate-100 rounded-md relative overflow-hidden flex items-center border border-slate-200/60">
                      {isSpg ? (
                        <>
                          <div className="absolute left-[0%] w-[55%] h-full bg-[#0051d5]/90 text-white text-[10px] font-semibold flex items-center justify-center rounded-l">
                            Shift 1: 08-16
                          </div>
                          <div className="absolute left-[38%] w-[62%] h-full bg-amber-500/90 text-white text-[10px] font-semibold flex items-center justify-center rounded-r">
                            Shift 2: 13-21
                          </div>
                        </>
                      ) : isMarketingSpec ? (
                        <div className="ml-[8%] w-[68%] h-full bg-[#3B5998] text-white text-[10px] font-semibold flex items-center justify-center rounded">
                          09:00 — Regular Client Visiting — 18:00
                        </div>
                      ) : (
                        <div className="ml-[4%] w-[68%] h-full bg-[#0051d5] text-white text-[10px] font-semibold flex items-center justify-center rounded">
                          08:30 — 9 Jam (Istirahat 1 Jam) — 17:30
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="col-span-2 text-right font-mono-num font-bold text-[#091426] tabular-nums">
                    {isSpg ? '48 Jam / Mgg*' : '40 Jam / Mgg'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compliance Note */}
        <div className="p-4 rounded-xl bg-slate-50/90 border border-slate-200/80 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-[#091426]">
            <span className="material-symbols-outlined text-[18px] text-[#0051d5]">gavel</span>
            <span>Kepatuhan Regulasi Ketenagakerjaan PP No. 35 Tahun 2021</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-600 leading-relaxed">
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-emerald-600 text-[16px] mt-0.5">check_circle</span>
              <div>
                <strong className="text-[#091426]">Sistem 6 Hari Kerja (Headquarter) • 7 Jam / Hari:</strong> Maksimal 40 jam per minggu (Senin - Sabtu) dengan waktu istirahat 1 hari kerja (Minggu).
              </div>
            </div>
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[#0051d5] text-[16px] mt-0.5">schedule</span>
              <div>
                <strong className="text-[#091426]">Sistem 7 Hari Shift Toko (Operasional):</strong> Rotasi 1 hari off berkala. Kelebihan di atas 40 jam/minggu pada JBT-05 (SPG) otomatis masuk kategori lembur reguler.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Master Time Management Table */}
      <div className="bg-white rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 overflow-hidden">
        <div className="p-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[16px]">search</span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ID TM atau nama jabatan..."
                className="w-full pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] font-semibold focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Tipe Hari Kerja</option>
              <option value="6 Hari">6 Hari Kerja (Senin - Sabtu)</option>
              <option value="7 Hari">7 Hari Operasional (Shift Toko)</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTypeFilter('Semua');
              }}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-slate-50/80 hover:bg-slate-100 text-slate-600 border border-slate-200 transition-colors cursor-pointer"
              title="Reset Filter"
            >
              <span className="material-symbols-outlined text-[18px]">restart_alt</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">ID_TM</th>
                <th className="py-3 px-4">ID Jabatan &amp; Nama</th>
                <th className="py-3 px-4">Jam Kerja Efektif</th>
                <th className="py-3 px-4">Hari Kerja</th>
                <th className="py-3 px-4">Jam Operasional</th>
                <th className="py-3 px-4">Status Kebijakan</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((rule) => (
                <tr key={rule.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3 px-4 font-mono-num font-bold text-[#091426] whitespace-nowrap">{rule.id}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#091426]">{rule.jabatanId} {rule.jabatanName}</div>
                    {rule.shiftNote && <div className="text-[11px] text-amber-700 font-semibold mt-0.5">{rule.shiftNote}</div>}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#091426]">{rule.jamEfektif}</div>
                    <div className="text-[11px] text-slate-500">{rule.jamMinggu}</div>
                  </td>
                  <td className="py-3 px-4 text-[#091426]">{rule.hariKerja}</td>
                  <td className="py-3 px-4 font-mono-num text-xs text-[#091426] whitespace-nowrap">{rule.jamOperasional}</td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                      {rule.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setRuleModal({ open: true, isNew: false, data: { ...rule } })}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#091426] hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Edit Aturan"
                      >
                        <span className="material-symbols-outlined text-[18px]">edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailRule(rule)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0051d5] hover:bg-[#eff4ff] transition-colors cursor-pointer"
                        title="Lihat Detail"
                      >
                        <span className="material-symbols-outlined text-[18px]">visibility</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-200/80 text-xs text-slate-500">
          Menampilkan {filtered.length} dari {timeRules.length} Skema Master Time Management | Semua jabatan telah terpetakan regulasi presensi
        </div>
      </div>

      {/* Modal Denda Keterlambatan */}
      <ModalWrapper open={penaltyModalOpen} onClose={() => setPenaltyModalOpen(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleSavePenalty} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
            <h3 className="text-base font-bold text-[#091426]">Atur Skema Denda Keterlambatan</h3>
            <button type="button" onClick={() => setPenaltyModalOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer">
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-[#091426] mb-1.5">Toleransi Grace Period (Menit)</label>
              <input
                type="number"
                min={0}
                value={policyDraft.graceMinutes}
                onChange={(e) => setPolicyDraft({ ...policyDraft, graceMinutes: Number(e.target.value) })}
                className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Tingkat 1 Maks (Menit)</label>
                <input
                  type="number"
                  value={policyDraft.tier1MaxMinutes}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, tier1MaxMinutes: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Denda Tingkat 1 (Rp)</label>
                <input
                  type="number"
                  value={policyDraft.tier1Amount}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, tier1Amount: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Tingkat 2 Maks (Menit)</label>
                <input
                  type="number"
                  value={policyDraft.tier2MaxMinutes}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, tier2MaxMinutes: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Denda Tingkat 2 (Rp)</label>
                <input
                  type="number"
                  value={policyDraft.tier2Amount}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, tier2Amount: Number(e.target.value) })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#091426] mb-1.5">Aturan Keterlambatan Berat (&gt;60 Menit)</label>
              <input
                type="text"
                value={policyDraft.tier3Rule}
                onChange={(e) => setPolicyDraft({ ...policyDraft, tier3Rule: e.target.value })}
                className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/80">
            <button type="button" onClick={() => setPenaltyModalOpen(false)} className="px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer">
              Batal
            </button>
            <button type="submit" className="px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer">
              Simpan Kebijakan
            </button>
          </div>
        </form>
      </ModalWrapper>

      {/* Add/Edit Rule Modal */}
      <ModalWrapper open={Boolean(ruleModal)} onClose={() => setRuleModal(null)} maxWidthClass="max-w-md">
        {ruleModal && (
          <form onSubmit={handleSaveRule} className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <h3 className="text-base font-bold text-[#091426]">
                {ruleModal.isNew ? 'Tambah Aturan Jam Kerja' : `Edit Aturan ${ruleModal.data.id}`}
              </h3>
              <button type="button" onClick={() => setRuleModal(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Jabatan</label>
                <select
                  value={ruleModal.data.jabatanId}
                  onChange={(e) => {
                    const pos = positions.find((p) => p.id === e.target.value);
                    setRuleModal({
                      ...ruleModal,
                      data: { ...ruleModal.data, jabatanId: e.target.value, jabatanName: pos?.name || ruleModal.data.jabatanName },
                    });
                  }}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer transition-all"
                >
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} - {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Tipe Hari Kerja</label>
                <select
                  value={ruleModal.data.hariKerjaType}
                  onChange={(e) =>
                    setRuleModal({
                      ...ruleModal,
                      data: {
                        ...ruleModal.data,
                        hariKerjaType: e.target.value as '6 Hari' | '7 Hari',
                        hariKerja: e.target.value === '7 Hari' ? '7 Hari (Senin - Minggu)' : '6 Hari (Senin - Sabtu)',
                      },
                    })
                  }
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer transition-all"
                >
                  <option value="6 Hari">6 Hari Kerja (Senin - Sabtu)</option>
                  <option value="7 Hari">7 Hari Operasional (Shift Toko)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Jam Operasional</label>
                <input
                  type="text"
                  value={ruleModal.data.jamOperasional}
                  onChange={(e) => setRuleModal({ ...ruleModal, data: { ...ruleModal.data, jamOperasional: e.target.value } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Jam Efektif</label>
                <input
                  type="text"
                  value={ruleModal.data.jamEfektif}
                  onChange={(e) => setRuleModal({ ...ruleModal, data: { ...ruleModal.data, jamEfektif: e.target.value } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/80">
              <button type="button" onClick={() => setRuleModal(null)} className="px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer">
                Batal
              </button>
              <button type="submit" className="px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer">
                Simpan Aturan
              </button>
            </div>
          </form>
        )}
      </ModalWrapper>

      {/* Detail Rule Modal */}
      <ModalWrapper open={Boolean(detailRule)} onClose={() => setDetailRule(null)} maxWidthClass="max-w-md">
        {detailRule && (
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <h3 className="text-base font-bold text-[#091426]">Detail Jadwal {detailRule.id}</h3>
              <button type="button" onClick={() => setDetailRule(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="bg-slate-50/90 border border-slate-200/80 p-4 rounded-xl space-y-2 text-xs text-slate-600">
              <div><strong className="text-[#091426]">Jabatan:</strong> {detailRule.jabatanId} {detailRule.jabatanName}</div>
              <div><strong className="text-[#091426]">Jam Kerja:</strong> {detailRule.jamEfektif} ({detailRule.jamMinggu})</div>
              <div><strong className="text-[#091426]">Hari Kerja:</strong> {detailRule.hariKerja}</div>
              <div><strong className="text-[#091426]">Operasional:</strong> {detailRule.jamOperasional}</div>
              <div><strong className="text-[#091426]">Kebijakan Denda:</strong> Toleransi {penaltyPolicy.graceMinutes} menit</div>
            </div>
            <div className="flex justify-end pt-2">
              <button type="button" onClick={() => setDetailRule(null)} className="px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold transition-colors cursor-pointer">
                Tutup
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
   2. DATA PRESENSI (data_presensi)
============================================================================ */
export const DataPresensiPage: React.FC = () => {
  const {
    attendance,
    payrollItems,
    employees,
    positions,
    timeRules,
    penaltyPolicy,
    activePayrollPeriod,
    availablePayrollPeriods,
    selectOrGeneratePayrollPeriod,
    saveAttendance,
    syncAttendanceMachines,
    setPayrollRoute,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [jabatanFilter, setJabatanFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [thpLocked, setThpLocked] = useState(false);

  const [modal, setModal] = useState<{ open: boolean; isNew: boolean; data: AttendanceRecord } | null>(null);

  const periodMeta = parsePeriodMeta(activePayrollPeriod);
  const displayPeriodLabel = useMemo(() => {
    if (!dateFilter) return activePayrollPeriod;
    const p = dateFilter.split('-');
    if (p.length !== 3) return activePayrollPeriod;
    return `${INDONESIAN_MONTHS[Math.max(0, Math.min(11, (Number(p[1]) || 10) - 1))]} ${p[0]}`;
  }, [dateFilter, activePayrollPeriod]);
  const calendarStats = getCalendarMonthStats(displayPeriodLabel);
  const periodAttendance = attendance.filter((a) => !a.isDailyLog && (a.period || 'Oktober 2026') === activePayrollPeriod);

  const latestPeriod = availablePayrollPeriods[availablePayrollPeriods.length - 1] || 'Oktober 2026';
  const latestPeriodItems = payrollItems.filter((p) => (p.period || 'Oktober 2026') === latestPeriod);
  const canUnlockNextMonth =
    latestPeriodItems.length > 0 &&
    latestPeriodItems.every((p) => p.statusPayroll === 'Selesai' && p.statusExpenditure === 'Lunas Ditransfer');
  const nextPeriod = getNextPeriodLabel(latestPeriod);

  const formatIsoDisplay = (iso: string) => {
    const parts = iso.split('-');
    if (parts.length !== 3) return periodMeta.defaultDisplayDate;
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
    return `${parts[2]} ${shortMonths[mIdx]} ${parts[0]}`;
  };

  const dailyRecordsForSelectedDate = useMemo(() => {
    if (!dateFilter) return [];
    const parts = dateFilter.split('-');
    if (parts.length !== 3) return [];
    const [yStr, mStr, dStr] = parts;
    const yNum = Number(yStr) || 2026;
    const mNum = Number(mStr) || 10;
    const dNum = Number(dStr) || 1;
    const targetPeriodLabel = `${INDONESIAN_MONTHS[Math.max(0, Math.min(11, mNum - 1))]} ${yStr}`;
    const displayDate = formatIsoDisplay(dateFilter);
    const daysInTargetMonth = new Date(yNum, mNum, 0).getDate();
    const isSelectedSunday = new Date(yNum, mNum - 1, dNum).getDay() === 0;

    const storedForDate = attendance.filter((a) => {
      const recIso = a.date || parsePeriodMeta(a.period || 'Oktober 2026').defaultIsoDate;
      return recIso === dateFilter && Boolean(a.isDailyLog);
    });

    const activeEmps = employees.filter((e) => e.status === 'Aktif');
    const sourceEmps = activeEmps.length > 0 ? activeEmps : employees;

    interface DailyDraft {
      idx: number;
      emp: (typeof sourceEmps)[number];
      isSpg: boolean;
      matchedRule: (typeof timeRules)[number] | undefined;
      fullMonthTargetHari: number;
      cumulativeHadir: number;
      existing?: AttendanceRecord;
      isSundayOff: boolean;
      isCuti: boolean;
      isSakit: boolean;
      isLate: boolean;
      lateMinutes: number;
      dendaTelat: number;
      status: AttendanceRecord['status'];
      jamMasuk: string;
    }

    const drafts: DailyDraft[] = sourceEmps.map((emp, idx) => {
      const isSpg = isSevenDayShiftRole(emp.jabatan, timeRules);
      const matchedRule = timeRules.find(
        (r) => r.jabatanId === emp.jabatanId || r.jabatanName.toLowerCase() === emp.jabatan.toLowerCase()
      );
      const fullMonthTargetHari = getMonthlyWorkingDays(targetPeriodLabel, isSpg);

      const periodPayroll = payrollItems.find(
        (p) => p.employeeId === emp.id && (p.period || 'Oktober 2026') === targetPeriodLabel
      );
      const periodRecap = attendance.find(
        (a) => !a.isDailyLog && a.employeeId === emp.id && (a.period || 'Oktober 2026') === targetPeriodLabel
      );

      const seed = (idx + mNum) % 5;
      const defaultAbsent = isSpg ? (seed === 4 ? 3 : 2) : seed === 4 && idx > 1 ? 2 : seed === 2 ? 1 : 0;
      const recapScheduled = periodRecap
        ? getScheduledDaysUpToDate(
            periodRecap.date || parsePeriodMeta(targetPeriodLabel).defaultIsoDate,
            isSpg
          )
        : fullMonthTargetHari;
      const plannedAbsentCount = periodRecap
        ? Math.max(0, recapScheduled - periodRecap.hariHadir)
        : periodPayroll
        ? Math.max(0, periodPayroll.totalHari - periodPayroll.hariHadir)
        : defaultAbsent;

      // Scheduled working days in month placed from day 6..23 so day 1..5 start cleanly at 1/27, 3/25, etc.
      const workingDaysInMonth: number[] = [];
      for (let d = 1; d <= daysInTargetMonth; d++) {
        if (isSpg || new Date(yNum, mNum - 1, d).getDay() !== 0) {
          workingDaysInMonth.push(d);
        }
      }
      const workingPoolForAbsent = workingDaysInMonth.filter((d) => d >= 6 && d <= 23);
      const absentPool = workingPoolForAbsent.length >= plannedAbsentCount ? workingPoolForAbsent : workingDaysInMonth;

      const absentDays = new Set<number>();
      for (let k = 0; k < plannedAbsentCount && absentPool.length > 0; k++) {
        const slotIdx = Math.min(
          absentPool.length - 1,
          (idx * 3 + k * 5) % absentPool.length
        );
        absentDays.add(absentPool[slotIdx]);
      }

      // Apply any explicit daily logs saved by the user for this employee in this month
      const dailyOverrides = attendance.filter(
        (a) => a.isDailyLog && a.employeeId === emp.id && (a.period || targetPeriodLabel) === targetPeriodLabel
      );
      const overrideMap = new Map<number, AttendanceRecord>();
      dailyOverrides.forEach((ov) => {
        const dayPart = Number(ov.date?.split('-')[2]);
        if (dayPart >= 1) overrideMap.set(dayPart, ov);
      });

      let absentUpToD = 0;
      for (let day = 1; day <= dNum; day++) {
        if (!isSpg && new Date(yNum, mNum - 1, day).getDay() === 0) continue;
        const ov = overrideMap.get(day);
        if (ov) {
          if (ov.status === 'Izin / Cuti' || ov.status === 'Sakit (Dispensasi)' || ov.status === 'Alpha') {
            absentUpToD += 1;
          }
        } else if (absentDays.has(day)) {
          absentUpToD += 1;
        }
      }

      const scheduledUpToD = getScheduledDaysUpToDate(dateFilter, isSpg);
      const cumulativeHadir = Math.max(0, Math.min(fullMonthTargetHari, scheduledUpToD - absentUpToD));
      const existing = storedForDate.find((s) => s.employeeId === emp.id);

      const isSundayOff = isSelectedSunday && !isSpg;
      const isTodayAbsent = !isSundayOff && absentDays.has(dNum);
      const absentArray = Array.from(absentDays);
      const isSecondAbsentDay = isTodayAbsent && absentArray.indexOf(dNum) === absentArray.length - 1 && isSpg;
      const isCuti = isTodayAbsent && !isSecondAbsentDay;
      const isSakit = isTodayAbsent && isSecondAbsentDay;

      const lateSeed = (idx * 5 + dNum * 3 + mNum) % 7;
      const isLate = !isSundayOff && !isTodayAbsent && lateSeed === 2;
      const lateMinutes = isLate ? (dNum % 2 === 0 ? 18 : 25) : 0;
      const dendaTelat = isLate ? calculateLatePenalty(lateMinutes, 250000, penaltyPolicy) : 0;
      const status: AttendanceRecord['status'] = isSundayOff
        ? 'Libur Minggu'
        : isCuti
        ? 'Izin / Cuti'
        : isSakit
        ? 'Sakit (Dispensasi)'
        : isLate
        ? 'Hadir - Terlambat'
        : 'Hadir Tepat Waktu';

      const jamMasuk =
        isSundayOff || isCuti || isSakit
          ? '– : –'
          : isLate
          ? '08:48'
          : isSpg
          ? '08:00'
          : `08:0${(idx + dNum) % 9}`;

      return {
        idx,
        emp,
        isSpg,
        matchedRule,
        fullMonthTargetHari,
        cumulativeHadir,
        existing,
        isSundayOff,
        isCuti,
        isSakit,
        isLate,
        lateMinutes,
        dendaTelat,
        status,
        jamMasuk,
      };
    });

    // Pass 2: Pick rotating overtime employees per date so every working day has a distinct mix of OT & non-OT employees
    const presentDraftIndices = drafts
      .filter((d) => !d.existing && !d.isSundayOff && !d.isCuti && !d.isSakit)
      .map((d) => d.idx);

    const otDraftIndices = new Set<number>();
    if (presentDraftIndices.length === 1) {
      if ((dNum + mNum) % 2 === 0) {
        otDraftIndices.add(presentDraftIndices[0]);
      }
    } else if (presentDraftIndices.length >= 2) {
      const n = presentDraftIndices.length;
      const targetOtCount = n <= 3 ? 1 : (dNum + mNum) % 2 === 0 ? 3 : 2;
      const startSlot = (dNum * 3 + mNum * 5 + yNum) % n;
      const jump = n > 4 ? (dNum % 3) + 1 : 1;
      let cursor = startSlot;
      let guard = 0;
      while (otDraftIndices.size < targetOtCount && guard < n * 2) {
        otDraftIndices.add(presentDraftIndices[cursor % n]);
        cursor += jump;
        if (guard > 0 && cursor % n === startSlot) {
          cursor += 1;
        }
        guard += 1;
      }
    }

    const merged: AttendanceRecord[] = drafts.map((d) => {
      if (d.existing) {
        return {
          ...d.existing,
          hariHadir: d.cumulativeHadir,
          totalHariKerja: d.fullMonthTargetHari,
          totalJam: d.cumulativeHadir * 8 + (d.existing.lemburJam || 0),
          date: dateFilter,
          displayDate,
          isDailyLog: true,
        };
      }

      const isOffToday = d.isSundayOff || d.isCuti || d.isSakit;
      const hasDailyOt = !isOffToday && otDraftIndices.has(d.idx);
      const dailyOtHours = hasDailyOt ? ((d.idx + dNum + mNum) % 3) + 1 : 0;
      const exitHour = 17 + dailyOtHours;
      const exitMin = hasDailyOt
        ? String(15 + ((d.idx * 7 + dNum * 3) % 25)).padStart(2, '0')
        : String(8 + ((d.idx * 5 + dNum) % 18)).padStart(2, '0');
      const jamKeluar = isOffToday ? '– : –' : `${exitHour}:${exitMin}`;

      return {
        id: `PRS-${dStr}${mStr}-${String(d.idx + 1).padStart(3, '0')}`,
        employeeId: d.emp.id,
        employeeName: d.emp.name.split(',')[0],
        nik: `HCM-${mStr}${String(d.idx + 1).padStart(2, '0')}`,
        jabatan: d.emp.jabatan,
        tmId: d.matchedRule?.id || `TM-00${(d.idx % 5) + 1}`,
        jamMasuk: d.jamMasuk,
        jamKeluar,
        lateMinutes: d.lateMinutes,
        dendaTelat: d.dendaTelat,
        cutiIzin: d.isSundayOff
          ? 'Libur Mingguan (Hari Minggu)'
          : d.isCuti
          ? d.isSpg
            ? 'Rotasi Off-Shift'
            : 'Cuti Tahunan (1 Hari)'
          : d.isSakit
          ? 'Dispensasi Sakit'
          : isSelectedSunday && d.isSpg
          ? 'Masuk Shift Minggu'
          : '-',
        status: d.status,
        hariHadir: d.cumulativeHadir,
        totalHariKerja: d.fullMonthTargetHari,
        totalJam: d.cumulativeHadir * 8 + dailyOtHours,
        lemburJam: dailyOtHours,
        sourceIcon: d.isLate ? 'gps_fixed' : isOffToday ? 'description' : 'fingerprint',
        period: targetPeriodLabel,
        date: dateFilter,
        displayDate,
        isDailyLog: true,
      };
    });

    // Include any manually entered daily logs on this exact date whose employeeId wasn't in sourceEmps
    const extraStored = storedForDate.filter((s) => !sourceEmps.some((e) => e.id === s.employeeId));
    return [...extraStored, ...merged];
  }, [dateFilter, attendance, payrollItems, employees, timeRules, penaltyPolicy]);

  const activeAttendanceDataset = dateFilter ? dailyRecordsForSelectedDate : periodAttendance;

  const filtered = activeAttendanceDataset.filter((a) => {
    const q = search.toLowerCase();
    const matchQ = !q || a.id.toLowerCase().includes(q) || a.employeeName.toLowerCase().includes(q) || a.nik.toLowerCase().includes(q);
    const matchJab = jabatanFilter === 'Semua' || a.jabatan === jabatanFilter;
    const matchStat =
      statusFilter === 'Semua'
        ? true
        : statusFilter === 'Lembur'
        ? a.lemburJam > 0
        : a.status === statusFilter;
    return matchQ && matchJab && matchStat;
  });

  const totalDenda = activeAttendanceDataset.reduce((s, a) => s + a.dendaTelat, 0);
  const lateCases = activeAttendanceDataset.filter((a) => a.lateMinutes > 0).length;
  const cutiCases = activeAttendanceDataset.filter((a) => a.status === 'Izin / Cuti' || a.status === 'Sakit (Dispensasi)').length;
  const overtimeCases = activeAttendanceDataset.filter((a) => a.lemburJam > 0).length;
  const totalLemburJam = activeAttendanceDataset.reduce((s, a) => s + a.lemburJam, 0);
  const totalHariHadir = activeAttendanceDataset.reduce((s, a) => s + a.hariHadir, 0);
  const totalHariKerjaAll = activeAttendanceDataset.reduce((s, a) => s + a.totalHariKerja, 0) || 1;
  const attendanceRate = ((totalHariHadir / totalHariKerjaAll) * 100).toFixed(1);

  const openManualAdd = () => {
    const emp = employees[0];
    const targetIso = dateFilter || periodMeta.defaultIsoDate;
    const isoParts = targetIso.split('-');
    const targetPeriodLabel =
      isoParts.length === 3
        ? `${INDONESIAN_MONTHS[Math.max(0, Math.min(11, (Number(isoParts[1]) || 10) - 1))]} ${isoParts[0]}`
        : activePayrollPeriod;
    const isSpg = isSevenDayShiftRole(emp.jabatan, timeRules);
    const totalTargetDays = getMonthlyWorkingDays(targetPeriodLabel, isSpg);
    const initialHadir = getScheduledDaysUpToDate(targetIso, isSpg);
    const matchedRule = timeRules.find(
      (r) => r.jabatanId === emp.jabatanId || r.jabatanName.toLowerCase() === emp.jabatan.toLowerCase()
    );
    setModal({
      open: true,
      isNew: true,
      data: {
        id: `PRS-${targetIso.split('-')[2] || '24'}${periodMeta.mm}-${String(periodAttendance.length + 1).padStart(3, '0')}`,
        employeeId: emp.id,
        employeeName: emp.name.split(',')[0],
        nik: `HCM-${periodMeta.mm}${String(periodAttendance.length + 1).padStart(2, '0')}`,
        jabatan: emp.jabatan,
        tmId: matchedRule?.id || 'TM-001',
        jamMasuk: '08:10',
        jamKeluar: '17:15',
        lateMinutes: 0,
        dendaTelat: 0,
        cutiIzin: '-',
        status: 'Hadir Tepat Waktu',
        hariHadir: initialHadir,
        totalHariKerja: totalTargetDays,
        totalJam: initialHadir * 8,
        lemburJam: 0,
        sourceIcon: 'fingerprint',
        period: targetPeriodLabel,
        date: targetIso,
        displayDate: formatIsoDisplay(targetIso),
        isDailyLog: Boolean(dateFilter),
      },
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    const denda = calculateLatePenalty(modal.data.lateMinutes, 250000, penaltyPolicy);
    const chosenDate = modal.data.date || periodMeta.defaultIsoDate;
    const lemburVal = Math.max(0, Number(modal.data.lemburJam) || 0);
    saveAttendance(
      {
        ...modal.data,
        period: modal.data.period || activePayrollPeriod,
        date: chosenDate,
        displayDate: formatIsoDisplay(chosenDate),
        dendaTelat: modal.data.lateMinutes > 0 ? denda : 0,
        lemburJam: lemburVal,
        totalJam: (Number(modal.data.hariHadir) || 0) * 8 + lemburVal,
      },
      modal.isNew
    );
    setModal(null);
  };

  const handleExport = () => {
    downloadCSV(
      `rekap_presensi_${activePayrollPeriod.replace(/\s+/g, '_').toLowerCase()}.csv`,
      ['ID Presensi', 'Tanggal', 'Periode', 'NIK', 'Nama', 'Jabatan', 'ID TM', 'Jam Masuk', 'Jam Keluar', 'Lembur (Jam)', 'Terlambat (m)', 'Denda', 'Status', 'Hari Hadir'],
      filtered.map((a) => [
        a.id,
        a.displayDate || periodMeta.defaultDisplayDate,
        a.period || activePayrollPeriod,
        a.nik,
        a.employeeName,
        a.jabatan,
        a.tmId,
        a.jamMasuk,
        a.jamKeluar,
        a.lemburJam,
        a.lateMinutes,
        a.dendaTelat,
        a.status,
        `${a.hariHadir}/${a.totalHariKerja}`,
      ])
    );
    showToast('Ekspor Presensi', `Rekap presensi ${activePayrollPeriod} berhasil diunduh ke format CSV.`);
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Auto-Sync ZKTeco &amp; Mobile GPS: Aktif (12m lalu)
            </span>
          </div>
          <h1 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            Rekapitulasi Presensi
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
            Monitoring log harian &amp; rekap kehadiran karyawan
          </p>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={syncAttendanceMachines}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-white hover:bg-slate-50 text-[#091426] text-[11px] font-semibold border border-slate-200 shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-[#0051d5]">fingerprint</span>
            <span>Tarik Log Mesin</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-white hover:bg-slate-50 text-[#091426] text-[11px] font-semibold border border-slate-200 shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-slate-500">upload_file</span>
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={openManualAdd}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#eff4ff] hover:bg-blue-100 text-[#0051d5] text-[11px] font-semibold border border-blue-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">add</span>
            <span>Input Manual</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setThpLocked(!thpLocked);
              showToast(
                thpLocked ? 'Kunci Presensi Dibuka' : 'Presensi Dikunci & Divalidasi ke THP',
                thpLocked ? 'Log presensi dapat diedit kembali.' : 'Seluruh log kehadiran & denda dikunci ke perhitungan gaji.',
                'info'
              );
              if (!thpLocked) {
                setTimeout(() => setPayrollRoute('pembayaran-gaji'), 900);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">{thpLocked ? 'lock_open' : 'lock'}</span>
            <span>{thpLocked ? 'Buka Kunci THP' : 'Kunci & Validasi THP'}</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tingkat Kehadiran ({activePayrollPeriod})</span>
            <div className="text-xl font-extrabold font-mono-num text-emerald-700 mt-1.5 tabular-nums">{attendanceRate}% <span className="text-xs font-medium">+0.8% MoM</span></div>
            <div className="text-xs text-slate-500 mt-1.5">{totalHariHadir} dari {totalHariKerjaAll} Hari-Orang Terpenuhi</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">how_to_reg</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Keterlambatan</span>
            <div className="text-xl font-extrabold font-mono-num text-amber-700 mt-1.5 tabular-nums">{lateCases} Kasus Terlambat</div>
            <div className="text-xs text-slate-500 mt-1.5">
              Denda Terakumulasi: <strong className="text-red-600 font-mono-num">{formatRupiah(totalDenda)}</strong>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">schedule</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cuti &amp; Izin Disetujui</span>
            <div className="text-xl font-extrabold font-mono-num text-[#091426] mt-1.5 tabular-nums">{cutiCases} Karyawan Tervalidasi</div>
            <div className="text-xs text-slate-500 mt-1.5">Periode {activePayrollPeriod}</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">event_available</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Kesiapan Hitung Gaji</span>
            <div className="text-xl font-extrabold font-mono-num text-[#0051d5] mt-1.5 tabular-nums">100% SIAP THP</div>
            <div className="text-xs text-slate-500 mt-1.5">
              Cut-Off {periodMeta.cutoffDisplayDate} • <span className="font-semibold text-[#6D28D9]">{overtimeCases} Lembur ({totalLemburJam}j)</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">verified</span>
          </div>
        </div>
      </div>

      {canUnlockNextMonth && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-emerald-700 text-[22px] mt-0.5">calendar_add_on</span>
            <div>
              <div className="text-xs font-bold text-emerald-900">
                Penggajian {latestPeriod} Telah Lunas • Siap Lanjut Presensi {nextPeriod}
              </div>
              <p className="text-xs text-emerald-800 mt-0.5">
                Karena seluruh gaji bulan {latestPeriod} sudah dibayar, Anda dapat membuka data presensi &amp; penggajian bulan berikutnya ({nextPeriod}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => selectOrGeneratePayrollPeriod(nextPeriod)}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm shrink-0 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Buka Presensi {nextPeriod}</span>
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </button>
        </div>
      )}

      {/* Policy & Real Calendar Banner */}
      <div className="p-4 rounded-xl bg-[#eff4ff]/60 border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5">
          <span className="material-symbols-outlined text-[#0051d5] text-[20px] shrink-0 mt-0.5">calendar_month</span>
          <div>
            <div className="font-bold text-[#091426]">
              Progress s/d {formatIsoDisplay(dateFilter || periodMeta.defaultIsoDate)} ({displayPeriodLabel}): {getScheduledDaysUpToDate(dateFilter || periodMeta.defaultIsoDate, false)}/{calendarStats.monSatDays} Hari (Senin–Sabtu) • SPG Shift: {getScheduledDaysUpToDate(dateFilter || periodMeta.defaultIsoDate, true)}/{calendarStats.daysInMonth} Hari
            </div>
            <p className="text-slate-600 mt-0.5 leading-relaxed">
              Total hari kerja menyesuaikan kalender bulan {displayPeriodLabel} ({calendarStats.monSatDays} hari Sen–Sab, {calendarStats.daysInMonth} hari shift SPG). Grace Period {penaltyPolicy.graceMinutes} Menit • 16–30 Menit: {formatRupiah(penaltyPolicy.tier1Amount)}.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold shrink-0 whitespace-nowrap">
          <span className="material-symbols-outlined text-[14px]">verified_user</span>
          Modul TM-2026 Terhubung
        </span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 overflow-hidden">
        <div className="p-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[16px]">search</span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ID presensi, nama, atau NIK..."
                className="w-full pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
              />
            </div>
            <select
              value={activePayrollPeriod}
              onChange={(e) => {
                setDateFilter('');
                selectOrGeneratePayrollPeriod(e.target.value);
              }}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              {availablePayrollPeriods.map((per) => (
                <option key={per} value={per}>
                  Periode {per}
                </option>
              ))}
              {canUnlockNextMonth && (
                <option value={nextPeriod}>
                  + {nextPeriod} (Next Bulan)
                </option>
              )}
            </select>
            <div className="flex items-center gap-1.5 bg-slate-50/80 rounded-lg px-2.5 h-9 border border-slate-200">
              <span className="material-symbols-outlined text-[16px] text-[#0051d5]">calendar_today</span>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter Tanggal Presensi"
                className="bg-transparent text-xs font-medium text-[#091426] outline-none cursor-pointer"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-[11px] font-semibold text-red-600 px-1 hover:underline cursor-pointer"
                  title="Tampilkan semua tanggal di bulan ini"
                >
                  Reset
                </button>
              )}
            </div>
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
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Status Absensi</option>
              <option value="Lembur">Ada Lembur (OT)</option>
              <option value="Hadir Tepat Waktu">Hadir Tepat Waktu</option>
              <option value="Hadir - Terlambat">Hadir - Terlambat</option>
              <option value="Izin / Cuti">Izin / Cuti</option>
              <option value="Sakit (Dispensasi)">Sakit (Dispensasi)</option>
              <option value="Libur Minggu">Libur Minggu</option>
            </select>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'Lembur' ? 'Semua' : 'Lembur')}
              className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === 'Lembur'
                  ? 'bg-[#6D28D9] text-white border-[#6D28D9] shadow-sm'
                  : 'bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]'
              }`}
              title="Sorotan baris ungu menandakan karyawan memiliki jam lembur. Klik untuk filter lembur."
            >
              <span className="material-symbols-outlined text-[15px]">more_time</span>
              <span>Lembur ({overtimeCases} • {totalLemburJam}j)</span>
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>
              Menampilkan {filtered.length} entitas ({dateFilter ? formatIsoDisplay(dateFilter) : activePayrollPeriod})
            </span>
            <button type="button" onClick={handleExport} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer" title="Ekspor">
              <span className="material-symbols-outlined text-[18px]">table_view</span>
            </button>
            <button type="button" onClick={() => window.print()} className="p-1.5 rounded-lg bg-[#FAF0EE] hover:bg-[#F3E2DF] text-[#8C3B34] border border-[#E4C7C2] transition-colors cursor-pointer" title="Cetak">
              <PrintIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">ID Presensi</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Karyawan &amp; Jabatan</th>
                <th className="py-3 px-4">ID TM</th>
                <th className="py-3 px-4">Jam Masuk</th>
                <th className="py-3 px-4">Jam Keluar</th>
                <th className="py-3 px-4">Keterlambatan</th>
                <th className="py-3 px-4">Cuti / Izin</th>
                <th className="py-3 px-4">Absensi Status</th>
                <th className="py-3 px-4">Hari Kerja / Hadir</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-xs text-slate-500">
                    Tidak ada log presensi untuk filter tanggal/pencarian yang dipilih pada periode {activePayrollPeriod}.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => {
                  const hasOvertime = a.lemburJam > 0;
                  return (
                    <tr
                      key={a.id}
                      className={`transition-colors ${
                        hasOvertime
                          ? 'bg-[#F6F4FF] hover:bg-[#EDE9FE]/75 shadow-[inset_4px_0_0_0_#7C3AED]'
                          : 'bg-white hover:bg-[#f4f7ff]'
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono-num font-bold text-[#091426]">{a.id}</div>
                        {hasOvertime && (
                          <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#EDE9FE] text-[#6D28D9] border border-[#DDD6FE] text-[10px] font-bold tracking-wide">
                            <span className="material-symbols-outlined text-[12px]">more_time</span>
                            LEMBUR
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-600 whitespace-nowrap">
                        {a.displayDate || periodMeta.defaultDisplayDate}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-[#091426]">{a.employeeName}</span>
                          {hasOvertime && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EDE9FE] text-[#6D28D9] border border-[#DDD6FE]">
                              +{a.lemburJam}j OT
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          NIK: {a.nik} • {a.jabatan}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs text-[#0051d5] font-semibold whitespace-nowrap">{a.tmId}</td>
                      <td className="py-3 px-4 font-mono-num font-semibold text-[#091426] tabular-nums whitespace-nowrap">{a.jamMasuk}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {hasOvertime ? (
                          <div>
                            <div className="font-mono-num font-bold text-[#6D28D9] tabular-nums inline-flex items-center gap-1">
                              <span>{a.jamKeluar}</span>
                              <span className="material-symbols-outlined text-[14px]">alarm_on</span>
                            </div>
                            <div className="text-[10px] font-semibold text-[#6D28D9] mt-0.5">
                              +{a.lemburJam} Jam Lembur
                            </div>
                          </div>
                        ) : (
                          <span className="font-mono-num text-slate-500 tabular-nums">{a.jamKeluar}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className={`font-semibold ${a.lateMinutes > 0 ? 'text-red-600' : 'text-[#091426]'}`}>
                          {a.lateMinutes} Menit
                        </div>
                        <div className={`text-[11px] font-mono-num ${a.dendaTelat > 0 ? 'text-red-600 font-bold' : 'text-slate-500'}`}>
                          Denda: {formatRupiah(a.dendaTelat)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{a.cutiIzin}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                              a.status === 'Hadir Tepat Waktu'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : a.status === 'Hadir - Terlambat'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : a.status === 'Libur Minggu'
                                ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {a.status}
                          </span>
                          {hasOvertime && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDE9FE] text-[#6D28D9] border border-[#C4B5FD] whitespace-nowrap">
                              <span className="material-symbols-outlined text-[13px]">more_time</span>
                              Lembur +{a.lemburJam} Jam
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-mono-num font-bold text-[#091426] tabular-nums whitespace-nowrap">
                          {a.hariHadir} / {a.totalHariKerja} Hari
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                          {isSevenDayShiftRole(a.jabatan, timeRules)
                            ? 'Shift 7 Hari (Sen–Ming)'
                            : `Senin–Sabtu (${Math.round((a.hariHadir / Math.max(1, a.totalHariKerja)) * 100)}%)`}
                        </div>
                        {hasOvertime && (
                          <div className="text-[11px] font-semibold text-[#6D28D9] tabular-nums whitespace-nowrap">
                            {a.totalJam}j Total (+{a.lemburJam}j Lembur)
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            const alreadyStored = attendance.some((x) => x.id === a.id);
                            setModal({ open: true, isNew: !alreadyStored, data: { ...a } });
                          }}
                          className={`inline-flex items-center gap-1 p-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                            hasOvertime
                              ? 'bg-white hover:bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]'
                              : 'bg-slate-50 hover:bg-[#eff4ff] text-[#0051d5] border-slate-200/80'
                          }`}
                          title="Koreksi Log Presensi"
                        >
                          <span className="material-symbols-outlined text-[16px]">edit_note</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Koreksi / Input Manual Modal */}
      <ModalWrapper open={Boolean(modal)} onClose={() => setModal(null)} maxWidthClass="max-w-lg">
        {modal && (
          <form onSubmit={handleSave} className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <h3 className="text-base font-bold text-[#091426]">
                {modal.isNew ? 'Input Presensi Manual' : `Koreksi Log Transaksi Presensi (${modal.data.id})`}
              </h3>
              <button type="button" onClick={() => setModal(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Karyawan</label>
                <select
                  value={modal.data.employeeId}
                  onChange={(e) => {
                    const emp = employees.find((em) => em.id === e.target.value);
                    if (emp) {
                      const targetPeriod = modal.data.period || activePayrollPeriod;
                      const targetIso = modal.data.date || periodMeta.defaultIsoDate;
                      const isSpg = isSevenDayShiftRole(emp.jabatan, timeRules);
                      const nextTotal = getMonthlyWorkingDays(targetPeriod, isSpg);
                      const nextHadir = getScheduledDaysUpToDate(targetIso, isSpg);
                      const matchedRule = timeRules.find(
                        (r) =>
                          r.jabatanId === emp.jabatanId ||
                          r.jabatanName.toLowerCase() === emp.jabatan.toLowerCase()
                      );
                      setModal({
                        ...modal,
                        data: {
                          ...modal.data,
                          employeeId: emp.id,
                          employeeName: emp.name.split(',')[0],
                          jabatan: emp.jabatan,
                          tmId: matchedRule?.id || modal.data.tmId,
                          totalHariKerja: nextTotal,
                          hariHadir: Math.min(nextTotal, nextHadir),
                        },
                      });
                    }
                  }}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer transition-all"
                >
                  {employees.map((em) => (
                    <option key={em.id} value={em.id}>
                      {em.name} ({em.jabatan})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Tanggal Log Presensi</label>
                <input
                  type="date"
                  value={modal.data.date || periodMeta.defaultIsoDate}
                  onChange={(e) => {
                    const iso = e.target.value;
                    const p = iso.split('-');
                    const nextPeriod =
                      p.length === 3
                        ? `${INDONESIAN_MONTHS[Math.max(0, Math.min(11, (Number(p[1]) || 10) - 1))]} ${p[0]}`
                        : modal.data.period || activePayrollPeriod;
                    const isSpg = isSevenDayShiftRole(modal.data.jabatan, timeRules);
                    const nextTotal = getMonthlyWorkingDays(nextPeriod, isSpg);
                    const nextHadir = getScheduledDaysUpToDate(iso, isSpg);
                    setModal({
                      ...modal,
                      data: {
                        ...modal.data,
                        period: nextPeriod,
                        date: iso,
                        displayDate: formatIsoDisplay(iso),
                        totalHariKerja: nextTotal,
                        hariHadir: Math.min(nextTotal, nextHadir),
                      },
                    });
                  }}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Jam Masuk</label>
                <input
                  type="text"
                  value={modal.data.jamMasuk}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, jamMasuk: e.target.value } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Jam Keluar</label>
                <input
                  type="text"
                  value={modal.data.jamKeluar}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, jamKeluar: e.target.value } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Keterlambatan (Menit)</label>
                <input
                  type="number"
                  min={0}
                  value={modal.data.lateMinutes}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, lateMinutes: Number(e.target.value) } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">
                  Hari Hadir (dari {modal.data.totalHariKerja} Hari)
                </label>
                <input
                  type="number"
                  min={0}
                  max={modal.data.totalHariKerja}
                  value={modal.data.hariHadir}
                  onChange={(e) =>
                    setModal({
                      ...modal,
                      data: {
                        ...modal.data,
                        hariHadir: Math.max(0, Math.min(modal.data.totalHariKerja, Number(e.target.value))),
                      },
                    })
                  }
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Jam Lembur (Jam)</label>
                <input
                  type="number"
                  min={0}
                  value={modal.data.lemburJam}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, lemburJam: Math.max(0, Number(e.target.value)) } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#6D28D9] font-semibold font-mono-num focus:bg-white focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#091426] mb-1.5">Status Absensi</label>
                <select
                  value={modal.data.status}
                  onChange={(e) =>
                    setModal({ ...modal, data: { ...modal.data, status: e.target.value as AttendanceRecord['status'] } })
                  }
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer transition-all"
                >
                  <option value="Hadir Tepat Waktu">Hadir Tepat Waktu</option>
                  <option value="Hadir - Terlambat">Hadir - Terlambat</option>
                  <option value="Izin / Cuti">Izin / Cuti</option>
                  <option value="Sakit (Dispensasi)">Sakit (Dispensasi)</option>
                  <option value="Libur Minggu">Libur Minggu</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/80">
              <button type="button" onClick={() => setModal(null)} className="px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer">
                Batal
              </button>
              <button type="submit" className="px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer">
                Simpan &amp; Sinkronkan THP
              </button>
            </div>
          </form>
        )}
      </ModalWrapper>
    </div>
  );
};
