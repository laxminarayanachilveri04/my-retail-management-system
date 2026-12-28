import { useEffect, useRef, useState } from 'react';
import { Download, Upload, LogOut, Database, Save } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { BackupPayload } from '../services/ledgerService';
import {
  csvEscape,
  downloadFile,
  getTodayDateKey,
  SHOP_TIMEZONE,
} from '../utils/format';

export function Settings() {
  const {
    user,
    profile,
    records,
    expenses,
    events,
    updateProfile,
    seedSampleData,
    importBackup,
    logout,
    notify,
  } = useLedger();

  const [shopName, setShopName] = useState(profile?.shopName || 'My Retail Shop');
  const [ownerName, setOwnerName] = useState(profile?.ownerName || user?.displayName || 'Shop Owner');
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmSample, setConfirmSample] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [restoring, setRestoring] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) {
      setShopName(profile.shopName);
      setOwnerName(profile.ownerName);
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim() || !ownerName.trim()) {
      notify('error', 'Shop name and owner name are required.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({ shopName: shopName.trim(), ownerName: ownerName.trim() });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDownloadJsonBackup = () => {
    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      shopName: profile?.shopName,
      ownerName: profile?.ownerName,
      events: events.map((ev) => ({
        id: ev.id,
        name: ev.name,
        type: ev.type,
        startDateKey: ev.startDateKey,
        endDateKey: ev.endDateKey,
        description: ev.description,
        notes: ev.notes,
      })),
      dailyRecords: records.map((r) => ({
        dateKey: r.dateKey,
        sales: r.sales,
        notes: r.notes,
        dayType: r.dayType,
        eventIds: r.eventIds,
        isShopClosed: r.isShopClosed,
      })),
      expenses: expenses.map((ex) => ({
        id: ex.id,
        dateKey: ex.dateKey,
        category: ex.category,
        description: ex.description,
        amountPaise: ex.amountPaise,
        expenseType: ex.expenseType,
        paymentMethod: ex.paymentMethod,
      })),
    };
    downloadFile(
      `shopledger-backup-${getTodayDateKey()}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    notify('success', 'Full JSON backup downloaded.');
  };

  const handleExportRecordsCsv = () => {
    const header = ['Date', 'Day Type', 'Closed', 'Total Sales (INR)', 'Cash', 'UPI', 'Credit', 'Other', 'Notes'];
    const rows = records.map((r) => [
      r.dateKey,
      r.dayType,
      r.isShopClosed,
      (r.sales.totalPaise / 100).toFixed(2),
      (r.sales.cashPaise / 100).toFixed(2),
      (r.sales.upiPaise / 100).toFixed(2),
      (r.sales.creditPaise / 100).toFixed(2),
      (r.sales.otherPaise / 100).toFixed(2),
      r.notes,
    ]);
    downloadFile(
      `shopledger-daily-records-${getTodayDateKey()}.csv`,
      [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n'),
      'text/csv;charset=utf-8;'
    );
  };

  const handleExportExpensesCsv = () => {
    const header = ['Date', 'Category', 'Expense Type', 'Payment Method', 'Amount (INR)', 'Description'];
    const rows = expenses.map((ex) => [
      ex.dateKey,
      ex.category,
      ex.expenseType,
      ex.paymentMethod,
      (ex.amountPaise / 100).toFixed(2),
      ex.description,
    ]);
    downloadFile(
      `shopledger-expenses-${getTodayDateKey()}.csv`,
      [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n'),
      'text/csv;charset=utf-8;'
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (
        !parsed ||
        !Array.isArray(parsed.dailyRecords) ||
        !Array.isArray(parsed.expenses) ||
        !Array.isArray(parsed.events)
      ) {
        notify('error', 'Invalid backup file format. Choose a ShopLedger JSON backup.');
        return;
      }
      setPendingBackup(parsed);
    } catch {
      notify('error', 'Could not read backup file. Make sure it is valid JSON.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    setRestoring(true);
    try {
      await importBackup(pendingBackup);
      setPendingBackup(null);
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmSample = async () => {
    setSeeding(true);
    try {
      await seedSampleData();
      setConfirmSample(false);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Shop profile */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6">
        <h2 className="text-base font-bold text-ink mb-1">Shop Profile</h2>
        <p className="text-xs text-subtle mb-5">
          Timezone: {SHOP_TIMEZONE} · Currency: INR (₹) · Signed in as {user?.email || 'Owner'}
        </p>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="shop-name" className="block text-sm font-semibold text-ink mb-1">
                Shop name
              </label>
              <input
                id="shop-name"
                type="text"
                maxLength={120}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </div>
            <div>
              <label htmlFor="owner-name" className="block text-sm font-semibold text-ink mb-1">
                Owner name
              </label>
              <input
                id="owner-name"
                type="text"
                maxLength={120}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingProfile ? 'Saving...' : 'Save Shop Details'}
          </button>
        </form>
      </section>

      {/* Export & Backup */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-ink">Export &amp; Data Backup</h2>
          <p className="text-xs text-subtle mt-1 tabular-nums">
            Currently stored: {records.length} daily records · {expenses.length} expenses · {events.length} events
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-ink text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Full JSON Backup
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-line bg-surface text-ink text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Restore from JSON Backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportRecordsCsv}
            disabled={records.length === 0}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-line bg-surface text-ink text-sm font-medium hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4 text-subtle" />
            Daily Records CSV
          </button>

          <button
            type="button"
            onClick={handleExportExpensesCsv}
            disabled={expenses.length === 0}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-line bg-surface text-ink text-sm font-medium hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4 text-subtle" />
            Expenses CSV
          </button>
        </div>
      </section>

      {/* Sample data & sign out */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-ink">Sample Shop Records</h2>
          <p className="text-xs text-subtle mt-1">
            Adds 5 recent daily records, 3 sample expenses, and 2 events for quick exploration.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmSample(true)}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-line bg-surface text-sm font-semibold text-ink hover:bg-slate-50 whitespace-nowrap cursor-pointer"
        >
          <Database className="w-4 h-4 text-subtle" />
          Load Sample Data
        </button>
      </section>

      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-ink">Account Session</h2>
          <p className="text-xs text-subtle mt-0.5">
            Sign out safely on shared laptops or phones.
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50 transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </section>

      <ConfirmDialog
        open={confirmSample}
        title="Load sample records?"
        message="This will add 5 daily records, 3 expenses, and 2 events to your shop ledger. Existing records on other dates will not be changed."
        confirmLabel="Load sample data"
        danger={false}
        loading={seeding}
        onConfirm={handleConfirmSample}
        onCancel={() => setConfirmSample(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingBackup)}
        title="Restore backup file?"
        message={
          pendingBackup
            ? `This will import ${pendingBackup.dailyRecords.length} daily records, ${pendingBackup.expenses.length} expenses, and ${pendingBackup.events.length} events. Matching dates/IDs will be overwritten.`
            : ''
        }
        confirmLabel="Restore backup"
        danger={false}
        loading={restoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingBackup(null)}
      />
    </div>
  );
}
