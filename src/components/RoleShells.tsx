import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ExpenditureRoute, OwnerRoute, PayrollRoute } from '../types';
import { HelpModal, JavaBatikLogo, LogoutModal, PayIcon } from './CommonUI';

const HR_AVATAR =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuB0Y_bye5OmOhWuV6zeRObCPy5hE6ZPsBdJTXlcgNt3aPDcNhN7YuW8v8u32YzLIn-LQ5ttEduylDXAgea5jFOdWlQApZqFhxelNeOqaRkObf4nuqIDGYqXLkiwaerV0954N4uBHeunWzz8GBm5ZDOmvoizetOrKdYCNlgQ51KkPncnRHT8ljx3PkJv-dRY4Goh0MmNJ3OOiFDo2IvzSsJXCzlaMFoDhuMChN3LfEaD';
const OWNER_AVATAR =
  'https://lh3.googleusercontent.com/aida/ALJJyrAuM75pskS5tfRamhcANsB66VTDVP8-RD2x_r4rM1z3MyA8Gle9pUmTIHszEk6bNRouxiw6Vky2nedAurKKfq9ZHS_1LqxMWzDPpY0HTUj25VmrjQZIuhOhq5QIB0tMvL89JMeN-eAh3RRz3ZFlzwNfg2XS5e9NJVf1qmO_EBUjiNHRIaPo0DFFT_5s9WZvuEFtS4h_3WJrHO2yLhA5-hxh0P6RTYxsZQxw9TWkwnKiqYXK-D7L7ImI3OOw';

const UserAvatar: React.FC<{ src?: string; initials: string; className?: string }> = ({
  src,
  initials,
  className = 'w-8 h-8',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} rounded-full bg-[#0051d5] text-white text-xs font-bold flex items-center justify-center shrink-0`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      alt={initials}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded-full object-cover ring-2 ring-slate-200 shrink-0`}
      src={src}
    />
  );
};

const navButtonClass = (active: boolean) =>
  active
    ? 'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#eff4ff] text-[#0051d5] font-semibold border border-[#0051d5]/15 transition-colors cursor-pointer text-left text-[13px]'
    : 'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100/80 hover:text-[#091426] font-medium border border-transparent transition-colors cursor-pointer text-left text-[13px]';

export const PayrollShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { payrollRoute, setPayrollRoute, branch, setBranch, ownerApprovals, journals, loginAs } = useApp();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navTo = (route: PayrollRoute) => {
    setPayrollRoute(route);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] font-sans text-[#0b1c30] antialiased flex flex-col">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-[#091426]/45 backdrop-blur-[1px] z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-full w-[268px] bg-white border-r border-slate-200/80 z-50 flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200/70 shrink-0">
            <JavaBatikLogo className="w-9 h-9" />
            <div className="flex flex-col min-w-0">
              <span className="text-[15px] font-bold text-[#091426] tracking-tight truncate leading-tight">
                Payroll HCM
              </span>
              <span className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider">
                Enterprise v2.4
              </span>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold uppercase text-slate-400 tracking-wider">
                Utama
              </div>
              <div className="space-y-0.5">
                <button type="button" onClick={() => navTo('dashboard')} className={navButtonClass(payrollRoute === 'dashboard')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${payrollRoute === 'dashboard' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      dashboard
                    </span>
                    <span className="truncate">Dashboard</span>
                  </div>
                </button>
              </div>
            </div>

            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold uppercase text-slate-400 tracking-wider">
                Master Data
              </div>
              <div className="space-y-0.5">
                <button type="button" onClick={() => navTo('data-karyawan')} className={navButtonClass(payrollRoute === 'data-karyawan')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${payrollRoute === 'data-karyawan' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      badge
                    </span>
                    <span className="truncate">Data Karyawan</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('data-jabatan')} className={navButtonClass(payrollRoute === 'data-jabatan')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${payrollRoute === 'data-jabatan' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      corporate_fare
                    </span>
                    <span className="truncate">Data Jabatan</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('data-gaji')} className={navButtonClass(payrollRoute === 'data-gaji')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${payrollRoute === 'data-gaji' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      payments
                    </span>
                    <span className="truncate">Data Gaji</span>
                  </div>
                </button>
              </div>
            </div>

            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold uppercase text-slate-400 tracking-wider">
                Rekap Presensi
              </div>
              <div className="space-y-0.5">
                <button type="button" onClick={() => navTo('time-management')} className={navButtonClass(payrollRoute === 'time-management')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${payrollRoute === 'time-management' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      schedule
                    </span>
                    <span className="truncate">Time Management</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('data-presensi')} className={navButtonClass(payrollRoute === 'data-presensi')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${payrollRoute === 'data-presensi' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      event_available
                    </span>
                    <span className="truncate">Data Presensi</span>
                  </div>
                </button>
              </div>
            </div>

            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold uppercase text-slate-400 tracking-wider">
                Hitung Gaji
              </div>
              <div className="space-y-0.5">
                <button type="button" onClick={() => navTo('pembayaran-gaji')} className={navButtonClass(payrollRoute === 'pembayaran-gaji')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PayIcon className={`w-[17px] h-[17px] ${payrollRoute === 'pembayaran-gaji' ? 'text-[#0051d5]' : 'text-slate-400'}`} />
                    <span className="truncate">Pembayaran Gaji</span>
                  </div>
                  <span className="text-[10px] font-bold text-[#0051d5] shrink-0">Batch</span>
                </button>
                <button type="button" onClick={() => navTo('pajak-pph-21')} className={navButtonClass(payrollRoute === 'pajak-pph-21')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${payrollRoute === 'pajak-pph-21' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      account_balance
                    </span>
                    <span className="truncate">Pajak PPh 21</span>
                  </div>
                </button>
              </div>
            </div>
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200/70 bg-slate-50/70 shrink-0">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-[#091426]">Server Online</span>
            <span className="font-mono-num text-slate-400">v2.4.0</span>
          </div>
        </div>
      </aside>

      {/* Content Area */}
      <div className="lg:pl-[268px] flex flex-col min-h-screen">
        <header className="fixed top-0 left-0 lg:left-[268px] right-0 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 z-40 flex items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#091426] hover:bg-slate-100 cursor-pointer"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <div className="relative flex items-center h-9 bg-slate-50 border border-slate-200/90 rounded-lg px-3">
              <span className="material-symbols-outlined text-slate-400 text-[17px] mr-2 pointer-events-none">
                business
              </span>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="bg-transparent text-xs text-[#091426] outline-none cursor-pointer pr-1 font-semibold"
              >
                <option value="Kantor Pusat - Malang">Kantor Pusat - Malang</option>
                <option value="Cabang Surabaya">Cabang Surabaya</option>
                <option value="Cabang Jakarta">Cabang Jakarta</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5 relative">
            <div className="flex items-center gap-1">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(!notifOpen);
                    setAuditOpen(false);
                    setRoleMenuOpen(false);
                  }}
                  className="relative w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#091426] flex items-center justify-center transition-colors cursor-pointer"
                  title="Notifikasi Penggajian"
                >
                  <span className="material-symbols-outlined text-[20px]">notifications</span>
                  <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#ba1a1a]" />
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200/90 p-3.5 z-50 space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-bold text-xs text-[#091426]">Notifikasi Payroll HCM</span>
                      <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-[#0051d5] font-semibold cursor-pointer">
                        Tutup
                      </button>
                    </div>
                    {ownerApprovals.slice(0, 3).map((a) => (
                      <div key={a.id} className="p-2.5 rounded-lg bg-slate-50 text-xs border border-slate-100">
                        <p className="font-semibold text-[#091426]">{a.shortTitle}</p>
                        <p className="text-slate-500 mt-0.5">{a.status} · {a.submittedAt}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAuditOpen(!auditOpen);
                    setNotifOpen(false);
                    setRoleMenuOpen(false);
                  }}
                  className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#091426] flex items-center justify-center transition-colors cursor-pointer"
                  title="Audit & Log Sistem"
                >
                  <span className="material-symbols-outlined text-[20px]">history_edu</span>
                </button>
                {auditOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200/90 p-3.5 z-50 space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-bold text-xs text-[#091426]">Log Sinkronisasi Payroll → Jurnal</span>
                      <button type="button" onClick={() => setAuditOpen(false)} className="text-xs text-[#0051d5] font-semibold cursor-pointer">
                        Tutup
                      </button>
                    </div>
                    {journals.slice(0, 3).map((j) => (
                      <div key={j.id} className="p-2.5 rounded-lg bg-slate-50 text-xs border border-slate-100">
                        <p className="font-mono-num font-semibold text-[#091426]">{j.refNo} · {j.sourceModule}</p>
                        <p className="text-slate-500 mt-0.5">{j.dateTime}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#091426] flex items-center justify-center transition-colors cursor-pointer"
                title="Bantuan & Dokumentasi"
              >
                <span className="material-symbols-outlined text-[20px]">help_outline</span>
              </button>
            </div>

            <div className="h-6 w-px bg-slate-200" />

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleMenuOpen(!roleMenuOpen);
                  setNotifOpen(false);
                  setAuditOpen(false);
                }}
                className="flex items-center gap-2.5 px-2 py-1 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <UserAvatar src={HR_AVATAR} initials="RS" className="w-8 h-8" />
                <div className="hidden sm:flex flex-col text-left">
                  <span className="text-[13px] text-[#091426] leading-tight font-semibold whitespace-nowrap">
                    Ratna Sari, S.Psi
                  </span>
                  <span className="text-[11px] text-slate-500 leading-none mt-0.5">HR Manager</span>
                </div>
                <span className="material-symbols-outlined text-[16px] text-slate-400">expand_more</span>
              </button>
              {roleMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-slate-200/90 p-2 z-50 space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Pindah Portal Role
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      loginAs('admin');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#091426] hover:bg-slate-50 font-medium cursor-pointer"
                  >
                    Admin Expenditure (Arga W.)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      loginAs('owner');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#091426] hover:bg-slate-50 font-medium cursor-pointer"
                  >
                    Owner Executive (H. Sudirman)
                  </button>
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-slate-200" />
            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              className="w-9 h-9 rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
              title="Keluar Akun"
            >
              <span className="material-symbols-outlined text-[20px]">logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 pt-[84px] pb-10 px-4 sm:px-6 lg:px-8 w-full max-w-[1440px] mx-auto overflow-x-hidden">
          {children}
        </main>
      </div>

      <LogoutModal open={logoutOpen} onClose={() => setLogoutOpen(false)} userName="Ratna Sari, S.Psi" roleTitle="HR Manager" />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
};

export const ExpenditureShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { expenditureRoute, setExpenditureRoute, branch, setBranch, payables, loginAs } = useApp();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navTo = (route: ExpenditureRoute) => {
    setExpenditureRoute(route);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const urgentPayables = payables.filter((p) => p.totalDebt - p.paidAmount > 0);

  return (
    <div className="min-h-screen bg-[#f5f7fb] font-sans text-[#0b1c30] antialiased flex flex-col">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-[#091426]/45 backdrop-blur-[1px] z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-full w-[268px] bg-white border-r border-slate-200/80 z-50 flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200/70 shrink-0">
            <JavaBatikLogo className="w-9 h-9" />
            <div className="flex flex-col min-w-0">
              <span className="text-[14.5px] font-bold text-[#091426] tracking-tight truncate leading-tight">
                EXPENSE CORE
              </span>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider truncate">
                EXPENDITURE SYSTEM V2.4
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                Main Navigation
              </div>
              <nav className="flex flex-col gap-0.5">
                <button type="button" onClick={() => navTo('dashboard')} className={navButtonClass(expenditureRoute === 'dashboard')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'dashboard' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      dashboard
                    </span>
                    <span className="truncate">Dashboard</span>
                  </div>
                </button>
              </nav>
            </div>

            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                Form Pengeluaran
              </div>
              <nav className="flex flex-col gap-0.5">
                <button type="button" onClick={() => navTo('form-pengeluaran')} className={navButtonClass(expenditureRoute === 'form-pengeluaran')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'form-pengeluaran' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      post_add
                    </span>
                    <span className="truncate">Form Pengeluaran</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navTo('form-peralatan-perlengkapan')}
                  className={navButtonClass(expenditureRoute === 'form-peralatan-perlengkapan')}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'form-peralatan-perlengkapan' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      construction
                    </span>
                    <span className="truncate">Form Peralatan / Perlengkapan</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('prive')} className={navButtonClass(expenditureRoute === 'prive')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'prive' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      account_box
                    </span>
                    <span className="truncate">Prive</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('master-akun')} className={navButtonClass(expenditureRoute === 'master-akun')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'master-akun' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      category
                    </span>
                    <span className="truncate">Master Akun</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('utang-usaha')} className={navButtonClass(expenditureRoute === 'utang-usaha')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'utang-usaha' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      credit_card
                    </span>
                    <span className="truncate">Utang Usaha</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('pembayaran-gaji')} className={navButtonClass(expenditureRoute === 'pembayaran-gaji')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'pembayaran-gaji' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      payments
                    </span>
                    <span className="truncate">Pembayaran Gaji</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('pengeluaran-lainnya')} className={navButtonClass(expenditureRoute === 'pengeluaran-lainnya')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'pengeluaran-lainnya' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      receipt_long
                    </span>
                    <span className="truncate">Pengeluaran Lainnya</span>
                  </div>
                </button>
              </nav>
            </div>

            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                Pembukuan
              </div>
              <nav className="flex flex-col gap-0.5">
                <button type="button" onClick={() => navTo('pengeluaran')} className={navButtonClass(expenditureRoute === 'pengeluaran')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'pengeluaran' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      menu_book
                    </span>
                    <span className="truncate">Pengeluaran</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('kas')} className={navButtonClass(expenditureRoute === 'kas')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'kas' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      account_balance
                    </span>
                    <span className="truncate">Kas</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('jurnal-umum')} className={navButtonClass(expenditureRoute === 'jurnal-umum')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'jurnal-umum' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      import_contacts
                    </span>
                    <span className="truncate">Jurnal Umum</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('buku-besar')} className={navButtonClass(expenditureRoute === 'buku-besar')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'buku-besar' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      auto_stories
                    </span>
                    <span className="truncate">Buku Besar</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('neraca-saldo')} className={navButtonClass(expenditureRoute === 'neraca-saldo')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${expenditureRoute === 'neraca-saldo' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      balance
                    </span>
                    <span className="truncate">Neraca Saldo</span>
                  </div>
                </button>
              </nav>
            </div>
          </div>
        </div>

        <div className="p-3.5 bg-slate-50/70 border-t border-slate-200/70 shrink-0 space-y-2">
          <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80 flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#091426] tracking-wide">LICENSED FY-2026</span>
            <span className="font-mono-num text-slate-400">v2.4.0</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-slate-600 text-xs font-medium hover:bg-white hover:text-[#091426] border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">help_outline</span>
              <span>Bantuan</span>
            </button>
            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[#ba1a1a] text-xs font-semibold hover:bg-red-50 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">logout</span>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[268px] flex flex-col min-h-screen">
        <header className="fixed top-0 left-0 lg:left-[268px] right-0 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 z-40 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#091426] hover:bg-slate-100 cursor-pointer"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <div className="relative flex items-center h-9 bg-slate-50 border border-slate-200/90 rounded-lg px-3">
              <span className="material-symbols-outlined text-slate-400 text-[17px] mr-2 pointer-events-none">
                location_on
              </span>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="bg-transparent text-xs text-[#091426] outline-none cursor-pointer pr-1 font-semibold"
              >
                <option value="Kantor Pusat - Malang">Kantor Pusat - Malang</option>
                <option value="Cabang Surabaya">Cabang Surabaya</option>
                <option value="Cabang Jakarta">Cabang Jakarta</option>
              </select>
            </div>
            <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-wider text-[#0051d5]">
              SYNC REALTIME
            </span>
          </div>

          <div className="flex items-center gap-2.5 relative">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setRoleMenuOpen(false);
                }}
                className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-500 hover:text-[#091426] hover:bg-slate-100 transition-colors relative cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">notifications</span>
                {urgentPayables.length > 0 && (
                  <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#ba1a1a]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200/90 p-3.5 z-50 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-bold text-xs text-[#091426]">Pengingat Jatuh Tempo Utang</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-[#0051d5] font-semibold cursor-pointer">
                      Tutup
                    </button>
                  </div>
                  {urgentPayables.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navTo('utang-usaha');
                      }}
                      className="w-full text-left p-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-xs cursor-pointer border border-slate-100"
                    >
                      <p className="font-semibold text-[#091426]">{p.vendor}</p>
                      <p className="text-[#ba1a1a] font-mono-num mt-0.5">Jatuh Tempo: {p.dueDate} ({p.dueNote})</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-slate-200" />

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleMenuOpen(!roleMenuOpen);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 px-2 py-1 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-[#0051d5] flex items-center justify-center text-white shrink-0">
                  <span className="material-symbols-outlined text-[17px]">person</span>
                </div>
                <div className="hidden sm:flex flex-col text-left">
                  <span className="text-[13px] font-semibold text-[#091426] leading-tight whitespace-nowrap">
                    Arga Wicaksana, S.Ak
                  </span>
                  <span className="text-[11px] text-slate-500 leading-none mt-0.5">Finance Lead</span>
                </div>
                <span className="material-symbols-outlined text-[16px] text-slate-400">expand_more</span>
              </button>
              {roleMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-slate-200/90 p-2 z-50 space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Pindah Portal Role
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      loginAs('hrmanager');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#091426] hover:bg-slate-50 font-medium cursor-pointer"
                  >
                    HR Manager Payroll (Ratna S.)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      loginAs('owner');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#091426] hover:bg-slate-50 font-medium cursor-pointer"
                  >
                    Owner Executive (H. Sudirman)
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              className="w-9 h-9 rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
              title="Keluar Akun"
            >
              <span className="material-symbols-outlined text-[19px]">logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 pt-[84px] pb-10 px-4 sm:px-6 lg:px-8 w-full max-w-[1440px] mx-auto overflow-x-hidden">
          {children}
        </main>
      </div>

      <LogoutModal open={logoutOpen} onClose={() => setLogoutOpen(false)} userName="Arga Wicaksana, S.Ak" roleTitle="Finance Lead" />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
};

export const OwnerShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { ownerRoute, setOwnerRoute, branch, setBranch, fiscalYear, setFiscalYear, ownerApprovals, loginAs } = useApp();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pendingCount = ownerApprovals.filter((a) => a.status === 'Menunggu Approval').length;

  const navTo = (route: OwnerRoute) => {
    setOwnerRoute(route);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] font-sans text-[#0b1c30] antialiased flex flex-col">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-[#091426]/45 backdrop-blur-[1px] z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-full w-[268px] bg-white border-r border-slate-200/80 z-50 flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200/70 shrink-0">
            <JavaBatikLogo className="w-9 h-9" />
            <div className="flex flex-col min-w-0">
              <span className="text-[15px] font-bold text-[#091426] tracking-tight truncate leading-tight">
                JAVA BATIK
              </span>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest truncate">
                Owner Executive Suite
              </span>
            </div>
          </div>

          <div className="px-3.5 py-4 overflow-y-auto flex-1 space-y-5">
            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                UTAMA
              </div>
              <nav className="flex flex-col gap-0.5">
                <button type="button" onClick={() => navTo('dashboard-payroll')} className={navButtonClass(ownerRoute === 'dashboard-payroll')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'dashboard-payroll' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      bar_chart
                    </span>
                    <span className="truncate">Dashboard Payroll</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('dashboard-expenditure')} className={navButtonClass(ownerRoute === 'dashboard-expenditure')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'dashboard-expenditure' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      trending_up
                    </span>
                    <span className="truncate">Dashboard Expenditure</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('pusat-approval')} className={navButtonClass(ownerRoute === 'pusat-approval')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'pusat-approval' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      verified_user
                    </span>
                    <span className="truncate">Pusat Approval</span>
                  </div>
                  {pendingCount > 0 && (
                    <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded-md bg-red-50 text-[#ba1a1a] font-bold shrink-0">
                      {pendingCount}
                    </span>
                  )}
                </button>
              </nav>
            </div>

            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                PAYROLL HCM
              </div>
              <nav className="flex flex-col gap-0.5">
                <button type="button" onClick={() => navTo('data-gaji')} className={navButtonClass(ownerRoute === 'data-gaji')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'data-gaji' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      badge
                    </span>
                    <span className="truncate">Data Gaji</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('pembayaran-gaji')} className={navButtonClass(ownerRoute === 'pembayaran-gaji')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'pembayaran-gaji' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      payments
                    </span>
                    <span className="truncate">Pembayaran Gaji</span>
                  </div>
                </button>
              </nav>
            </div>

            <div>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                PEMBUKUAN
              </div>
              <nav className="flex flex-col gap-0.5">
                <button type="button" onClick={() => navTo('pengeluaran')} className={navButtonClass(ownerRoute === 'pengeluaran')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'pengeluaran' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      receipt_long
                    </span>
                    <span className="truncate">Pengeluaran</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('kas')} className={navButtonClass(ownerRoute === 'kas')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'kas' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      account_balance
                    </span>
                    <span className="truncate">Kas</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('jurnal-umum')} className={navButtonClass(ownerRoute === 'jurnal-umum')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'jurnal-umum' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      menu_book
                    </span>
                    <span className="truncate">Jurnal Umum</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('buku-besar')} className={navButtonClass(ownerRoute === 'buku-besar')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'buku-besar' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      auto_stories
                    </span>
                    <span className="truncate">Buku Besar</span>
                  </div>
                </button>
                <button type="button" onClick={() => navTo('neraca-saldo')} className={navButtonClass(ownerRoute === 'neraca-saldo')}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${ownerRoute === 'neraca-saldo' ? 'text-[#0051d5]' : 'text-slate-400'}`}>
                      balance
                    </span>
                    <span className="truncate">Neraca Saldo</span>
                  </div>
                </button>
              </nav>
            </div>
          </div>
        </div>

        <div className="p-4 bg-slate-50/70 border-t border-slate-200/70 shrink-0 flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-[#091426] truncate">H. Sudirman</span>
            <span className="text-[11px] text-slate-500 truncate">Sesi Aktif: Malang</span>
          </div>
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#ba1a1a] hover:bg-red-50 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title="Logout / Keluar"
          >
            <span className="material-symbols-outlined text-[16px]">logout</span>
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="lg:pl-[268px] flex flex-col min-h-screen">
        <header className="fixed top-0 left-0 lg:left-[268px] right-0 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 z-40 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#091426] hover:bg-slate-100 cursor-pointer"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <div className="flex items-center h-9 bg-slate-50 border border-slate-200/90 px-3 rounded-lg">
              <span className="material-symbols-outlined text-[17px] text-slate-400 mr-2 pointer-events-none">domain</span>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="bg-transparent text-xs text-[#091426] outline-none cursor-pointer pr-1 font-semibold"
              >
                <option value="Kantor Pusat - Malang">Kantor Pusat - Malang</option>
                <option value="Cabang Surabaya">Cabang Surabaya</option>
                <option value="Cabang Jakarta">Cabang Jakarta</option>
              </select>
            </div>
            <div className="hidden sm:flex items-center h-9 bg-slate-50 border border-slate-200/90 px-3 rounded-lg">
              <span className="material-symbols-outlined text-[16px] text-slate-400 mr-2 pointer-events-none">calendar_today</span>
              <select
                value={fiscalYear}
                onChange={(e) => setFiscalYear(e.target.value)}
                className="bg-transparent text-xs text-[#091426] outline-none cursor-pointer pr-1 font-semibold"
              >
                <option value="2026">FY 2026</option>
                <option value="2025">FY 2025</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5 relative">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="w-9 h-9 rounded-lg text-slate-500 hover:text-[#091426] hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
              title="Bantuan & Dokumentasi"
            >
              <span className="material-symbols-outlined text-[20px]">help_outline</span>
            </button>

            <div className="h-6 w-px bg-slate-200" />

            <div className="relative">
              <button
                type="button"
                onClick={() => setRoleMenuOpen(!roleMenuOpen)}
                className="flex items-center gap-2.5 px-2 py-1 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-[13px] text-[#091426] font-semibold leading-tight whitespace-nowrap">H. Sudirman</span>
                  <span className="text-[11px] text-slate-500 leading-none mt-0.5">Owner / Direktur Utama</span>
                </div>
                <UserAvatar src={OWNER_AVATAR} initials="HS" className="w-8 h-8" />
                <span className="material-symbols-outlined text-[16px] text-slate-400">expand_more</span>
              </button>
              {roleMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-slate-200/90 p-2 z-50 space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Pindah Portal Role
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      loginAs('hrmanager');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#091426] hover:bg-slate-50 font-medium cursor-pointer"
                  >
                    HR Manager Payroll (Ratna S.)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMenuOpen(false);
                      loginAs('admin');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#091426] hover:bg-slate-50 font-medium cursor-pointer"
                  >
                    Admin Expenditure (Arga W.)
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              className="w-9 h-9 rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
              title="Keluar Akun"
            >
              <span className="material-symbols-outlined text-[20px]">logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 pt-[84px] pb-10 px-4 sm:px-6 lg:px-8 w-full max-w-[1440px] mx-auto overflow-x-hidden">
          {children}
        </main>
      </div>

      <LogoutModal open={logoutOpen} onClose={() => setLogoutOpen(false)} userName="H. Sudirman" roleTitle="Owner / Direktur Utama" />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
};
