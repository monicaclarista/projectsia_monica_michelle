import React, { useMemo, useState } from 'react';
import { parsePeriodMeta, useApp } from '../context/AppContext';
import { calculatePayrollDerived } from '../utils/accounting';
import { downloadCSV, formatCompactJt, formatRupiah } from '../utils/format';

// Bright, fresh, tasteful palette (cerah tapi tidak norak)
const DONUT_PALETTE = [
  { hex: '#4F8DF5', bgClass: 'bg-[#4F8DF5]' },
  { hex: '#34B3A0', bgClass: 'bg-[#34B3A0]' },
  { hex: '#F0A44B', bgClass: 'bg-[#F0A44B]' },
  { hex: '#E57A77', bgClass: 'bg-[#E57A77]' },
  { hex: '#7B8CDE', bgClass: 'bg-[#7B8CDE]' },
  { hex: '#5EC2D6', bgClass: 'bg-[#5EC2D6]' },
  { hex: '#E2B74B', bgClass: 'bg-[#E2B74B]' },
  { hex: '#A984DC', bgClass: 'bg-[#A984DC]' },
];

export const PayrollDashboard: React.FC<{ isOwner?: boolean }> = ({ isOwner = false }) => {
  const {
    employees,
    positions,
    attendance,
    payrollItems,
    salarySchemes,
    ownerApprovals,
    authorizedPayrollPeriods,
    activePayrollPeriod,
    availablePayrollPeriods,
    selectOrGeneratePayrollPeriod,
    setPayrollRoute,
    setOwnerRoute,
    showToast,
  } = useApp();

  const [exportOpen, setExportOpen] = useState(false);
  const [hoveredEmpId, setHoveredEmpId] = useState<string | null>(null);
  const [hoveredJabatan, setHoveredJabatan] = useState<string | null>(null);

  // 1. Real Employees & Positions Stats
  const activeEmployees = useMemo(() => employees.filter((e) => e.status === 'Aktif'), [employees]);
  const inactiveEmployees = useMemo(() => employees.filter((e) => e.status !== 'Aktif'), [employees]);
  const activePositionsCount = useMemo(
    () => positions.filter((p) => p.status === 'AKTIF').length,
    [positions]
  );

  // 2. Real Payroll Items for Active Period
  const periodPayrollItems = useMemo(
    () => payrollItems.filter((p) => (p.period || 'Oktober 2026') === activePayrollPeriod),
    [payrollItems, activePayrollPeriod]
  );

  const payrollTotals = useMemo(
    () =>
      periodPayrollItems.reduce(
        (acc, item) => {
          const d = calculatePayrollDerived(item);
          acc.gajiPokok += d.gajiPokokEfektif;
          acc.tunjMakan += item.tunjMakan;
          acc.lembur += item.lembur;
          acc.bonus += item.bonus;
          acc.bruto += d.bruto;
          acc.denda += item.dendaTelat;
          acc.bpjs += item.bpjs;
          acc.pph21 += d.pph21;
          acc.potongan += d.totalPotongan;
          acc.thp += d.totalThp;
          return acc;
        },
        {
          gajiPokok: 0,
          tunjMakan: 0,
          lembur: 0,
          bonus: 0,
          bruto: 0,
          denda: 0,
          bpjs: 0,
          pph21: 0,
          potongan: 0,
          thp: 0,
        }
      ),
    [periodPayrollItems]
  );

  const avgGajiPokok =
    periodPayrollItems.length > 0 ? Math.round(payrollTotals.gajiPokok / periodPayrollItems.length) : 0;

  // 3. Real Attendance Stats for Active Period
  const periodAttendance = useMemo(
    () => attendance.filter((a) => (a.period || 'Oktober 2026') === activePayrollPeriod),
    [attendance, activePayrollPeriod]
  );

  const attendanceStats = useMemo(() => {
    const totalHariHadir = periodAttendance.reduce((s, a) => s + a.hariHadir, 0);
    const totalHariKerja = periodAttendance.reduce((s, a) => s + a.totalHariKerja, 0);
    const ratePct = totalHariKerja > 0 ? (totalHariHadir / totalHariKerja) * 100 : 0;
    const tepatWaktu = periodAttendance.filter((a) => a.status === 'Hadir Tepat Waktu').length;
    const terlambat = periodAttendance.filter((a) => a.status === 'Hadir - Terlambat').length;
    const izinSakit = periodAttendance.filter(
      (a) => a.status === 'Izin / Cuti' || a.status === 'Sakit (Dispensasi)' || a.status === 'Alpha'
    ).length;
    const totalLemburJam = periodAttendance.reduce((s, a) => s + a.lemburJam, 0);
    const totalDenda = periodAttendance.reduce((s, a) => s + a.dendaTelat, 0);
    return {
      totalHariHadir,
      totalHariKerja,
      ratePct,
      tepatWaktu,
      terlambat,
      izinSakit,
      totalLemburJam,
      totalDenda,
    };
  }, [periodAttendance]);

  // 4. Real Payment & Owner Approval Readiness
  const paidItems = useMemo(
    () =>
      periodPayrollItems.filter(
        (p) => p.statusPayroll === 'Selesai' && p.statusExpenditure === 'Lunas Ditransfer'
      ),
    [periodPayrollItems]
  );

  const activePeriodMeta = useMemo(() => parsePeriodMeta(activePayrollPeriod), [activePayrollPeriod]);
  const expectedBatchTag = `#PAY-${activePeriodMeta.year}-${activePeriodMeta.mm}-B1`;
  const matchingApproval = useMemo(
    () =>
      ownerApprovals.find(
        (r) => r.actionType === 'payroll' && (r.batchTag === expectedBatchTag || r.title.includes(activePayrollPeriod))
      ),
    [ownerApprovals, expectedBatchTag, activePayrollPeriod]
  );

  const isPeriodApproved =
    authorizedPayrollPeriods.includes(activePayrollPeriod) ||
    matchingApproval?.status === 'Disetujui Owner' ||
    (periodPayrollItems.length > 0 && paidItems.length === periodPayrollItems.length);
  const isPeriodWaiting = !isPeriodApproved && matchingApproval?.status === 'Menunggu Approval';
  const isPeriodRejected = !isPeriodApproved && !isPeriodWaiting && matchingApproval?.status === 'Ditolak (Revisi RAB)';

  const waitingAdminItems = useMemo(
    () =>
      isPeriodApproved
        ? periodPayrollItems.filter(
            (p) => p.statusPayroll !== 'Selesai' && p.statusExpenditure === 'Menunggu Admin'
          )
        : [],
    [periodPayrollItems, isPeriodApproved]
  );
  const notSentItems = useMemo(
    () =>
      periodPayrollItems.filter(
        (p) =>
          p.statusPayroll !== 'Selesai' &&
          (!isPeriodApproved || (p.statusPayroll === 'Menunggu' && p.statusExpenditure !== 'Menunggu Admin'))
      ),
    [periodPayrollItems, isPeriodApproved]
  );
  const waitingAdminThp = useMemo(
    () => waitingAdminItems.reduce((s, p) => s + calculatePayrollDerived(p).totalThp, 0),
    [waitingAdminItems]
  );
  const notSentThp = useMemo(
    () => notSentItems.reduce((s, p) => s + calculatePayrollDerived(p).totalThp, 0),
    [notSentItems]
  );
  const readinessPct =
    periodPayrollItems.length > 0
      ? Math.round((paidItems.length / periodPayrollItems.length) * 100)
      : 0;

  const ownerPendingPayrollCount = useMemo(
    () =>
      ownerApprovals.filter(
        (r) =>
          r.status === 'Menunggu Approval' &&
          (r.module === 'Payroll HCM' || r.module === 'Master Remunerasi')
      ).length,
    [ownerApprovals]
  );

  // 5. Real Stacked Bar Chart: Komponen Kompensasi per Karyawan (Active Period)
  const employeeBarData = useMemo(() => {
    return periodPayrollItems.slice(0, 10).map((item) => {
      const d = calculatePayrollDerived(item);
      const firstName = item.employeeName.split(',')[0].trim().split(/\s+/)[0] || item.initials;
      return {
        id: item.id,
        label: firstName,
        fullName: item.employeeName,
        jabatan: item.jabatan,
        gajiPokok: d.gajiPokokEfektif,
        tunjMakan: item.tunjMakan,
        lemburBonus: item.lembur + item.bonus,
        bruto: d.bruto,
        thp: d.totalThp,
      };
    });
  }, [periodPayrollItems]);

  const maxBrutoScale = useMemo(() => {
    const maxVal = Math.max(...employeeBarData.map((d) => d.bruto), 5000000);
    return Math.ceil(maxVal / 4000000) * 4000000;
  }, [employeeBarData]);

  // 6. Real Donut Chart: Distribusi Beban THP per Jabatan (Active Period)
  const jabatanDonutData = useMemo(() => {
    const grouped = new Map<string, { thp: number; count: number }>();
    for (const item of periodPayrollItems) {
      const d = calculatePayrollDerived(item);
      const prev = grouped.get(item.jabatan);
      if (prev) {
        prev.thp += d.totalThp;
        prev.count += 1;
      } else {
        grouped.set(item.jabatan, { thp: d.totalThp, count: 1 });
      }
    }
    const sorted = Array.from(grouped.entries())
      .map(([name, info]) => ({ name, thp: info.thp, count: info.count }))
      .sort((a, b) => b.thp - a.thp);

    const circumference = 2 * Math.PI * 46;
    let offsetAcc = 0;

    return sorted.map((row, idx) => {
      const pct = payrollTotals.thp > 0 ? (row.thp / payrollTotals.thp) * 100 : 0;
      const rawDash = payrollTotals.thp > 0 ? (row.thp / payrollTotals.thp) * circumference : 0;
      const gap = sorted.length > 1 && rawDash > 3 ? 2 : 0;
      const dashLen = Math.max(0, rawDash - gap);
      const offset = -offsetAcc;
      offsetAcc += rawDash;
      const palette = DONUT_PALETTE[idx % DONUT_PALETTE.length];
      return {
        ...row,
        pct,
        dashLen,
        circumference,
        offset,
        hex: palette.hex,
        bgClass: palette.bgClass,
      };
    });
  }, [periodPayrollItems, payrollTotals.thp]);

  const activeJabatan = useMemo(
    () => jabatanDonutData.find((j) => j.name === hoveredJabatan) || null,
    [jabatanDonutData, hoveredJabatan]
  );

  const handleExport = (format: 'xls' | 'pdf' | 'csv') => {
    setExportOpen(false);
    if (format === 'pdf') {
      window.print();
      showToast('Ekspor PDF Siap', 'Dialog cetak PDF laporan payroll dibuka.');
      return;
    }
    const headers = [
      'NIK',
      'Nama Karyawan',
      'Jabatan',
      'Gaji Pokok',
      'Tunj. Makan',
      'Lembur',
      'Bonus',
      'PPh 21',
      'BPJS',
      'Denda',
      'Total THP',
      'Status',
    ];
    const rows = periodPayrollItems.map((p) => {
      const c = calculatePayrollDerived(p);
      return [
        p.nik,
        p.employeeName,
        p.jabatan,
        c.gajiPokokEfektif,
        p.tunjMakan,
        p.lembur,
        p.bonus,
        c.pph21,
        p.bpjs,
        p.dendaTelat,
        c.totalThp,
        p.statusPayroll,
      ];
    });
    downloadCSV(`rekap_payroll_${activePayrollPeriod.replace(/\s+/g, '_').toLowerCase()}.csv`, headers, rows);
    showToast('Ekspor Berhasil', `Rekap Payroll ${activePayrollPeriod} berhasil diunduh.`);
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            {isOwner ? 'Dashboard Payroll Eksekutif (Owner View)' : 'Dashboard Payroll & SDM'}
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
            Ringkasan karyawan aktif, rekap presensi, rincian kompensasi &amp; PPh 21, serta status pembayaran gaji.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 h-8 shadow-[0_1px_2px_rgba(9,20,38,0.04)]">
            <span className="material-symbols-outlined text-[15px] text-[#4F8DF5]">date_range</span>
            <select
              value={activePayrollPeriod}
              onChange={(e) => selectOrGeneratePayrollPeriod(e.target.value)}
              className="bg-transparent text-[11px] font-semibold text-[#091426] outline-none cursor-pointer"
            >
              {availablePayrollPeriods.map((per) => (
                <option key={per} value={per}>
                  {per}
                </option>
              ))}
            </select>
          </div>

          {isOwner && ownerPendingPayrollCount > 0 && (
            <button
              type="button"
              onClick={() => setOwnerRoute('pusat-approval')}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#E5933A] hover:bg-[#CF802B] text-white text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">verified_user</span>
              <span>Pusat Approval ({ownerPendingPayrollCount})</span>
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen(!exportOpen)}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#299D8C] text-white hover:bg-[#228577] text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">download</span>
              <span>Ekspor Rekap Payroll</span>
              <span className="material-symbols-outlined text-[15px]">expand_more</span>
            </button>
            {exportOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 z-30">
                <button
                  type="button"
                  onClick={() => handleExport('xls')}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-[#091426] hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <span className="material-symbols-outlined text-[#299D8C] text-[18px]">table_view</span>
                  <span>Excel (.xlsx / CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('pdf')}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-[#091426] hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <span className="material-symbols-outlined text-[#E06B68] text-[18px]">picture_as_pdf</span>
                  <span>Dokumen PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('csv')}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-[#091426] hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <span className="material-symbols-outlined text-[#4F8DF5] text-[18px]">data_object</span>
                  <span>Bank CSV Transfer</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5 Real KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 items-stretch">
        <div
          onClick={() => (!isOwner ? setPayrollRoute('data-karyawan') : setOwnerRoute('data-gaji'))}
          className="h-full bg-white p-5 rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 hover:border-[#4F8DF5]/50 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider truncate">
                Data Karyawan
              </span>
              <div className="flex items-baseline gap-1.5 mt-2">
                <span className="font-mono-num text-2xl text-[#091426] font-extrabold tabular-nums">
                  {employees.length}
                </span>
                <span className="text-xs text-slate-500 font-medium">Terdaftar</span>
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#EEF5FF] flex items-center justify-center text-[#4F8DF5] shrink-0">
              <span className="material-symbols-outlined text-[20px]">groups</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5 text-[11px] text-slate-500">
            <span className="font-semibold text-[#1D7E70]">{activeEmployees.length} Aktif</span>
            <span>
              {inactiveEmployees.length > 0 ? `${inactiveEmployees.length} Non-Aktif • ` : ''}
              {activePositionsCount} Jabatan
            </span>
          </div>
        </div>

        <div
          onClick={() => (isOwner ? setOwnerRoute('data-gaji') : setPayrollRoute('data-gaji'))}
          className="h-full bg-white p-5 rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 hover:border-[#4F8DF5]/50 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider truncate">
                Gaji Pokok ({activePayrollPeriod})
              </span>
              <span className="font-mono-num text-lg text-[#091426] font-extrabold mt-2 tracking-tight tabular-nums truncate">
                {formatRupiah(payrollTotals.gajiPokok)}
              </span>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#EEF5FF] flex items-center justify-center text-[#4F8DF5] shrink-0">
              <span className="material-symbols-outlined text-[20px]">payments</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between gap-1">
            <span>Rata-rata Pokok:</span>
            <span className="font-mono-num font-bold text-[#091426] tabular-nums">
              {formatRupiah(avgGajiPokok)}
            </span>
          </div>
        </div>

        <div
          onClick={() => (!isOwner ? setPayrollRoute('data-presensi') : setOwnerRoute('pembayaran-gaji'))}
          className="h-full bg-white p-5 rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 hover:border-[#34B3A0]/50 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider truncate">
                Tingkat Presensi
              </span>
              <div className="flex items-baseline gap-1.5 mt-2">
                <span className="font-mono-num text-2xl text-[#299D8C] font-extrabold tabular-nums">
                  {attendanceStats.ratePct.toFixed(1)}%
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  ({attendanceStats.totalHariHadir}/{attendanceStats.totalHariKerja} hk)
                </span>
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#EAF9F6] flex items-center justify-center text-[#299D8C] shrink-0">
              <span className="material-symbols-outlined text-[20px]">fingerprint</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between gap-1">
            <span>{attendanceStats.tepatWaktu} Tepat Waktu</span>
            <span className="font-medium text-[#C8771E]">
              {attendanceStats.terlambat} Telat • {attendanceStats.izinSakit} Izin/Sakit
            </span>
          </div>
        </div>

        <div
          onClick={() => (isOwner ? setOwnerRoute('pembayaran-gaji') : setPayrollRoute('pembayaran-gaji'))}
          className="h-full bg-white p-5 rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 hover:border-[#F0A44B]/60 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider truncate">
                Total THP Bersih
              </span>
              <span className="font-mono-num text-lg text-[#091426] font-extrabold mt-2 tracking-tight tabular-nums truncate">
                {formatRupiah(payrollTotals.thp)}
              </span>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#FFF5E8] flex items-center justify-center text-[#E08D2F] shrink-0">
              <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-1 text-[11px] text-slate-500">
            <span className="truncate">Bruto: {formatCompactJt(payrollTotals.bruto)}</span>
            <span className="font-mono-num font-semibold text-[#D4625F] shrink-0">
              PPh 21: {formatCompactJt(payrollTotals.pph21)}
            </span>
          </div>
        </div>

        <div
          onClick={() => (isOwner ? setOwnerRoute('pembayaran-gaji') : setPayrollRoute('pembayaran-gaji'))}
          className="h-full bg-white p-5 rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 hover:border-[#4F8DF5]/50 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider truncate">
                Status Transfer Gaji
              </span>
              <span className="font-mono-num text-xs text-[#091426] font-bold mt-2 leading-snug">
                {paidItems.length} dari {periodPayrollItems.length} Lunas Ditransfer
              </span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EEF5FF] text-[#3B76E1] font-mono-num shrink-0">
              {readinessPct}%
            </span>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-1.5">
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-[#34B3A0] h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${readinessPct}%` }}
              />
            </div>
            <span className="text-[11px] text-slate-500 leading-tight truncate">
              {waitingAdminItems.length > 0
                ? `${waitingAdminItems.length} menunggu Admin (${formatCompactJt(waitingAdminThp)})`
                : notSentItems.length > 0
                  ? !isPeriodApproved
                    ? isPeriodWaiting
                      ? `Menunggu ACC Owner (${formatCompactJt(notSentThp)})`
                      : `Belum Diajukan Approval Owner (${notSentItems.length})`
                    : `${notSentItems.length} siap dikirim ke Admin (${formatCompactJt(notSentThp)})`
                  : '100% Sudah Dibayar Admin'}
            </span>
          </div>
        </div>
      </div>

      {/* Real Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Komponen Kompensasi per Karyawan (Crisp HTML/CSS Interactive Stacked Column Chart) */}
        <div className="lg:col-span-7 bg-white p-6 rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-4 gap-2">
              <div className="min-w-0">
                <h2 className="text-base text-[#091426] font-bold tracking-tight">
                  Komponen Kompensasi per Karyawan ({activePayrollPeriod})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Rincian Gaji Pokok Efektif, Tunjangan Makan, serta Lembur &amp; Bonus (Bruto)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600 shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#4F8DF5]" />
                  <span>Gaji Pokok</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#34B3A0]" />
                  <span>Tunj. Makan</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F0A44B]" />
                  <span>Lembur &amp; Bonus</span>
                </div>
              </div>
            </div>

            {employeeBarData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                Belum ada data slip gaji pada periode {activePayrollPeriod}.
              </div>
            ) : (
              <div className="mt-4">
                <div className="relative flex gap-3">
                  {/* Y-Axis Labels */}
                  <div className="flex flex-col justify-between h-52 pb-1 text-right shrink-0 w-10 select-none">
                    {[1, 0.75, 0.5, 0.25, 0].map((ratio) => {
                      const val = maxBrutoScale * ratio;
                      return (
                        <span key={ratio} className="text-[10px] font-mono-num text-slate-400 leading-none">
                          {val === 0 ? '0' : `${(val / 1000000).toFixed(0)} Jt`}
                        </span>
                      );
                    })}
                  </div>

                  {/* Plot Area */}
                  <div className="relative flex-1 h-52 min-w-0">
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

                    <div className="relative z-10 h-full flex items-end justify-around gap-2 px-1">
                      {employeeBarData.map((bar, idx) => {
                        const pctPokok = (bar.gajiPokok / maxBrutoScale) * 100;
                        const pctMakan = (bar.tunjMakan / maxBrutoScale) * 100;
                        const pctLembur = (bar.lemburBonus / maxBrutoScale) * 100;
                        const totalHeightPct = Math.max(4, pctPokok + pctMakan + pctLembur);
                        const isHovered = hoveredEmpId === bar.id;
                        const isDimmed = hoveredEmpId !== null && !isHovered;
                        const tooltipAlign =
                          idx <= 1 ? 'left-0' : idx >= employeeBarData.length - 2 ? 'right-0' : 'left-1/2 -translate-x-1/2';

                        return (
                          <div
                            key={bar.id}
                            onMouseEnter={() => setHoveredEmpId(bar.id)}
                            onMouseLeave={() => setHoveredEmpId(null)}
                            className={`relative flex-1 h-full flex flex-col items-center justify-end cursor-pointer transition-opacity duration-150 ${
                              isDimmed ? 'opacity-55' : 'opacity-100'
                            }`}
                          >
                            {isHovered && (
                              <div
                                className={`absolute -top-2 -translate-y-full z-30 ${tooltipAlign} bg-white border border-slate-200 shadow-lg rounded-lg px-3 py-2 text-[11px] whitespace-nowrap pointer-events-none space-y-0.5`}
                              >
                                <div className="font-bold text-[#091426]">{bar.fullName}</div>
                                <div className="text-[10px] text-slate-500 pb-1 border-b border-slate-100">{bar.jabatan}</div>
                                <div className="flex justify-between gap-4 pt-0.5">
                                  <span className="text-slate-500">Gaji Pokok:</span>
                                  <span className="font-mono-num font-semibold text-[#3B76E1]">{formatRupiah(bar.gajiPokok)}</span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-slate-500">Tunj. Makan:</span>
                                  <span className="font-mono-num font-semibold text-[#299D8C]">{formatRupiah(bar.tunjMakan)}</span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-slate-500">Lembur &amp; Bonus:</span>
                                  <span className="font-mono-num font-semibold text-[#C8771E]">{formatRupiah(bar.lemburBonus)}</span>
                                </div>
                                <div className="flex justify-between gap-4 pt-1 border-t border-slate-100 font-bold text-[#091426]">
                                  <span>Bruto / THP:</span>
                                  <span className="font-mono-num">{formatCompactJt(bar.bruto)} / {formatCompactJt(bar.thp)}</span>
                                </div>
                              </div>
                            )}

                            <span className="text-[10px] font-mono-num font-bold text-[#091426] mb-1.5 whitespace-nowrap">
                              {formatCompactJt(bar.bruto).replace('Rp ', '')}
                            </span>

                            {/* Stacked Rounded-Top Bar */}
                            <div
                              className={`w-full max-w-[36px] rounded-t-md overflow-hidden flex flex-col-reverse transition-all duration-300 ${
                                isHovered ? 'ring-2 ring-offset-1 ring-[#4F8DF5]/40 brightness-105' : ''
                              }`}
                              style={{ height: `${totalHeightPct}%` }}
                            >
                              <div
                                className="w-full bg-gradient-to-t from-[#4F8DF5] to-[#79ACFA]"
                                style={{ height: `${(pctPokok / (pctPokok + pctMakan + pctLembur)) * 100}%` }}
                              />
                              {pctMakan > 0 && (
                                <div
                                  className="w-full bg-[#34B3A0]"
                                  style={{ height: `${(pctMakan / (pctPokok + pctMakan + pctLembur)) * 100}%` }}
                                />
                              )}
                              {pctLembur > 0 && (
                                <div
                                  className="w-full bg-[#F0A44B]"
                                  style={{ height: `${(pctLembur / (pctPokok + pctMakan + pctLembur)) * 100}%` }}
                                />
                              )}
                            </div>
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
                    {employeeBarData.map((bar) => (
                      <div key={bar.id} className="flex-1 text-center min-w-0">
                        <div className="text-[11px] font-semibold text-[#091426] truncate">{bar.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50/90 border border-slate-200/70 px-4 py-3 rounded-lg">
            <div className="flex flex-wrap items-center gap-2.5">
              <span>
                Total Bruto: <strong className="font-mono-num text-[#091426]">{formatRupiah(payrollTotals.bruto)}</strong>
              </span>
              <span className="text-slate-300">•</span>
              <span>
                Lembur: <strong className="font-mono-num text-[#091426]">{attendanceStats.totalLemburJam} Jam</strong> ({formatRupiah(payrollTotals.lembur)})
              </span>
              <span className="text-slate-300">•</span>
              <span>
                Potongan: <strong className="font-mono-num text-[#D4625F]">{formatRupiah(payrollTotals.potongan)}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => (isOwner ? setOwnerRoute('pembayaran-gaji') : setPayrollRoute('pembayaran-gaji'))}
              className="text-[#3B76E1] font-bold hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
            >
              Rincian Gaji &rarr;
            </button>
          </div>
        </div>

        {/* Right: Real Donut Chart Distribusi THP per Jabatan (Centered Donut + Full-Width Legend) */}
        <div className="lg:col-span-5 bg-white p-6 rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col justify-between min-w-0 overflow-hidden">
          <div>
            <div className="flex items-start justify-between pb-2 gap-2">
              <div className="min-w-0">
                <h2 className="text-base text-[#091426] font-bold tracking-tight">Distribusi THP per Jabatan</h2>
                <p className="text-xs text-slate-500 mt-0.5">Proporsi Take Home Pay berdasarkan jabatan real</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-[#EEF5FF] text-[#3B76E1] shrink-0">
                {jabatanDonutData.length} Jabatan
              </span>
            </div>

            {/* Centered Donut on Top */}
            <div className="flex justify-center my-5">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#F1F5F9" strokeWidth="15" />
                  {jabatanDonutData.map((seg) => {
                    const isHovered = hoveredJabatan === seg.name;
                    const isDimmed = hoveredJabatan !== null && !isHovered;
                    return (
                      <circle
                        key={seg.name}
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
                        onMouseEnter={() => setHoveredJabatan(seg.name)}
                        onMouseLeave={() => setHoveredJabatan(null)}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate max-w-[100px]">
                    {activeJabatan ? `${activeJabatan.pct.toFixed(1)}%` : 'Total THP'}
                  </span>
                  <span className="text-sm font-extrabold text-[#091426] font-mono-num mt-0.5">
                    {formatCompactJt(activeJabatan ? activeJabatan.thp : payrollTotals.thp)}
                  </span>
                  <span className="text-[10px] text-[#299D8C] font-semibold truncate max-w-[100px]">
                    {activeJabatan ? activeJabatan.name : `${periodPayrollItems.length} Karyawan`}
                  </span>
                </div>
              </div>
            </div>

            {/* Full-Width Clean Legend Underneath (Zero Text Overflow) */}
            <div className="w-full space-y-2 text-xs">
              {jabatanDonutData.map((row) => {
                const isHovered = hoveredJabatan === row.name;
                return (
                  <div
                    key={row.name}
                    onMouseEnter={() => setHoveredJabatan(row.name)}
                    onMouseLeave={() => setHoveredJabatan(null)}
                    className={`rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer ${
                      isHovered ? 'bg-slate-50' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${row.bgClass}`} />
                        <span className="text-[#091426] font-medium truncate">
                          {row.name} ({row.count})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono-num shrink-0">
                        <span className="text-[#091426] font-bold">{formatRupiah(row.thp)}</span>
                        <span className="text-slate-500 text-[11px] w-10 text-right">
                          ({row.pct.toFixed(0)}%)
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden mt-1.5">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(2, row.pct)}%`, backgroundColor: row.hex }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Skema: <strong className="text-[#091426]">{salarySchemes.length} Grade</strong> • Approval:{' '}
              <strong
                className={
                  isPeriodApproved
                    ? 'text-[#1D7E70]'
                    : isPeriodWaiting
                      ? 'text-[#C8771E]'
                      : isPeriodRejected
                        ? 'text-[#D4625F]'
                        : 'text-slate-600'
                }
              >
                {isPeriodApproved
                  ? 'Disetujui Owner'
                  : isPeriodWaiting
                    ? 'Menunggu ACC Owner'
                    : isPeriodRejected
                      ? 'Perlu Revisi Owner'
                      : 'Belum Diajukan'}
              </strong>
            </span>
            {!isOwner && (
              <button
                type="button"
                onClick={() => setPayrollRoute('pajak-pph-21')}
                className="text-xs font-bold text-[#3B76E1] hover:underline shrink-0 cursor-pointer"
              >
                PPh 21 &rarr;
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Real-Time Period Payroll Summary Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#091426] tracking-tight">
              Ringkasan Penggajian &amp; Presensi Karyawan ({activePayrollPeriod})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Data langsung dari modul Presensi, Skema Gaji, PPh 21, dan Status Transfer Expenditure
            </p>
          </div>
          <button
            type="button"
            onClick={() => (isOwner ? setOwnerRoute('pembayaran-gaji') : setPayrollRoute('pembayaran-gaji'))}
            className="text-xs font-bold text-[#3B76E1] hover:underline cursor-pointer whitespace-nowrap"
          >
            Buka Halaman Pembayaran Gaji &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3 px-4 whitespace-nowrap">NIK</th>
                <th className="py-3 px-4">Karyawan &amp; Jabatan</th>
                <th className="py-3 px-4 whitespace-nowrap">Presensi</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Gaji Bruto</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Potongan (PPh 21/BPJS)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Take Home Pay</th>
                <th className="py-3 px-4 whitespace-nowrap">Status Pembayaran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {periodPayrollItems.map((item) => {
                const d = calculatePayrollDerived(item);
                const statusBadge =
                  item.statusPayroll === 'Selesai' && item.statusExpenditure === 'Lunas Ditransfer'
                    ? { label: 'Lunas Ditransfer', cls: 'bg-[#EAF9F6] text-[#1D7E70] border-[#B5E6DD]' }
                    : isPeriodApproved && item.statusExpenditure === 'Menunggu Admin'
                      ? { label: 'Menunggu Transfer Admin', cls: 'bg-[#FFF5E8] text-[#C8771E] border-[#F4D5AD]' }
                      : !isPeriodApproved
                        ? isPeriodWaiting
                          ? { label: 'Menunggu ACC Owner', cls: 'bg-[#FFF5E8] text-[#C8771E] border-[#F4D5AD]' }
                          : { label: 'Belum Diajukan Owner', cls: 'bg-slate-100 text-slate-600 border-slate-200' }
                        : { label: 'Siap Dikirim ke Admin', cls: 'bg-slate-100 text-slate-600 border-slate-200' };

                return (
                  <tr key={item.id} className="hover:bg-[#f4f7ff] transition-colors">
                    <td className="py-3 px-4 font-mono-num font-bold text-[#3B76E1] whitespace-nowrap">
                      {item.nik}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#091426]">{item.employeeName}</div>
                      <div className="text-[11px] text-slate-500">{item.jabatan} • {item.bank}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      <span>{item.hariHadir}/{item.totalHari} hari</span>
                      {item.dendaTelat > 0 && (
                        <span className="ml-1.5 text-[10px] font-semibold text-[#D4625F]">(Telat)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-medium text-[#091426] tabular-nums whitespace-nowrap">
                      {formatRupiah(d.bruto)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#D4625F] tabular-nums whitespace-nowrap">
                      -{formatRupiah(d.totalPotongan)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-[#091426] tabular-nums whitespace-nowrap">
                      {formatRupiah(d.totalThp)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`inline-flex px-2.5 py-0.5 rounded text-[11px] font-semibold border ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {periodPayrollItems.length > 0 && (
              <tfoot>
                <tr className="bg-[#F7EAE8] text-[#2A1F1D] border-t-2 border-[#DEC1BC] text-xs font-bold">
                  <td colSpan={3} className="py-3.5 px-4">
                    TOTAL PERIODE {activePayrollPeriod.toUpperCase()} ({periodPayrollItems.length} KARYAWAN)
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num tabular-nums whitespace-nowrap">
                    {formatRupiah(payrollTotals.bruto)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-[#8C3B34] tabular-nums whitespace-nowrap">
                    -{formatRupiah(payrollTotals.potongan)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-sm text-[#3B2623] tabular-nums whitespace-nowrap">
                    {formatRupiah(payrollTotals.thp)}
                  </td>
                  <td className="py-3.5 px-4 text-[11px] text-[#3B2623]">
                    {paidItems.length}/{periodPayrollItems.length} Lunas
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
