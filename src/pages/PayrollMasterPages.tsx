import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Employee, Position, PtkpStatus, SalaryScheme } from '../types';
import { downloadCSV, formatRupiah } from '../utils/format';
import { ModalWrapper, PrintIcon } from '../components/CommonUI';

/* ============================================================================
   1. MASTER DATA KARYAWAN (data_karyawan)
============================================================================ */
export const DataKaryawanPage: React.FC = () => {
  const { employees, positions, saveEmployee, deleteEmployee, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [bankFilter, setBankFilter] = useState('Semua');
  const [jabatanFilter, setJabatanFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [pageSize, setPageSize] = useState(8);
  const [page, setPage] = useState(1);

  const [editModal, setEditModal] = useState<{ open: boolean; isNew: boolean; data: Employee } | null>(null);
  const [detailEmp, setDetailEmp] = useState<Employee | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);

  const filtered = employees.filter((e) => {
    const q = search.toLowerCase();
    const matchQ =
      !q ||
      e.id.toLowerCase().includes(q) ||
      e.name.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      e.rekening.toLowerCase().includes(q);
    const matchBank = bankFilter === 'Semua' || e.bank === bankFilter;
    const matchJab = jabatanFilter === 'Semua' || e.jabatan === jabatanFilter;
    const matchStat = statusFilter === 'Semua' || e.status === statusFilter;
    return matchQ && matchBank && matchJab && matchStat;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeCount = employees.filter((e) => e.status === 'Aktif').length;
  const nonActiveCount = employees.length - activeCount;

  const openNewEmployee = () => {
    const nextNum = String(employees.length + 1).padStart(3, '0');
    setEditModal({
      open: true,
      isNew: true,
      data: {
        id: `KRY-${nextNum}`,
        nik: `100${employees.length + 1}`,
        initials: 'KB',
        name: '',
        email: '',
        divisi: '-',
        jabatanId: 'JBT-06',
        jabatan: 'Programmer Staff',
        bank: 'BCA',
        bankBranch: 'BCA KCU Malang',
        rekening: '',
        status: 'Aktif',
        npwp: '00.000.000.0-000.000',
        ptkp: 'TK/0',
        lastAuth: 'Baru Ditambahkan',
      },
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal) return;
    const d = editModal.data;
    const parts = d.name.trim().split(' ');
    const initials = parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : d.name.slice(0, 2).toUpperCase();
    const pos = positions.find((p) => p.name === d.jabatan);
    saveEmployee(
      {
        ...d,
        initials,
        jabatanId: pos?.id || d.jabatanId,
        bankBranch: d.bankBranch || `${d.bank} KCU Pusat`,
      },
      editModal.isNew
    );
    setEditModal(null);
  };

  const handleExport = () => {
    downloadCSV(
      'master_data_karyawan.csv',
      ['ID Karyawan', 'NIK', 'Nama Lengkap', 'Email', 'Divisi', 'Jabatan', 'Bank', 'No. Rekening', 'Status', 'PTKP'],
      filtered.map((e) => [e.id, e.nik, e.name, e.email, e.divisi, e.jabatan, e.bankBranch, e.rekening, e.status, e.ptkp])
    );
    showToast('Ekspor XLSX/CSV Berhasil', `${filtered.length} baris master karyawan berhasil diunduh.`);
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            Master Data Karyawan
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
            Direktori SDM terpusat, integrasi rekening kliring BI-FAST &amp; status kepegawaian
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 rounded-lg bg-white hover:bg-slate-50 text-[#091426] text-[11px] font-semibold border border-slate-200 shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-slate-500">file_download</span>
            <span>Ekspor XLSX</span>
          </button>
          <button
            type="button"
            onClick={openNewEmployee}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">person_add</span>
            <span>+ Tambah Karyawan</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Pegawai Terdaftar</span>
            <div className="text-xl font-extrabold font-mono-num text-[#091426] mt-1.5 tabular-nums">{140 + employees.length} Orang</div>
            <div className="flex items-center gap-1 text-xs text-emerald-700 mt-1.5 font-medium">
              <span className="material-symbols-outlined text-[14px]">trending_up</span>
              <span>100% Tercakup BPJS</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#eff4ff] text-[#091426] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">groups</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Pegawai Status Aktif</span>
            <div className="text-xl font-extrabold font-mono-num text-[#091426] mt-1.5 tabular-nums">{135 + activeCount} Aktif</div>
            <div className="text-xs text-slate-500 mt-1.5">{5 + nonActiveCount} Cuti / Non-Aktif</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">verified_user</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Payroll Terverifikasi</span>
            <div className="text-xl font-extrabold font-mono-num text-[#0051d5] mt-1.5 tabular-nums">100% Valid</div>
            <div className="text-xs text-slate-500 mt-1.5">Sistem kliring BI-FAST</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">account_balance</span>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Bank Payroll Terbanyak</span>
            <div className="text-xl font-extrabold font-mono-num text-[#091426] mt-1.5 tabular-nums">BCA (68%)</div>
            <div className="text-xs text-slate-500 mt-1.5">Mandiri &amp; BNI 32%</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#eff4ff] text-[#091426] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">credit_card</span>
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[16px]">search</span>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama, ID, email, atau rekening..."
                className="w-full pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
              />
            </div>

            <select
              value={bankFilter}
              onChange={(e) => {
                setBankFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] font-semibold focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Bank (BCA, Mandiri, BNI, BRI)</option>
              <option value="BCA">Bank BCA</option>
              <option value="Mandiri">Bank Mandiri</option>
              <option value="BNI">Bank BNI</option>
              <option value="BRI">Bank BRI</option>
            </select>

            <select
              value={jabatanFilter}
              onChange={(e) => {
                setJabatanFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] font-semibold focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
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
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] font-semibold focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Status</option>
              <option value="Aktif">Aktif</option>
              <option value="Non-Aktif">Non-Aktif</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setSearch('');
                setBankFilter('Semua');
                setJabatanFilter('Semua');
                setStatusFilter('Semua');
              }}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-slate-50/80 border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
              title="Reset Filter"
            >
              <span className="material-symbols-outlined text-[18px]">restart_alt</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Tampilkan:</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2.5 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] focus:border-[#0051d5] outline-none cursor-pointer"
            >
              <option value={8}>8 BARIS / HALAMAN</option>
              <option value={15}>15 BARIS / HALAMAN</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/80 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4">ID Karyawan</th>
                <th className="py-3.5 px-4">Karyawan &amp; Email</th>
                <th className="py-3.5 px-4">JABATAN</th>
                <th className="py-3.5 px-4">Bank Payroll</th>
                <th className="py-3.5 px-4">Nomor Rekening</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visible.map((emp) => (
                <tr key={emp.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3.5 px-4 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{emp.id}</td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#eff4ff] border border-blue-200/70 text-[#0051d5] font-bold text-xs flex items-center justify-center shrink-0">
                        {emp.initials}
                      </div>
                      <div>
                        <div className="font-semibold text-[#091426]">{emp.name}</div>
                        <div className="text-[11px] text-slate-500">{emp.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-[#091426]">{emp.jabatan}</td>
                  <td className="py-3.5 px-4 text-slate-600">{emp.bankBranch}</td>
                  <td className="py-3.5 px-4 font-mono-num text-[#091426] tabular-nums whitespace-nowrap">{emp.rekening}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        emp.status === 'Aktif'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          emp.status === 'Aktif' ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      ></span>
                      {emp.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailEmp(emp)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0051d5] hover:bg-[#eff4ff] transition-colors cursor-pointer"
                        title="Lihat Profil"
                      >
                        <span className="material-symbols-outlined text-[18px]">visibility</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditModal({ open: true, isNew: false, data: { ...emp } })}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#091426] hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Edit Karyawan"
                      >
                        <span className="material-symbols-outlined text-[18px]">edit_square</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(emp)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#ba1a1a] hover:bg-red-50 transition-colors cursor-pointer"
                        title="Hapus Karyawan"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Tidak ada data karyawan yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Menampilkan <strong className="font-mono-num text-[#091426]">{visible.length}</strong> dari <strong className="font-mono-num text-[#091426]">{filtered.length}</strong> karyawan (Total Master: {140 + employees.length} aktif di sistem)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">chevron_left</span>
            </button>
            <span className="min-w-[32px] h-8 px-2.5 inline-flex items-center justify-center rounded-lg bg-[#0051d5] text-white font-mono-num font-bold shadow-xs">{safePage}</span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            </button>
          </div>
        </div>
      </div>

      {/* Add/Edit Employee Modal */}
      <ModalWrapper open={Boolean(editModal)} onClose={() => setEditModal(null)} maxWidthClass="max-w-xl">
        {editModal && (
          <form onSubmit={handleSave} className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <div>
                <h3 className="text-base font-bold text-[#091426] tracking-tight">
                  {editModal.isNew ? 'Tambah Karyawan Baru' : `Edit Profil Karyawan (${editModal.data.id})`}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Data Master &amp; Rekening Payroll</p>
              </div>
              <button type="button" onClick={() => setEditModal(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100 transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-3 rounded-xl bg-[#eff4ff] border border-blue-100 text-xs text-[#0051d5] flex items-center gap-2 font-medium">
              <span className="material-symbols-outlined text-[16px]">info</span>
              <span>Pastikan nama dan nomor rekening sesuai dengan buku tabungan karyawan.</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">ID Karyawan</label>
                <input
                  type="text"
                  value={editModal.data.id}
                  readOnly={!editModal.isNew}
                  onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, id: e.target.value } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-100 font-mono-num text-[#091426] outline-none"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Status Karyawan</label>
                <select
                  value={editModal.data.status}
                  onChange={(e) =>
                    setEditModal({ ...editModal, data: { ...editModal.data, status: e.target.value as 'Aktif' | 'Non-Aktif' } })
                  }
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Non-Aktif">Non-Aktif</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-[#091426] mb-1.5">Nama Lengkap &amp; Gelar</label>
                <input
                  type="text"
                  value={editModal.data.name}
                  onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, name: e.target.value } })}
                  placeholder="Contoh: Nadia Kusuma, S.E"
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-[#091426] mb-1.5">Email Kantor</label>
                <input
                  type="email"
                  value={editModal.data.email}
                  onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, email: e.target.value } })}
                  placeholder="nama@perusahaan.co.id"
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Jabatan Fungsional</label>
                <select
                  value={editModal.data.jabatan}
                  onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, jabatan: e.target.value } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                >
                  {positions.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Status PTKP</label>
                <select
                  value={editModal.data.ptkp}
                  onChange={(e) =>
                    setEditModal({ ...editModal, data: { ...editModal.data, ptkp: e.target.value as PtkpStatus } })
                  }
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                >
                  <option value="TK/0">TK/0</option>
                  <option value="TK/1">TK/1</option>
                  <option value="K/0">K/0</option>
                  <option value="K/1">K/1</option>
                  <option value="K/2">K/2</option>
                  <option value="K/3">K/3</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Bank Penampung Payroll</label>
                <select
                  value={editModal.data.bank}
                  onChange={(e) =>
                    setEditModal({
                      ...editModal,
                      data: { ...editModal.data, bank: e.target.value, bankBranch: `${e.target.value} KCU Pusat` },
                    })
                  }
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                >
                  <option value="BCA">Bank Central Asia (BCA)</option>
                  <option value="Mandiri">Bank Mandiri</option>
                  <option value="BNI">Bank Negara Indonesia (BNI)</option>
                  <option value="BRI">Bank Rakyat Indonesia (BRI)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Nomor Rekening</label>
                <input
                  type="text"
                  value={editModal.data.rekening}
                  onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, rekening: e.target.value } })}
                  placeholder="8830-XXXX-XX"
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => setEditModal(null)}
                className="px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">save</span>
                <span>Simpan Karyawan</span>
              </button>
            </div>
          </form>
        )}
      </ModalWrapper>

      {/* Detail Modal */}
      <ModalWrapper open={Boolean(detailEmp)} onClose={() => setDetailEmp(null)} maxWidthClass="max-w-md">
        {detailEmp && (
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <h3 className="text-base font-bold text-[#091426]">Detail Profil Karyawan • {detailEmp.id}</h3>
              <button type="button" onClick={() => setDetailEmp(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100 cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#eff4ff] border border-blue-200/70 text-[#0051d5] font-bold flex items-center justify-center shrink-0">
                {detailEmp.initials}
              </div>
              <div>
                <p className="font-bold text-[#091426]">{detailEmp.name}</p>
                <p className="text-xs text-slate-500">{detailEmp.email}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                  {detailEmp.status}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200/70 p-4 rounded-xl text-xs">
              <div>
                <p className="text-slate-500">Divisi / Unit</p>
                <p className="font-semibold text-[#091426] mt-0.5">{detailEmp.divisi}</p>
              </div>
              <div>
                <p className="text-slate-500">Jabatan Fungsional</p>
                <p className="font-semibold text-[#091426] mt-0.5">{detailEmp.jabatan}</p>
              </div>
              <div>
                <p className="text-slate-500">Bank Kliring Payroll</p>
                <p className="font-semibold text-[#091426] mt-0.5">{detailEmp.bankBranch}</p>
              </div>
              <div>
                <p className="text-slate-500">Nomor Rekening</p>
                <p className="font-mono-num font-semibold text-[#091426] mt-0.5">{detailEmp.rekening}</p>
              </div>
              <div>
                <p className="text-slate-500">NPWP</p>
                <p className="font-mono-num text-[#091426] mt-0.5">{detailEmp.npwp}</p>
              </div>
              <div>
                <p className="text-slate-500">Status PTKP</p>
                <p className="font-mono-num font-semibold text-[#0051d5] mt-0.5">{detailEmp.ptkp}</p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">Otorisasi Payroll Terakhir: {detailEmp.lastAuth}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDetailEmp(null)}
                className="px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Tutup Detail
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>

      {/* Delete Modal */}
      <ModalWrapper open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidthClass="max-w-md">
        {deleteTarget && (
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#ba1a1a]">
              <span className="material-symbols-outlined text-[28px]">warning</span>
              <h3 className="text-base font-bold text-[#091426]">Konfirmasi Penghapusan Karyawan</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Apakah Anda yakin ingin menghapus data karyawan <strong>{deleteTarget.name}</strong> ({deleteTarget.id})? Tindakan ini akan mengarsipkan data master penggajian terkait.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Batalkan
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteEmployee(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="inline-flex items-center gap-1 px-4 h-9 rounded-lg bg-[#ba1a1a] hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
                <span>Hapus Permanen</span>
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
   2. MASTER DATA JABATAN (data_jabatan)
============================================================================ */
export const DataJabatanPage: React.FC = () => {
  const { positions, savePosition, deletePosition, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [modal, setModal] = useState<{ open: boolean; isNew: boolean; data: Position } | null>(null);
  const [detailPos, setDetailPos] = useState<Position | null>(null);

  const filtered = positions
    .filter(
      (p) =>
        p.id.toLowerCase().includes(search.toLowerCase()) || p.name.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => (sortAsc ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id)));

  const handleOpenAdd = () => {
    const nextIdx = String(positions.length + 1).padStart(2, '0');
    setModal({
      open: true,
      isNew: true,
      data: {
        id: `JBT-${nextIdx}`,
        name: '',
        holderCount: 1,
        tunjanganMakan: 650000,
        tunjanganIstri: 0,
        tunjanganAnak: 0,
        status: 'AKTIF',
      },
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    savePosition(modal.data, modal.isNew);
    setModal(null);
  };

  const handleExport = (type: 'xls' | 'csv') => {
    downloadCSV(
      `master_jabatan.${type === 'xls' ? 'csv' : 'csv'}`,
      ['ID Jabatan', 'Nama Jabatan', 'Pemegang Jabatan', 'Tunjangan Makan', 'Status'],
      filtered.map((p) => [p.id, p.name, p.holderCount, p.tunjanganMakan, p.status])
    );
    showToast('Ekspor Master Jabatan', 'File standar tunjangan jabatan berhasil diunduh.');
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            Master Data Jabatan
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
            Konfigurasi klasifikasi grade jabatan &amp; standar tunjangan makan bulanan
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleExport('xls')}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 rounded-lg bg-white hover:bg-slate-50 text-[#091426] text-[11px] font-semibold border border-slate-200 shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-slate-500">file_download</span>
            <span>Ekspor Standar (XLS)</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">add</span>
            <span>Tambah Jabatan</span>
          </button>
        </div>
      </div>

      {/* KPI Card */}
      <div className="bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex items-center justify-between">
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider">
            Total Jabatan Terdaftar
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono-num text-2xl text-[#091426] font-extrabold tabular-nums">{positions.length}</span>
            <span className="text-xs text-slate-500 font-medium">Klasifikasi Posisi</span>
          </div>
          <div className="flex items-center gap-1 text-emerald-700 text-xs font-medium mt-1">
            <span className="material-symbols-outlined text-[14px]">verified</span>
            <span>Semua Grade Terdefinisi</span>
          </div>
        </div>
        <div className="w-11 h-11 rounded-xl bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[22px]">corporate_fare</span>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-200/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-1 items-center gap-2 max-w-xl">
            <div className="relative w-full">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[16px]">search</span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama jabatan / ID (misal: JBT-01)..."
                className="w-full pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] placeholder:text-slate-400 focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none transition-all"
              />
            </div>
            <button
              type="button"
              onClick={() => setSortAsc(!sortAsc)}
              className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-slate-50/80 border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-[#091426] transition-colors cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">swap_vert</span>
              <span>{sortAsc ? 'A-Z' : 'Z-A'}</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[#C3E0D8] bg-[#EFF7F5] text-xs font-semibold text-[#0F766E] hover:bg-[#E1F0EC] transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[#E4C7C2] bg-[#FAF0EE] text-xs font-semibold text-[#8C3B34] hover:bg-[#F3E2DF] transition-colors cursor-pointer"
            >
              <PrintIcon className="w-4 h-4" />
              <span>Cetak Skema</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">ID JABATAN</th>
                <th className="py-3.5 px-4">NAMA JABATAN</th>
                <th className="py-3.5 px-4">PEMEGANG JABATAN</th>
                <th className="py-3.5 px-4">TUNJANGAN MAKAN</th>
                <th className="py-3.5 px-4">STATUS</th>
                <th className="py-3.5 px-4 text-right">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((pos) => (
                <tr key={pos.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3.5 px-4 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{pos.id}</td>
                  <td className="py-3.5 px-4 font-semibold text-[#091426]">{pos.name}</td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      <span className="material-symbols-outlined text-[16px] text-[#0051d5]">group</span>
                      <span className="font-mono-num tabular-nums">{pos.holderCount} Org</span>
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono-num font-semibold text-[#091426] tabular-nums whitespace-nowrap">
                    {formatRupiah(pos.tunjanganMakan)} <span className="text-slate-500 font-normal">/ bln</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {pos.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailPos(pos)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0051d5] hover:bg-[#eff4ff] transition-colors cursor-pointer"
                        title="Lihat Detail"
                      >
                        <span className="material-symbols-outlined text-[18px]">visibility</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModal({ open: true, isNew: false, data: { ...pos } })}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#091426] hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Edit Jabatan"
                      >
                        <span className="material-symbols-outlined text-[18px]">edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePosition(pos.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#ba1a1a] hover:bg-red-50 transition-colors cursor-pointer"
                        title="Hapus Jabatan"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200/70 text-xs text-slate-600">
          Menampilkan <strong className="font-mono-num text-[#091426]">{filtered.length}</strong> dari <strong className="font-mono-num text-[#091426]">{positions.length}</strong> master jabatan • Formula perhitungan THP tersinkronisasi otomatis
        </div>
      </div>

      {/* Add/Edit Position Modal */}
      <ModalWrapper open={Boolean(modal)} onClose={() => setModal(null)} maxWidthClass="max-w-lg">
        {modal && (
          <form onSubmit={handleSave} className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <div>
                <h3 className="text-base font-bold text-[#091426]">
                  {modal.isNew ? 'Tambah Master Jabatan' : `Edit Master Jabatan (${modal.data.id})`}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Konfigurasi standar tunjangan makan bulanan</p>
              </div>
              <button type="button" onClick={() => setModal(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100 cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#091426] mb-1.5">ID Jabatan (Kode Posisi)</label>
                  <input
                    type="text"
                    value={modal.data.id}
                    readOnly={!modal.isNew}
                    onChange={(e) => setModal({ ...modal, data: { ...modal.data, id: e.target.value } })}
                    className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-100 font-mono-num text-[#091426] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#091426] mb-1.5">Jumlah Pemegang Jabatan</label>
                  <input
                    type="number"
                    min={0}
                    value={modal.data.holderCount}
                    onChange={(e) => setModal({ ...modal, data: { ...modal.data, holderCount: Number(e.target.value) } })}
                    className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Nama Jabatan</label>
                <input
                  type="text"
                  value={modal.data.name}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, name: e.target.value } })}
                  placeholder="Contoh: Supervisor Produksi Batik"
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Tunjangan Makan (Rp/Bulan)</label>
                <input
                  type="number"
                  min={0}
                  value={modal.data.tunjanganMakan}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, tunjanganMakan: Number(e.target.value) } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">save</span>
                <span>Simpan Jabatan</span>
              </button>
            </div>
          </form>
        )}
      </ModalWrapper>

      {/* Detail Position Modal */}
      <ModalWrapper open={Boolean(detailPos)} onClose={() => setDetailPos(null)} maxWidthClass="max-w-md">
        {detailPos && (
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <h3 className="text-base font-bold text-[#091426]">Informasi Jabatan • {detailPos.id}</h3>
              <button type="button" onClick={() => setDetailPos(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100 cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="space-y-2.5 text-xs bg-slate-50 border border-slate-200/70 p-4 rounded-xl">
              <div className="flex justify-between">
                <span className="text-slate-500">Nama Jabatan:</span>
                <span className="font-bold text-[#091426]">{detailPos.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pemegang Jabatan:</span>
                <span className="font-semibold text-[#091426]">{detailPos.holderCount} Orang</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tunjangan Makan:</span>
                <span className="font-mono-num font-bold text-[#0051d5] tabular-nums">{formatRupiah(detailPos.tunjanganMakan)} / bln</span>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDetailPos(null)}
                className="px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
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
   3. MASTER DATA GAJI POKOK (data_gaji & data_gaji_owner)
============================================================================ */
export const DataGajiPage: React.FC<{ isOwner?: boolean }> = ({ isOwner = false }) => {
  const {
    salarySchemes,
    positions,
    saveSalaryScheme,
    deleteSalaryScheme,
    submitSchemesForApproval,
    showToast,
  } = useApp();

  const [gradeFilter, setGradeFilter] = useState('Semua');
  const [modal, setModal] = useState<{ open: boolean; isNew: boolean; data: SalaryScheme } | null>(null);
  const [detailScheme, setDetailScheme] = useState<SalaryScheme | null>(null);

  const filtered = salarySchemes.filter(
    (s) => gradeFilter === 'Semua' || s.gradeLabel.toLowerCase().includes(gradeFilter.toLowerCase()) || s.jabatan === gradeFilter
  );

  const approvedCount = salarySchemes.filter((s) => s.statusApproval.includes('Disetujui')).length;

  const openAdd = () => {
    const nextIdx = String(salarySchemes.length + 1).padStart(2, '0');
    setModal({
      open: true,
      isNew: true,
      data: {
        id: `GAJI-${nextIdx}`,
        jabatanId: 'JBT-06',
        jabatan: 'Programmer Staff',
        gradeLabel: 'Grade 3 - Programmer',
        gajiPokok: 5500000,
        umrNote: 'Di Atas Batas UMR (+8%)',
        statusApproval: 'Menunggu Approval',
        description: 'Skema gaji pokok baru terstandarisasi.',
      },
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    const minUmr = 5067381;
    const pct = Math.round(((modal.data.gajiPokok - minUmr) / minUmr) * 100);
    const umrNote =
      modal.data.gajiPokok >= minUmr
        ? `Di Atas Batas UMR (+${Math.max(1, pct)}%)`
        : 'Khusus Cabang Non-DKI (Sesuai UMK Regional)';
    saveSalaryScheme({ ...modal.data, umrNote }, modal.isNew);
    setModal(null);
  };

  const handleExport = () => {
    downloadCSV(
      'master_skema_gaji_pokok.csv',
      ['ID Gaji', 'Jabatan', 'Grade', 'Gaji Pokok Standar', 'Regulasi UMR 2026', 'Status Approval'],
      filtered.map((s) => [s.id, s.jabatan, s.gradeLabel, s.gajiPokok, s.umrNote, s.statusApproval])
    );
    showToast('Ekspor Standar Gaji', 'Tabel skema gaji pokok berhasil diunduh.');
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            Master Data Gaji Pokok
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
            Skala upah standar jabatan tervalidasi regulasi UMR/UMK &amp; otorisasi Owner
          </p>
        </div>
        <div className="flex flex-wrap md:flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
          {!isOwner && (
            <button
              type="button"
              onClick={submitSchemesForApproval}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 rounded-lg bg-[#eff4ff] hover:bg-blue-100 text-[#0051d5] text-[11px] font-semibold border border-blue-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">send</span>
              <span>Ajukan Approval ke Owner</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 rounded-lg bg-white hover:bg-slate-50 text-[#091426] text-[11px] font-semibold border border-slate-200 shadow-[0_1px_2px_rgba(9,20,38,0.04)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-slate-500">file_download</span>
            <span>Ekspor Standar (XLS)</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">add_circle</span>
            <span>+ Tambah Skema Gaji</span>
          </button>
        </div>
      </div>

      {/* Authorization Banner */}
      <div className="bg-white rounded-xl p-5 shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">verified_user</span>
          </div>
          <div>
            <div className="font-bold text-sm text-[#091426]">
              Alur Otorisasi Skala Upah • {approvedCount} Disetujui • {salarySchemes.length - approvedCount} Menunggu
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Status Approval Owner: Otorisasi Berjalan (Q4 2026) • Basis perhitungan 173 jam kerja reguler
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right text-xs">
          <p className="font-semibold text-[#091426]">Approval Terakhir: 24 Okt 2026, 14:30 WIB</p>
          <p className="text-slate-500">Owner: H. Sudirman</p>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl shadow-[0_1px_2px_rgba(9,20,38,0.04)] border border-slate-200/80 overflow-hidden">
        <div className="p-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-[#091426]">Tabel Skema Gaji Aktif</span>
            <span className="px-2 py-0.5 rounded bg-slate-100 text-xs font-mono-num font-bold text-[#091426]">
              {salarySchemes.length} Master ID
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-slate-400 text-[18px]">filter_list</span>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="px-3 h-9 rounded-lg bg-slate-50/80 border border-slate-200 text-xs font-semibold text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Tingkatan Grade</option>
              <option value="Grade 1">Grade 1 (Eksekutif / GM)</option>
              <option value="Grade 2">Grade 2 (HR Manager)</option>
              <option value="Grade 3">Grade 3 (Programmer)</option>
              <option value="Grade 4">Grade 4 (Staff / Specialist)</option>
              <option value="Grade 5">Grade 5 (SPG)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">ID Gaji</th>
                <th className="py-3.5 px-4">JABATAN</th>
                <th className="py-3.5 px-4 text-right">Gaji Pokok Standar</th>
                <th className="py-3.5 px-4">Keterangan Regulasi UMR 2026</th>
                <th className="py-3.5 px-4">Status Approval Owner</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3.5 px-4 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{s.id}</td>
                  <td className="py-3.5 px-4 font-semibold text-[#091426]">{s.jabatan}</td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[#091426] tabular-nums whitespace-nowrap">
                    {formatRupiah(s.gajiPokok, true)}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600">{s.umrNote}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        s.statusApproval === 'Disetujui Owner'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : s.statusApproval.includes('Menunggu Approval')
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        {s.statusApproval === 'Disetujui Owner' ? 'check_circle' : 'pending'}
                      </span>
                      {s.statusApproval}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailScheme(s)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0051d5] hover:bg-[#eff4ff] transition-colors cursor-pointer"
                        title="Lihat Spesifikasi"
                      >
                        <span className="material-symbols-outlined text-[18px]">visibility</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModal({ open: true, isNew: false, data: { ...s } })}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#091426] hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Edit Skema"
                      >
                        <span className="material-symbols-outlined text-[18px]">edit_square</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSalaryScheme(s.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#ba1a1a] hover:bg-red-50 transition-colors cursor-pointer"
                        title="Hapus Skema"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200/70 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-emerald-600 text-[16px]">verified_user</span>
            <span>Semua skema gaji telah divalidasi audit kompensasi Q4 2026.</span>
          </div>
          <span className="font-semibold text-[#091426]">Total {salarySchemes.length} Posisi Jabatan</span>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <ModalWrapper open={Boolean(modal)} onClose={() => setModal(null)} maxWidthClass="max-w-lg">
        {modal && (
          <form onSubmit={handleSave} className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <h3 className="text-base font-bold text-[#091426]">
                {modal.isNew ? 'Tambah Skema Gaji Baru' : `Edit Skema (${modal.data.id})`}
              </h3>
              <button type="button" onClick={() => setModal(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100 cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">ID Gaji Pokok (Wajib)</label>
                <input
                  type="text"
                  value={modal.data.id}
                  readOnly={!modal.isNew}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, id: e.target.value } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-100 font-mono-num text-[#091426] outline-none"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Jabatan</label>
                <select
                  value={modal.data.jabatan}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, jabatan: e.target.value } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                >
                  {positions.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Jumlah Gaji Pokok (Rp) (Wajib)</label>
                <input
                  type="number"
                  min={0}
                  value={modal.data.gajiPokok}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, gajiPokok: Number(e.target.value) } })}
                  className="w-full px-3 h-10 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] font-mono-num focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                  required
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Batas Minimum UMR: Rp 5.067.381 ({modal.data.gajiPokok >= 5067381 ? 'Memenuhi Regulasi' : 'UMK Regional'})
                </p>
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1.5">Catatan Deskripsi Grade &amp; Skema</label>
                <textarea
                  rows={2}
                  value={modal.data.description}
                  onChange={(e) => setModal({ ...modal, data: { ...modal.data, description: e.target.value } })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/80 text-[#091426] focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">save</span>
                <span>Simpan Perubahan</span>
              </button>
            </div>
          </form>
        )}
      </ModalWrapper>

      {/* Detail Modal */}
      <ModalWrapper open={Boolean(detailScheme)} onClose={() => setDetailScheme(null)} maxWidthClass="max-w-md">
        {detailScheme && (
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
              <h3 className="text-base font-bold text-[#091426]">Spesifikasi Skema Master {detailScheme.id}</h3>
              <button type="button" onClick={() => setDetailScheme(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100 cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Tingkatan &amp; Kategori</span>
                <span className="font-bold text-[#091426]">{detailScheme.gradeLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Gaji Pokok Terstandarisasi</span>
                <span className="font-mono-num font-bold text-[#0051d5] tabular-nums">{formatRupiah(detailScheme.gajiPokok, true)}</span>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <p className="text-slate-500 font-semibold">Catatan Deskripsi &amp; Otorisasi</p>
                <p className="text-[#091426] mt-1 leading-relaxed">{detailScheme.description}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDetailScheme(null)}
                className="px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};
