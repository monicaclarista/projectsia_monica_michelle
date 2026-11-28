import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AccountCOA,
  AttendanceRecord,
  CashAccount,
  CashMutation,
  Employee,
  ExpenditureRoute,
  ExpenseRecord,
  JournalEntry,
  JournalLine,
  LatePenaltyPolicy,
  OwnerApprovalItem,
  OwnerRoute,
  PayableRecord,
  PayrollItem,
  PayrollRoute,
  Position,
  SalaryScheme,
  TerRule,
  TimeRule,
  ToastMessage,
  UserRole,
} from '../types';
import {
  INITIAL_ATTENDANCE,
  INITIAL_CASH_ACCOUNTS,
  INITIAL_CASH_MUTATIONS,
  INITIAL_COA,
  INITIAL_EMPLOYEES,
  INITIAL_EXPENSES,
  INITIAL_JOURNALS,
  INITIAL_OWNER_APPROVALS,
  INITIAL_PAYABLES,
  INITIAL_PAYROLL_ITEMS,
  INITIAL_PENALTY_POLICY,
  INITIAL_POSITIONS,
  INITIAL_SALARY_SCHEMES,
  INITIAL_TER_RULES,
  INITIAL_TIME_RULES,
} from '../data/initialData';
import { calculatePayrollDerived } from '../utils/accounting';
import {
  formatIsoDateToDisplayWithTime,
  formatIsoDateToNumericWithTime,
  formatRupiah,
  getDisplayDateFormatted,
  getNowFormatted,
} from '../utils/format';

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function parsePeriodMeta(periodLabel: string) {
  const parts = periodLabel.trim().split(/\s+/);
  const monthIdx = Math.max(0, INDONESIAN_MONTHS.indexOf(parts[0] || 'Oktober'));
  const year = Number(parts[1]) || 2026;
  const monthNum = monthIdx + 1;
  const mm = String(monthNum).padStart(2, '0');
  const yy = String(year).slice(-2);
  return {
    monthIdx,
    monthNum,
    year,
    mm,
    yy,
    shortMonth: SHORT_MONTHS[monthIdx] || 'Okt',
    defaultIsoDate: `${year}-${mm}-24`,
    defaultDisplayDate: `24 ${SHORT_MONTHS[monthIdx] || 'Okt'} ${year}`,
    cutoffDisplayDate: `25 ${SHORT_MONTHS[monthIdx] || 'Okt'} ${year}`,
  };
}

export function getNextPeriodLabel(periodLabel: string): string {
  const { monthIdx, year } = parsePeriodMeta(periodLabel);
  if (monthIdx === 11) {
    return `${INDONESIAN_MONTHS[0]} ${year + 1}`;
  }
  return `${INDONESIAN_MONTHS[monthIdx + 1]} ${year}`;
}

export function isSevenDayShiftRole(jabatan: string, timeRules?: TimeRule[]): boolean {
  const jabLower = (jabatan || '').toLowerCase();
  if (jabLower.includes('spg')) return true;
  if (timeRules && timeRules.length > 0) {
    const matched = timeRules.find(
      (r) =>
        r.jabatanName.toLowerCase() === jabLower ||
        r.jabatanName.toLowerCase().includes(jabLower) ||
        jabLower.includes(r.jabatanName.toLowerCase())
    );
    if (matched?.hariKerjaType === '7 Hari') return true;
  }
  return false;
}

export function getCalendarMonthStats(periodLabel: string) {
  const { monthIdx, year } = parsePeriodMeta(periodLabel);
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  let monSatDays = 0;
  let sundayCount = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, monthIdx, d).getDay();
    if (dow === 0) sundayCount++;
    else monSatDays++;
  }
  return {
    daysInMonth,
    monSatDays,
    sundayCount,
  };
}

export function getMonthlyWorkingDays(periodLabel: string, isSevenDayRole: boolean): number {
  const stats = getCalendarMonthStats(periodLabel);
  return isSevenDayRole ? stats.daysInMonth : stats.monSatDays;
}

export function getScheduledDaysUpToDate(isoDate: string, isSevenDayRole: boolean): number {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isSevenDayRole ? 31 : 27;
  const y = Number(parts[0]) || 2026;
  const m = (Number(parts[1]) || 10) - 1;
  const dMax = Math.max(1, Math.min(new Date(y, m + 1, 0).getDate(), Number(parts[2]) || 1));
  if (isSevenDayRole) return dMax;
  let count = 0;
  for (let d = 1; d <= dMax; d++) {
    if (new Date(y, m, d).getDay() !== 0) count++;
  }
  return count;
}

interface PersistedState {
  employees: Employee[];
  positions: Position[];
  salarySchemes: SalaryScheme[];
  timeRules: TimeRule[];
  penaltyPolicy: LatePenaltyPolicy;
  attendance: AttendanceRecord[];
  payrollItems: PayrollItem[];
  terRules: TerRule[];
  accounts: AccountCOA[];
  cashAccounts: CashAccount[];
  cashMutations: CashMutation[];
  expenses: ExpenseRecord[];
  payables: PayableRecord[];
  journals: JournalEntry[];
  ownerApprovals: OwnerApprovalItem[];
  ownerPayrollAuthorized: boolean;
  authorizedPayrollPeriods: string[];
  closedPeriods: string[];
  activePayrollPeriod: string;
  availablePayrollPeriods: string[];
}

const STORAGE_KEY = 'java_batik_enterprise_state_v2';
const LEGACY_STORAGE_KEY = 'java_batik_enterprise_state_v1';

function getInitialPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.journals)) {
        const rulesForHydration: TimeRule[] = Array.isArray(parsed.timeRules)
          ? parsed.timeRules
          : INITIAL_TIME_RULES;
        const normalizedAttendance: AttendanceRecord[] = (parsed.attendance || INITIAL_ATTENDANCE).map(
          (a: AttendanceRecord) => {
            const per = a.period || 'Oktober 2026';
            const m = parsePeriodMeta(per);
            const recDate = a.date || m.defaultIsoDate;
            const isSpg = isSevenDayShiftRole(a.jabatan, rulesForHydration);
            const scheduledUpToRecDate = getScheduledDaysUpToDate(recDate, isSpg);
            const fullMonthDays = getMonthlyWorkingDays(per, isSpg);
            let totalHariKerja = a.totalHariKerja;
            let hariHadir = a.hariHadir;
            let totalJam = a.totalJam;
            if (
              !a.isDailyLog &&
              (totalHariKerja !== fullMonthDays || (recDate === m.defaultIsoDate && a.hariHadir > scheduledUpToRecDate))
            ) {
              const prevDenom = totalHariKerja || 22;
              const absentDiff = Math.max(0, prevDenom - a.hariHadir);
              totalHariKerja = fullMonthDays;
              hariHadir = Math.max(0, scheduledUpToRecDate - absentDiff);
              totalJam = hariHadir * 8 + (a.lemburJam || 0);
            }
            const fixedTmId = isSpg && a.tmId === 'TM-002' ? 'TM-005' : a.tmId;
            return {
              ...a,
              tmId: fixedTmId,
              hariHadir,
              totalHariKerja,
              totalJam,
              period: per,
              date: recDate,
              displayDate: a.displayDate || m.defaultDisplayDate,
            };
          }
        );
        const authorizedPeriodsHydration: string[] = Array.isArray(parsed.authorizedPayrollPeriods)
          ? parsed.authorizedPayrollPeriods
          : [];
        const rawApprovals: OwnerApprovalItem[] = (parsed.ownerApprovals || INITIAL_OWNER_APPROVALS).filter(
          (r: OwnerApprovalItem) =>
            r.actionType !== 'payable' && (r.module === 'Payroll HCM' || r.module === 'Master Remunerasi')
        );
        const isApprovedInHydration = (per: string) => {
          if (authorizedPeriodsHydration.includes(per)) return true;
          const m = parsePeriodMeta(per);
          const batchTag = `#PAY-${m.year}-${m.mm}-B1`;
          return rawApprovals.some(
            (r) =>
              r.actionType === 'payroll' &&
              (r.status === 'Disetujui Owner' || r.status === 'Selesai Dibukukan') &&
              (r.batchTag === batchTag || r.title.includes(per))
          );
        };

        const normalizedPayroll: PayrollItem[] = (parsed.payrollItems || INITIAL_PAYROLL_ITEMS).map(
          (p: PayrollItem) => {
            const per = p.period || 'Oktober 2026';
            const m = parsePeriodMeta(per);
            const isSpg = isSevenDayShiftRole(p.jabatan, rulesForHydration);
            const matchedAtt = normalizedAttendance.find(
              (a) => !a.isDailyLog && a.employeeId === p.employeeId && (a.period || 'Oktober 2026') === per
            );
            const fullMonthDays = getMonthlyWorkingDays(per, isSpg);
            let totalHari = p.totalHari;
            let hariHadir = p.hariHadir;
            let presensiSummary = p.presensiSummary;
            if (totalHari !== fullMonthDays) {
              const attScheduled = matchedAtt
                ? getScheduledDaysUpToDate(matchedAtt.date || m.defaultIsoDate, isSpg)
                : fullMonthDays;
              const absentDiff = matchedAtt
                ? Math.max(0, attScheduled - matchedAtt.hariHadir)
                : Math.max(0, totalHari - p.hariHadir);
              totalHari = fullMonthDays;
              hariHadir = Math.max(0, fullMonthDays - absentDiff);
              const otJam = matchedAtt?.lemburJam || 0;
              const totJam = hariHadir * 8 + otJam;
              presensiSummary = `${totJam}j • ${hariHadir}${otJam > 0 ? `H (${otJam}j OT)` : ' Hadir'}`;
            }
            const baseItem: PayrollItem = {
              ...p,
              hariHadir,
              totalHari,
              presensiSummary,
              period: per,
            };
            if (baseItem.statusPayroll !== 'Selesai' && !isApprovedInHydration(per)) {
              return {
                ...baseItem,
                statusPayroll: 'Menunggu' as const,
                statusExpenditure: 'Belum Dikirim' as const,
              };
            }
            return {
              ...baseItem,
              statusExpenditure:
                baseItem.statusPayroll === 'Menunggu' && baseItem.statusExpenditure === 'Menunggu Admin'
                  ? 'Belum Dikirim'
                  : baseItem.statusExpenditure,
            };
          }
        );
        const periodsFromData = Array.from(
          new Set<string>(['Oktober 2026', ...normalizedPayroll.map((p) => p.period || 'Oktober 2026')])
        );
        const hasUntouchedOctPayroll = normalizedPayroll
          .filter((p) => (p.period || 'Oktober 2026') === 'Oktober 2026')
          .every((p) => p.statusPayroll === 'Menunggu' && p.statusExpenditure === 'Belum Dikirim');
        const normalizedApprovals: OwnerApprovalItem[] = rawApprovals.filter((r: OwnerApprovalItem) => {
          if (hasUntouchedOctPayroll && r.id === 'REQ-2026-10-091' && r.status === 'Menunggu Approval') {
            return false;
          }
          return true;
        });
        const existingAccounts: AccountCOA[] = parsed.accounts || INITIAL_COA;
        const requiredNewAccounts = INITIAL_COA.filter(
          (defAcc) => !existingAccounts.some((a) => a.code === defAcc.code)
        );
        const normalizedAccounts = [...existingAccounts, ...requiredNewAccounts]
          .map((a) =>
            (a.code === '1001' || a.code === '3001') && a.openingBalance === 1683364600
              ? { ...a, openingBalance: 0 }
              : a
          )
          .sort((a, b) => a.code.localeCompare(b.code));
        const normalizedCashMutations: CashMutation[] = (parsed.cashMutations || INITIAL_CASH_MUTATIONS).filter(
          (m: CashMutation) =>
            m.id !== 'MUT-05' &&
            m.id !== 'MUT-06' &&
            !m.description.toLowerCase().includes('tarik tunai') &&
            !m.description.toLowerCase().includes('pengembalian kelebihan sisa uang')
        );
        return {
          ...parsed,
          accounts: normalizedAccounts,
          cashMutations: normalizedCashMutations,
          attendance: normalizedAttendance,
          payrollItems: normalizedPayroll,
          ownerApprovals: normalizedApprovals,
          authorizedPayrollPeriods: Array.isArray(parsed.authorizedPayrollPeriods)
            ? parsed.authorizedPayrollPeriods
            : [],
          activePayrollPeriod: parsed.activePayrollPeriod || 'Oktober 2026',
          availablePayrollPeriods:
            Array.isArray(parsed.availablePayrollPeriods) && parsed.availablePayrollPeriods.length > 0
              ? parsed.availablePayrollPeriods
              : periodsFromData,
        };
      }
    }

    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && Array.isArray(legacy.employees)) {
        return {
          employees: legacy.employees || INITIAL_EMPLOYEES,
          positions: legacy.positions || INITIAL_POSITIONS,
          salarySchemes: legacy.salarySchemes || INITIAL_SALARY_SCHEMES,
          timeRules: legacy.timeRules || INITIAL_TIME_RULES,
          penaltyPolicy: legacy.penaltyPolicy || INITIAL_PENALTY_POLICY,
          attendance: INITIAL_ATTENDANCE,
          payrollItems: INITIAL_PAYROLL_ITEMS,
          terRules: legacy.terRules || INITIAL_TER_RULES,
          accounts: legacy.accounts || INITIAL_COA,
          cashAccounts: INITIAL_CASH_ACCOUNTS,
          cashMutations: INITIAL_CASH_MUTATIONS,
          expenses: INITIAL_EXPENSES,
          payables: legacy.payables || INITIAL_PAYABLES,
          journals: INITIAL_JOURNALS,
          ownerApprovals: INITIAL_OWNER_APPROVALS,
          ownerPayrollAuthorized: false,
          authorizedPayrollPeriods: [],
          closedPeriods: legacy.closedPeriods || [],
          activePayrollPeriod: 'Oktober 2026',
          availablePayrollPeriods: ['Oktober 2026'],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    employees: INITIAL_EMPLOYEES,
    positions: INITIAL_POSITIONS,
    salarySchemes: INITIAL_SALARY_SCHEMES,
    timeRules: INITIAL_TIME_RULES,
    penaltyPolicy: INITIAL_PENALTY_POLICY,
    attendance: INITIAL_ATTENDANCE,
    payrollItems: INITIAL_PAYROLL_ITEMS,
    terRules: INITIAL_TER_RULES,
    accounts: INITIAL_COA,
    cashAccounts: INITIAL_CASH_ACCOUNTS,
    cashMutations: INITIAL_CASH_MUTATIONS,
    expenses: INITIAL_EXPENSES,
    payables: INITIAL_PAYABLES,
    journals: INITIAL_JOURNALS,
    ownerApprovals: INITIAL_OWNER_APPROVALS,
    ownerPayrollAuthorized: false,
    authorizedPayrollPeriods: [],
    closedPeriods: [],
    activePayrollPeriod: 'Oktober 2026',
    availablePayrollPeriods: ['Oktober 2026'],
  };
}

interface AppContextValue extends PersistedState {
  currentRole: UserRole | null;
  branch: string;
  setBranch: (b: string) => void;
  fiscalYear: string;
  setFiscalYear: (fy: string) => void;
  payrollRoute: PayrollRoute;
  setPayrollRoute: (r: PayrollRoute) => void;
  expenditureRoute: ExpenditureRoute;
  setExpenditureRoute: (r: ExpenditureRoute) => void;
  ownerRoute: OwnerRoute;
  setOwnerRoute: (r: OwnerRoute) => void;
  selectedLedgerAccount: string;
  setSelectedLedgerAccount: (code: string) => void;
  toasts: ToastMessage[];
  showToast: (title: string, message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  loginAs: (role: UserRole) => void;
  logout: () => void;
  resetAllData: () => void;

  // HR & Payroll mutations
  saveEmployee: (emp: Employee, isNew: boolean) => void;
  deleteEmployee: (id: string) => void;
  savePosition: (pos: Position, isNew: boolean) => void;
  deletePosition: (id: string) => void;
  saveSalaryScheme: (scheme: SalaryScheme, isNew: boolean) => void;
  deleteSalaryScheme: (id: string) => void;
  submitSchemesForApproval: () => void;
  saveTimeRule: (rule: TimeRule, isNew: boolean) => void;
  updatePenaltyPolicy: (policy: LatePenaltyPolicy) => void;
  saveAttendance: (rec: AttendanceRecord, isNew: boolean) => void;
  syncAttendanceMachines: () => void;
  updatePayrollItem: (item: PayrollItem) => void;
  sendPayrollToExpenditure: (itemIds: string[]) => void;
  payPayrollItems: (itemIds: string[], cashAccountId: 'vault' | 'bca' | 'mandiri', sourceActor?: string) => void;
  submitPayrollForOwnerApproval: () => void;
  saveTerRule: (rule: TerRule, isNew: boolean) => void;
  deleteTerRule: (id: number) => void;
  applyTerRulesToPayroll: () => void;
  selectOrGeneratePayrollPeriod: (targetPeriod: string) => void;

  // Expenditure & Accounting mutations
  saveAccountCOA: (acc: AccountCOA, isNew: boolean) => void;
  toggleAccountActive: (code: string) => void;
  recordExpense: (payload: {
    date: string;
    coaCode: string;
    itemName: string;
    vendor: string;
    qty: number;
    unit: string;
    unitPrice: number;
    totalAmount?: number;
    paymentMethod: 'Tunai' | 'Transfer Bank' | 'Kredit / Tempo' | 'Modal';
    cashAccountId: 'vault' | 'bca' | 'mandiri';
    dueDate?: string;
    note?: string;
    proofFile?: string;
    isOtherExpense?: boolean;
    requestedBy?: string;
    requestedRole?: string;
  }) => void;
  recordPrive: (payload: {
    date: string;
    amount: number;
    cashAccountId: 'vault' | 'bca' | 'mandiri';
    note?: string;
    proofFile?: string;
  }) => void;
  deleteOtherExpense: (id: string) => void;
  addPayable: (payload: {
    vendor: string;
    description: string;
    totalDebt: number;
    coaCode?: string;
    dueDate: string;
  }) => void;
  payPayable: (payload: {
    payableId: string;
    cashAccountId: 'vault' | 'bca' | 'mandiri';
    amount: number;
    date: string;
    methodRef: string;
    note: string;
  }) => void;
  deletePayable: (id: string) => void;
  transferCash: (fromId: 'vault' | 'bca' | 'mandiri', toId: 'vault' | 'bca' | 'mandiri', amount: number, note: string) => void;
  adjustCashOpname: (cashAccountId: 'vault' | 'bca' | 'mandiri', newBalance: number, note: string) => void;
  addManualJournal: (payload: {
    dateTime: string;
    refNo: string;
    sourceModule: string;
    lines: JournalLine[];
  }) => boolean;
  closeAccountingPeriod: (period: string) => void;

  // Owner mutations
  approveOwnerRequest: (id: string) => void;
  rejectOwnerRequest: (id: string, reason: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(getInitialPersistedState);
  const [currentRole, setCurrentRole] = useState<UserRole | null>(null);
  const [branch, setBranch] = useState<string>('Kantor Pusat - Malang');
  const [fiscalYear, setFiscalYear] = useState<string>('2026');
  const [payrollRoute, setPayrollRoute] = useState<PayrollRoute>('dashboard');
  const [expenditureRoute, setExpenditureRoute] = useState<ExpenditureRoute>('dashboard');
  const [ownerRoute, setOwnerRoute] = useState<OwnerRoute>('pusat-approval');
  const [selectedLedgerAccount, setSelectedLedgerAccount] = useState<string>('1001');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const showToast = (title: string, message: string, type: ToastMessage['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const loginAs = (role: UserRole) => {
    setCurrentRole(role);
    if (role === 'hrmanager') setPayrollRoute('dashboard');
    if (role === 'admin') setExpenditureRoute('dashboard');
    if (role === 'owner') setOwnerRoute('pusat-approval');
  };

  const logout = () => {
    setCurrentRole(null);
  };

  const resetAllData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      employees: INITIAL_EMPLOYEES,
      positions: INITIAL_POSITIONS,
      salarySchemes: INITIAL_SALARY_SCHEMES,
      timeRules: INITIAL_TIME_RULES,
      penaltyPolicy: INITIAL_PENALTY_POLICY,
      attendance: INITIAL_ATTENDANCE,
      payrollItems: INITIAL_PAYROLL_ITEMS,
      terRules: INITIAL_TER_RULES,
      accounts: INITIAL_COA,
      cashAccounts: INITIAL_CASH_ACCOUNTS,
      cashMutations: INITIAL_CASH_MUTATIONS,
      expenses: INITIAL_EXPENSES,
      payables: INITIAL_PAYABLES,
      journals: INITIAL_JOURNALS,
      ownerApprovals: INITIAL_OWNER_APPROVALS,
      ownerPayrollAuthorized: false,
      authorizedPayrollPeriods: [],
      closedPeriods: [],
      activePayrollPeriod: 'Oktober 2026',
      availablePayrollPeriods: ['Oktober 2026'],
    });
    showToast('Data Direset', 'Seluruh data simulasi dan pembukuan kembali ke kondisi awal.', 'info');
  };

  // --- HR & PAYROLL ---
  const saveEmployee = (emp: Employee, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      employees: isNew ? [emp, ...prev.employees] : prev.employees.map((e) => (e.id === emp.id ? emp : e)),
    }));
    showToast(
      isNew ? 'Karyawan Ditambahkan' : 'Profil Karyawan Diperbarui',
      `${emp.name} (${emp.id}) telah tersimpan di Master Data Karyawan.`
    );
  };

  const deleteEmployee = (id: string) => {
    const emp = state.employees.find((e) => e.id === id);
    setState((prev) => ({
      ...prev,
      employees: prev.employees.filter((e) => e.id !== id),
    }));
    showToast('Karyawan Dihapus', `Data ${emp?.name || id} berhasil diarsipkan/dihapus.`, 'warning');
  };

  const savePosition = (pos: Position, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      positions: isNew ? [...prev.positions, pos] : prev.positions.map((p) => (p.id === pos.id ? pos : p)),
    }));
    showToast(
      isNew ? 'Jabatan Ditambahkan' : 'Jabatan Diperbarui',
      `${pos.name} (${pos.id}) tersinkronisasi ke formula tunjangan.`
    );
  };

  const deletePosition = (id: string) => {
    setState((prev) => ({
      ...prev,
      positions: prev.positions.filter((p) => p.id !== id),
    }));
    showToast('Jabatan Dihapus', `Master jabatan ${id} berhasil dihapus.`, 'warning');
  };

  const saveSalaryScheme = (scheme: SalaryScheme, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      salarySchemes: isNew
        ? [...prev.salarySchemes, scheme]
        : prev.salarySchemes.map((s) => (s.id === scheme.id ? scheme : s)),
    }));
    showToast(
      isNew ? 'Skema Gaji Dibuat' : 'Skema Gaji Diperbarui',
      `${scheme.id} (${scheme.jabatan}) sebesar ${formatRupiah(scheme.gajiPokok)} tersimpan.`
    );
  };

  const deleteSalaryScheme = (id: string) => {
    setState((prev) => ({
      ...prev,
      salarySchemes: prev.salarySchemes.filter((s) => s.id !== id),
    }));
    showToast('Skema Dihapus', `Skema gaji ${id} dihapus dari daftar aktif.`, 'warning');
  };

  const submitSchemesForApproval = () => {
    const reqId = `REQ-2026-10-${Math.floor(100 + Math.random() * 899)}`;
    const newReq: OwnerApprovalItem = {
      id: reqId,
      submittedAt: getDisplayDateFormatted(),
      title: 'Pengajuan Perubahan Master Skala Upah & Gaji Pokok Terbaru',
      shortTitle: 'Revisi Master Skala Upah',
      module: 'Master Remunerasi',
      requesterName: 'Ratna Sari, S.Psi',
      requesterRole: 'HR Manager',
      amountDisplay: `${state.salarySchemes.length} Standar Jabatan`,
      amountValue: 0,
      status: 'Menunggu Approval',
      isUrgentCard: true,
      actionType: 'scheme',
      highlights: state.salarySchemes.slice(0, 4).map((s) => ({
        label: s.jabatan,
        value: formatRupiah(s.gajiPokok),
      })),
    };
    setState((prev) => ({
      ...prev,
      ownerApprovals: [newReq, ...prev.ownerApprovals],
    }));
    showToast('Terkirim ke Owner', `Pengajuan ${reqId} berhasil dikirim ke Pusat Approval Owner.`);
  };

  const saveTimeRule = (rule: TimeRule, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      timeRules: isNew ? [...prev.timeRules, rule] : prev.timeRules.map((t) => (t.id === rule.id ? rule : t)),
    }));
    showToast(
      isNew ? 'Aturan Shift Ditambahkan' : 'Aturan Shift Diperbarui',
      `Konfigurasi ${rule.id} (${rule.jabatanName}) tersimpan.`
    );
  };

  const updatePenaltyPolicy = (policy: LatePenaltyPolicy) => {
    setState((prev) => ({ ...prev, penaltyPolicy: policy }));
    showToast(
      'Kebijakan Denda Disimpan',
      `Grace period ${policy.graceMinutes} menit & tarif denda diperbarui ke payroll.`
    );
  };

  const saveAttendance = (rec: AttendanceRecord, isNew: boolean) => {
    const recPeriod = rec.period || state.activePayrollPeriod || 'Oktober 2026';
    const meta = parsePeriodMeta(recPeriod);
    const enrichedRec: AttendanceRecord = {
      ...rec,
      period: recPeriod,
      date: rec.date || meta.defaultIsoDate,
      displayDate: rec.displayDate || meta.defaultDisplayDate,
    };

    setState((prev) => {
      const nextAttendance = isNew
        ? [enrichedRec, ...prev.attendance]
        : prev.attendance.map((a) => (a.id === enrichedRec.id ? enrichedRec : a));
      // Sync hariHadir & dendaTelat into PayrollItems matching employee AND period
      const nextPayroll = prev.payrollItems.map((p) => {
        if (p.employeeId !== enrichedRec.employeeId || (p.period || 'Oktober 2026') !== recPeriod) {
          return p;
        }
        if (enrichedRec.isDailyLog || enrichedRec.totalHariKerja <= 1) {
          return {
            ...p,
            dendaTelat: enrichedRec.dendaTelat > 0 ? enrichedRec.dendaTelat : p.dendaTelat,
            lateNote: enrichedRec.lateMinutes > 0 ? `Terlambat ${enrichedRec.lateMinutes}m (Denda)` : p.lateNote,
          };
        }
        const isSpg = isSevenDayShiftRole(enrichedRec.jabatan, prev.timeRules);
        const fullMonthDays = getMonthlyWorkingDays(recPeriod, isSpg);
        const scheduledUpToDate = getScheduledDaysUpToDate(enrichedRec.date || meta.defaultIsoDate, isSpg);
        const absentCount = Math.max(0, scheduledUpToDate - enrichedRec.hariHadir);
        const projectedMonthlyHadir = Math.max(0, fullMonthDays - absentCount);
        const projectedTotalJam = projectedMonthlyHadir * 8 + (enrichedRec.lemburJam || 0);
        return {
          ...p,
          hariHadir: projectedMonthlyHadir,
          totalHari: fullMonthDays,
          dendaTelat: enrichedRec.dendaTelat,
          presensiSummary: `${projectedTotalJam}j • ${projectedMonthlyHadir}${enrichedRec.lemburJam > 0 ? `H (${enrichedRec.lemburJam}j OT)` : ' Hadir'}`,
          lateNote: enrichedRec.lateMinutes > 0 ? `Terlambat ${enrichedRec.lateMinutes}m (Denda)` : undefined,
        };
      });
      return { ...prev, attendance: nextAttendance, payrollItems: nextPayroll };
    });
    showToast(
      isNew ? 'Presensi Dicatat' : 'Log Presensi Dikoreksi',
      `Data presensi ${enrichedRec.employeeName} (${recPeriod}) otomatis tersinkronisasi ke Pembayaran Gaji.`
    );
  };

  const syncAttendanceMachines = () => {
    showToast(
      'Sinkronisasi Biometrik Selesai',
      '14 mesin fingerprint cabang & Cloud GPS berhasil ditarik (0 selisih log).'
    );
  };

  const updatePayrollItem = (item: PayrollItem) => {
    setState((prev) => ({
      ...prev,
      payrollItems: prev.payrollItems.map((p) => (p.id === item.id ? item : p)),
    }));
    showToast('Komponen Gaji Diperbarui', `Rincian THP ${item.employeeName} berhasil dihitung ulang.`);
  };

  const isPayrollPeriodApproved = (period: string) => {
    const meta = parsePeriodMeta(period);
    const batchTag = `#PAY-${meta.year}-${meta.mm}-B1`;
    if (state.authorizedPayrollPeriods.includes(period)) return true;
    const matched = state.ownerApprovals.find(
      (r) => r.actionType === 'payroll' && (r.batchTag === batchTag || r.title.includes(period))
    );
    return matched?.status === 'Disetujui Owner' || matched?.status === 'Selesai Dibukukan';
  };

  const sendPayrollToExpenditure = (itemIds: string[]) => {
    const targetItems = state.payrollItems.filter(
      (p) => itemIds.includes(p.id) && p.statusPayroll === 'Menunggu'
    );
    if (targetItems.length === 0) {
      showToast(
        'Menunggu Pembayaran Admin',
        'Semua data gaji terpilih sudah dikirim ke Admin Expenditure dan menunggu proses transfer admin.',
        'info'
      );
      return;
    }

    const unapprovedPeriod = targetItems
      .map((p) => p.period || 'Oktober 2026')
      .find((per) => !isPayrollPeriodApproved(per));

    if (unapprovedPeriod) {
      const meta = parsePeriodMeta(unapprovedPeriod);
      const batchTag = `#PAY-${meta.year}-${meta.mm}-B1`;
      const matched = state.ownerApprovals.find(
        (r) => r.actionType === 'payroll' && (r.batchTag === batchTag || r.title.includes(unapprovedPeriod))
      );
      if (matched?.status === 'Menunggu Approval') {
        showToast(
          'Menunggu ACC Owner',
          `Pengajuan gaji periode ${unapprovedPeriod} sedang menunggu persetujuan Owner. Data baru bisa dikirim ke Admin setelah di-ACC Owner.`,
          'warning'
        );
      } else if (matched?.status === 'Ditolak (Revisi RAB)') {
        showToast(
          'Ditolak Owner — Perlu Pengajuan Ulang',
          `Pengajuan gaji periode ${unapprovedPeriod} dikembalikan Owner. Silakan ajukan ulang approval ke Owner terlebih dahulu.`,
          'warning'
        );
      } else {
        showToast(
          'Belum Di-ACC Owner',
          `Klik "Ajukan Approval ke Owner" dan tunggu ACC Owner untuk periode ${unapprovedPeriod} sebelum mengirim gaji ke Admin Expenditure.`,
          'warning'
        );
      }
      return;
    }

    const receivedNow = getDisplayDateFormatted();
    setState((prev) => ({
      ...prev,
      payrollItems: prev.payrollItems.map((p) =>
        itemIds.includes(p.id) && p.statusPayroll === 'Menunggu'
          ? {
              ...p,
              statusPayroll: 'Dikirim ke Expenditure' as const,
              statusExpenditure: 'Menunggu Admin' as const,
              receivedAt: `${receivedNow} WIB`,
            }
          : p
      ),
    }));
    showToast(
      'Dikirim ke Admin Expenditure',
      `${targetItems.length} data gaji telah disetujui Owner dan berhasil dikirim ke antrean Admin Expenditure untuk dibayar.`
    );
  };

  const payPayrollItems = (
    itemIds: string[],
    cashAccountId: 'vault' | 'bca' | 'mandiri',
    sourceActor = 'Payroll HCM & Finance'
  ) => {
    const candidateItems = state.payrollItems.filter(
      (p) => itemIds.includes(p.id) && p.statusPayroll !== 'Selesai'
    );
    const unapprovedPer = candidateItems
      .map((p) => p.period || 'Oktober 2026')
      .find((per) => !isPayrollPeriodApproved(per));
    if (unapprovedPer) {
      showToast(
        'Belum Di-ACC Owner',
        `Gaji periode ${unapprovedPer} belum mendapat persetujuan Owner sehingga belum dapat dibayarkan.`,
        'warning'
      );
      return;
    }

    setState((prev) => {
      const targetItems = prev.payrollItems.filter(
        (p) => itemIds.includes(p.id) && p.statusPayroll !== 'Selesai'
      );
      if (targetItems.length === 0) return prev;

      const cashAcc = prev.cashAccounts.find((c) => c.id === cashAccountId) || prev.cashAccounts[1];
      let totalThp = 0;
      let totalTaxAndBpjs = 0;
      for (const item of targetItems) {
        const calc = calculatePayrollDerived(item);
        totalThp += calc.totalThp;
        totalTaxAndBpjs += calc.pph21 + item.bpjs;
      }
      const totalGrossExpense = totalThp + totalTaxAndBpjs;

      const bkkNumber = `BKK-PAY-2601-${String(Math.floor(100 + Math.random() * 899))}`;
      const nowDisplay = getDisplayDateFormatted();
      const nowNumeric = getNowFormatted();

      const updatedPayroll = prev.payrollItems.map((p) =>
        itemIds.includes(p.id)
          ? {
              ...p,
              statusPayroll: 'Selesai' as const,
              statusExpenditure: 'Lunas Ditransfer' as const,
              bkkRef: bkkNumber,
              paidVia: cashAcc.subtitle,
            }
          : p
      );

      const newBalance = cashAcc.balance - totalThp;
      const updatedCashAccounts = prev.cashAccounts.map((c) =>
        c.id === cashAcc.id
          ? { ...c, balance: newBalance, todayMutation: c.todayMutation - totalThp }
          : c
      );

      const namesSummary =
        targetItems.length === 1
          ? targetItems[0].employeeName
          : `${targetItems.length} Karyawan (${targetItems.map((t) => t.initials).join(', ')})`;

      const newExpense: ExpenseRecord = {
        id: `EXP-PAY-${Date.now()}`,
        bkkNo: bkkNumber,
        dateTime: nowDisplay,
        description: `Pembayaran Gaji Karyawan (${namesSummary})`,
        subDescription: `${sourceActor} • Pencairan THP Netto via ${cashAcc.subtitle}`,
        vendor: 'Rekening Kolektif Karyawan',
        coaCode: '5010',
        coaName: '5010 Beban Gaji & Upah',
        cashSourceLabel: cashAcc.subtitle,
        cashAccountId: cashAcc.id,
        amount: totalThp,
        statusJurnal: 'Terposting',
        category: 'Gaji & Kompensasi',
      };

      const newMutation: CashMutation = {
        id: `MUT-${Date.now()}`,
        dateTime: nowNumeric,
        buktiKas: bkkNumber,
        cashAccountId: cashAcc.id,
        cashAccountLabel: `${cashAcc.subtitle} ${cashAcc.accountNo}`,
        description: `Disbursement Payroll (${namesSummary})`,
        subDescription: `Ref: ${bkkNumber} • ${targetItems.length} Penerima`,
        debit: 0,
        credit: totalThp,
        saldoAkhir: newBalance,
        status: 'MATCHED',
      };

      // Balanced Double-Entry Journal:
      // Dr 5010 Beban Gaji & Upah = Total Gross Expense (THP + PPh 21 + BPJS)
      // Cr 1001 Kas Operasional & Bank = Net THP paid out
      // Cr 2020 Utang Pajak PPh 21 & BPJS = Withheld PPh 21 + BPJS
      const journalLines: JournalLine[] = [
        {
          accountCode: '5010',
          accountName: 'Beban Gaji & Upah Karyawan',
          description: `Beban Gaji Bruto (${namesSummary}) - ${bkkNumber}`,
          debit: totalGrossExpense,
          credit: 0,
        },
        {
          accountCode: '1001',
          accountName: 'Kas Operasional & Bank Utama',
          description: `Transfer THP Bersih via ${cashAcc.subtitle}`,
          debit: 0,
          credit: totalThp,
        },
      ];
      if (totalTaxAndBpjs > 0) {
        journalLines.push({
          accountCode: '2020',
          accountName: 'Utang Pajak PPh 21 & BPJS',
          description: `Titipan Potongan PPh 21 & BPJS (${namesSummary})`,
          debit: 0,
          credit: totalTaxAndBpjs,
        });
      }

      const newJournal: JournalEntry = {
        id: `JU-${Date.now()}`,
        dateTime: nowNumeric,
        refNo: bkkNumber,
        sourceModule: 'Payroll HCM Bridge',
        status: 'Terposting',
        lines: journalLines,
      };

      return {
        ...prev,
        payrollItems: updatedPayroll,
        cashAccounts: updatedCashAccounts,
        cashMutations: [newMutation, ...prev.cashMutations],
        expenses: [newExpense, ...prev.expenses],
        journals: [newJournal, ...prev.journals],
      };
    });

    showToast(
      'Pembayaran Gaji Berhasil',
      `${itemIds.length} data gaji ditransfer dan otomatis terposting ke Kas, Pengeluaran & Jurnal Umum.`
    );
  };

  const submitPayrollForOwnerApproval = () => {
    const activePeriod = state.activePayrollPeriod || 'Oktober 2026';
    const meta = parsePeriodMeta(activePeriod);
    const batchTag = `#PAY-${meta.year}-${meta.mm}-B1`;

    if (isPayrollPeriodApproved(activePeriod)) {
      showToast(
        'Sudah Disetujui Owner',
        `Penggajian periode ${activePeriod} sudah di-ACC Owner dan siap dikirim ke Admin Expenditure.`,
        'info'
      );
      return;
    }

    const alreadyWaiting = state.ownerApprovals.some(
      (r) =>
        r.actionType === 'payroll' &&
        r.status === 'Menunggu Approval' &&
        (r.batchTag === batchTag || r.title.includes(activePeriod))
    );
    if (alreadyWaiting) {
      showToast(
        'Pengajuan Sudah Terkirim',
        `Permintaan approval gaji periode ${activePeriod} sedang menunggu persetujuan Owner.`,
        'info'
      );
      return;
    }

    const pendingInPeriod = state.payrollItems.filter(
      (p) => (p.period || 'Oktober 2026') === activePeriod && p.statusPayroll !== 'Selesai'
    );
    if (pendingInPeriod.length === 0) {
      showToast(
        'Tidak Ada Gaji Menunggu',
        `Seluruh gaji periode ${activePeriod} sudah selesai diproses.`,
        'warning'
      );
      return;
    }

    const totalPending = pendingInPeriod.reduce((acc, p) => acc + calculatePayrollDerived(p).totalThp, 0);
    const totalPph21 = pendingInPeriod.reduce((acc, p) => acc + calculatePayrollDerived(p).pph21, 0);
    const reqId = `REQ-${meta.year}-${meta.mm}-${Math.floor(100 + Math.random() * 899)}`;
    const newReq: OwnerApprovalItem = {
      id: reqId,
      submittedAt: getDisplayDateFormatted(),
      title: `Persetujuan Batch Pembayaran Gaji Karyawan Bulan ${activePeriod}`,
      shortTitle: `Gaji Massal ${activePeriod} (${pendingInPeriod.length} Karyawan)`,
      module: 'Payroll HCM',
      requesterName: 'Ratna Sari, S.Psi',
      requesterRole: 'HR Manager',
      amountDisplay: formatRupiah(totalPending),
      amountValue: totalPending,
      status: 'Menunggu Approval',
      isUrgentCard: true,
      batchTag,
      actionType: 'payroll',
      highlights: [
        { label: 'Total Beban Payroll Bersih', value: formatRupiah(totalPending) },
        { label: 'Pegawai Tervalidasi', value: `${pendingInPeriod.length} Karyawan` },
        { label: 'Titipan PPh 21 Terpotong', value: formatRupiah(totalPph21) },
      ],
    };
    setState((prev) => ({
      ...prev,
      ownerApprovals: [newReq, ...prev.ownerApprovals],
    }));
    showToast(
      'Approval Diajukan ke Owner',
      `Pengajuan ${reqId} (${activePeriod}) senilai ${formatRupiah(totalPending)} dikirim ke Pusat Approval Owner.`
    );
  };

  const saveTerRule = (rule: TerRule, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      terRules: isNew ? [...prev.terRules, rule] : prev.terRules.map((r) => (r.id === rule.id ? rule : r)),
    }));
    showToast('Aturan TER Tersimpan', `${rule.name} (${rule.ratePercent}%) telah diperbarui.`);
  };

  const deleteTerRule = (id: number) => {
    setState((prev) => ({
      ...prev,
      terRules: prev.terRules.filter((r) => r.id !== id),
    }));
    showToast('Aturan TER Dihapus', 'Lapisan tarif efektif rata-rata dihapus.', 'warning');
  };

  const applyTerRulesToPayroll = () => {
    setState((prev) => {
      const updated = prev.payrollItems.map((item) => {
        const emp = prev.employees.find((e) => e.id === item.employeeId);
        const ptkp = emp?.ptkp || 'TK/0';
        const gajiEfektif = Math.round((item.gajiPokokStandar * item.hariHadir) / (item.totalHari || 26));
        const bruto = gajiEfektif + item.tunjMakan + item.lembur + item.bonus;
        const sorted = [...prev.terRules].sort((a, b) => a.minBruto - b.minBruto);
        const match = sorted.find((r) => bruto >= r.minBruto && (r.maxBruto === null || bruto <= r.maxBruto));
        let rate = match ? match.ratePercent : 0;
        if (ptkp === 'K/2' && rate > 0.25) rate = Math.max(0, rate - 0.25);
        const computedTax = Math.round((bruto * rate) / 100);
        return { ...item, pph21Override: computedTax };
      });
      return { ...prev, payrollItems: updated };
    });
    showToast('Slip Gaji Tersinkronisasi', 'Seluruh potongan PPh 21 pada slip gaji telah dihitung ulang sesuai tabel TER aktif.');
  };

  const selectOrGeneratePayrollPeriod = (targetPeriod: string) => {
    if (state.availablePayrollPeriods.includes(targetPeriod)) {
      setState((prev) => ({ ...prev, activePayrollPeriod: targetPeriod }));
      return;
    }

    const latestPeriod = state.availablePayrollPeriods[state.availablePayrollPeriods.length - 1] || 'Oktober 2026';
    const latestItems = state.payrollItems.filter((p) => (p.period || 'Oktober 2026') === latestPeriod);
    const hasUnfinishedLatest =
      latestItems.length > 0 &&
      latestItems.some((p) => p.statusPayroll !== 'Selesai' || p.statusExpenditure !== 'Lunas Ditransfer');
    if (hasUnfinishedLatest) {
      showToast(
        'Belum Bisa Lanjut Bulan Berikutnya',
        `Pastikan HR sudah mengirim semua gaji dan Admin Expenditure telah menyelesaikan pembayaran 100% untuk periode ${latestPeriod}.`,
        'warning'
      );
      return;
    }

    const meta = parsePeriodMeta(targetPeriod);
    const activeEmployees = state.employees.filter((e) => e.status === 'Aktif');
    const sourceEmployees = activeEmployees.length > 0 ? activeEmployees : state.employees;

    // Generate realistic fictional attendance & payroll for the new month
    const newAttendances: AttendanceRecord[] = [];
    const newPayrolls: PayrollItem[] = [];

    sourceEmployees.forEach((emp, idx) => {
      const scheme = state.salarySchemes.find((s) => s.jabatan === emp.jabatan || s.jabatanId === emp.jabatanId);
      const pos = state.positions.find((p) => p.name === emp.jabatan || p.id === emp.jabatanId);
      const gajiPokok = scheme?.gajiPokok || 4500000;
      const tunjMakan = pos?.tunjanganMakan || 650000;

      // Deterministic varied fictional attendance per index & month using real calendar days
      const seed = (idx + meta.monthNum) % 5;
      const isLate = seed === 2;
      const isCuti = seed === 4 && idx > 1;
      const lateMinutes = isLate ? 20 : 0;
      const dendaTelat = isLate ? state.penaltyPolicy.tier1Amount : 0;
      const isSpgOr7Hari = isSevenDayShiftRole(emp.jabatan, state.timeRules);
      const totalHariKerja = getMonthlyWorkingDays(targetPeriod, isSpgOr7Hari);
      const scheduledUpToDefault = getScheduledDaysUpToDate(meta.defaultIsoDate, isSpgOr7Hari);
      const absentCount = isSpgOr7Hari ? (isCuti ? 3 : 2) : isCuti ? 2 : isLate ? 1 : 0;
      const hariHadir = Math.max(0, scheduledUpToDefault - absentCount);
      const payrollHariHadir = Math.max(0, totalHariKerja - absentCount);
      const lemburJam = seed === 1 || seed === 3 ? 6 : 0;
      const totalJam = hariHadir * 8 + lemburJam;
      const payrollTotalJam = payrollHariHadir * 8 + lemburJam;
      const lembur = lemburJam * 55000;
      const bonus = idx === 0 ? 1500000 : idx === 1 ? 850000 : seed === 3 ? 500000 : 0;
      const bpjs = gajiPokok >= 7000000 ? 480000 : gajiPokok >= 4000000 ? 370000 : 210000;

      const gajiEfektif = Math.round((gajiPokok * payrollHariHadir) / totalHariKerja);
      const bruto = gajiEfektif + tunjMakan + lembur + bonus;
      const sortedRules = [...state.terRules].sort((a, b) => a.minBruto - b.minBruto);
      const terMatch = sortedRules.find((r) => bruto >= r.minBruto && (r.maxBruto === null || bruto <= r.maxBruto));
      const pph21 = terMatch ? Math.round((bruto * terMatch.ratePercent) / 100) : Math.round(bruto * 0.015);

      const prsId = `PRS-24${meta.mm}-${String(idx + 1).padStart(3, '0')}`;
      const payId = `PAY-${meta.mm}-${String(idx + 1).padStart(2, '0')}`;
      const matchedRule = state.timeRules.find(
        (r) => r.jabatanId === emp.jabatanId || r.jabatanName.toLowerCase() === emp.jabatan.toLowerCase()
      );

      newAttendances.push({
        id: prsId,
        employeeId: emp.id,
        employeeName: emp.name.split(',')[0],
        nik: `HCM-${meta.mm}${String(idx + 1).padStart(2, '0')}`,
        jabatan: emp.jabatan,
        tmId: matchedRule?.id || `TM-00${(idx % 5) + 1}`,
        jamMasuk: isCuti ? '– : –' : isLate ? '08:50' : '08:06',
        jamKeluar: isCuti ? '– : –' : lemburJam > 0 ? '19:05' : '17:15',
        lateMinutes,
        dendaTelat,
        cutiIzin: isCuti ? 'Cuti Tahunan (2 Hari)' : isSpgOr7Hari ? 'Rotasi Off-Shift (2 Hari)' : '-',
        status: isCuti ? 'Izin / Cuti' : isLate ? 'Hadir - Terlambat' : 'Hadir Tepat Waktu',
        hariHadir,
        totalHariKerja,
        totalJam,
        lemburJam,
        sourceIcon: isLate ? 'gps_fixed' : isCuti ? 'description' : 'fingerprint',
        period: targetPeriod,
        date: meta.defaultIsoDate,
        displayDate: meta.defaultDisplayDate,
      });

      newPayrolls.push({
        id: payId,
        batchId: `PAY-${meta.year}-${meta.mm}-B1`,
        receivedAt: `${meta.cutoffDisplayDate}, 09:30 WIB`,
        employeeId: emp.id,
        employeeName: emp.name.split(',')[0],
        initials: emp.initials,
        nik: emp.nik,
        jabatan: emp.jabatan,
        presensiId: prsId,
        presensiSummary: `${payrollTotalJam}j • ${payrollHariHadir}${lemburJam > 0 ? `H (${lemburJam}j OT)` : ' Hadir'}`,
        lateNote: isLate ? `Terlambat ${lateMinutes}m (Denda)` : undefined,
        bank: emp.bank,
        rekening: emp.rekening,
        gajiId: scheme?.id || `GAJI-0${(idx % 8) + 1}`,
        gajiPokokStandar: gajiPokok,
        hariHadir: payrollHariHadir,
        totalHari: totalHariKerja,
        tunjMakan,
        lembur,
        bonus,
        dendaTelat,
        bpjs,
        pph21Override: pph21,
        statusPayroll: 'Menunggu',
        statusExpenditure: 'Belum Dikirim',
        period: targetPeriod,
      });
    });

    setState((prev) => ({
      ...prev,
      attendance: [...newAttendances, ...prev.attendance],
      payrollItems: [...prev.payrollItems, ...newPayrolls],
      availablePayrollPeriods: [...prev.availablePayrollPeriods, targetPeriod],
      activePayrollPeriod: targetPeriod,
    }));

    showToast(
      `Periode ${targetPeriod} Dibuka`,
      `Data presensi & daftar gaji (${newPayrolls.length} karyawan) periode ${targetPeriod} otomatis disiapkan.`
    );
  };

  // --- EXPENDITURE & ACCOUNTING ---
  const saveAccountCOA = (acc: AccountCOA, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      accounts: isNew ? [...prev.accounts, acc] : prev.accounts.map((a) => (a.code === acc.code ? acc : a)),
    }));
    showToast(
      isNew ? 'Akun COA Ditambahkan' : 'Akun COA Diperbarui',
      `${acc.code} - ${acc.name} (${acc.normalBalance}) aktif untuk transaksi & jurnal.`
    );
  };

  const toggleAccountActive = (code: string) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.code === code ? { ...a, active: !a.active } : a)),
    }));
    showToast('Status Akun Diubah', `Status aktif akun ${code} berhasil diperbarui.`, 'info');
  };

  const recordExpense: AppContextValue['recordExpense'] = (payload) => {
    const totalAmount = Math.round(
      payload.totalAmount !== undefined ? payload.totalAmount : payload.qty * payload.unitPrice
    );
    if (totalAmount <= 0) {
      showToast('Nominal Tidak Valid', 'Total pengeluaran harus lebih besar dari Rp 0.', 'error');
      return;
    }

    setState((prev) => {
      const account = prev.accounts.find((a) => a.code === payload.coaCode) || prev.accounts[4];
      const nowDisplay = formatIsoDateToDisplayWithTime(payload.date);
      const nowNumeric = formatIsoDateToNumericWithTime(payload.date);
      const bkkNo = `BKK-2026-01-${String(Math.floor(100 + Math.random() * 899))}`;
      const expId = `EXP-${Date.now()}`;
      const sourceLabel =
        account.code === '1210'
          ? 'Form Peralatan'
          : account.code === '1140'
            ? 'Form Perlengkapan'
            : payload.isOtherExpense
              ? 'Pengeluaran Lainnya'
              : 'Form Pengeluaran';

      if (payload.paymentMethod === 'Modal') {
        const modalAccount =
          prev.accounts.find((a) => a.code === '3001') || {
            code: '3001',
            name: 'Modal Usaha / Modal Disetor',
          };
        const modalRef = `MOD-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
        const newJournal: JournalEntry = {
          id: `JU-${Date.now()}`,
          dateTime: nowNumeric,
          refNo: modalRef,
          sourceModule: `${sourceLabel} (Modal)`,
          status: 'Terposting',
          lines: [
            {
              accountCode: account.code,
              accountName: account.name,
              description: `${payload.itemName} - ${payload.vendor}`,
              debit: totalAmount,
              credit: 0,
            },
            {
              accountCode: modalAccount.code,
              accountName: modalAccount.name,
              description: `Setoran Modal / Investasi ${account.name} (${payload.itemName})`,
              debit: 0,
              credit: totalAmount,
            },
          ],
        };

        return {
          ...prev,
          journals: [newJournal, ...prev.journals],
        };
      }

      if (payload.paymentMethod === 'Kredit / Tempo') {
        const utgNo = `UTG-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
        const newPayable: PayableRecord = {
          id: utgNo,
          date: payload.date || '27 Jan 2026',
          vendor: payload.vendor,
          description: `${payload.itemName} (${payload.qty} ${payload.unit})`,
          totalDebt: totalAmount,
          paidAmount: 0,
          coaCode: account.code,
          dueDate: payload.dueDate || '10 Feb 2026',
          dueNote: 'Tempo Aktif',
          isUrgent: false,
          history: [],
        };

        const newJournal: JournalEntry = {
          id: `JU-${Date.now()}`,
          dateTime: nowNumeric,
          refNo: utgNo,
          sourceModule: `${sourceLabel} (Kredit)`,
          status: 'Terposting',
          lines: [
            {
              accountCode: account.code,
              accountName: account.name,
              description: `${payload.itemName} - ${payload.vendor}`,
              debit: totalAmount,
              credit: 0,
            },
            {
              accountCode: '2010',
              accountName: 'Utang Usaha & Supplier',
              description: `Utang Dagang ke ${payload.vendor} (Jatuh Tempo: ${payload.dueDate || '10 Feb 2026'})`,
              debit: 0,
              credit: totalAmount,
            },
          ],
        };

        return {
          ...prev,
          payables: [newPayable, ...prev.payables],
          journals: [newJournal, ...prev.journals],
        };
      }

      // Cash / Bank Payment
      const cashAcc = prev.cashAccounts.find((c) => c.id === payload.cashAccountId) || prev.cashAccounts[0];
      const newBalance = cashAcc.balance - totalAmount;

      const updatedCash = prev.cashAccounts.map((c) =>
        c.id === cashAcc.id ? { ...c, balance: newBalance, todayMutation: c.todayMutation - totalAmount } : c
      );

      let category: ExpenseRecord['category'] = 'Lainnya';
      if (account.code === '5010' || account.code === '5015') category = 'Gaji & Kompensasi';
      else if (account.code === '1140' || account.code === '1210') category = 'Peralatan & Perlengkapan';
      else if (account.code === '5040' || account.code === '5030') category = 'Utilitas & Kantor';
      else if (account.code === '5060') category = 'Beban TI & Darurat';
      else if (account.code === '5020' || account.code === '5050') category = 'Pelunasan Vendor AP';

      const newExpense: ExpenseRecord = {
        id: expId,
        bkkNo,
        dateTime: nowDisplay,
        description: `${payload.itemName} (${payload.vendor})`,
        subDescription:
          payload.note ||
          (payload.totalAmount !== undefined
            ? `${payload.qty} ${payload.unit} • Total ${formatRupiah(totalAmount)}`
            : `${payload.qty} ${payload.unit} @ ${formatRupiah(payload.unitPrice)}`),
        vendor: payload.vendor,
        coaCode: account.code,
        coaName: `${account.code} ${account.name}`,
        cashSourceLabel: cashAcc.subtitle,
        cashAccountId: cashAcc.id,
        amount: totalAmount,
        statusJurnal: 'Terposting',
        category: payload.isOtherExpense ? 'Lainnya' : category,
        isOtherExpense: payload.isOtherExpense,
        refOther: payload.isOtherExpense ? `EXP-OTH-2026-${Math.floor(100 + Math.random() * 899)}` : undefined,
        requestedBy: payload.requestedBy || 'Arga Wicaksana',
        requestedRole: payload.requestedRole || 'Finance Lead',
        proofFile: payload.proofFile || 'Bukti-Transaksi.pdf',
      };

      const newMutation: CashMutation = {
        id: `MUT-${Date.now()}`,
        dateTime: nowNumeric,
        buktiKas: bkkNo,
        cashAccountId: cashAcc.id,
        cashAccountLabel: `${cashAcc.subtitle} ${cashAcc.accountNo}`,
        description: `${payload.itemName} - ${payload.vendor}`,
        subDescription: `${account.code} ${account.name}`,
        debit: 0,
        credit: totalAmount,
        saldoAkhir: newBalance,
        status: cashAcc.id === 'vault' ? 'OPNAME OK' : 'MATCHED',
      };

      const newJournal: JournalEntry = {
        id: `JU-${Date.now()}`,
        dateTime: nowNumeric,
        refNo: bkkNo,
        sourceModule: sourceLabel,
        status: 'Terposting',
        lines: [
          {
            accountCode: account.code,
            accountName: account.name,
            description: `${payload.itemName} (${payload.vendor})`,
            debit: totalAmount,
            credit: 0,
          },
          {
            accountCode: '1001',
            accountName: 'Kas Operasional & Bank Utama',
            description: `${cashAcc.subtitle} (${payload.paymentMethod})`,
            debit: 0,
            credit: totalAmount,
          },
        ],
      };

      return {
        ...prev,
        cashAccounts: updatedCash,
        cashMutations: [newMutation, ...prev.cashMutations],
        expenses: [newExpense, ...prev.expenses],
        journals: [newJournal, ...prev.journals],
      };
    });

    const assetLabel = payload.coaCode === '1140' ? 'Perlengkapan' : payload.coaCode === '1210' ? 'Peralatan' : 'Aset';
    showToast(
      payload.paymentMethod === 'Modal'
        ? `${assetLabel} & Modal Tercatat`
        : payload.paymentMethod === 'Kredit / Tempo'
          ? 'Utang Usaha Tercatat'
          : 'Pengeluaran Terposting',
      payload.paymentMethod === 'Modal'
        ? `${assetLabel} (${payload.coaCode}) senilai ${formatRupiah(totalAmount)} dicatat di Debit dan Modal Usaha (3001) di Kredit pada pembukuan.`
        : payload.paymentMethod === 'Kredit / Tempo'
          ? `Tagihan ${payload.vendor} senilai ${formatRupiah(totalAmount)} dicatat ke Utang Usaha & Jurnal Umum.`
          : `Pengeluaran ${formatRupiah(totalAmount)} mengurangi kas & otomatis terposting ke Jurnal, Buku Besar, dan Neraca Saldo.`
    );
  };

  const recordPrive: AppContextValue['recordPrive'] = (payload) => {
    const amount = Math.round(payload.amount);
    if (amount <= 0) {
      showToast('Nominal Tidak Valid', 'Jumlah nominal Prive harus lebih besar dari Rp 0.', 'error');
      return;
    }

    setState((prev) => {
      const priveAcc =
        prev.accounts.find((a) => a.code === '3002') ||
        prev.accounts.find((a) => a.code.startsWith('3') && a.name.toLowerCase().includes('prive')) || {
          code: '3002',
          name: 'Prive (Pengambilan Pribadi Pemilik)',
        };
      const cashAcc = prev.cashAccounts.find((c) => c.id === payload.cashAccountId) || prev.cashAccounts[0];
      const nowDisplay = formatIsoDateToDisplayWithTime(payload.date);
      const nowNumeric = formatIsoDateToNumericWithTime(payload.date);
      const bkkNo = `BKK-PRV-${String(Math.floor(1000 + Math.random() * 8999))}`;
      const cleanNote = payload.note?.trim() || 'Pengambilan Dana Pribadi Pemilik (Prive)';
      const newBalance = cashAcc.balance - amount;

      const updatedCash = prev.cashAccounts.map((c) =>
        c.id === cashAcc.id ? { ...c, balance: newBalance, todayMutation: c.todayMutation - amount } : c
      );

      const newExpense: ExpenseRecord = {
        id: `EXP-PRV-${Date.now()}`,
        bkkNo,
        dateTime: nowDisplay,
        description: cleanNote,
        subDescription: `${priveAcc.code} ${priveAcc.name} • Sumber: ${cashAcc.subtitle}`,
        vendor: 'Pemilik Usaha (Prive)',
        coaCode: priveAcc.code,
        coaName: `${priveAcc.code} ${priveAcc.name}`,
        cashSourceLabel: cashAcc.subtitle,
        cashAccountId: cashAcc.id,
        amount,
        statusJurnal: 'Terposting',
        category: 'Prive',
        proofFile: payload.proofFile || 'Bukti-Prive.pdf',
      };

      const newMutation: CashMutation = {
        id: `MUT-PRV-${Date.now()}`,
        dateTime: nowNumeric,
        buktiKas: bkkNo,
        cashAccountId: cashAcc.id,
        cashAccountLabel: `${cashAcc.subtitle} ${cashAcc.accountNo}`,
        description: cleanNote,
        subDescription: `${priveAcc.code} ${priveAcc.name}`,
        debit: 0,
        credit: amount,
        saldoAkhir: newBalance,
        status: cashAcc.id === 'vault' ? 'OPNAME OK' : 'MATCHED',
      };

      const newJournal: JournalEntry = {
        id: `JU-PRV-${Date.now()}`,
        dateTime: nowNumeric,
        refNo: bkkNo,
        sourceModule: 'Prive',
        status: 'Terposting',
        lines: [
          {
            accountCode: priveAcc.code,
            accountName: priveAcc.name,
            description: cleanNote,
            debit: amount,
            credit: 0,
          },
          {
            accountCode: '1001',
            accountName: 'Kas Operasional & Bank Utama',
            description: `Pengeluaran Prive via ${cashAcc.subtitle}`,
            debit: 0,
            credit: amount,
          },
        ],
      };

      return {
        ...prev,
        cashAccounts: updatedCash,
        cashMutations: [newMutation, ...prev.cashMutations],
        expenses: [newExpense, ...prev.expenses],
        journals: [newJournal, ...prev.journals],
      };
    });

    showToast(
      'Transaksi Prive Tercatat',
      `Prive sebesar ${formatRupiah(amount)} memotong saldo kas & otomatis terposting ke Akun 3002, Kas, Jurnal, Buku Besar, dan Neraca Saldo.`
    );
  };

  const deleteOtherExpense = (id: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
    showToast('Entri Pengeluaran Dihapus', 'Catatan pengeluaran non-rutin dihapus.', 'warning');
  };

  const addPayable: AppContextValue['addPayable'] = (payload) => {
    const utgNo = `UTG-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const nowNumeric = getNowFormatted();
    setState((prev) => {
      const targetCode = payload.coaCode || '5020';
      const account = prev.accounts.find((a) => a.code === targetCode) || prev.accounts.find((a) => a.code === '5020') || prev.accounts[4];
      const newPayable: PayableRecord = {
        id: utgNo,
        date: '27 Jan 2026',
        vendor: payload.vendor,
        description: payload.description,
        totalDebt: payload.totalDebt,
        paidAmount: 0,
        coaCode: account.code,
        dueDate: payload.dueDate,
        dueNote: 'Baru',
        history: [],
      };
      const newJournal: JournalEntry = {
        id: `JU-${Date.now()}`,
        dateTime: nowNumeric,
        refNo: utgNo,
        sourceModule: 'Utang Usaha',
        status: 'Terposting',
        lines: [
          {
            accountCode: account.code,
            accountName: account.name,
            description: `${payload.description} - ${payload.vendor}`,
            debit: payload.totalDebt,
            credit: 0,
          },
          {
            accountCode: '2010',
            accountName: 'Utang Usaha & Supplier',
            description: `Faktur Utang ${payload.vendor}`,
            debit: 0,
            credit: payload.totalDebt,
          },
        ],
      };
      return {
        ...prev,
        payables: [newPayable, ...prev.payables],
        journals: [newJournal, ...prev.journals],
      };
    });
    showToast('Utang Usaha Ditambahkan', `${utgNo} untuk ${payload.vendor} terposting ke Jurnal Umum.`);
  };

  const payPayable: AppContextValue['payPayable'] = (payload) => {
    setState((prev) => {
      const target = prev.payables.find((p) => p.id === payload.payableId);
      if (!target) return prev;
      const remaining = target.totalDebt - target.paidAmount;
      const payAmount = Math.min(Math.max(0, payload.amount), remaining);
      if (payAmount <= 0) return prev;

      const cashAcc = prev.cashAccounts.find((c) => c.id === payload.cashAccountId) || prev.cashAccounts[1];
      const bkkNo = `BKK-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
      const nowNumeric = formatIsoDateToNumericWithTime(payload.date);
      const nowDisplay = formatIsoDateToDisplayWithTime(payload.date);

      const updatedPayables = prev.payables.map((p) => {
        if (p.id !== target.id) return p;
        const nextPaid = p.paidAmount + payAmount;
        const isLunas = nextPaid >= p.totalDebt;
        return {
          ...p,
          paidAmount: nextPaid,
          dueNote: isLunas ? 'Lunas' : p.dueNote,
          isUrgent: isLunas ? false : p.isUrgent,
          history: [
            ...p.history,
            {
              date: payload.date || '27 Jan 2026',
              bkkNo,
              amount: payAmount,
              sourceName: cashAcc.subtitle,
              note: payload.note || `Pembayaran ${payload.methodRef || 'Transfer'}`,
            },
          ],
        };
      });

      const newBalance = cashAcc.balance - payAmount;
      const updatedCash = prev.cashAccounts.map((c) =>
        c.id === cashAcc.id ? { ...c, balance: newBalance, todayMutation: c.todayMutation - payAmount } : c
      );

      const newExpense: ExpenseRecord = {
        id: `EXP-AP-${Date.now()}`,
        bkkNo,
        dateTime: nowDisplay,
        description: `Pembayaran Utang ${target.vendor}`,
        subDescription: `${target.id} • ${payload.note || target.description}`,
        vendor: target.vendor,
        coaCode: '2010',
        coaName: '2010 Utang Usaha',
        cashSourceLabel: cashAcc.subtitle,
        cashAccountId: cashAcc.id,
        amount: payAmount,
        statusJurnal: 'Terposting',
        category: 'Pelunasan Vendor AP',
      };

      const newMutation: CashMutation = {
        id: `MUT-${Date.now()}`,
        dateTime: nowNumeric,
        buktiKas: bkkNo,
        cashAccountId: cashAcc.id,
        cashAccountLabel: `${cashAcc.subtitle} ${cashAcc.accountNo}`,
        description: `Pelunasan Utang Usaha ${target.vendor}`,
        subDescription: `Ref Tagihan: ${target.id} • ${payload.methodRef || 'Transfer'}`,
        debit: 0,
        credit: payAmount,
        saldoAkhir: newBalance,
        status: 'MATCHED',
      };

      const newJournal: JournalEntry = {
        id: `JU-${Date.now()}`,
        dateTime: nowNumeric,
        refNo: bkkNo,
        sourceModule: 'Utang Usaha',
        status: 'Terposting',
        lines: [
          {
            accountCode: '2010',
            accountName: 'Utang Usaha & Supplier',
            description: `Pelunasan ${target.id} (${target.vendor})`,
            debit: payAmount,
            credit: 0,
          },
          {
            accountCode: '1001',
            accountName: 'Kas Operasional & Bank Utama',
            description: `Pembayaran via ${cashAcc.subtitle}`,
            debit: 0,
            credit: payAmount,
          },
        ],
      };

      return {
        ...prev,
        payables: updatedPayables,
        cashAccounts: updatedCash,
        cashMutations: [newMutation, ...prev.cashMutations],
        expenses: [newExpense, ...prev.expenses],
        journals: [newJournal, ...prev.journals],
      };
    });

    showToast(
      'Pembayaran Utang Berhasil',
      `Pembayaran ${formatRupiah(payload.amount)} memotong saldo kas & terposting ke Jurnal Umum.`
    );
  };

  const deletePayable = (id: string) => {
    setState((prev) => ({
      ...prev,
      payables: prev.payables.filter((p) => p.id !== id),
    }));
    showToast('Tagihan Utang Dihapus', `Data tagihan ${id} dihapus.`, 'warning');
  };

  const transferCash = (
    fromId: 'vault' | 'bca' | 'mandiri',
    toId: 'vault' | 'bca' | 'mandiri',
    amount: number,
    note: string
  ) => {
    if (fromId === toId || amount <= 0) return;
    setState((prev) => {
      const fromAcc = prev.cashAccounts.find((c) => c.id === fromId)!;
      const toAcc = prev.cashAccounts.find((c) => c.id === toId)!;
      const nowNumeric = getNowFormatted();
      const ref = `TRF-${String(Math.floor(100000 + Math.random() * 899999))}`;

      const updatedCash = prev.cashAccounts.map((c) => {
        if (c.id === fromId) return { ...c, balance: c.balance - amount, todayMutation: c.todayMutation - amount };
        if (c.id === toId) return { ...c, balance: c.balance + amount, todayMutation: c.todayMutation + amount };
        return c;
      });

      const mutOut: CashMutation = {
        id: `MUT-OUT-${Date.now()}`,
        dateTime: nowNumeric,
        buktiKas: ref,
        cashAccountId: fromId,
        cashAccountLabel: `${fromAcc.subtitle} ${fromAcc.accountNo}`,
        description: `Transfer Internal ke ${toAcc.subtitle}`,
        subDescription: note || `Mutasi Kas Internal`,
        debit: 0,
        credit: amount,
        saldoAkhir: fromAcc.balance - amount,
        status: 'MATCHED',
      };

      const mutIn: CashMutation = {
        id: `MUT-IN-${Date.now() + 1}`,
        dateTime: nowNumeric,
        buktiKas: ref,
        cashAccountId: toId,
        cashAccountLabel: `${toAcc.subtitle} ${toAcc.accountNo}`,
        description: `Penerimaan Transfer Internal dari ${fromAcc.subtitle}`,
        subDescription: note || `Mutasi Kas Internal`,
        debit: amount,
        credit: 0,
        saldoAkhir: toAcc.balance + amount,
        status: 'MATCHED',
      };

      return {
        ...prev,
        cashAccounts: updatedCash,
        cashMutations: [mutIn, mutOut, ...prev.cashMutations],
      };
    });
    showToast('Transfer Kas Berhasil', `Mutasi internal sebesar ${formatRupiah(amount)} telah dicatat.`);
  };

  const adjustCashOpname = (cashAccountId: 'vault' | 'bca' | 'mandiri', newBalance: number, note: string) => {
    setState((prev) => {
      const target = prev.cashAccounts.find((c) => c.id === cashAccountId);
      if (!target) return prev;
      const diff = newBalance - target.balance;
      if (diff === 0) return prev;
      const nowNumeric = getNowFormatted();
      const ref = `OPN-${String(Math.floor(1000 + Math.random() * 8999))}`;

      const updatedCash = prev.cashAccounts.map((c) =>
        c.id === cashAccountId ? { ...c, balance: newBalance, todayMutation: c.todayMutation + diff } : c
      );

      const newMut: CashMutation = {
        id: `MUT-${Date.now()}`,
        dateTime: nowNumeric,
        buktiKas: ref,
        cashAccountId,
        cashAccountLabel: `${target.subtitle} ${target.accountNo}`,
        description: `Penyesuaian Saldo Kas (Opname): ${note || 'Audit Fisik'}`,
        subDescription: `Selisih opname terhadap saldo sistem`,
        debit: diff > 0 ? diff : 0,
        credit: diff < 0 ? Math.abs(diff) : 0,
        saldoAkhir: newBalance,
        status: 'OPNAME OK',
      };

      const journalLines: JournalLine[] =
        diff > 0
          ? [
              { accountCode: '1001', accountName: 'Kas Operasional & Bank Utama', description: `Penambahan Modal/Opname Kas (${target.subtitle})`, debit: diff, credit: 0 },
              { accountCode: '3001', accountName: 'Modal Usaha / Modal Disetor', description: note || 'Penyesuaian Saldo Kas Positif', debit: 0, credit: diff },
            ]
          : [
              { accountCode: '5025', accountName: 'Beban Lain-Lain', description: note || `Selisih Opname Kas (${target.subtitle})`, debit: Math.abs(diff), credit: 0 },
              { accountCode: '1001', accountName: 'Kas Operasional & Bank Utama', description: `Penyesuaian Kas (${target.subtitle})`, debit: 0, credit: Math.abs(diff) },
            ];

      const newJournal: JournalEntry = {
        id: `JU-${Date.now()}`,
        dateTime: nowNumeric,
        refNo: ref,
        sourceModule: 'Penyesuaian Kas',
        status: 'Terposting',
        lines: journalLines,
      };

      return {
        ...prev,
        cashAccounts: updatedCash,
        cashMutations: [newMut, ...prev.cashMutations],
        journals: [newJournal, ...prev.journals],
      };
    });
    showToast('Opname Kas Disimpan', 'Saldo kas fisik & jurnal penyesuaian telah disinkronkan.');
  };

  const addManualJournal: AppContextValue['addManualJournal'] = (payload) => {
    const sumDebit = payload.lines.reduce((s, l) => s + l.debit, 0);
    const sumCredit = payload.lines.reduce((s, l) => s + l.credit, 0);
    if (sumDebit <= 0 || sumDebit !== sumCredit) {
      showToast(
        'Jurnal Tidak Seimbang',
        `Total Debit (${formatRupiah(sumDebit)}) harus sama dengan Total Kredit (${formatRupiah(sumCredit)}).`,
        'error'
      );
      return false;
    }

    setState((prev) => {
      const cashDelta = payload.lines
        .filter((l) => l.accountCode === '1001')
        .reduce((s, l) => s + (l.debit - l.credit), 0);

      let updatedCash = prev.cashAccounts;
      let nextMutations = prev.cashMutations;
      if (cashDelta !== 0) {
        const bca = prev.cashAccounts[1];
        const newBal = bca.balance + cashDelta;
        updatedCash = prev.cashAccounts.map((c) =>
          c.id === 'bca' ? { ...c, balance: newBal, todayMutation: c.todayMutation + cashDelta } : c
        );
        nextMutations = [
          {
            id: `MUT-JU-${Date.now()}`,
            dateTime: payload.dateTime,
            buktiKas: payload.refNo,
            cashAccountId: 'bca',
            cashAccountLabel: `${bca.subtitle} ${bca.accountNo}`,
            description: `Jurnal Penyesuaian (${payload.sourceModule})`,
            subDescription: payload.lines[0]?.description || 'Penyesuaian Akuntansi',
            debit: cashDelta > 0 ? cashDelta : 0,
            credit: cashDelta < 0 ? Math.abs(cashDelta) : 0,
            saldoAkhir: newBal,
            status: 'MATCHED',
          },
          ...prev.cashMutations,
        ];
      }

      const newJournal: JournalEntry = {
        id: `JU-${Date.now()}`,
        dateTime: payload.dateTime,
        refNo: payload.refNo,
        sourceModule: payload.sourceModule,
        status: 'Terposting',
        lines: payload.lines,
      };

      return {
        ...prev,
        cashAccounts: updatedCash,
        cashMutations: nextMutations,
        journals: [newJournal, ...prev.journals],
      };
    });

    showToast('Jurnal Umum Terposting', `Entri ${payload.refNo} seimbang dan langsung memperbarui Buku Besar & Neraca Saldo.`);
    return true;
  };

  const closeAccountingPeriod = (period: string) => {
    setState((prev) => ({
      ...prev,
      closedPeriods: prev.closedPeriods.includes(period) ? prev.closedPeriods : [...prev.closedPeriods, period],
    }));
    showToast('Tutup Buku Berhasil', `Periode ${period} resmi disahkan dan dikunci.`);
  };

  // --- OWNER APPROVALS ---
  const approveOwnerRequest = (id: string) => {
    const req = state.ownerApprovals.find((r) => r.id === id);
    if (!req || req.status !== 'Menunggu Approval') return;

    let approvedPeriod: string | null = null;
    if (req.actionType === 'payroll') {
      const matchedPeriod = state.availablePayrollPeriods.find((per) => {
        const m = parsePeriodMeta(per);
        return req.batchTag === `#PAY-${m.year}-${m.mm}-B1` || req.title.includes(per);
      });
      approvedPeriod = matchedPeriod || state.activePayrollPeriod;
    }

    setState((prev) => ({
      ...prev,
      salarySchemes:
        req.actionType === 'scheme'
          ? prev.salarySchemes.map((s) => ({ ...s, statusApproval: 'Disetujui Owner' }))
          : prev.salarySchemes,
      ownerPayrollAuthorized: approvedPeriod ? true : prev.ownerPayrollAuthorized,
      authorizedPayrollPeriods:
        approvedPeriod && !prev.authorizedPayrollPeriods.includes(approvedPeriod)
          ? [...prev.authorizedPayrollPeriods, approvedPeriod]
          : prev.authorizedPayrollPeriods,
      ownerApprovals: prev.ownerApprovals.map((r) =>
        r.id === id ? { ...r, status: 'Disetujui Owner', isUrgentCard: false } : r
      ),
    }));
    showToast('Otorisasi Disetujui Owner', `${req.id} (${req.shortTitle}) berhasil ditandatangani secara digital.`);
  };

  const rejectOwnerRequest = (id: string, reason: string) => {
    setState((prev) => ({
      ...prev,
      ownerApprovals: prev.ownerApprovals.map((r) =>
        r.id === id
          ? { ...r, status: 'Ditolak (Revisi RAB)', isUrgentCard: false, rejectionNote: reason || 'Memerlukan revisi dokumen.' }
          : r
      ),
    }));
    showToast('Pengajuan Ditolak / Revisi', `Pengajuan ${id} dikembalikan ke divisi terkait untuk revisi.`, 'warning');
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        currentRole,
        branch,
        setBranch,
        fiscalYear,
        setFiscalYear,
        payrollRoute,
        setPayrollRoute,
        expenditureRoute,
        setExpenditureRoute,
        ownerRoute,
        setOwnerRoute,
        selectedLedgerAccount,
        setSelectedLedgerAccount,
        toasts,
        showToast,
        dismissToast,
        loginAs,
        logout,
        resetAllData,
        saveEmployee,
        deleteEmployee,
        savePosition,
        deletePosition,
        saveSalaryScheme,
        deleteSalaryScheme,
        submitSchemesForApproval,
        saveTimeRule,
        updatePenaltyPolicy,
        saveAttendance,
        syncAttendanceMachines,
        updatePayrollItem,
        sendPayrollToExpenditure,
        payPayrollItems,
        submitPayrollForOwnerApproval,
        selectOrGeneratePayrollPeriod,
        saveTerRule,
        deleteTerRule,
        applyTerRulesToPayroll,
        saveAccountCOA,
        toggleAccountActive,
        recordExpense,
        recordPrive,
        deleteOtherExpense,
        addPayable,
        payPayable,
        deletePayable,
        transferCash,
        adjustCashOpname,
        addManualJournal,
        closeAccountingPeriod,
        approveOwnerRequest,
        rejectOwnerRequest,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
