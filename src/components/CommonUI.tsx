import React, { useState } from 'react';
import { FileText, Printer, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const PayIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <Wallet className={`${className} shrink-0`} strokeWidth={2.1} aria-hidden="true" />
);

export const PrintIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <Printer className={`${className} shrink-0`} strokeWidth={2.1} aria-hidden="true" />
);

export const PdfIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <FileText className={`${className} shrink-0`} strokeWidth={2.1} aria-hidden="true" />
);

export const JAVA_BATIK_LOGO_URL =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuC8k_BTWvW9izX3Mt_r1IT9MUg45Em8Dxr-CoJGKZj5ehXAEpgaUTmmTq-DXXZgMR_3gAH45-KMjpyxu3mrIfLzRWpLHkiIsLyLwwIaAbkgVBQeef9lqqCUIGDmeW96oen-ZoV1ftJ7G_F71enofgMC7OvQsN7sBX2cEGs3m2G_MrotwWTsxh6CwJDO3scaYJZfa5Ao9fROUOF6C_P1k0ED5FnUPc6FodO4-LXrO-hYzVRrjac5v051Yg';

export const JavaBatikLogo: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`${className} rounded-xl bg-[#0051d5] text-white flex items-center justify-center font-bold text-xs tracking-tight shadow-xs shrink-0`}
      >
        JB
      </div>
    );
  }

  return (
    <img
      alt="Java Batik Logo"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${className} object-contain rounded-xl border border-slate-200/80 p-0.5 bg-white shadow-xs shrink-0`}
      src={JAVA_BATIK_LOGO_URL}
    />
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0 no-print">
      {toasts.map((t) => {
        const iconMap = {
          success: { icon: 'check_circle', bg: 'bg-emerald-100 text-emerald-700', title: 'text-emerald-800', border: 'border-emerald-200' },
          info: { icon: 'info', bg: 'bg-sky-100 text-sky-700', title: 'text-sky-800', border: 'border-sky-200' },
          warning: { icon: 'warning', bg: 'bg-amber-100 text-amber-700', title: 'text-amber-800', border: 'border-amber-200' },
          error: { icon: 'error', bg: 'bg-rose-100 text-rose-700', title: 'text-rose-800', border: 'border-rose-200' },
        }[t.type];

        return (
          <div
            key={t.id}
            className={`pointer-events-auto p-4 rounded-xl bg-white text-[#091426] shadow-xl border ${iconMap.border} flex items-start gap-3 animate-[fadeIn_0.18s_ease-out]`}
          >
            <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${iconMap.bg}`}>
              <span className="material-symbols-outlined text-[15px] font-bold">{iconMap.icon}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className={`font-bold text-xs tracking-tight ${iconMap.title}`}>{t.title}</p>
              <p className="text-slate-600 text-xs mt-0.5 leading-relaxed">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-slate-600 transition-colors shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const ModalWrapper: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidthClass?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidthClass, maxWidth, children }) => {
  if (!open) return null;
  const widthClass = maxWidthClass || maxWidth || 'max-w-lg';
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#091426]/55 backdrop-blur-xs p-4 overflow-y-auto no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`bg-white rounded-2xl shadow-2xl border border-slate-200/80 w-full ${widthClass} max-h-[90vh] overflow-y-auto flex flex-col my-auto`}
      >
        {title ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-slate-200/80">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#091426] tracking-tight">{title}</h3>
                {subtitle && <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div>{children}</div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
};

export const LogoutModal: React.FC<{
  open: boolean;
  onClose: () => void;
  userName: string;
  roleTitle: string;
}> = ({ open, onClose, userName, roleTitle }) => {
  const { logout } = useApp();
  return (
    <ModalWrapper open={open} onClose={onClose} maxWidthClass="max-w-md">
      <div className="p-6 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-error-container text-error flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">logout</span>
            </div>
            <div>
              <h3 className="font-headline-sm text-headline-sm text-on-surface font-bold">Konfirmasi Keluar Sesi</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">{userName} • {roleTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-outline hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
          Apakah Anda yakin ingin mengakhiri sesi kerja sebagai <strong>{userName}</strong>? Semua perubahan transaksi telah tersimpan otomatis di sistem.
        </p>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/30">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-body-sm font-medium cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              logout();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-error hover:bg-red-700 text-white font-body-sm font-semibold shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
            <span>Keluar &amp; Ke Login Multi-Role</span>
          </button>
        </div>
      </div>
    </ModalWrapper>
  );
};

export const HelpModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { resetAllData } = useApp();
  return (
    <ModalWrapper open={open} onClose={onClose} maxWidthClass="max-w-lg">
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/30">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-secondary text-[24px]">help_outline</span>
            <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface">
              Bantuan &amp; Panduan Sistem Terintegrasi
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-container-low">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="space-y-3 text-body-sm text-on-surface-variant">
          <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/40">
            <p className="font-semibold text-on-surface">1. Integrasi Payroll HCM → Expenditure → Pembukuan</p>
            <p className="mt-1">
              Setiap pembayaran gaji atau pencatatan pengeluaran tunai/transfer otomatis memotong saldo Kas/Bank yang dipilih dan memposting jurnal berpasangan (Debit = Kredit) ke Jurnal Umum, Buku Besar, dan Neraca Saldo.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/40">
            <p className="font-semibold text-on-surface">2. Pengeluaran Kredit / Tempo → Utang Usaha</p>
            <p className="mt-1">
              Pencatatan pengeluaran dengan metode Kredit / Tempo otomatis menambah tagihan di menu Utang Usaha (Akun 2010 Kredit). Saat utang dibayar, saldo kas berkurang dan Akun 2010 didebit otomatis.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/40">
            <p className="font-semibold text-on-surface">3. Otorisasi Owner &amp; Reset Simulasi</p>
            <p className="mt-1">
              Masuk dengan username <code className="font-mono font-bold text-primary">owner</code>,{' '}
              <code className="font-mono font-bold text-primary">admin</code>, atau{' '}
              <code className="font-mono font-bold text-primary">hrmanager</code> untuk mencoba seluruh alur lintas divisi.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between pt-3 border-t border-outline-variant/30">
          <button
            type="button"
            onClick={() => {
              resetAllData();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-error/40 text-error hover:bg-error-container/40 text-xs font-semibold cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">restart_alt</span>
            <span>Reset Data Awal</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-9 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            Tutup Panduan
          </button>
        </div>
      </div>
    </ModalWrapper>
  );
};
