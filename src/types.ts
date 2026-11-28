export type UserRole = 'hrmanager' | 'admin' | 'owner';

export type PayrollRoute =
  | 'dashboard'
  | 'data-karyawan'
  | 'data-jabatan'
  | 'data-gaji'
  | 'time-management'
  | 'data-presensi'
  | 'pembayaran-gaji'
  | 'pajak-pph-21';

export type ExpenditureRoute =
  | 'dashboard'
  | 'form-pengeluaran'
  | 'form-peralatan-perlengkapan'
  | 'prive'
  | 'master-akun'
  | 'utang-usaha'
  | 'pembayaran-gaji'
  | 'pengeluaran-lainnya'
  | 'pengeluaran'
  | 'kas'
  | 'jurnal-umum'
  | 'buku-besar'
  | 'neraca-saldo';

export type OwnerRoute =
  | 'dashboard-payroll'
  | 'dashboard-expenditure'
  | 'pusat-approval'
  | 'data-gaji'
  | 'pembayaran-gaji'
  | 'pengeluaran'
  | 'kas'
  | 'jurnal-umum'
  | 'buku-besar'
  | 'neraca-saldo';

export type PtkpStatus = 'TK/0' | 'TK/1' | 'K/0' | 'K/1' | 'K/2' | 'K/3';

export interface Employee {
  id: string;
  nik: string;
  initials: string;
  name: string;
  email: string;
  divisi: string;
  jabatanId: string;
  jabatan: string;
  bank: string;
  bankBranch: string;
  rekening: string;
  status: 'Aktif' | 'Non-Aktif';
  npwp: string;
  ptkp: PtkpStatus;
  lastAuth: string;
}

export interface Position {
  id: string;
  name: string;
  holderCount: number;
  tunjanganMakan: number;
  tunjanganIstri: number;
  tunjanganAnak: number;
  status: 'AKTIF' | 'NON-AKTIF';
}

export interface SalaryScheme {
  id: string;
  jabatanId: string;
  jabatan: string;
  gradeLabel: string;
  gajiPokok: number;
  umrNote: string;
  statusApproval: string;
  description: string;
}

export interface TimeRule {
  id: string;
  jabatanId: string;
  jabatanName: string;
  jamEfektif: string;
  jamMinggu: string;
  hariKerja: string;
  hariKerjaType: '6 Hari' | '7 Hari';
  jamOperasional: string;
  status: 'AKTIF' | 'NON-AKTIF';
  shiftNote?: string;
}

export interface LatePenaltyPolicy {
  graceMinutes: number;
  tier1MaxMinutes: number;
  tier1Amount: number;
  tier2MaxMinutes: number;
  tier2Amount: number;
  tier3Rule: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  nik: string;
  jabatan: string;
  tmId: string;
  jamMasuk: string;
  jamKeluar: string;
  lateMinutes: number;
  dendaTelat: number;
  cutiIzin: string;
  status: 'Hadir Tepat Waktu' | 'Hadir - Terlambat' | 'Izin / Cuti' | 'Sakit (Dispensasi)' | 'Alpha' | 'Libur Minggu';
  hariHadir: number;
  totalHariKerja: number;
  totalJam: number;
  lemburJam: number;
  sourceIcon: 'fingerprint' | 'gps_fixed' | 'description' | 'attachment' | 'storefront';
  period?: string;
  date?: string;
  displayDate?: string;
  isDailyLog?: boolean;
}

export interface PayrollItem {
  id: string;
  batchId: string;
  receivedAt: string;
  employeeId: string;
  employeeName: string;
  initials: string;
  nik: string;
  jabatan: string;
  presensiId: string;
  presensiSummary: string;
  lateNote?: string;
  bank: string;
  rekening: string;
  gajiId: string;
  gajiPokokStandar: number;
  hariHadir: number;
  totalHari: number;
  tunjMakan: number;
  lembur: number;
  bonus: number;
  dendaTelat: number;
  bpjs: number;
  pph21Override?: number;
  statusPayroll: 'Selesai' | 'Dikirim ke Expenditure' | 'Menunggu';
  statusExpenditure: 'Lunas Ditransfer' | 'Menunggu Admin' | 'Belum Dikirim';
  bkkRef?: string;
  paidVia?: string;
  period?: string;
}

export interface TerRule {
  id: number;
  name: string;
  minBruto: number;
  maxBruto: number | null;
  ratePercent: number;
  kategori: string;
}

export type AccountCategory = 'Aset' | 'Kewajiban' | 'Ekuitas' | 'Pendapatan' | 'Beban';
export type NormalBalance = 'Debit' | 'Kredit';

export interface AccountCOA {
  code: string;
  name: string;
  category: AccountCategory;
  normalBalance: NormalBalance;
  openingBalance: number;
  active: boolean;
}

export interface CashAccount {
  id: 'vault' | 'bca' | 'mandiri';
  coaCode: string;
  title: string;
  subtitle: string;
  accountNo: string;
  balance: number;
  todayMutation: number;
}

export interface CashMutation {
  id: string;
  dateTime: string;
  buktiKas: string;
  cashAccountId: 'vault' | 'bca' | 'mandiri';
  cashAccountLabel: string;
  description: string;
  subDescription: string;
  debit: number;
  credit: number;
  saldoAkhir: number;
  status: 'MATCHED' | 'OPNAME OK';
}

export interface ExpenseRecord {
  id: string;
  bkkNo: string;
  dateTime: string;
  description: string;
  subDescription: string;
  vendor: string;
  coaCode: string;
  coaName: string;
  cashSourceLabel: string;
  cashAccountId?: 'vault' | 'bca' | 'mandiri';
  amount: number;
  statusJurnal: 'Terposting';
  category:
    | 'Gaji & Kompensasi'
    | 'Pelunasan Vendor AP'
    | 'Utilitas & Kantor'
    | 'Beban TI & Darurat'
    | 'Peralatan & Perlengkapan'
    | 'Prive'
    | 'Lainnya';
  isOtherExpense?: boolean;
  refOther?: string;
  requestedBy?: string;
  requestedRole?: string;
  proofFile?: string;
}

export interface PayablePaymentHistory {
  date: string;
  bkkNo: string;
  amount: number;
  sourceName: string;
  note: string;
}

export interface PayableRecord {
  id: string;
  date: string;
  vendor: string;
  description: string;
  totalDebt: number;
  paidAmount: number;
  coaCode: string;
  dueDate: string;
  dueNote: string;
  isUrgent?: boolean;
  history: PayablePaymentHistory[];
}

export interface JournalLine {
  accountCode: string;
  accountName: string;
  description?: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  dateTime: string;
  refNo: string;
  sourceModule: string;
  status: 'Terposting';
  lines: JournalLine[];
}

export interface OwnerApprovalItem {
  id: string;
  submittedAt: string;
  title: string;
  shortTitle: string;
  module: 'Payroll HCM' | 'Master Remunerasi' | 'Pembukuan / Kas' | 'Expenditure';
  requesterName: string;
  requesterRole: string;
  amountDisplay: string;
  amountValue: number;
  status: 'Menunggu Approval' | 'Disetujui Owner' | 'Selesai Dibukukan' | 'Ditolak (Revisi RAB)';
  isUrgentCard?: boolean;
  batchTag?: string;
  highlights?: { label: string; value: string }[];
  actionType?: 'payroll' | 'scheme' | 'payable' | 'other';
  linkedPayableId?: string;
  rejectionNote?: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
}
