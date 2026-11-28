import React, { useMemo, useState } from 'react';
import { ModalWrapper, PayIcon, PdfIcon, PrintIcon } from '../components/CommonUI';
import { parsePeriodMeta, useApp } from '../context/AppContext';
import { AccountCOA, PayableRecord } from '../types';
import { calculatePayrollDerived, isIsoDateInRange, sortByAccountingDate } from '../utils/accounting';
import { downloadCSV, formatCompactJt, formatRupiah } from '../utils/format';

/* ============================================================================
 * 1. FORM PENGELUARAN
 * ========================================================================== */
export const FormPengeluaranPage: React.FC = () => {
  const { accounts, cashAccounts, recordExpense, setExpenditureRoute, showToast } = useApp();

  const [trxDate, setTrxDate] = useState('2026-01-27');
  const [coaCode, setCoaCode] = useState('5020');
  const [itemName, setItemName] = useState('');
  const [vendor, setVendor] = useState('');
  const [qtyInput, setQtyInput] = useState<string>('');
  const [unit, setUnit] = useState('Paket / Unit');
  const [totalPriceInput, setTotalPriceInput] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'Tunai' | 'Transfer Bank' | 'Kredit / Tempo'>('Tunai');
  const [cashAccountId, setCashAccountId] = useState<'vault' | 'bca' | 'mandiri'>('vault');
  const [dueDate, setDueDate] = useState('2026-02-10');
  const [proofFile, setProofFile] = useState('');
  const [note, setNote] = useState('');
  const [savedSuccessInfo, setSavedSuccessInfo] = useState<{
    itemName: string;
    vendor: string;
    qty: number;
    unit: string;
    totalAmount: number;
    paymentMethod: 'Tunai' | 'Transfer Bank' | 'Kredit / Tempo';
    date: string;
  } | null>(null);

  const selectableAccounts = useMemo(
    () => accounts.filter((a) => a.active && (a.category === 'Beban' || a.code === '5020' || a.code === '5025')),
    [accounts]
  );

  const parsedQty = Math.max(0, Number(qtyInput.replace(',', '.')) || 0);
  const totalAmount = Math.max(0, parseInt(totalPriceInput || '0', 10) || 0);

  const handleReset = () => {
    setItemName('');
    setVendor('');
    setQtyInput('');
    setTotalPriceInput('');
    setNote('');
    setProofFile('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !vendor.trim()) {
      showToast('Data Belum Lengkap', 'Mohon isi Nama Barang / Kebutuhan dan Vendor / Penerima Dana.', 'error');
      return;
    }
    if (parsedQty <= 0) {
      showToast('Kuantitas Belum Diisi', 'Mohon isi Kuantitas barang/kebutuhan lebih dari 0.', 'error');
      return;
    }
    if (totalAmount <= 0) {
      showToast('Nominal Tidak Valid', 'Harga Total harus diisi lebih dari Rp 0.', 'error');
      return;
    }
    const cleanItemName = itemName.trim();
    const cleanVendor = vendor.trim();
    recordExpense({
      date: trxDate,
      coaCode,
      itemName: cleanItemName,
      vendor: cleanVendor,
      qty: parsedQty,
      unit,
      unitPrice: parsedQty > 0 ? totalAmount / parsedQty : totalAmount,
      totalAmount,
      paymentMethod,
      cashAccountId:
        paymentMethod === 'Tunai'
          ? cashAccountId
          : paymentMethod === 'Transfer Bank'
            ? cashAccountId === 'vault'
              ? 'bca'
              : cashAccountId
            : cashAccountId,
      dueDate: paymentMethod === 'Kredit / Tempo' ? dueDate : undefined,
      note: note.trim(),
      proofFile: proofFile || 'Kuitansi-Transaksi.pdf',
    });
    setSavedSuccessInfo({
      itemName: cleanItemName,
      vendor: cleanVendor,
      qty: parsedQty,
      unit,
      totalAmount,
      paymentMethod,
      date: trxDate,
    });
    handleReset();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Form Pencatatan Pengeluaran</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Formulir Pencatatan Transaksi Pengeluaran — Lengkapi rincian pengeluaran operasional, bahan baku, atau kebutuhan usaha secara akurat.
          </p>
        </div>
        <span className="inline-flex items-center px-2.5 h-8 rounded-lg bg-[#eff4ff] border border-blue-200 font-mono-num text-[11px] font-bold text-[#0051d5] whitespace-nowrap shrink-0">
          ID: EXP-2026-01-0142
        </span>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(9,20,38,0.05)] p-6 sm:p-7 space-y-6">
        {/* Info Banner */}
        <div className="flex items-start gap-3 p-4 rounded-xl bg-[#eff4ff]/80 border border-blue-100 text-xs text-[#091426] leading-relaxed">
          <span className="material-symbols-outlined text-[18px] text-[#0051d5] shrink-0 mt-0.5">info</span>
          <span>
            Setiap pencatatan transaksi otomatis terintegrasi ke <strong>Kas (1001)</strong> atau <strong>Utang Usaha (2010)</strong>,{' '}
            <strong>Jurnal Umum</strong>, <strong>Buku Besar</strong>, dan <strong>Neraca Saldo</strong> secara real-time.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Tanggal Transaksi</label>
            <div className="relative">
              <input
                type="date"
                value={trxDate}
                onChange={(e) => setTrxDate(e.target.value)}
                required
                className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-medium text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Master Akun (Akun Beban)</label>
            <select
              value={coaCode}
              onChange={(e) => setCoaCode(e.target.value)}
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-medium text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors cursor-pointer"
            >
              {selectableAccounts.map((acc) => (
                <option key={acc.code} value={acc.code}>
                  {acc.code} - {acc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Nama Barang / Kebutuhan</label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Contoh: Pembelian Kain Mori Primissima 200m"
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Vendor / Supplier / Penerima Dana</label>
            <input
              type="text"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="Contoh: PT Sinar Tekstil Jaya"
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Kuantitas</label>
            <input
              type="text"
              inputMode="decimal"
              value={qtyInput}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.,]/g, '');
                setQtyInput(raw);
              }}
              placeholder="Contoh: 10"
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-mono-num text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Satuan</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors cursor-pointer"
            >
              <option value="Meter">Meter</option>
              <option value="Pcs / Lembar">Pcs / Lembar</option>
              <option value="Kilogram (Kg)">Kilogram (Kg)</option>
              <option value="Paket / Unit">Paket / Unit</option>
              <option value="Bulan">Bulan</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Harga Total (Rp)</label>
            <input
              type="text"
              inputMode="numeric"
              value={totalPriceInput}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, '');
                setTotalPriceInput(digitsOnly);
              }}
              placeholder="Contoh: 7000"
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-mono-num text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>
        </div>

        {/* Live Total Highlight */}
        <div className="p-4 rounded-xl bg-slate-50/90 border border-slate-200/80 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-[#091426]">Estimasi Total Transaksi</span>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {paymentMethod === 'Kredit / Tempo'
                ? 'Masuk ke daftar Utang Usaha (2010) & Akrual Beban'
                : 'Langsung memotong saldo Kas/Bank terpilih'}
            </p>
          </div>
          <span className="font-mono-num text-xl font-extrabold text-[#091426] tabular-nums">
            {formatRupiah(totalAmount)}
          </span>
        </div>

        {/* Metode Pembayaran & Conditional Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Metode Pembayaran</label>
            <div className="grid grid-cols-3 gap-2">
              {(['Tunai', 'Transfer Bank', 'Kredit / Tempo'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(m);
                    if (m === 'Tunai') setCashAccountId('vault');
                    if (m === 'Transfer Bank' && cashAccountId === 'vault') setCashAccountId('bca');
                  }}
                  className={`h-10 px-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                    paymentMethod === m
                      ? 'bg-[#0051d5] text-white border-[#0051d5] shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {paymentMethod === 'Kredit / Tempo' ? (
            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1.5">
                Jatuh Tempo (Khusus Kredit) <span className="text-[#ba1a1a]">*Wajib diisi</span>
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full px-3.5 h-10 bg-amber-50/50 border border-amber-300 rounded-lg text-xs text-[#091426] focus:outline-none focus:ring-2 focus:ring-amber-400/30"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1.5">Sumber Kas / Rekening Bank</label>
              <select
                value={cashAccountId}
                onChange={(e) => setCashAccountId(e.target.value as 'vault' | 'bca' | 'mandiri')}
                className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-medium text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 cursor-pointer"
              >
                {cashAccounts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.subtitle} ({c.accountNo}) — Saldo: {formatRupiah(c.balance)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Upload Bukti */}
        <div>
          <label className="block text-xs font-bold text-[#091426] mb-1.5">
            Unggah Bukti Transaksi (Kuitansi / Faktur / Struk)
          </label>
          <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/60 hover:bg-[#eff4ff]/50 hover:border-[#0051d5]/60 transition-colors cursor-pointer">
            <span className="material-symbols-outlined text-3xl text-[#0051d5]">cloud_upload</span>
            <span className="text-xs font-semibold text-[#091426] mt-1.5">
              {proofFile ? `Berkas terlampir: ${proofFile}` : 'Tarik dan letakkan berkas di sini, atau klik untuk memilih'}
            </span>
            <span className="text-[11px] text-slate-500 mt-0.5">Mendukung format PDF, PNG, JPG (Maksimal 5MB)</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setProofFile(f.name);
              }}
            />
          </label>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#091426] mb-1.5">
            Catatan / Keterangan Tambahan (Opsional)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tambahkan nomor PO, catatan pengiriman, atau detail keperluan internal..."
            className="w-full px-3.5 py-2.5 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200/70">
          <button
            type="button"
            onClick={() => setExpenditureRoute('pengeluaran')}
            className="text-xs font-semibold text-[#0051d5] hover:underline cursor-pointer"
          >
            Lihat Buku Rekap Pengeluaran &rarr;
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 h-10 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 h-10 rounded-lg bg-[#2554B0] hover:bg-[#1E4491] text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">save</span>
              <span>Simpan Transaksi Pengeluaran</span>
            </button>
          </div>
        </div>
      </form>

      {/* Pop-up Berhasil Disimpan */}
      <ModalWrapper open={Boolean(savedSuccessInfo)} onClose={() => setSavedSuccessInfo(null)} maxWidthClass="max-w-md">
        {savedSuccessInfo && (
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[32px]">check_circle</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#091426]">Transaksi Berhasil Disimpan!</h3>
              <p className="text-xs text-[#434750] mt-1">
                Pengeluaran telah tercatat otomatis ke Jurnal Umum, Buku Besar, dan Neraca Saldo.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Kebutuhan:</span>
                <span className="font-bold text-[#091426] text-right">{savedSuccessInfo.itemName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Vendor / Penerima:</span>
                <span className="font-semibold text-[#091426] text-right">{savedSuccessInfo.vendor}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Kuantitas:</span>
                <span className="font-semibold text-[#091426]">
                  {savedSuccessInfo.qty} {savedSuccessInfo.unit}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Metode Pembayaran:</span>
                <span className="font-semibold text-[#091426]">{savedSuccessInfo.paymentMethod}</span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-slate-200">
                <span className="font-bold text-[#091426]">Total Transaksi:</span>
                <span className="font-mono-num font-extrabold text-emerald-700">
                  {formatRupiah(savedSuccessInfo.totalAmount)}
                </span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSavedSuccessInfo(null)}
                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#434750] hover:bg-slate-50 cursor-pointer"
              >
                Input Transaksi Lagi
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedSuccessInfo(null);
                  setExpenditureRoute('dashboard');
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">home</span>
                <span>Back to Menu</span>
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 1B. FORM PERALATAN / PERLENGKAPAN (TANPA PILIH MASTER AKUN)
 * ========================================================================== */
export const FormPeralatanPerlengkapanPage: React.FC = () => {
  const { cashAccounts, recordExpense, setExpenditureRoute, showToast } = useApp();

  const [selectedType, setSelectedType] = useState<'peralatan' | 'perlengkapan' | null>(null);
  const [trxDate, setTrxDate] = useState('2026-01-27');
  const [itemName, setItemName] = useState('');
  const [vendor, setVendor] = useState('');
  const [qtyInput, setQtyInput] = useState<string>('');
  const [unit, setUnit] = useState('Paket / Unit');
  const [totalPriceInput, setTotalPriceInput] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'Tunai' | 'Transfer Bank' | 'Kredit / Tempo' | 'Modal'>('Tunai');
  const [cashAccountId, setCashAccountId] = useState<'vault' | 'bca' | 'mandiri'>('vault');
  const [dueDate, setDueDate] = useState('2026-02-10');
  const [proofFile, setProofFile] = useState('');
  const [note, setNote] = useState('');
  const [savedSuccessInfo, setSavedSuccessInfo] = useState<{
    formLabel: string;
    coaLabel: string;
    itemName: string;
    vendor: string;
    qty: number;
    unit: string;
    totalAmount: number;
    paymentMethod: 'Tunai' | 'Transfer Bank' | 'Kredit / Tempo' | 'Modal';
    date: string;
  } | null>(null);

  const parsedQty = Math.max(0, Number(qtyInput.replace(',', '.')) || 0);
  const totalAmount = Math.max(0, parseInt(totalPriceInput || '0', 10) || 0);

  const handleReset = () => {
    setItemName('');
    setVendor('');
    setQtyInput('');
    setTotalPriceInput('');
    setNote('');
    setProofFile('');
  };

  if (!selectedType) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="pb-4 border-b border-slate-200/70">
          <h2 className="text-2xl font-bold text-[#091426] tracking-tight">Form Peralatan &amp; Perlengkapan</h2>
          <p className="text-sm text-slate-500 mt-1">
            Pilih jenis pengadaan terlebih dahulu sebelum mengisi formulir. Master akun akan terhubung otomatis tanpa perlu dipilih manual.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          <button
            type="button"
            onClick={() => {
              setSelectedType('peralatan');
              setPaymentMethod('Tunai');
              setUnit('Paket / Unit');
              handleReset();
            }}
            className="text-left bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_rgba(9,20,38,0.04)] hover:border-[#0051d5] hover:shadow-md hover:-translate-y-0.5 p-6 transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#eff4ff] text-[#0051d5] flex items-center justify-center group-hover:bg-[#0051d5] group-hover:text-white transition-colors">
                  <span className="material-symbols-outlined text-[26px]">precision_manufacturing</span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-[#091426] font-mono-num text-[11px] font-bold">
                  COA: 1210 - Peralatan
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#091426] mt-4">Form Peralatan</h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Untuk pencatatan pembelian peralatan kerja atau aset operasional tahan lama seperti mesin jahit, komputer, rak display, meja kerja, dan canting cap.
              </p>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 inline-flex items-center gap-1.5 text-xs font-bold text-[#0051d5]">
              <span>Buka Form Peralatan</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedType('perlengkapan');
              setPaymentMethod('Tunai');
              setUnit('Pcs / Lembar');
              handleReset();
            }}
            className="text-left bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_rgba(9,20,38,0.04)] hover:border-emerald-600 hover:shadow-md hover:-translate-y-0.5 p-6 transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                  <span className="material-symbols-outlined text-[26px]">inventory_2</span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-[#091426] font-mono-num text-[11px] font-bold">
                  COA: 1140 - Perlengkapan
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#091426] mt-4">Form Perlengkapan</h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Untuk pencatatan pembelian perlengkapan habis pakai seperti ATK kantor, kertas, tinta printer, kemasan, plastik, benang, dan perlengkapan produksi.
              </p>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
              <span>Buka Form Perlengkapan</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </div>
          </button>
        </div>
      </div>
    );
  }

  const isPeralatan = selectedType === 'peralatan';
  const autoCoaCode = isPeralatan ? '1210' : '1140';
  const autoCoaLabel = isPeralatan ? '1210 - Peralatan' : '1140 - Perlengkapan';
  const formLabel = isPeralatan ? 'Form Peralatan' : 'Form Perlengkapan';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !vendor.trim()) {
      showToast('Data Belum Lengkap', 'Mohon isi Nama Barang / Kebutuhan dan Vendor / Penerima Dana.', 'error');
      return;
    }
    if (parsedQty <= 0) {
      showToast('Kuantitas Belum Diisi', 'Mohon isi Kuantitas barang/kebutuhan lebih dari 0.', 'error');
      return;
    }
    if (totalAmount <= 0) {
      showToast('Nominal Tidak Valid', 'Harga Total harus diisi lebih dari Rp 0.', 'error');
      return;
    }
    const cleanItemName = itemName.trim();
    const cleanVendor = vendor.trim();
    recordExpense({
      date: trxDate,
      coaCode: autoCoaCode,
      itemName: cleanItemName,
      vendor: cleanVendor,
      qty: parsedQty,
      unit,
      unitPrice: parsedQty > 0 ? totalAmount / parsedQty : totalAmount,
      totalAmount,
      paymentMethod,
      cashAccountId:
        paymentMethod === 'Tunai'
          ? cashAccountId
          : paymentMethod === 'Transfer Bank'
            ? cashAccountId === 'vault'
              ? 'bca'
              : cashAccountId
            : cashAccountId,
      dueDate: paymentMethod === 'Kredit / Tempo' ? dueDate : undefined,
      note: note.trim(),
      proofFile: proofFile || 'Kuitansi-Transaksi.pdf',
    });
    setSavedSuccessInfo({
      formLabel,
      coaLabel: autoCoaLabel,
      itemName: cleanItemName,
      vendor: cleanVendor,
      qty: parsedQty,
      unit,
      totalAmount,
      paymentMethod,
      date: trxDate,
    });
    handleReset();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <button
              type="button"
              onClick={() => setSelectedType(null)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0051d5] hover:underline cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Pilih Ulang Peralatan / Perlengkapan</span>
            </button>
          </div>
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            {isPeralatan ? 'Form Pencatatan Peralatan' : 'Form Pencatatan Perlengkapan'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isPeralatan
              ? 'Formulir pengadaan peralatan kerja & mesin operasional (terhubung otomatis ke Master Akun Peralatan).'
              : 'Formulir pengadaan perlengkapan operasional & bahan habis pakai (terhubung otomatis ke Master Akun Perlengkapan).'}
          </p>
        </div>
        <span className="inline-flex items-center px-2.5 h-8 rounded-lg bg-[#eff4ff] border border-blue-200 font-mono-num text-[11px] font-bold text-[#0051d5] whitespace-nowrap shrink-0">
          Akun Otomatis: {autoCoaLabel}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(9,20,38,0.05)] p-6 sm:p-7 space-y-6">
        {/* Info Banner */}
        <div className="flex items-start gap-3 p-4 rounded-xl bg-[#eff4ff]/80 border border-blue-100 text-xs text-[#091426] leading-relaxed">
          <span className="material-symbols-outlined text-[18px] text-[#0051d5] shrink-0 mt-0.5">info</span>
          <span>
            Transaksi otomatis diposting ke akun <strong>{autoCoaLabel}</strong> serta terintegrasi ke{' '}
            <strong>Kas (1001)</strong> atau <strong>Utang Usaha (2010)</strong>, <strong>Jurnal Umum</strong>,{' '}
            <strong>Buku Besar</strong>, dan <strong>Neraca Saldo</strong>.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Tanggal Transaksi</label>
            <input
              type="date"
              value={trxDate}
              onChange={(e) => setTrxDate(e.target.value)}
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-medium text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">
              {isPeralatan ? 'Nama Peralatan / Kebutuhan' : 'Nama Perlengkapan / Kebutuhan'}
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={
                isPeralatan
                  ? 'Contoh: Mesin Jahit Industri High-Speed 2 Unit'
                  : 'Contoh: Kertas A4, Tinta Printer & Plastik Kemasan'
              }
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Vendor / Supplier / Penerima Dana</label>
            <input
              type="text"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="Contoh: Toko Jaya Abadi"
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Kuantitas</label>
            <input
              type="text"
              inputMode="decimal"
              value={qtyInput}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.,]/g, '');
                setQtyInput(raw);
              }}
              placeholder="Contoh: 5"
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-mono-num text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Satuan</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors cursor-pointer"
            >
              <option value="Paket / Unit">Paket / Unit</option>
              <option value="Pcs / Lembar">Pcs / Lembar</option>
              <option value="Box / Rim">Box / Rim</option>
              <option value="Set">Set</option>
              <option value="Meter">Meter</option>
              <option value="Kilogram (Kg)">Kilogram (Kg)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Harga Total (Rp)</label>
            <input
              type="text"
              inputMode="numeric"
              value={totalPriceInput}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, '');
                setTotalPriceInput(digitsOnly);
              }}
              placeholder="Contoh: 7000"
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-mono-num text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>
        </div>

        {/* Live Total Highlight */}
        <div className="p-4 rounded-xl bg-slate-50/90 border border-slate-200/80 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-[#091426]">Estimasi Total Transaksi</span>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {paymentMethod === 'Modal'
                ? `Otomatis tercatat: ${autoCoaLabel} di Debit & 3001 - Modal Usaha di Kredit`
                : paymentMethod === 'Kredit / Tempo'
                  ? 'Masuk ke daftar Utang Usaha (2010) & Akun ' + autoCoaLabel
                  : 'Langsung memotong saldo Kas/Bank terpilih'}
            </p>
          </div>
          <span className="font-mono-num text-xl font-extrabold text-[#091426] tabular-nums">{formatRupiah(totalAmount)}</span>
        </div>

        {/* Metode Pembayaran & Conditional Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Metode Pembayaran</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['Tunai', 'Transfer Bank', 'Kredit / Tempo', 'Modal'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(m);
                    if (m === 'Tunai') setCashAccountId('vault');
                    if (m === 'Transfer Bank' && cashAccountId === 'vault') setCashAccountId('bca');
                  }}
                  className={`h-10 px-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                    paymentMethod === m
                      ? 'bg-[#0051d5] text-white border-[#0051d5] shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {paymentMethod === 'Modal' ? (
            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1.5">
                Akun Lawan Pembukuan (Otomatis)
              </label>
              <div className="px-3.5 py-2.5 bg-emerald-50/70 border border-emerald-200 rounded-lg text-xs text-[#091426]">
                <div className="font-bold text-emerald-800">
                  Debit: {autoCoaLabel} • Kredit: 3001 - Modal Usaha
                </div>
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  Dicatat sebagai penambahan {isPeralatan ? 'peralatan' : 'perlengkapan'} dari modal tanpa memotong saldo kas, terintegrasi ke pembukuan &amp; Owner.
                </div>
              </div>
            </div>
          ) : paymentMethod === 'Kredit / Tempo' ? (
            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1.5">
                Jatuh Tempo (Khusus Kredit) <span className="text-[#ba1a1a]">*Wajib diisi</span>
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full px-3.5 h-10 bg-amber-50/50 border border-amber-300 rounded-lg text-xs text-[#091426] focus:outline-none focus:ring-2 focus:ring-amber-400/30"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1.5">Sumber Kas / Rekening Bank</label>
              <select
                value={cashAccountId}
                onChange={(e) => setCashAccountId(e.target.value as 'vault' | 'bca' | 'mandiri')}
                className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-medium text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 cursor-pointer"
              >
                {cashAccounts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.subtitle} ({c.accountNo}) — Saldo: {formatRupiah(c.balance)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Upload Bukti */}
        <div>
          <label className="block text-xs font-bold text-[#091426] mb-1.5">
            Unggah Bukti Transaksi (Kuitansi / Faktur / Struk)
          </label>
          <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/60 hover:bg-[#eff4ff]/50 hover:border-[#0051d5]/60 transition-colors cursor-pointer">
            <span className="material-symbols-outlined text-3xl text-[#0051d5]">cloud_upload</span>
            <span className="text-xs font-semibold text-[#091426] mt-1.5">
              {proofFile ? `Berkas terlampir: ${proofFile}` : 'Tarik dan letakkan berkas di sini, atau klik untuk memilih'}
            </span>
            <span className="text-[11px] text-slate-500 mt-0.5">Mendukung format PDF, PNG, JPG (Maksimal 5MB)</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setProofFile(f.name);
              }}
            />
          </label>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#091426] mb-1.5">
            Catatan / Keterangan Tambahan (Opsional)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tambahkan nomor PO, spesifikasi barang, atau detail keperluan internal..."
            className="w-full px-3.5 py-2.5 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200/70">
          <button
            type="button"
            onClick={() => setExpenditureRoute('pengeluaran')}
            className="text-xs font-semibold text-[#0051d5] hover:underline cursor-pointer"
          >
            Lihat Buku Rekap Pengeluaran &rarr;
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 h-10 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">save</span>
              <span>Simpan {formLabel}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Pop-up Berhasil Disimpan */}
      <ModalWrapper open={Boolean(savedSuccessInfo)} onClose={() => setSavedSuccessInfo(null)} maxWidthClass="max-w-md">
        {savedSuccessInfo && (
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[32px]">check_circle</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#091426]">Transaksi Berhasil Disimpan!</h3>
              <p className="text-xs text-[#434750] mt-1">
                {savedSuccessInfo.paymentMethod === 'Modal' ? (
                  <>
                    Otomatis tercatat di pembukuan &amp; sistem Owner:{' '}
                    <strong>{savedSuccessInfo.coaLabel} (Debit)</strong> &amp;{' '}
                    <strong>3001 - Modal Usaha (Kredit)</strong>.
                  </>
                ) : (
                  <>
                    Data {savedSuccessInfo.formLabel} telah tercatat otomatis ke Master Akun{' '}
                    <strong>{savedSuccessInfo.coaLabel}</strong> &amp; Pembukuan.
                  </>
                )}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Kebutuhan:</span>
                <span className="font-bold text-[#091426] text-right">{savedSuccessInfo.itemName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Vendor / Penerima:</span>
                <span className="font-semibold text-[#091426] text-right">{savedSuccessInfo.vendor}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Kuantitas:</span>
                <span className="font-semibold text-[#091426]">
                  {savedSuccessInfo.qty} {savedSuccessInfo.unit}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Metode Pembayaran:</span>
                <span className="font-semibold text-[#091426]">{savedSuccessInfo.paymentMethod}</span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-slate-200">
                <span className="font-bold text-[#091426]">Total Transaksi:</span>
                <span className="font-mono-num font-extrabold text-emerald-700">
                  {formatRupiah(savedSuccessInfo.totalAmount)}
                </span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSavedSuccessInfo(null)}
                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#434750] hover:bg-slate-50 cursor-pointer"
              >
                Input Transaksi Lagi
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedSuccessInfo(null);
                  setExpenditureRoute('dashboard');
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">home</span>
                <span>Back to Menu</span>
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 1C. FORM PRIVE (AKUN 3002 - TANPA VENDOR & SATUAN)
 * ========================================================================== */
export const FormPrivePage: React.FC = () => {
  const { accounts, cashAccounts, recordPrive, setExpenditureRoute, showToast } = useApp();

  const priveAccount = useMemo(
    () =>
      accounts.find((a) => a.code === '3002') ||
      accounts.find((a) => a.code.startsWith('3') && a.name.toLowerCase().includes('prive')) || {
        code: '3002',
        name: 'Prive (Pengambilan Pribadi Pemilik)',
      },
    [accounts]
  );

  const [trxDate, setTrxDate] = useState('2026-01-27');
  const [amountInput, setAmountInput] = useState<string>('');
  const [cashAccountId, setCashAccountId] = useState<'vault' | 'bca' | 'mandiri'>('vault');
  const [proofFile, setProofFile] = useState('');
  const [note, setNote] = useState('');
  const [savedSuccessInfo, setSavedSuccessInfo] = useState<{
    coaLabel: string;
    cashSourceLabel: string;
    amount: number;
    note: string;
    date: string;
  } | null>(null);

  const totalAmount = Math.max(0, parseInt(amountInput || '0', 10) || 0);

  const handleReset = () => {
    setAmountInput('');
    setNote('');
    setProofFile('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalAmount <= 0) {
      showToast('Nominal Tidak Valid', 'Jumlah nominal Prive harus diisi lebih dari Rp 0.', 'error');
      return;
    }
    const selectedCash = cashAccounts.find((c) => c.id === cashAccountId) || cashAccounts[0];
    const cleanNote = note.trim() || 'Pengambilan Dana Pribadi Pemilik (Prive)';
    recordPrive({
      date: trxDate,
      amount: totalAmount,
      cashAccountId,
      note: cleanNote,
      proofFile: proofFile || 'Bukti-Prive.pdf',
    });
    setSavedSuccessInfo({
      coaLabel: `${priveAccount.code} - ${priveAccount.name}`,
      cashSourceLabel: `${selectedCash.subtitle} (${selectedCash.accountNo})`,
      amount: totalAmount,
      note: cleanNote,
      date: trxDate,
    });
    handleReset();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Form Pencatatan Prive</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Formulir pencatatan pengambilan dana pribadi pemilik (Prive) — Cukup masukkan jumlah nominal dan pilih sumber pengeluaran.
          </p>
        </div>
        <span className="inline-flex items-center px-2.5 h-8 rounded-lg bg-[#eff4ff] border border-blue-200 font-mono-num text-[11px] font-bold text-[#0051d5] whitespace-nowrap shrink-0">
          Akun Otomatis: {priveAccount.code} - Prive
        </span>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(9,20,38,0.05)] p-6 sm:p-7 space-y-6">
        {/* Info Banner */}
        <div className="flex items-start gap-3 p-4 rounded-xl bg-[#eff4ff]/80 border border-blue-100 text-xs text-[#091426] leading-relaxed">
          <span className="material-symbols-outlined text-[18px] text-[#0051d5] shrink-0 mt-0.5">info</span>
          <span>
            Setiap transaksi Prive otomatis tercatat ke akun{' '}
            <strong>
              {priveAccount.code} - {priveAccount.name} (Debit)
            </strong>{' '}
            dan memotong saldo <strong>Kas/Bank (1001 - Kredit)</strong>, serta langsung tersinkronisasi ke{' '}
            <strong>Pengeluaran</strong>, <strong>Kas</strong>, <strong>Jurnal Umum</strong>, <strong>Buku Besar</strong>,{' '}
            <strong>Neraca Saldo</strong>, dan <strong>Dashboard Owner</strong>.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Tanggal Transaksi</label>
            <input
              type="date"
              value={trxDate}
              onChange={(e) => setTrxDate(e.target.value)}
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-medium text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Jumlah Nominal (Rp)</label>
            <input
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, '');
                setAmountInput(digitsOnly);
              }}
              placeholder="Contoh: 2500000"
              required
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-mono-num font-bold text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1.5">Sumber Pengeluaran (Kas / Bank)</label>
            <select
              value={cashAccountId}
              onChange={(e) => setCashAccountId(e.target.value as 'vault' | 'bca' | 'mandiri')}
              className="w-full px-3.5 h-10 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-medium text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors cursor-pointer"
            >
              {cashAccounts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.subtitle} ({c.accountNo}) — Saldo: {formatRupiah(c.balance)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Total Highlight */}
        <div className="p-4 rounded-xl bg-slate-50/90 border border-slate-200/80 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-[#091426]">Estimasi Total Prive</span>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Otomatis didebit ke akun {priveAccount.code} - Prive &amp; langsung memotong saldo Kas/Bank terpilih
            </p>
          </div>
          <span className="font-mono-num text-xl font-extrabold text-[#091426] tabular-nums">{formatRupiah(totalAmount)}</span>
        </div>

        {/* Upload Bukti */}
        <div>
          <label className="block text-xs font-bold text-[#091426] mb-1.5">
            Unggah Bukti Transaksi / Slip Penarikan (Opsional)
          </label>
          <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/60 hover:bg-[#eff4ff]/50 hover:border-[#0051d5]/60 transition-colors cursor-pointer">
            <span className="material-symbols-outlined text-3xl text-[#0051d5]">cloud_upload</span>
            <span className="text-xs font-semibold text-[#091426] mt-1.5">
              {proofFile ? `Berkas terlampir: ${proofFile}` : 'Tarik dan letakkan berkas di sini, atau klik untuk memilih'}
            </span>
            <span className="text-[11px] text-slate-500 mt-0.5">Mendukung format PDF, PNG, JPG (Maksimal 5MB)</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setProofFile(f.name);
              }}
            />
          </label>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#091426] mb-1.5">
            Keterangan / Catatan Prive (Opsional)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Pengambilan dana pribadi pemilik untuk keperluan keluarga..."
            className="w-full px-3.5 py-2.5 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200/70">
          <button
            type="button"
            onClick={() => setExpenditureRoute('pengeluaran')}
            className="text-xs font-semibold text-[#0051d5] hover:underline cursor-pointer"
          >
            Lihat Buku Rekap Pengeluaran &rarr;
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 h-10 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 h-10 rounded-lg bg-[#A64B44] hover:bg-[#8F3E38] text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">save</span>
              <span>Simpan Transaksi Prive</span>
            </button>
          </div>
        </div>
      </form>

      {/* Pop-up Berhasil Disimpan */}
      <ModalWrapper open={Boolean(savedSuccessInfo)} onClose={() => setSavedSuccessInfo(null)} maxWidthClass="max-w-md">
        {savedSuccessInfo && (
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[32px]">check_circle</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#091426]">Transaksi Prive Berhasil Disimpan!</h3>
              <p className="text-xs text-[#434750] mt-1">
                Prive otomatis tercatat ke akun <strong>{priveAccount.code} - Prive</strong> dan seluruh pembukuan serta sistem Owner.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Akun COA:</span>
                <span className="font-bold text-[#091426] text-right">{savedSuccessInfo.coaLabel}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Tanggal:</span>
                <span className="font-semibold text-[#091426]">{savedSuccessInfo.date}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Sumber Pengeluaran:</span>
                <span className="font-semibold text-[#091426] text-right">{savedSuccessInfo.cashSourceLabel}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737781]">Keterangan:</span>
                <span className="font-semibold text-[#091426] text-right">{savedSuccessInfo.note}</span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-slate-200">
                <span className="font-bold text-[#091426]">Nominal Prive:</span>
                <span className="font-mono-num font-extrabold text-emerald-700">
                  {formatRupiah(savedSuccessInfo.amount)}
                </span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSavedSuccessInfo(null)}
                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#434750] hover:bg-slate-50 cursor-pointer"
              >
                Input Prive Lagi
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedSuccessInfo(null);
                  setExpenditureRoute('dashboard');
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0051d5] hover:bg-[#0044b5] text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">home</span>
                <span>Back to Menu</span>
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 2. MASTER AKUN (COA)
 * ========================================================================== */
export const MasterAkunPage: React.FC = () => {
  const { accounts, saveAccountCOA, toggleAccountActive, setSelectedLedgerAccount, setExpenditureRoute, showToast } =
    useApp();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editModal, setEditModal] = useState<{ open: boolean; isNew: boolean; acc: AccountCOA }>({
    open: false,
    isNew: true,
    acc: { code: '', name: '', category: 'Beban', normalBalance: 'Debit', openingBalance: 0, active: true },
  });
  const [detailAcc, setDetailAcc] = useState<AccountCOA | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter(
      (a) =>
        !q ||
        a.code.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [accounts, search]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const activeCount = accounts.filter((a) => a.active).length;

  const handleExportCOA = () => {
    downloadCSV(
      'Master_Akun_COA_Java_Batik.csv',
      ['Nomor Akun', 'Nama Akun', 'Kategori', 'Saldo Normal / Posisi', 'Saldo Awal (Rp)', 'Status'],
      accounts.map((a) => [a.code, a.name, a.category, a.normalBalance, a.openingBalance, a.active ? 'Aktif' : 'Non-Aktif'])
    );
    showToast('Ekspor COA Berhasil', 'File Master_Akun_COA_Java_Batik.csv berhasil diunduh.');
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal.acc.code.trim() || !editModal.acc.name.trim()) {
      showToast('Data Tidak Lengkap', 'Nomor akun dan nama akun wajib diisi.', 'error');
      return;
    }
    saveAccountCOA(editModal.acc, editModal.isNew);
    setEditModal((prev) => ({ ...prev, open: false }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Master Akun</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pengelolaan Bagan Akun (Chart of Accounts / COA) standar SAK yang terhubung langsung ke Jurnal &amp; Neraca.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCOA}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#EFF7F5] hover:bg-[#E1F0EC] border border-[#C3E0D8] rounded-lg text-[11px] font-semibold text-[#0F766E] shadow-[0_1px_2px_rgba(9,20,38,0.04)] cursor-pointer whitespace-nowrap transition-colors"
          >
            <span className="material-symbols-outlined text-[15px] text-[#0F766E]">file_download</span>
            <span>Ekspor Akun / COA</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setEditModal({
                open: true,
                isNew: true,
                acc: { code: '', name: '', category: 'Beban', normalBalance: 'Debit', openingBalance: 0, active: true },
              })
            }
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#2554B0] hover:bg-[#1E4491] text-white rounded-lg text-[11px] font-bold shadow-sm cursor-pointer whitespace-nowrap transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]">add_circle</span>
            <span>+ Tambah Akun Baru</span>
          </button>
        </div>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Akun Aktif</span>
            <span className="material-symbols-outlined text-[20px] text-[#0051d5]">account_tree</span>
          </div>
          <p className="text-2xl font-extrabold text-[#091426] font-mono-num mt-2 tabular-nums">{activeCount} Akun</p>
          <p className="text-xs text-slate-500 mt-1">Seluruh pos bagan akun (COA)</p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Status Master Akun</span>
            <span className="material-symbols-outlined text-[20px] text-emerald-600">verified</span>
          </div>
          <p className="text-xl font-extrabold text-emerald-700 mt-2">100% Valid Terverifikasi</p>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px] text-emerald-600">check_circle</span>
            Struktur kode akun sesuai standar SAK
          </p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Akun Terintegrasi Jurnal</span>
            <span className="material-symbols-outlined text-[20px] text-[#0051d5]">sync_alt</span>
          </div>
          <p className="text-2xl font-extrabold text-[#091426] font-mono-num mt-2 tabular-nums">{accounts.length} Akun Sinkron</p>
          <p className="text-xs text-slate-500 mt-1">Terkoneksi real-time ke Jurnal Umum &amp; Kas</p>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nomor atau nama akun..."
              className="w-full pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs text-[#091426] focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setPage(1);
            }}
            className="inline-flex items-center gap-1.5 px-3 h-9 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]">refresh</span>
            <span>Reset</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3 px-4 whitespace-nowrap">Nomor Akun</th>
                <th className="py-3 px-4">Nama Akun</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4 whitespace-nowrap">Saldo Normal / Posisi</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paged.map((acc) => (
                <tr key={acc.code} className={`hover:bg-[#f4f7ff] transition-colors ${!acc.active ? 'opacity-55' : ''}`}>
                  <td className="py-3.5 px-4 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{acc.code}</td>
                  <td className="py-3.5 px-4 font-semibold text-[#091426]">{acc.name}</td>
                  <td className="py-3.5 px-4 text-slate-600">{acc.category}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded font-semibold text-[11px] ${
                        acc.normalBalance === 'Debit'
                          ? 'bg-blue-50 text-[#0051d5]'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {acc.normalBalance === 'Debit' ? 'Debit (Dr)' : 'Kredit (Cr)'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-[11px] font-bold ${
                        acc.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {acc.active ? 'Aktif' : 'Non-Aktif'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditModal({ open: true, isNew: false, acc: { ...acc } })}
                        className="p-1.5 rounded hover:bg-slate-100 text-[#434750] hover:text-[#091426] cursor-pointer"
                        title="Edit Akun"
                      >
                        <span className="material-symbols-outlined text-[16px]">edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailAcc(acc)}
                        className="p-1.5 rounded hover:bg-slate-100 text-[#0051d5] cursor-pointer"
                        title="Lihat Detail & Buku Besar"
                      >
                        <span className="material-symbols-outlined text-[16px]">visibility</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleAccountActive(acc.code)}
                        className="p-1.5 rounded hover:bg-red-50 text-[#ba1a1a] cursor-pointer"
                        title={acc.active ? 'Non-aktifkan Akun' : 'Aktifkan Akun'}
                      >
                        <span className="material-symbols-outlined text-[16px]">block</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-[#434750]">
          <span>
            Menampilkan {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, filtered.length)} dari{' '}
            {filtered.length} master akun terdaftar
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">chevron_left</span>
              Sebelumnya
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={`px-2.5 py-1.5 rounded font-semibold cursor-pointer ${
                  p === currentPage ? 'bg-[#2554B0] text-white' : 'border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Selanjutnya
              <span className="material-symbols-outlined text-[15px]">chevron_right</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modal Tambah / Edit Akun */}
      <ModalWrapper
        open={editModal.open}
        onClose={() => setEditModal((p) => ({ ...p, open: false }))}
        title={editModal.isNew ? 'Tambah Akun COA Baru' : 'Edit Master Akun COA'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveModal} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1">Nomor Akun (4 Digit)</label>
              <input
                type="text"
                required
                disabled={!editModal.isNew}
                value={editModal.acc.code}
                onChange={(e) => setEditModal((p) => ({ ...p, acc: { ...p.acc, code: e.target.value } }))}
                placeholder="5080"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono-num disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1">Kategori</label>
              <select
                value={editModal.acc.category}
                onChange={(e) => {
                  const cat = e.target.value as AccountCOA['category'];
                  const norm = cat === 'Aset' || cat === 'Beban' ? 'Debit' : 'Kredit';
                  setEditModal((p) => ({ ...p, acc: { ...p.acc, category: cat, normalBalance: norm } }));
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="Aset">Aset</option>
                <option value="Kewajiban">Kewajiban</option>
                <option value="Ekuitas">Ekuitas</option>
                <option value="Pendapatan">Pendapatan</option>
                <option value="Beban">Beban</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#091426] mb-1">Nama Akun</label>
            <input
              type="text"
              required
              value={editModal.acc.name}
              onChange={(e) => setEditModal((p) => ({ ...p, acc: { ...p.acc, name: e.target.value } }))}
              placeholder="Contoh: Beban Pemasaran & Promosi"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1">Saldo Normal</label>
              <select
                value={editModal.acc.normalBalance}
                onChange={(e) =>
                  setEditModal((p) => ({
                    ...p,
                    acc: { ...p.acc, normalBalance: e.target.value as 'Debit' | 'Kredit' },
                  }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="Debit">Debit (Dr)</option>
                <option value="Kredit">Kredit (Cr)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#091426] mb-1">Saldo Awal (Rp)</label>
              <input
                type="number"
                min={0}
                value={editModal.acc.openingBalance}
                onChange={(e) =>
                  setEditModal((p) => ({
                    ...p,
                    acc: { ...p.acc, openingBalance: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono-num"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditModal((p) => ({ ...p, open: false }))}
              className="px-4 py-2 text-xs font-semibold bg-slate-100 text-[#434750] rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-bold bg-[#2554B0] hover:bg-[#1E4491] text-white rounded-lg cursor-pointer transition-colors">
              Simpan Akun
            </button>
          </div>
        </form>
      </ModalWrapper>

      {/* Modal Detail Akun */}
      <ModalWrapper
        open={Boolean(detailAcc)}
        onClose={() => setDetailAcc(null)}
        title="Rincian Akun COA"
        maxWidth="max-w-md"
      >
        {detailAcc && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex justify-between">
                <span className="text-[#737781]">Kode Akun</span>
                <span className="font-mono-num font-bold text-[#0051d5]">{detailAcc.code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#737781]">Nama Akun</span>
                <span className="font-bold text-[#091426]">{detailAcc.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#737781]">Kategori / Posisi</span>
                <span className="font-semibold text-[#091426]">
                  {detailAcc.category} ({detailAcc.normalBalance})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#737781]">Saldo Awal Fiskal 2026</span>
                <span className="font-mono-num font-bold text-[#091426]">{formatRupiah(detailAcc.openingBalance)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedLedgerAccount(detailAcc.code);
                  setDetailAcc(null);
                  setExpenditureRoute('buku-besar');
                }}
                className="px-4 py-2 text-xs font-bold bg-[#0051d5] hover:bg-[#0044b5] text-white rounded-lg cursor-pointer transition-colors"
              >
                Buka Mutasi di Buku Besar
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 3. UTANG USAHA (AP)
 * ========================================================================== */
export const UtangUsahaPage: React.FC = () => {
  const { payables, cashAccounts, addPayable, payPayable, deletePayable, showToast } = useApp();

  const [search, setSearch] = useState('');
  const [dueFilter, setDueFilter] = useState<'ALL' | 'WEEK' | 'MONTH'>('ALL');
  const [sortBy, setSortBy] = useState<'NEWEST' | 'OLDEST' | 'LARGEST'>('OLDEST');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newVendor, setNewVendor] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDebt, setNewDebt] = useState(0);
  const [newDue, setNewDue] = useState('15 Feb 2026');

  const [payModal, setPayModal] = useState<PayableRecord | null>(null);
  const [payCashId, setPayCashId] = useState<'vault' | 'bca' | 'mandiri'>('bca');
  const [payDate, setPayDate] = useState('27 Jan 2026');
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethodRef, setPayMethodRef] = useState('Transfer BCA');
  const [payNote, setPayNote] = useState('');

  const [historyModal, setHistoryModal] = useState<PayableRecord | null>(null);

  const totalDebtAll = payables.reduce((s, p) => s + p.totalDebt, 0);
  const totalPaidAll = payables.reduce((s, p) => s + p.paidAmount, 0);
  const totalRemainingAll = payables.reduce((s, p) => s + (p.totalDebt - p.paidAmount), 0);
  const urgentRemaining = payables
    .filter((p) => p.totalDebt - p.paidAmount > 0 && (p.isUrgent || p.dueNote.includes('H-')))
    .reduce((s, p) => s + (p.totalDebt - p.paidAmount), 0);
  const bcaCash = cashAccounts.find((c) => c.id === 'bca')?.balance || 0;

  const filtered = useMemo(() => {
    let list = payables.filter((p) => {
      if (dueFilter === 'WEEK' && !p.isUrgent && !p.dueNote.includes('H-2') && !p.dueNote.includes('H-7')) return false;
      if (dueFilter === 'MONTH' && p.totalDebt - p.paidAmount <= 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.id.toLowerCase().includes(q) ||
          p.vendor.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (sortBy === 'LARGEST') {
      list = [...list].sort((a, b) => b.totalDebt - b.paidAmount - (a.totalDebt - a.paidAmount));
    } else if (sortBy === 'OLDEST') {
      list = sortByAccountingDate(list, (p) => p.date, 'oldest');
    } else {
      list = sortByAccountingDate(list, (p) => p.date, 'newest');
    }
    return list;
  }, [payables, search, dueFilter, sortBy]);

  const openPayFor = (rec: PayableRecord) => {
    setPayModal(rec);
    setPayAmount(rec.totalDebt - rec.paidAmount);
    setPayNote(`Pelunasan termin ${rec.id}`);
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    payPayable({
      payableId: payModal.id,
      cashAccountId: payCashId,
      amount: payAmount,
      date: payDate,
      methodRef: payMethodRef,
      note: payNote,
    });
    setPayModal(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVendor.trim() || !newDesc.trim() || newDebt <= 0) return;
    addPayable({
      vendor: newVendor.trim(),
      description: newDesc.trim(),
      totalDebt: newDebt,
      dueDate: newDue,
    });
    setAddModalOpen(false);
    setNewVendor('');
    setNewDesc('');
    setNewDebt(0);
  };

  const handleExportAging = () => {
    downloadCSV(
      'Aging_Utang_Usaha_Pemasok.csv',
      ['No. Utang', 'Tgl Transaksi', 'Pemasok', 'Keterangan', 'Total Utang', 'Sudah Dibayar', 'Sisa Utang', 'Jatuh Tempo'],
      payables.map((p) => [
        p.id,
        p.date,
        p.vendor,
        p.description,
        p.totalDebt,
        p.paidAmount,
        p.totalDebt - p.paidAmount,
        p.dueDate,
      ])
    );
    showToast('Ekspor Aging Berhasil', 'File Aging_Utang_Usaha_Pemasok.csv sedang diunduh.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">
            Pengelolaan Utang Usaha &amp; Pembayaran Pemasok
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pemantauan faktur tempo pemasok, jadwal pelunasan termin, serta sinkronisasi kas keluar otomatis.
          </p>
        </div>

        <div className="flex flex-wrap md:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportAging}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#EFF7F5] hover:bg-[#E1F0EC] border border-[#C3E0D8] rounded-lg text-[11px] font-semibold text-[#0F766E] shadow-[0_1px_2px_rgba(9,20,38,0.04)] cursor-pointer whitespace-nowrap transition-colors"
          >
            <span className="material-symbols-outlined text-[15px] text-[#0F766E]">file_download</span>
            <span>Ekspor Aging</span>
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#2554B0] hover:bg-[#1E4491] text-white rounded-lg text-[11px] font-bold shadow-sm cursor-pointer whitespace-nowrap transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]">add_circle</span>
            <span>+ Tambah Utang Usaha</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Utang Aktif</span>
            <span className="material-symbols-outlined text-[20px] text-[#0051d5]">receipt_long</span>
          </div>
          <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(totalDebtAll)}</p>
          <p className="text-xs text-slate-500 mt-1">{payables.length} Rekanan Pemasok Aktif</p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sudah Dibayar (Jan 2026)</span>
            <span className="material-symbols-outlined text-[20px] text-emerald-600">check_circle</span>
          </div>
          <p className="font-mono-num text-xl font-extrabold text-emerald-700 mt-2 tabular-nums">{formatRupiah(totalPaidAll)}</p>
          <p className="text-xs text-slate-500 mt-1">
            {totalDebtAll > 0 ? ((totalPaidAll / totalDebtAll) * 100).toFixed(1) : '0'}% Realisasi termin berjalan
          </p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sisa Menunggu Pembayaran</span>
            <span className="material-symbols-outlined text-[20px] text-amber-600">hourglass_top</span>
          </div>
          <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(totalRemainingAll)}</p>
          <p className="text-xs text-slate-500 mt-1">
            {payables.filter((p) => p.totalDebt - p.paidAmount > 0).length} Tagihan Menunggu verifikasi kasir
          </p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Jatuh Tempo Minggu Ini</span>
            <span className="material-symbols-outlined text-[20px] text-[#ba1a1a]">warning</span>
          </div>
          <p className="font-mono-num text-xl font-extrabold text-[#ba1a1a] mt-2 tabular-nums">{formatRupiah(urgentRemaining)}</p>
          <p className="text-xs text-[#ba1a1a] font-semibold mt-1">Status Prioritas Mendesak</p>
        </div>
      </div>

      {/* Quick Cash Bar */}
      <div className="bg-[#eff4ff]/80 border border-blue-200/80 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0051d5] text-white flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]">account_balance</span>
          </div>
          <div>
            <p className="text-xs font-bold text-[#091426]">Kas Utama BCA: {formatRupiah(bcaCash)}</p>
            <p className="text-[11px] text-slate-600">
              Mandiri Giro: {formatRupiah(cashAccounts.find((c) => c.id === 'mandiri')?.balance || 0)} • Kas Brankas:{' '}
              {formatRupiah(cashAccounts.find((c) => c.id === 'vault')?.balance || 0)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const firstUnpaid = payables.find((p) => p.totalDebt - p.paidAmount > 0);
            if (firstUnpaid) openPayFor(firstUnpaid);
            else showToast('Semua Tagihan Lunas', 'Tidak ada sisa utang yang perlu dibayar.', 'info');
          }}
          className="inline-flex items-center gap-2 px-4 h-9 bg-[#0F766E] hover:bg-[#0D5F59] text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
        >
          <PayIcon className="w-4 h-4" />
          <span>Buka Jalur Pembayaran Cepat</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-64">
            <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari No. Utang atau pemasok..."
              className="w-full pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dueFilter}
              onChange={(e) => setDueFilter(e.target.value as 'ALL' | 'WEEK' | 'MONTH')}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] cursor-pointer"
            >
              <option value="ALL">Semua Jatuh Tempo</option>
              <option value="WEEK">Jatuh Tempo Minggu Ini</option>
              <option value="MONTH">Jatuh Tempo Bulan Ini</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'NEWEST' | 'OLDEST' | 'LARGEST')}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] cursor-pointer"
            >
              <option value="NEWEST">Terbaru &rarr; Terlama</option>
              <option value="OLDEST">Terlama &rarr; Terbaru</option>
              <option value="LARGEST">Sisa Utang Terbesar</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3 px-4 whitespace-nowrap">No. Utang</th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setSortBy((prev) => (prev === 'OLDEST' ? 'NEWEST' : 'OLDEST'))}
                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#091426] hover:text-[#0051d5] cursor-pointer"
                    title="Klik untuk ubah urutan tanggal"
                  >
                    <span>Tgl. Transaksi</span>
                    <span className="material-symbols-outlined text-[14px]">
                      {sortBy === 'OLDEST' ? 'arrow_upward' : 'arrow_downward'}
                    </span>
                  </button>
                </th>
                <th className="py-3 px-4">Pemasok &amp; Keterangan</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Total Utang</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Sudah Dibayar</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Sisa Utang</th>
                <th className="py-3 px-4 whitespace-nowrap">Jatuh Tempo</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((row) => {
                const rem = row.totalDebt - row.paidAmount;
                const isPaid = rem <= 0;
                return (
                  <tr key={row.id} className="hover:bg-[#f4f7ff] transition-colors">
                    <td className="py-3.5 px-4 font-mono-num font-bold text-[#0051d5] whitespace-nowrap">{row.id}</td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono-num whitespace-nowrap">{row.date}</td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-bold text-[#091426]">{row.vendor}</div>
                      <div className="text-[11px] text-slate-500">{row.description}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#091426] tabular-nums whitespace-nowrap">
                      {formatRupiah(row.totalDebt)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-emerald-700 font-semibold tabular-nums whitespace-nowrap">
                      {formatRupiah(row.paidAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-extrabold text-[#091426] tabular-nums whitespace-nowrap">
                      {formatRupiah(rem)}
                    </td>
                    <td className="py-3.5 px-4">
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                          <span className="material-symbols-outlined text-[14px]">check_circle</span>
                          Lunas
                        </span>
                      ) : (
                        <div>
                          <div className="font-semibold text-[#091426]">{row.dueDate}</div>
                          <span
                            className={`text-[10px] font-bold ${
                              row.isUrgent ? 'text-[#ba1a1a]' : 'text-amber-700'
                            }`}
                          >
                            {row.dueNote}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        {!isPaid ? (
                          <button
                            type="button"
                            onClick={() => openPayFor(row)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0F766E] hover:bg-[#0D5F59] text-white rounded text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            <PayIcon className="w-3.5 h-3.5" />
                            <span>Bayar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setHistoryModal(row)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-700 rounded text-[11px] font-bold cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]">verified</span>
                            <span>Rincian</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setHistoryModal(row)}
                          className="p-1.5 rounded hover:bg-slate-100 text-[#434750] cursor-pointer"
                          title="Riwayat Pembayaran"
                        >
                          <span className="material-symbols-outlined text-[16px]">history</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePayable(row.id)}
                          className="p-1.5 rounded hover:bg-red-50 text-[#ba1a1a] cursor-pointer"
                          title="Hapus Tagihan"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              {(() => {
                const filteredDebt = filtered.reduce((s, r) => s + r.totalDebt, 0);
                const filteredPaid = filtered.reduce((s, r) => s + r.paidAmount, 0);
                const filteredRem = filtered.reduce((s, r) => s + (r.totalDebt - r.paidAmount), 0);
                return (
                  <tr className="bg-[#F7EAE8] text-[#2A1F1D] border-t-2 border-[#DEC1BC] text-xs font-bold">
                    <td colSpan={3} className="py-3.5 px-4">
                      TOTAL AKHIR UTANG USAHA ({filtered.length} Faktur)
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#3B2623]">{formatRupiah(filteredDebt)}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#0F766E]">{formatRupiah(filteredPaid)}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#8C3B34] text-sm">{formatRupiah(filteredRem)}</td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex px-2 py-0.5 rounded bg-[#F3DFDC] text-[#8C3B34] border border-[#DFC0BB] text-[10px]">
                        {filteredRem === 0 ? '100% LUNAS' : 'Sisa Tagihan'}
                      </span>
                    </td>
                    <td />
                  </tr>
                );
              })()}
            </tfoot>
          </table>
        </div>
      </div>

      {/* Modal Pembayaran Utang */}
      <ModalWrapper
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title="Pencatatan Pembayaran Utang"
        subtitle="Kurangi Saldo Kas & Perbarui Sisa Utang Secara Real-time"
        maxWidth="max-w-lg"
      >
        {payModal && (
          <form onSubmit={handlePaySubmit} className="space-y-4 text-xs">
            <div className="p-3.5 rounded-lg bg-[#eff4ff] border border-blue-100">
              <div className="font-bold text-[#091426]">
                {payModal.id} - {payModal.vendor}
              </div>
              <div className="text-[#434750] mt-0.5">{payModal.description}</div>
              <div className="mt-2 font-mono-num font-bold text-[#0051d5]">
                Sisa Tagihan Sekarang: {formatRupiah(payModal.totalDebt - payModal.paidAmount)}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#091426] mb-1">Sumber Kas Pengurang</label>
                <select
                  value={payCashId}
                  onChange={(e) => setPayCashId(e.target.value as 'vault' | 'bca' | 'mandiri')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  {cashAccounts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.subtitle} (Saldo: {formatCompactJt(c.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1">Tanggal Pembayaran</label>
                <input
                  type="text"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-[#091426]">Jumlah Pembayaran Termin (Rp)</label>
                <button
                  type="button"
                  onClick={() => setPayAmount(payModal.totalDebt - payModal.paidAmount)}
                  className="text-[11px] font-bold text-[#0051d5] hover:underline cursor-pointer"
                >
                  Bayar Sesuai Sisa Tagihan
                </button>
              </div>
              <input
                type="number"
                min={1}
                max={payModal.totalDebt - payModal.paidAmount}
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-num font-bold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#091426] mb-1">Metode / No. Ref Transfer</label>
                <input
                  type="text"
                  value={payMethodRef}
                  onChange={(e) => setPayMethodRef(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-[#091426] mb-1">Catatan Termin</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="px-4 py-2 bg-slate-100 text-[#434750] rounded-lg font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F766E] hover:bg-[#0D5F59] text-white rounded-lg font-bold cursor-pointer transition-colors"
              >
                Konfirmasi Pembayaran &amp; Posting Jurnal
              </button>
            </div>
          </form>
        )}
      </ModalWrapper>

      {/* Modal Tambah Utang Baru */}
      <ModalWrapper
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Tambah Tagihan Utang Usaha Baru"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-[#091426] mb-1">Nama Pemasok / Vendor</label>
            <input
              type="text"
              required
              value={newVendor}
              onChange={(e) => setNewVendor(e.target.value)}
              placeholder="Contoh: PT Mori Sutra Prima"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-bold text-[#091426] mb-1">Keterangan Barang / Jasa</label>
            <input
              type="text"
              required
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Contoh: Pengadaan Kain Mori Grade A"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#091426] mb-1">Jatuh Tempo</label>
              <input
                type="text"
                required
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#091426] mb-1">Nominal Tagihan (Rp)</label>
              <input
                type="number"
                min={1000}
                required
                value={newDebt || ''}
                onChange={(e) => setNewDebt(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-num"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="px-4 py-2 bg-slate-100 rounded-lg font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 bg-[#2554B0] hover:bg-[#1E4491] text-white rounded-lg font-bold cursor-pointer transition-colors">
              Simpan &amp; Akui Utang
            </button>
          </div>
        </form>
      </ModalWrapper>

      {/* Modal Riwayat Termin */}
      <ModalWrapper
        open={Boolean(historyModal)}
        onClose={() => setHistoryModal(null)}
        title="Riwayat Pembayaran Termin"
        subtitle={historyModal ? `${historyModal.id} • ${historyModal.vendor}` : undefined}
        maxWidth="max-w-lg"
      >
        {historyModal && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between">
              <div>
                <div className="text-[#737781]">Total Tagihan</div>
                <div className="font-mono-num font-bold text-[#091426] text-sm">{formatRupiah(historyModal.totalDebt)}</div>
              </div>
              <div className="text-right">
                <div className="text-[#737781]">Sisa Belum Dibayar</div>
                <div className="font-mono-num font-bold text-[#0051d5] text-sm">
                  {formatRupiah(historyModal.totalDebt - historyModal.paidAmount)}
                </div>
              </div>
            </div>

            {historyModal.history.length === 0 ? (
              <p className="text-center py-6 text-[#737781]">Belum ada riwayat pembayaran termin untuk faktur ini.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {historyModal.history.map((h, i) => (
                  <div key={i} className="p-3 flex items-center justify-between">
                    <div>
                      <div className="font-mono-num font-bold text-[#0051d5]">{h.bkkNo}</div>
                      <div className="text-[#434750]">
                        {h.date} • {h.sourceName}
                      </div>
                      <div className="text-[11px] text-[#737781]">{h.note}</div>
                    </div>
                    <div className="font-mono-num font-bold text-emerald-700">{formatRupiah(h.amount)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 4. PEMBAYARAN GAJI EXPENDITURE (BRIDGE DARI HR)
 * ========================================================================== */
export const PembayaranGajiExpenditurePage: React.FC = () => {
  const {
    payrollItems,
    cashAccounts,
    ownerApprovals,
    authorizedPayrollPeriods,
    activePayrollPeriod,
    availablePayrollPeriods,
    selectOrGeneratePayrollPeriod,
    payPayrollItems,
    showToast,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'PAID'>('ALL');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedCashId, setSelectedCashId] = useState<'bca' | 'mandiri'>('bca');
  const [bkkPreviewId, setBkkPreviewId] = useState<string | null>(null);

  const isPeriodApprovedForAdmin = (per: string) => {
    if (authorizedPayrollPeriods.includes(per)) return true;
    const m = parsePeriodMeta(per);
    const batchTag = `#PAY-${m.year}-${m.mm}-B1`;
    return ownerApprovals.some(
      (r) =>
        r.actionType === 'payroll' &&
        (r.status === 'Disetujui Owner' || r.status === 'Selesai Dibukukan') &&
        (r.batchTag === batchTag || r.title.includes(per))
    );
  };

  const periodItems = payrollItems.filter((p) => {
    const per = p.period || 'Oktober 2026';
    if (per !== activePayrollPeriod) return false;
    if (p.statusExpenditure === 'Lunas Ditransfer') return true;
    return p.statusExpenditure !== 'Belum Dikirim' && isPeriodApprovedForAdmin(per);
  });
  const pendingItems = periodItems.filter((p) => p.statusExpenditure === 'Menunggu Admin');
  const paidItems = periodItems.filter((p) => p.statusExpenditure === 'Lunas Ditransfer');

  const filtered = useMemo(() => {
    const matched = periodItems.filter((p) => {
      if (statusFilter === 'PENDING' && p.statusExpenditure !== 'Menunggu Admin') return false;
      if (statusFilter === 'PAID' && p.statusExpenditure !== 'Lunas Ditransfer') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.employeeName.toLowerCase().includes(q) ||
          p.nik.toLowerCase().includes(q) ||
          p.jabatan.toLowerCase().includes(q) ||
          p.batchId.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return sortByAccountingDate(matched, (p) => p.receivedAt, 'oldest');
  }, [periodItems, statusFilter, search]);

  const selectedTotalThp = periodItems
    .filter((p) => selectedIds.includes(p.id) && p.statusExpenditure === 'Menunggu Admin')
    .reduce((s, p) => s + calculatePayrollDerived(p).totalThp, 0);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBatchPay = () => {
    if (selectedIds.length === 0) {
      showToast('Pilih Karyawan', 'Centang minimal 1 karyawan berstatus Menunggu Admin terlebih dahulu.', 'warning');
      return;
    }
    payPayrollItems(selectedIds, selectedCashId, 'Admin Expenditure');
    setSelectedIds([]);
  };

  const handleExportQueue = () => {
    downloadCSV(
      'Antrean_Pembayaran_Gaji_Expenditure.csv',
      ['Batch', 'NIK', 'Nama', 'Jabatan', 'Rekening', 'PPh 21', 'Gaji Bersih (THP)', 'Status'],
      filtered.map((p) => {
        const calc = calculatePayrollDerived(p);
        return [p.batchId, p.nik, p.employeeName, p.jabatan, `${p.bank} ${p.rekening}`, calc.pph21, calc.totalThp, p.statusExpenditure];
      })
    );
    showToast('Ekspor Antrean Payroll', 'File Antrean_Pembayaran_Gaji_Expenditure.csv diunduh.');
  };

  const previewItem = payrollItems.find((p) => p.id === bkkPreviewId) || null;

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Pembayaran Gaji Karyawan (Expenditure)</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Antrean pencairan dana gaji (payroll bridge) yang sudah divalidasi HR Manager untuk ditransfer melalui rekening operasional.
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              showToast('Fetch Payroll Sinkron', `Seluruh ${periodItems.length} slip gaji periode ${activePayrollPeriod} dari Payroll HCM tersinkronisasi.`, 'info')
            }
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#EFF4FA] hover:bg-[#E2ECF7] border border-[#C9DCF0] rounded-lg text-[11px] font-semibold text-[#2554B0] shadow-[0_1px_2px_rgba(9,20,38,0.04)] cursor-pointer whitespace-nowrap transition-colors"
          >
            <span className="material-symbols-outlined text-[15px] text-[#2554B0]">sync</span>
            <span>Fetch Payroll</span>
          </button>
          <button
            type="button"
            onClick={handleExportQueue}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#0F766E] hover:bg-[#0D5F59] text-white rounded-lg text-[11px] font-bold shadow-sm cursor-pointer whitespace-nowrap transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]">file_download</span>
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 h-9 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              statusFilter === 'ALL' ? 'bg-[#2554B0] text-white shadow-xs' : 'bg-slate-50 text-slate-600 border border-slate-200/70 hover:bg-slate-100'
            }`}
          >
            Semua Status ({periodItems.length} Record)
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('PENDING')}
            className={`px-3 h-9 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              statusFilter === 'PENDING' ? 'bg-[#B06A22] text-white' : 'bg-[#FBF5EB] text-[#8B561A] border border-[#E6D0AC]'
            }`}
          >
            Menunggu Pembayaran ({pendingItems.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('PAID')}
            className={`px-3 h-9 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              statusFilter === 'PAID' ? 'bg-[#0F766E] text-white' : 'bg-[#EFF7F5] text-[#0F766E] border border-[#C3E0D8]'
            }`}
          >
            Sudah Ditransfer / Lunas ({paidItems.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activePayrollPeriod}
            onChange={(e) => {
              selectOrGeneratePayrollPeriod(e.target.value);
              setSelectedIds([]);
            }}
            className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#0051d5] cursor-pointer"
          >
            {availablePayrollPeriods.map((per) => {
              const cnt = isPeriodApprovedForAdmin(per)
                ? payrollItems.filter(
                    (p) => (p.period || 'Oktober 2026') === per && p.statusExpenditure === 'Menunggu Admin'
                  ).length
                : 0;
              return (
                <option key={per} value={per}>
                  Periode {per} {cnt > 0 ? `(${cnt} Menunggu)` : ''}
                </option>
              );
            })}
          </select>
          <div className="relative">
            <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama / NIK / batch..."
              className="pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15"
            />
          </div>
          <span className="text-[11px] font-medium text-emerald-700 whitespace-nowrap">Sync: 1 Menit lalu</span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/70 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#091426] tracking-tight">
            Antrean Validasi Pembayaran Gaji • Periode {activePayrollPeriod}
          </h3>
          <span className="text-xs text-slate-500">Menampilkan {filtered.length} Data</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={
                      pendingItems.length > 0 && pendingItems.every((p) => selectedIds.includes(p.id))
                    }
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? pendingItems.map((p) => p.id) : [])
                    }
                  />
                </th>
                <th className="py-3 px-4 whitespace-nowrap">Batch &amp; Waktu Terima</th>
                <th className="py-3 px-4">Karyawan &amp; Posisi</th>
                <th className="py-3 px-4 whitespace-nowrap">Rekening Tujuan</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Potongan PPh 21</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Gaji Bersih (THP)</th>
                <th className="py-3 px-4 whitespace-nowrap">Status Pembayaran</th>
                <th className="py-3 px-4 text-center whitespace-nowrap">Tindakan Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 px-6 text-center text-xs text-slate-500">
                    Belum ada antrean gaji untuk periode <strong>{activePayrollPeriod}</strong>. Pastikan HR Manager sudah klik <strong>Ajukan Approval ke Owner</strong>, disetujui (ACC) oleh Owner, lalu dikirim ke Admin Expenditure.
                  </td>
                </tr>
              )}
              {filtered.map((item) => {
                const calc = calculatePayrollDerived(item);
                const isPaid = item.statusExpenditure === 'Lunas Ditransfer';
                return (
                  <tr key={item.id} className="hover:bg-[#f4f7ff] transition-colors">
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        disabled={isPaid}
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelect(item.id)}
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono-num font-bold text-[#0051d5]">{item.batchId}</div>
                      <div className="text-[11px] text-[#737781] flex items-center gap-1 mt-0.5">
                        <span className="material-symbols-outlined text-[13px]">
                          {isPaid ? 'done_all' : 'schedule'}
                        </span>
                        {item.receivedAt}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#eff4ff] text-[#0051d5] font-bold text-[11px] flex items-center justify-center shrink-0">
                          {item.initials}
                        </div>
                        <div>
                          <div className="font-bold text-[#091426]">{item.employeeName}</div>
                          <div className="text-[11px] text-[#737781]">
                            NIK: {item.nik} • {item.jabatan}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#091426]">
                        {item.bank} {item.rekening}
                      </div>
                      <div className="text-[11px] text-[#737781]">
                        {item.bkkRef ? `Ref BKK: ${item.bkkRef}` : `a.n ${item.employeeName}`}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#ba1a1a] font-semibold">
                      {formatRupiah(calc.pph21)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="font-mono-num font-extrabold text-[#091426]">{formatRupiah(calc.totalThp)}</div>
                      <div className="text-[11px] text-[#737781]">
                        {item.paidVia || `Beban Bruto: ${formatRupiah(calc.bruto)}`}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded text-[11px] font-bold ${
                          isPaid
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {item.statusExpenditure}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        {!isPaid ? (
                          <button
                            type="button"
                            onClick={() => payPayrollItems([item.id], selectedCashId, 'Admin Expenditure')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F766E] hover:bg-[#0D5F59] text-white rounded text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            <PayIcon className="w-3.5 h-3.5" />
                            <span>Bayar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setBkkPreviewId(item.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#FAF0EE] hover:bg-[#F3E2DF] text-[#8C3B34] border border-[#E4C7C2] rounded text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            <PrintIcon className="w-3.5 h-3.5" />
                            <span>Cetak BKK</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setBkkPreviewId(item.id)}
                          className="p-1.5 rounded hover:bg-slate-100 text-[#434750] cursor-pointer"
                          title="Rincian Slip & BKK"
                        >
                          <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              {(() => {
                const totalPph = filtered.reduce((s, p) => s + calculatePayrollDerived(p).pph21, 0);
                const totalThp = filtered.reduce((s, p) => s + calculatePayrollDerived(p).totalThp, 0);
                return (
                  <tr className="bg-[#F7EAE8] text-[#2A1F1D] border-t-2 border-[#DEC1BC] text-xs font-bold">
                    <td colSpan={4} className="py-3.5 px-4">
                      TOTAL AKHIR ANTREAN GAJI ({filtered.length} Karyawan)
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#8C3B34]">{formatRupiah(totalPph)}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#0F766E] text-sm">{formatRupiah(totalThp)}</td>
                    <td colSpan={2} className="py-3.5 px-4 text-right text-[11px] text-[#6B433E]">
                      {paidItems.length} Lunas • {pendingItems.length} Menunggu Admin
                    </td>
                  </tr>
                );
              })()}
            </tfoot>
          </table>
        </div>
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="sticky bottom-4 bg-[#1E3A5F] text-white rounded-xl p-4 shadow-xl border border-[#2D507D] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px] text-blue-300">task</span>
          </div>
          <div>
            <div className="text-xs font-bold">{selectedIds.length} Karyawan Dipilih (Antrean Aktif)</div>
            <div className="text-xs text-slate-300">
              Total THP Pembayaran:{' '}
              <strong className="font-mono-num text-white tabular-nums">{formatRupiah(selectedTotalThp)}</strong>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white/10 border border-white/10 rounded-lg px-3 h-9">
            <span className="material-symbols-outlined text-[16px] text-blue-300">account_balance_wallet</span>
            <select
              value={selectedCashId}
              onChange={(e) => setSelectedCashId(e.target.value as 'bca' | 'mandiri')}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              {cashAccounts
                .filter((c) => c.id !== 'vault')
                .map((c) => (
                  <option key={c.id} value={c.id} className="text-[#091426]">
                    {c.subtitle} (Saldo: {formatRupiah(c.balance)})
                  </option>
                ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleBatchPay}
            className="px-4 h-9 bg-[#0051d5] hover:bg-[#0044b5] text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Eksekusi Transfer Terpilih
          </button>
          {pendingItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                payPayrollItems(
                  pendingItems.map((p) => p.id),
                  selectedCashId,
                  'Admin Expenditure'
                );
                setSelectedIds([]);
              }}
              className="px-4 h-9 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Bayar Semua Menunggu ({pendingItems.length})
            </button>
          )}
        </div>
      </div>

      {/* Modal Preview BKK */}
      <ModalWrapper
        open={Boolean(previewItem)}
        onClose={() => setBkkPreviewId(null)}
        title="Bukti Kas Keluar (BKK) Payroll"
        maxWidth="max-w-md"
      >
        {previewItem && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-bold text-sm text-[#091426]">{previewItem.employeeName}</div>
              <div className="text-[#434750]">
                {previewItem.jabatan} • NIK {previewItem.nik}
              </div>
              <div className="border-t border-slate-200 pt-2 mt-2 space-y-1">
                <div className="flex justify-between">
                  <span>Gaji Bruto</span>
                  <span className="font-mono-num font-bold">
                    {formatRupiah(calculatePayrollDerived(previewItem).bruto)}
                  </span>
                </div>
                <div className="flex justify-between text-[#ba1a1a]">
                  <span>Total Potongan (Denda + BPJS + PPh 21)</span>
                  <span className="font-mono-num font-bold">
                    -{formatRupiah(calculatePayrollDerived(previewItem).totalPotongan)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-[#091426] pt-1 border-t border-slate-200">
                  <span>Take Home Pay (THP)</span>
                  <span className="font-mono-num">{formatRupiah(calculatePayrollDerived(previewItem).totalThp)}</span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#A64B44] hover:bg-[#8F3E38] text-white rounded-lg font-bold cursor-pointer transition-colors"
              >
                <PrintIcon className="w-3.5 h-3.5" />
                <span>Cetak Bukti</span>
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};

/* ============================================================================
 * 5. PENGELUARAN LAINNYA (NON-RUTIN)
 * ========================================================================== */
export const PengeluaranLainnyaPage: React.FC = () => {
  const { expenses, cashAccounts, accounts, recordExpense, deleteOtherExpense, showToast } = useApp();

  const [search, setSearch] = useState('');
  const [coaFilter, setCoaFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [addModal, setAddModal] = useState(false);

  const [trxDate, setTrxDate] = useState('2026-01-27');
  const [reqBy, setReqBy] = useState('Dimas Pratama');
  const [reqRole, setReqRole] = useState('General Manager');
  const [desc, setDesc] = useState('');
  const [vendor, setVendor] = useState('');
  const [coaCode, setCoaCode] = useState('5025');
  const [cashAccountId, setCashAccountId] = useState<'vault' | 'bca' | 'mandiri'>('vault');
  const [amount, setAmount] = useState<number>(0);
  const [proofModal, setProofModal] = useState<{ title: string; file: string; bkk: string; amount: number } | null>(null);

  const otherExpenses = expenses.filter((e) => e.isOtherExpense || e.coaCode === '5025');
  const matched = otherExpenses.filter((e) => {
    if (!isIsoDateInRange(e.dateTime, startDate, endDate)) return false;
    if (coaFilter !== 'ALL' && e.coaCode !== coaFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        e.description.toLowerCase().includes(q) ||
        (e.requestedBy || '').toLowerCase().includes(q) ||
        e.bkkNo.toLowerCase().includes(q)
      );
    }
    return true;
  });
  const filtered = sortByAccountingDate(matched, (e) => e.dateTime, sortOrder);

  const totalNonRutin = otherExpenses.reduce((s, e) => s + e.amount, 0);
  const plafon = 30000000;
  const remainingPlafon = Math.max(0, plafon - totalNonRutin);
  const usedPct = Math.min(100, (totalNonRutin / plafon) * 100);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!desc.trim() || amount <= 0) return;
    recordExpense({
      date: trxDate,
      coaCode,
      itemName: desc.trim(),
      vendor: vendor.trim() || 'Pengeluaran Non-Rutin',
      qty: 1,
      unit: 'Paket',
      unitPrice: amount,
      paymentMethod: cashAccountId === 'vault' ? 'Tunai' : 'Transfer Bank',
      cashAccountId,
      isOtherExpense: true,
      requestedBy: reqBy,
      requestedRole: reqRole,
      proofFile: 'Nota-Non-Rutin.pdf',
    });
    setAddModal(false);
    setDesc('');
    setVendor('');
    setAmount(0);
  };

  const handleExportOther = () => {
    downloadCSV(
      'Pengeluaran_Lainnya_Non_Rutin.csv',
      ['No Ref', 'BKK', 'Tanggal', 'Diajukan Oleh', 'Keterangan', 'Master Akun', 'Nominal (Rp)'],
      filtered.map((e) => [
        e.refOther || e.id,
        e.bkkNo,
        e.dateTime,
        e.requestedBy || '-',
        e.description,
        e.coaName,
        e.amount,
      ])
    );
    showToast('Ekspor Berhasil', 'File Pengeluaran_Lainnya_Non_Rutin.csv berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#091426] tracking-tight leading-tight">Pencatatan Pengeluaran Lainnya</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pengelolaan biaya insidental, representasi klien, reimbursement darurat, dan kas kecil non-rutin.
          </p>
        </div>

        <div className="flex flex-wrap md:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportOther}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#EFF7F5] hover:bg-[#E1F0EC] border border-[#C3E0D8] rounded-lg text-[11px] font-semibold text-[#0F766E] shadow-[0_1px_2px_rgba(9,20,38,0.04)] cursor-pointer whitespace-nowrap transition-colors"
          >
            <span className="material-symbols-outlined text-[15px] text-[#0F766E]">file_download</span>
            <span>Ekspor Laporan</span>
          </button>
          <button
            type="button"
            onClick={() => setAddModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 bg-[#2554B0] hover:bg-[#1E4491] text-white rounded-lg text-[11px] font-bold shadow-sm cursor-pointer whitespace-nowrap transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]">add_circle</span>
            <span>+ Tambah Pengeluaran Non-Rutin</span>
          </button>
        </div>
      </div>

      {/* 3 KPIs + Composition Box */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex justify-between items-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Pengeluaran Non-Rutin (Jan 2026)
            </span>
            <span className="material-symbols-outlined text-[20px] text-[#0051d5]">payments</span>
          </div>
          <p className="font-mono-num text-2xl font-extrabold text-[#091426] mt-2 tabular-nums">{formatRupiah(totalNonRutin)}</p>
          <p className="text-xs text-[#ba1a1a] font-medium mt-1 flex items-center gap-1">
            <span className="material-symbols-outlined text-[15px]">trending_up</span>
            +8.2% vs bulan lalu
          </p>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex justify-between items-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Plafon Kas Kecil Tersedia</span>
            <span className="material-symbols-outlined text-[20px] text-emerald-600">account_balance</span>
          </div>
          <p className="font-mono-num text-xl font-extrabold text-[#091426] mt-2 tabular-nums">
            {formatRupiah(remainingPlafon)}{' '}
            <span className="text-xs font-normal text-slate-500">/ {formatRupiah(plafon)}</span>
          </p>
          <div>
            <div className="mt-2.5 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-[#0051d5] rounded-full" style={{ width: `${usedPct}%` }} />
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">Terpakai {usedPct.toFixed(1)}% • Auto-Replenish @20%</p>
          </div>
        </div>

        <div className="h-full bg-white rounded-xl p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] flex flex-col justify-between">
          <div className="flex justify-between items-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Selesai Dicairkan (BKK)
            </span>
            <span className="material-symbols-outlined text-[20px] text-emerald-600">verified</span>
          </div>
          <p className="font-mono-num text-2xl font-extrabold text-[#091426] mt-2 tabular-nums">
            {otherExpenses.length} Transaksi Sukses
          </p>
          <p className="text-xs text-emerald-700 font-medium mt-1">Real-time Jurnal Umum sinkron • 5 Pos Aktif</p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(9,20,38,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pengaju atau keperluan..."
                className="pl-9 pr-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs focus:outline-none focus:bg-white focus:border-[#0051d5] focus:ring-2 focus:ring-[#0051d5]/15"
              />
            </div>

            <select
              value={coaFilter}
              onChange={(e) => setCoaFilter(e.target.value)}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] cursor-pointer"
            >
              <option value="ALL">Semua Master Akun</option>
              <option value="5025">5025 Beban Lain-lain</option>
              <option value="5060">5060 Beban TI &amp; Hosting</option>
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'oldest' | 'newest')}
              className="px-3 h-9 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-semibold text-[#091426] cursor-pointer"
            >
              <option value="oldest">Urutan: Terlama ke Terbaru</option>
              <option value="newest">Urutan: Terbaru ke Terlama</option>
            </select>

            <div className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-slate-50/80 border border-slate-200 text-xs">
              <span className="material-symbols-outlined text-[16px] text-[#0051d5]">calendar_month</span>
              <span className="font-semibold text-slate-500">Dari:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-slate-50/80 border border-slate-200 text-xs">
              <span className="font-semibold text-slate-500">s/d:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#091426] focus:outline-none cursor-pointer"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCoaFilter('ALL');
              setStartDate('');
              setEndDate('');
              setSortOrder('oldest');
            }}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-600 hover:text-[#091426] cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]">restart_alt</span>
            Reset Filter
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3 px-4 whitespace-nowrap">No Ref Pengeluaran</th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'))}
                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#091426] hover:text-[#0051d5] cursor-pointer"
                    title="Klik untuk ubah urutan tanggal"
                  >
                    <span>Tanggal</span>
                    <span className="material-symbols-outlined text-[14px]">
                      {sortOrder === 'oldest' ? 'arrow_upward' : 'arrow_downward'}
                    </span>
                  </button>
                </th>
                <th className="py-3 px-4">Diajukan Oleh</th>
                <th className="py-3 px-4">Keterangan / Keperluan</th>
                <th className="py-3 px-4">Master Akun</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Nominal (Rp)</th>
                <th className="py-3 px-4 whitespace-nowrap">Bukti Nota</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-[#f4f7ff] transition-colors">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-mono-num font-bold text-[#0051d5]">{row.refOther || row.id}</div>
                    <div className="text-[11px] text-slate-500">{row.bkkNo}</div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-500 font-mono-num whitespace-nowrap">{row.dateTime}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-[#091426]">{row.requestedBy || 'Tim Operasional'}</div>
                    <div className="text-[11px] text-slate-500">{row.requestedRole || 'Staff'}</div>
                  </td>
                  <td className="py-3.5 px-4 max-w-xs">
                    <div className="font-semibold text-[#091426]">{row.description}</div>
                    <div className="text-[11px] text-slate-500">{row.subDescription}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-[#091426] font-semibold text-[11px] whitespace-nowrap">
                      {row.coaName}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[#091426] tabular-nums whitespace-nowrap">
                    {formatRupiah(row.amount)}
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() =>
                        setProofModal({
                          title: row.description,
                          file: row.proofFile || 'Nota.pdf',
                          bkk: row.bkkNo,
                          amount: row.amount,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[#2554B0] font-semibold hover:underline cursor-pointer"
                    >
                      <PdfIcon className="w-3.5 h-3.5 text-[#8C3B34]" />
                      <span>{row.proofFile || 'Nota.pdf'}</span>
                    </button>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setProofModal({
                            title: row.description,
                            file: row.proofFile || 'Nota.pdf',
                            bkk: row.bkkNo,
                            amount: row.amount,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded text-[11px] font-semibold text-[#091426] cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[14px]">receipt_long</span>
                        <span>Lihat Bukti Bayar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteOtherExpense(row.id)}
                        className="p-1.5 rounded hover:bg-red-50 text-[#ba1a1a] cursor-pointer"
                        title="Hapus"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#F7EAE8] text-[#2A1F1D] border-t-2 border-[#DEC1BC] text-xs font-bold">
                <td colSpan={5} className="py-3.5 px-4">
                  TOTAL AKHIR PENGELUARAN NON-RUTIN ({filtered.length} Transaksi)
                </td>
                <td className="py-3.5 px-4 text-right font-mono-num text-sm text-[#8C3B34]">
                  {formatRupiah(filtered.reduce((s, r) => s + r.amount, 0))}
                </td>
                <td colSpan={2} className="py-3.5 px-4 text-center text-[10px] text-[#0F766E]">
                  100% Terposting
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Modal Tambah Non-Rutin */}
      <ModalWrapper
        open={addModal}
        onClose={() => setAddModal(false)}
        title="Tambah Pengeluaran Non-Rutin"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-[#091426] mb-1">Tanggal Transaksi</label>
            <input
              type="date"
              required
              value={trxDate}
              onChange={(e) => setTrxDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#091426] mb-1">Diajukan Oleh</label>
              <input
                type="text"
                required
                value={reqBy}
                onChange={(e) => setReqBy(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#091426] mb-1">Jabatan / Divisi</label>
              <input
                type="text"
                required
                value={reqRole}
                onChange={(e) => setReqRole(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-[#091426] mb-1">Keterangan / Keperluan</label>
            <input
              type="text"
              required
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Contoh: Biaya Jamuan Klien Galeri Surabaya"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-bold text-[#091426] mb-1">Penerima / Vendor</label>
            <input
              type="text"
              required
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="Contoh: Restoran Taman Sari"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#091426] mb-1">Master Akun Beban</label>
              <select
                value={coaCode}
                onChange={(e) => setCoaCode(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              >
                {accounts
                  .filter((a) => a.category === 'Beban')
                  .map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} - {a.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#091426] mb-1">Sumber Kas</label>
              <select
                value={cashAccountId}
                onChange={(e) => setCashAccountId(e.target.value as 'vault' | 'bca' | 'mandiri')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              >
                {cashAccounts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.subtitle}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-[#091426] mb-1">Nominal (Rp)</label>
            <input
              type="number"
              min={1000}
              required
              value={amount || ''}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-num"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddModal(false)}
              className="px-4 py-2 bg-slate-100 rounded-lg font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 bg-[#2554B0] hover:bg-[#1E4491] text-white rounded-lg font-bold cursor-pointer transition-colors">
              Simpan &amp; Terbitkan BKK
            </button>
          </div>
        </form>
      </ModalWrapper>

      {/* Modal Bukti Bayar */}
      <ModalWrapper
        open={Boolean(proofModal)}
        onClose={() => setProofModal(null)}
        title="Pratinjau Bukti Pembayaran"
        maxWidth="max-w-md"
      >
        {proofModal && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono-num font-bold text-[#0051d5]">{proofModal.bkk}</div>
              <div className="font-bold text-sm text-[#091426]">{proofModal.title}</div>
              <div className="text-[#434750]">Berkas Lampiran: {proofModal.file}</div>
              <div className="font-mono-num text-lg font-extrabold text-[#091426] pt-2 border-t border-slate-200">
                {formatRupiah(proofModal.amount)}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#A64B44] hover:bg-[#8F3E38] text-white rounded-lg font-bold cursor-pointer transition-colors"
              >
                <PrintIcon className="w-3.5 h-3.5" />
                <span>Cetak Bukti (PDF)</span>
              </button>
            </div>
          </div>
        )}
      </ModalWrapper>
    </div>
  );
};
