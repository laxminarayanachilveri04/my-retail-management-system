import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../firebase/config';
import {
  ensureUserProfile,
  removeDailyRecord,
  removeExpense,
  removeShopEvent,
  restoreBackupBatch,
  saveDailyRecord,
  saveExpense,
  saveShopEvent,
  seedSampleShopData,
  subscribeDailyRecords,
  subscribeEvents,
  subscribeExpenses,
  updateUserProfile,
  type BackupPayload,
  type SaveDailyRecordInput,
  type SaveEventInput,
  type SaveExpenseInput,
} from '../services/ledgerService';
import type { DailyRecord, Expense, ShopEvent, UserProfile } from '../types';
import { ToastContainer, type ToastMessage } from '../components/Toast';
import { getTodayDateKey } from '../utils/format';

interface LedgerContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  records: DailyRecord[];
  expenses: Expense[];
  events: ShopEvent[];
  loadingData: boolean;
  dataError: string | null;

  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: { shopName: string; ownerName: string }) => Promise<void>;

  saveRecord: (input: SaveDailyRecordInput, isExisting: boolean) => Promise<void>;
  deleteRecord: (dateKey: string) => Promise<void>;

  saveExpenseItem: (input: SaveExpenseInput, expenseId?: string) => Promise<string>;
  deleteExpenseItem: (expenseId: string) => Promise<void>;

  saveEventItem: (input: SaveEventInput, eventId?: string) => Promise<string>;
  deleteEventItem: (eventId: string) => Promise<void>;

  seedSampleData: () => Promise<void>;
  importBackup: (payload: BackupPayload) => Promise<number>;

  notify: (type: 'success' | 'error', text: string) => void;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

function extractFriendlyError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed?.error) {
      if (parsed.error.includes('Quota exceeded')) {
        return 'Daily database quota exceeded. Please try again after midnight Pacific.';
      }
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied. Please verify you are signed in with a verified Google account.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return err.message || fallback;
}

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [events, setEvents] = useState<ShopEvent[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSeq = useRef(0);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setRecords([]);
        setExpenses([]);
        setEvents([]);
        setDataError(null);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;
    let active = true;
    setLoadingData(true);
    setDataError(null);

    let recLoaded = false;
    let expLoaded = false;
    let evtLoaded = false;
    const checkDone = () => {
      if (active && recLoaded && expLoaded && evtLoaded) {
        setLoadingData(false);
      }
    };

    ensureUserProfile(uid, user?.displayName ?? null)
      .then((p) => {
        if (active) setProfile(p);
      })
      .catch((err) => {
        if (active) setDataError(extractFriendlyError(err, 'Could not load shop profile.'));
      });

    const handleSubError = (err: Error) => {
      if (active) {
        setDataError(extractFriendlyError(err, 'Unable to sync shop records.'));
        setLoadingData(false);
      }
    };

    const unsubRec = subscribeDailyRecords(
      uid,
      (items) => {
        if (!active) return;
        setRecords(items);
        recLoaded = true;
        checkDone();
      },
      handleSubError
    );

    const unsubExp = subscribeExpenses(
      uid,
      (items) => {
        if (!active) return;
        setExpenses(items);
        expLoaded = true;
        checkDone();
      },
      handleSubError
    );

    const unsubEvt = subscribeEvents(
      uid,
      (items) => {
        if (!active) return;
        setEvents(items);
        evtLoaded = true;
        checkDone();
      },
      handleSubError
    );

    return () => {
      active = false;
      unsubRec();
      unsubExp();
      unsubEvt();
    };
  }, [authReady, uid, user?.displayName]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') return;
      notify('error', extractFriendlyError(err, 'Sign-in failed. Please try again.'));
    }
  }, [notify]);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
      notify('success', 'Signed out safely.');
    } catch (err) {
      notify('error', extractFriendlyError(err, 'Could not sign out.'));
    }
  }, [notify]);

  const handleUpdateProfile = useCallback(
    async (updates: { shopName: string; ownerName: string }) => {
      if (!uid) return;
      try {
        await updateUserProfile(uid, updates);
        setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
        notify('success', 'Shop details updated.');
      } catch (err) {
        const msg = extractFriendlyError(err, 'Could not update shop details.');
        notify('error', msg);
        throw new Error(msg);
      }
    },
    [uid, notify]
  );

  const handleSaveRecord = useCallback(
    async (input: SaveDailyRecordInput, isExisting: boolean) => {
      if (!uid) throw new Error('Not signed in.');
      try {
        await saveDailyRecord(uid, input, isExisting);
        notify('success', isExisting ? 'Daily record updated.' : 'Daily record saved.');
      } catch (err) {
        const msg = extractFriendlyError(err, 'Could not save daily record.');
        notify('error', msg);
        throw new Error(msg);
      }
    },
    [uid, notify]
  );

  const handleDeleteRecord = useCallback(
    async (dateKey: string) => {
      if (!uid) return;
      try {
        await removeDailyRecord(uid, dateKey);
        notify('success', 'Daily record deleted.');
      } catch (err) {
        notify('error', extractFriendlyError(err, 'Could not delete daily record.'));
      }
    },
    [uid, notify]
  );

  const handleSaveExpense = useCallback(
    async (input: SaveExpenseInput, expenseId?: string) => {
      if (!uid) throw new Error('Not signed in.');
      try {
        const id = await saveExpense(uid, input, expenseId);
        notify('success', expenseId ? 'Expense updated.' : 'Expense added.');
        return id;
      } catch (err) {
        const msg = extractFriendlyError(err, 'Could not save expense.');
        notify('error', msg);
        throw new Error(msg);
      }
    },
    [uid, notify]
  );

  const handleDeleteExpense = useCallback(
    async (expenseId: string) => {
      if (!uid) return;
      try {
        await removeExpense(uid, expenseId);
        notify('success', 'Expense deleted.');
      } catch (err) {
        notify('error', extractFriendlyError(err, 'Could not delete expense.'));
      }
    },
    [uid, notify]
  );

  const handleSaveEvent = useCallback(
    async (input: SaveEventInput, eventId?: string) => {
      if (!uid) throw new Error('Not signed in.');
      try {
        const id = await saveShopEvent(uid, input, eventId);
        notify('success', eventId ? 'Event updated.' : 'Event created.');
        return id;
      } catch (err) {
        const msg = extractFriendlyError(err, 'Could not save event.');
        notify('error', msg);
        throw new Error(msg);
      }
    },
    [uid, notify]
  );

  const handleDeleteEvent = useCallback(
    async (eventId: string) => {
      if (!uid) return;
      try {
        await removeShopEvent(uid, eventId);
        notify('success', 'Event deleted.');
      } catch (err) {
        notify('error', extractFriendlyError(err, 'Could not delete event.'));
      }
    },
    [uid, notify]
  );

  const handleSeedSampleData = useCallback(async () => {
    if (!uid) return;
    try {
      await seedSampleShopData(uid, getTodayDateKey());
      notify('success', 'Loaded sample records (5 days, 3 expenses, 2 events).');
    } catch (err) {
      notify('error', extractFriendlyError(err, 'Could not load sample data.'));
    }
  }, [uid, notify]);

  const handleImportBackup = useCallback(
    async (payload: BackupPayload) => {
      if (!uid) throw new Error('Not signed in.');
      try {
        const count = await restoreBackupBatch(uid, payload);
        notify('success', `Restored ${count} record${count === 1 ? '' : 's'} from backup.`);
        return count;
      } catch (err) {
        const msg = extractFriendlyError(err, 'Could not restore backup file.');
        notify('error', msg);
        throw new Error(msg);
      }
    },
    [uid, notify]
  );

  return (
    <LedgerContext.Provider
      value={{
        user,
        authReady,
        profile,
        records,
        expenses,
        events,
        loadingData,
        dataError,
        signInWithGoogle,
        logout,
        updateProfile: handleUpdateProfile,
        saveRecord: handleSaveRecord,
        deleteRecord: handleDeleteRecord,
        saveExpenseItem: handleSaveExpense,
        deleteExpenseItem: handleDeleteExpense,
        saveEventItem: handleSaveEvent,
        deleteEventItem: handleDeleteEvent,
        seedSampleData: handleSeedSampleData,
        importBackup: handleImportBackup,
        notify,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </LedgerContext.Provider>
  );
}

export function useLedger() {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error('useLedger must be used inside LedgerProvider');
  return ctx;
}
