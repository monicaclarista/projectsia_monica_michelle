import React from 'react';
import { ToastContainer } from './components/CommonUI';
import { LoginView } from './components/LoginView';
import { ExpenditureShell, OwnerShell, PayrollShell } from './components/RoleShells';
import { AppProvider, useApp } from './context/AppContext';
import {
  BukuBesarPage,
  JurnalUmumPage,
  KasPage,
  NeracaSaldoPage,
  PengeluaranPage,
} from './pages/AccountingPages';
import { ExpenditureDashboard } from './pages/ExpenditureDashboard';
import {
  FormPengeluaranPage,
  FormPeralatanPerlengkapanPage,
  FormPrivePage,
  MasterAkunPage,
  PembayaranGajiExpenditurePage,
  PengeluaranLainnyaPage,
  UtangUsahaPage,
} from './pages/ExpenditureOpsPages';
import { OwnerApprovalPage } from './pages/OwnerApprovalPage';
import { DataPresensiPage, TimeManagementPage } from './pages/PayrollAttendancePages';
import { PayrollDashboard } from './pages/PayrollDashboard';
import { DataGajiPage, DataJabatanPage, DataKaryawanPage } from './pages/PayrollMasterPages';
import { PajakPph21Page, PembayaranGajiPage } from './pages/PayrollPaymentAndTaxPages';

const MainRouter: React.FC = () => {
  const { currentRole, payrollRoute, expenditureRoute, ownerRoute } = useApp();

  if (!currentRole) {
    return <LoginView />;
  }

  if (currentRole === 'hrmanager') {
    let page: React.ReactNode = <PayrollDashboard />;
    switch (payrollRoute) {
      case 'dashboard':
        page = <PayrollDashboard />;
        break;
      case 'data-karyawan':
        page = <DataKaryawanPage />;
        break;
      case 'data-jabatan':
        page = <DataJabatanPage />;
        break;
      case 'data-gaji':
        page = <DataGajiPage />;
        break;
      case 'time-management':
        page = <TimeManagementPage />;
        break;
      case 'data-presensi':
        page = <DataPresensiPage />;
        break;
      case 'pembayaran-gaji':
        page = <PembayaranGajiPage />;
        break;
      case 'pajak-pph-21':
        page = <PajakPph21Page />;
        break;
    }
    return <PayrollShell>{page}</PayrollShell>;
  }

  if (currentRole === 'admin') {
    let page: React.ReactNode = <ExpenditureDashboard />;
    switch (expenditureRoute) {
      case 'dashboard':
        page = <ExpenditureDashboard />;
        break;
      case 'form-pengeluaran':
        page = <FormPengeluaranPage />;
        break;
      case 'form-peralatan-perlengkapan':
        page = <FormPeralatanPerlengkapanPage />;
        break;
      case 'prive':
        page = <FormPrivePage />;
        break;
      case 'master-akun':
        page = <MasterAkunPage />;
        break;
      case 'utang-usaha':
        page = <UtangUsahaPage />;
        break;
      case 'pembayaran-gaji':
        page = <PembayaranGajiExpenditurePage />;
        break;
      case 'pengeluaran-lainnya':
        page = <PengeluaranLainnyaPage />;
        break;
      case 'pengeluaran':
        page = <PengeluaranPage />;
        break;
      case 'kas':
        page = <KasPage />;
        break;
      case 'jurnal-umum':
        page = <JurnalUmumPage />;
        break;
      case 'buku-besar':
        page = <BukuBesarPage />;
        break;
      case 'neraca-saldo':
        page = <NeracaSaldoPage />;
        break;
    }
    return <ExpenditureShell>{page}</ExpenditureShell>;
  }

  // Owner Role
  let ownerPage: React.ReactNode = <OwnerApprovalPage />;
  switch (ownerRoute) {
    case 'dashboard-payroll':
      ownerPage = <PayrollDashboard isOwner />;
      break;
    case 'dashboard-expenditure':
      ownerPage = <ExpenditureDashboard isOwner />;
      break;
    case 'pusat-approval':
      ownerPage = <OwnerApprovalPage />;
      break;
    case 'data-gaji':
      ownerPage = <DataGajiPage isOwner />;
      break;
    case 'pembayaran-gaji':
      ownerPage = <PembayaranGajiPage isOwner />;
      break;
    case 'pengeluaran':
      ownerPage = <PengeluaranPage isOwner />;
      break;
    case 'kas':
      ownerPage = <KasPage isOwner />;
      break;
    case 'jurnal-umum':
      ownerPage = <JurnalUmumPage isOwner />;
      break;
    case 'buku-besar':
      ownerPage = <BukuBesarPage isOwner />;
      break;
    case 'neraca-saldo':
      ownerPage = <NeracaSaldoPage isOwner />;
      break;
  }
  return <OwnerShell>{ownerPage}</OwnerShell>;
};

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
      <ToastContainer />
    </AppProvider>
  );
}
