import { useState } from 'react';
import { BookOpen, AlertTriangle } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LedgerProvider, useLedger } from './context/LedgerContext';
import { Layout } from './components/Layout';
import { DailyRecordModal } from './components/DailyRecordModal';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { DailyRecords } from './pages/DailyRecords';
import { Expenses } from './pages/Expenses';
import { Events } from './pages/Events';
import { Analytics } from './pages/Analytics';
import { Settings } from './pages/Settings';
import type { AppPage } from './types';

function ShopLedgerApp() {
  const { authReady, user, dataError } = useLedger();
  const [activePage, setActivePage] = useState<AppPage>('dashboard');
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [modalDateKey, setModalDateKey] = useState<string | undefined>(undefined);

  const openRecordModal = (dateKey?: string) => {
    setModalDateKey(dateKey);
    setRecordModalOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center gap-3 text-muted">
        <BookOpen className="w-7 h-7 text-brand" />
        <p className="text-sm font-medium">Opening ShopLedger...</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      onQuickAddRecord={() => openRecordModal(undefined)}
    >
      {dataError && (
        <div className="mb-6 flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{dataError}</p>
        </div>
      )}

      {activePage === 'dashboard' && (
        <Dashboard onNavigate={setActivePage} onOpenRecordModal={openRecordModal} />
      )}
      {activePage === 'records' && (
        <DailyRecords onOpenRecordModal={openRecordModal} />
      )}
      {activePage === 'expenses' && <Expenses />}
      {activePage === 'events' && <Events />}
      {activePage === 'analytics' && <Analytics />}
      {activePage === 'settings' && <Settings />}

      <DailyRecordModal
        open={recordModalOpen}
        initialDateKey={modalDateKey}
        onClose={() => {
          setRecordModalOpen(false);
          setModalDateKey(undefined);
        }}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LedgerProvider>
        <ShopLedgerApp />
      </LedgerProvider>
    </ErrorBoundary>
  );
}
