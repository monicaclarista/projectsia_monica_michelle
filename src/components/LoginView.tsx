import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { JavaBatikLogo, ModalWrapper } from './CommonUI';

const BrandLogo = JavaBatikLogo;

export const LoginView: React.FC = () => {
  const { loginAs } = useApp();
  const [username, setUsername] = useState('admin');
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ title: string; msg: string } | null>(null);
  const [infoModal, setInfoModal] = useState<'support' | 'privacy' | null>(null);

  const normalized = username.trim().toLowerCase();
  const activeRole: UserRole =
    normalized === 'hrmanager' ? 'hrmanager' : normalized === 'owner' ? 'owner' : 'admin';

  const accentGradient =
    activeRole === 'hrmanager'
      ? 'from-emerald-600 to-teal-700'
      : activeRole === 'owner'
      ? 'from-amber-600 to-rose-700'
      : 'from-[#0051d5] to-[#2563eb]';

  const btnColor =
    activeRole === 'hrmanager'
      ? 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500'
      : activeRole === 'owner'
      ? 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500'
      : 'bg-[#0051d5] hover:bg-[#0044b5] focus:ring-[#0051d5]';

  const handleSelectRoleCard = (role: UserRole) => {
    setUsername(role);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = username.trim().toLowerCase();
    const role: UserRole =
      clean === 'hrmanager' || clean === 'hr'
        ? 'hrmanager'
        : clean === 'owner' || clean === 'komisaris'
        ? 'owner'
        : 'admin';

    const labels: Record<UserRole, { shortRole: string; dest: string }> = {
      admin: { shortRole: 'Admin Expenditure', dest: '/expenditure/dashboard' },
      hrmanager: { shortRole: 'HR Manager Payroll', dest: '/payroll/dashboard-hr' },
      owner: { shortRole: 'Owner / Komisaris', dest: '/executive/owner-approval-center' },
    };

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setToastMsg({
        title: `Akses Diberikan: ${labels[role].shortRole}`,
        msg: `Otentikasi sukses untuk Kantor Pusat - Malang. Menghubungkan ke ${labels[role].dest}...`,
      });
      setTimeout(() => {
        loginAs(role);
      }, 450);
    }, 350);
  };

  return (
    <div className="min-h-screen font-sans text-slate-800 antialiased enterprise-bg-pattern flex flex-col justify-between selection:bg-[#0051d5] selection:text-white overflow-y-auto">
      {/* Top Navigation Bar */}
      <header className="w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 shrink-0">
            <BrandLogo className="h-9 w-9" />
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-extrabold tracking-tight text-[#091426] whitespace-nowrap">
                JAVA BATIK
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="text-xs text-slate-500 font-medium hidden sm:inline whitespace-nowrap">
                Enterprise Integrated System
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 font-medium shrink-0">
            <span className="hidden md:inline text-emerald-700 font-semibold whitespace-nowrap">
              Server Terpadu Aktif 2026
            </span>
            <span className="hidden md:inline text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
              <svg className="w-3.5 h-3.5 text-[#0051d5]" fill="currentColor" viewBox="0 0 20 20">
                <path
                  clipRule="evenodd"
                  d="M10 1.944A11.954 11.954 0 012.166 5C2.056 5.649 2 6.319 2 7c0 5.225 3.34 9.67 8 11.317C14.66 16.67 18 12.225 18 7c0-.682-.057-1.35-.166-2.001A11.954 11.954 0 0110 1.944zM11 14a1 1 0 11-2 0 1 1 0 012 0zm0-7a1 1 0 10-2 0v3a1 1 0 102 0V7z"
                  fillRule="evenodd"
                />
              </svg>
              TLS 1.3 256-Bit Encrypted
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-grow flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1200px] w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Information Panel */}
          <section className="lg:col-span-7 order-2 lg:order-1 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0051d5]">
                Portal Multi-Modul Terpadu
              </p>
              <h1 className="text-3xl sm:text-[2.25rem] font-extrabold text-[#091426] tracking-tight leading-[1.18] max-w-2xl">
                Sistem Informasi Terpadu &amp; Tata Kelola Keuangan
              </h1>
              <p className="text-slate-600 leading-relaxed text-sm max-w-xl">
                Platform terpadu untuk efisiensi penggajian karyawan, kontrol pengeluaran operasional perusahaan, serta monitoring kepatuhan finansial dalam satu gerbang autentikasi aman.
              </p>
            </div>

            {/* Ecosystem Modular Cards (Clickable to select role!) */}
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => handleSelectRoleCard('admin')}
                className={`w-full text-left p-4 rounded-xl bg-white border transition-all cursor-pointer flex items-start gap-4 ${
                  activeRole === 'admin'
                    ? 'border-[#0051d5] ring-2 ring-[#0051d5]/15 shadow-sm'
                    : 'border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(9,20,38,0.03)]'
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-[#eff4ff] text-[#0051d5] flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                    />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#091426]">Modul Expenditure (Pengeluaran)</h3>
                    <span className="text-[11px] font-semibold text-[#0051d5] shrink-0">Admin</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Form kas operasional, utang usaha, jurnal umum, buku besar, hingga neraca saldo perusahaan.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectRoleCard('hrmanager')}
                className={`w-full text-left p-4 rounded-xl bg-white border transition-all cursor-pointer flex items-start gap-4 ${
                  activeRole === 'hrmanager'
                    ? 'border-emerald-600 ring-2 ring-emerald-500/15 shadow-sm'
                    : 'border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(9,20,38,0.03)]'
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                    />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#091426]">Modul Payroll (Penggajian)</h3>
                    <span className="text-[11px] font-semibold text-emerald-700 shrink-0">HR Manager</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Pengelolaan master karyawan, rekap presensi, lembur, insentif, pemotongan PPh 21, dan slip gaji.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectRoleCard('owner')}
                className={`w-full text-left p-4 rounded-xl bg-white border transition-all cursor-pointer flex items-start gap-4 ${
                  activeRole === 'owner'
                    ? 'border-amber-600 ring-2 ring-amber-500/15 shadow-sm'
                    : 'border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(9,20,38,0.03)]'
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                    />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#091426]">Portal Eksekutif &amp; Approval Owner</h3>
                    <span className="text-[11px] font-semibold text-amber-700 shrink-0">Komisaris / Owner</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Otorisasi final payroll bulanan, verifikasi pengeluaran strategis, dan ringkasan audit real-time.
                  </p>
                </div>
              </button>
            </div>

            <div className="text-xs text-slate-500 flex items-center gap-2 pt-1">
              <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path
                  clipRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  fillRule="evenodd"
                />
              </svg>
              <span>Standar Regulasi Kepatuhan Pajak &amp; Audit Finansial Perusahaan 2026</span>
            </div>
          </section>

          {/* Right Login Card */}
          <section className="lg:col-span-5 order-1 lg:order-2">
            <div className="bg-white rounded-2xl shadow-[0_12px_36px_-12px_rgba(9,20,38,0.12)] border border-slate-200/90 overflow-hidden">
              <div className={`h-1.5 w-full bg-gradient-to-r ${accentGradient} transition-all duration-300`} />
              <div className="p-7 sm:p-8 space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <BrandLogo className="w-10 h-10" />
                    <div>
                      <h2 className="text-xl font-extrabold text-[#091426] tracking-tight">Login</h2>
                      <p className="text-xs text-slate-500">Masuk ke portal Java Batik</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700">Online</span>
                </div>

                <form className="space-y-5" onSubmit={handleSubmit}>
                  <div>
                    <label
                      className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2"
                      htmlFor="usernameInput"
                    >
                      Username
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                          />
                        </svg>
                      </div>
                      <input
                        id="usernameInput"
                        type="text"
                        required
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Ketik username (admin / hrmanager / owner)..."
                        className="block w-full h-11 pl-10 pr-4 text-sm bg-slate-50/70 border border-slate-200 rounded-xl text-[#091426] font-semibold focus:bg-white focus:ring-2 focus:ring-[#0051d5]/20 focus:border-[#0051d5] placeholder-slate-400 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full h-11 flex items-center justify-center px-4 rounded-xl shadow-sm text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-150 cursor-pointer ${btnColor}`}
                  >
                    {loading ? (
                      <svg className="animate-spin h-4 w-4 text-white mr-2" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" d="M4 12a8 8 0 018-8v8H4z" fill="currentColor" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                        />
                      </svg>
                    )}
                    <span>Login</span>
                  </button>
                </form>

                {toastMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 shadow-sm flex items-start gap-3">
                    <div className="p-1 rounded-lg bg-emerald-500 text-white mt-0.5 shrink-0">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" />
                      </svg>
                    </div>
                    <div className="text-xs">
                      <p className="font-bold text-emerald-800">{toastMsg.title}</p>
                      <p className="text-emerald-700 mt-0.5 leading-relaxed">{toastMsg.msg}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Security Footer Bar */}
              <div className="px-7 py-3.5 bg-slate-50/80 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-medium">
                <span>Single Sign-On (SSO) Terpusat</span>
                <span className="font-mono-num">IP: 192.168.10.24 (Kantor Pusat)</span>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Site Footer */}
      <footer className="w-full border-t border-slate-200/80 bg-white/90 py-4 text-center text-xs text-slate-500">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>
            © 2026 <strong className="text-[#091426]">Java Batik Integrated Enterprise System</strong>. Hak Cipta Dilindungi Undang-Undang.
          </div>
          <div className="flex items-center gap-3 text-slate-400">
            <button
              type="button"
              onClick={() => setInfoModal('support')}
              className="hover:text-[#091426] transition-colors cursor-pointer"
            >
              Bantuan IT Support
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setInfoModal('privacy')}
              className="hover:text-[#091426] transition-colors cursor-pointer"
            >
              Kebijakan Privasi Karyawan
            </button>
            <span aria-hidden="true">·</span>
            <span className="text-slate-500 font-mono-num font-medium">v2.6.4</span>
          </div>
        </div>
      </footer>

      <ModalWrapper open={infoModal !== null} onClose={() => setInfoModal(null)} maxWidthClass="max-w-md">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="font-bold text-[#091426]">
              {infoModal === 'support' ? 'Bantuan IT Support Java Batik' : 'Kebijakan Privasi Karyawan'}
            </h3>
            <button type="button" onClick={() => setInfoModal(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          {infoModal === 'support' ? (
            <div className="text-sm text-slate-600 space-y-2">
              <p>Gunakan salah satu akun demo resmi untuk menguji portal:</p>
              <ul className="list-disc pl-5 space-y-1 font-mono text-xs text-slate-800">
                <li><strong>admin</strong> — Sistem Expenditure &amp; Pembukuan</li>
                <li><strong>hrmanager</strong> — Sistem Payroll &amp; SDM Karyawan</li>
                <li><strong>owner</strong> — Dashboard Eksekutif &amp; Approval Owner</li>
              </ul>
              <p className="text-xs text-slate-500 pt-1">Helpdesk Internal: ext. 401 · it-support@javabatik.co.id</p>
            </div>
          ) : (
            <p className="text-sm text-slate-600 leading-relaxed">
              Seluruh data kepegawaian, NPWP, rekening bank payroll, dan catatan absensi dilindungi enkripsi internal TLS 1.3 sesuai regulasi perlindungan data pribadi perusahaan tahun 2026.
            </p>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="px-4 py-2 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      </ModalWrapper>
    </div>
  );
};
