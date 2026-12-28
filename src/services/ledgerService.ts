import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type {
  DailyRecord,
  DayType,
  EventType,
  Expense,
  ExpenseCategory,
  ExpenseType,
  PaymentMethod,
  SalesBreakdown,
  ShopEvent,
  UserProfile,
} from '../types';

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function assertDateKey(val: string): string {
  if (!DATE_KEY_REGEX.test(val)) {
    throw new Error('Please choose a valid business date (YYYY-MM-DD).');
  }
  return val;
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export async function ensureUserProfile(
  uid: string,
  displayName: string | null
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const cleanOwner = clampString(displayName || 'Shop Owner', 120) || 'Shop Owner';
    const profile = {
      ownerId: uid,
      shopName: 'My Retail Shop',
      ownerName: cleanOwner,
      timezone: 'Asia/Kolkata' as const,
      currency: 'INR' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return {
      ownerId: uid,
      shopName: profile.shopName,
      ownerName: profile.ownerName,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { shopName: string; ownerName: string }
): Promise<void> {
  const path = `users/${uid}`;
  const shopName = clampString(updates.shopName, 120);
  const ownerName = clampString(updates.ownerName, 120);
  if (!shopName || !ownerName) {
    throw new Error('Shop name and owner name cannot be empty.');
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      shopName,
      ownerName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeDailyRecords(
  uid: string,
  onData: (records: DailyRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/dailyRecords`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const items: DailyRecord[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<DailyRecord, 'id'>) }))
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeExpenses(
  uid: string,
  onData: (expenses: Expense[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/expenses`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(1000));
  return onSnapshot(
    q,
    (snap) => {
      const items: Expense[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) }))
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeEvents(
  uid: string,
  onData: (events: ShopEvent[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/events`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items: ShopEvent[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ShopEvent, 'id'>) }))
        .sort((a, b) => b.startDateKey.localeCompare(a.startDateKey));
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export interface SaveDailyRecordInput {
  dateKey: string;
  sales: SalesBreakdown;
  notes: string;
  dayType: DayType;
  eventIds: string[];
  isShopClosed: boolean;
}

export async function saveDailyRecord(
  uid: string,
  input: SaveDailyRecordInput,
  isExisting: boolean
): Promise<void> {
  const dateKey = assertDateKey(input.dateKey);
  const path = `users/${uid}/dailyRecords/${dateKey}`;

  const cashPaise = Math.max(0, Math.round(input.sales.cashPaise));
  const upiPaise = Math.max(0, Math.round(input.sales.upiPaise));
  const creditPaise = Math.max(0, Math.round(input.sales.creditPaise));
  const otherPaise = Math.max(0, Math.round(input.sales.otherPaise));
  const computedTotal = cashPaise + upiPaise + creditPaise + otherPaise;

  if (input.isShopClosed && computedTotal !== 0) {
    throw new Error('A closed shop day cannot include sales amounts.');
  }
  if (Math.round(input.sales.totalPaise) !== computedTotal) {
    throw new Error('Payment breakdown (Cash + UPI + Credit + Other) must equal Total Sales.');
  }

  const eventIds = Array.from(new Set(input.eventIds.filter((id) => /^[a-zA-Z0-9_-]+$/.test(id)))).slice(0, 10);
  const normalizedDayType: DayType = input.isShopClosed ? 'closed' : input.dayType === 'closed' ? 'normal' : input.dayType;
  const salesPayload: SalesBreakdown = {
    totalPaise: computedTotal,
    cashPaise,
    upiPaise,
    creditPaise,
    otherPaise,
  };
  const notes = clampString(input.notes, 1000);

  try {
    const ref = doc(db, 'users', uid, 'dailyRecords', dateKey);
    if (isExisting) {
      await updateDoc(ref, {
        sales: salesPayload,
        notes,
        dayType: normalizedDayType,
        eventIds,
        isShopClosed: input.isShopClosed,
        updatedAt: serverTimestamp(),
      });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          sales: salesPayload,
          notes,
          dayType: normalizedDayType,
          eventIds,
          isShopClosed: input.isShopClosed,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          dateKey,
          sales: salesPayload,
          notes,
          dayType: normalizedDayType,
          eventIds,
          isShopClosed: input.isShopClosed,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeDailyRecord(uid: string, dateKey: string): Promise<void> {
  assertDateKey(dateKey);
  const path = `users/${uid}/dailyRecords/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'dailyRecords', dateKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SaveExpenseInput {
  dateKey: string;
  category: ExpenseCategory;
  description: string;
  amountPaise: number;
  expenseType: ExpenseType;
  paymentMethod: PaymentMethod;
}

export async function saveExpense(
  uid: string,
  input: SaveExpenseInput,
  expenseId?: string
): Promise<string> {
  const dateKey = assertDateKey(input.dateKey);
  const amountPaise = Math.round(input.amountPaise);
  if (!Number.isInteger(amountPaise) || amountPaise <= 0 || amountPaise > 1000000000) {
    throw new Error('Expense amount must be greater than ₹0.');
  }
  const description = clampString(input.description, 300);

  try {
    if (expenseId) {
      const path = `users/${uid}/expenses/${expenseId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'expenses', expenseId), {
          dateKey,
          category: input.category,
          description,
          amountPaise,
          expenseType: input.expenseType,
          paymentMethod: input.paymentMethod,
          updatedAt: serverTimestamp(),
        });
        return expenseId;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const newRef = doc(collection(db, 'users', uid, 'expenses'));
      const path = `users/${uid}/expenses/${newRef.id}`;
      try {
        await setDoc(newRef, {
          ownerId: uid,
          dateKey,
          category: input.category,
          description,
          amountPaise,
          expenseType: input.expenseType,
          paymentMethod: input.paymentMethod,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return newRef.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('{')) throw error;
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/expenses`);
  }
}

export async function removeExpense(uid: string, expenseId: string): Promise<void> {
  const path = `users/${uid}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SaveEventInput {
  name: string;
  type: EventType;
  startDateKey: string;
  endDateKey: string;
  description: string;
  notes: string;
}

export async function saveShopEvent(
  uid: string,
  input: SaveEventInput,
  eventId?: string
): Promise<string> {
  const name = clampString(input.name, 120);
  if (!name) {
    throw new Error('Event name is required.');
  }
  const startDateKey = assertDateKey(input.startDateKey);
  const endDateKey = assertDateKey(input.endDateKey);
  if (startDateKey > endDateKey) {
    throw new Error('End date must be on or after the start date.');
  }
  const description = clampString(input.description, 500);
  const notes = clampString(input.notes, 500);

  if (eventId) {
    const path = `users/${uid}/events/${eventId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'events', eventId), {
        name,
        type: input.type,
        startDateKey,
        endDateKey,
        description,
        notes,
        updatedAt: serverTimestamp(),
      });
      return eventId;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const newRef = doc(collection(db, 'users', uid, 'events'));
    const path = `users/${uid}/events/${newRef.id}`;
    try {
      await setDoc(newRef, {
        ownerId: uid,
        name,
        type: input.type,
        startDateKey,
        endDateKey,
        description,
        notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return newRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function removeShopEvent(uid: string, eventId: string): Promise<void> {
  const path = `users/${uid}/events/${eventId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Explicit user action: seeds up to 10 sample documents (2 events, 5 daily records, 3 expenses), skipping any that already exist. */
export async function seedSampleShopData(uid: string, todayDateKey: string): Promise<void> {
  const shiftDate = (daysAgo: number): string => {
    const [y, m, d] = todayDateKey.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d - daysAgo));
    return dt.toISOString().slice(0, 10);
  };

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    let opsCount = 0;

    const ev1Id = 'sample_winter_season_2026';
    const ev2Id = 'sample_sankranti_2027';

    const ev1Ref = doc(db, 'users', uid, 'events', ev1Id);
    if (!(await getDoc(ev1Ref)).exists()) {
      batch.set(ev1Ref, {
        ownerId: uid,
        name: 'Year-End Rush 2026',
        type: 'special',
        startDateKey: shiftDate(3),
        endDateKey: todayDateKey,
        description: 'Higher evening footfall and household bulk purchases.',
        notes: 'Keep extra change in cash drawer.',
        createdAt: now,
        updatedAt: now,
      });
      opsCount++;
    }

    const ev2Ref = doc(db, 'users', uid, 'events', ev2Id);
    if (!(await getDoc(ev2Ref)).exists()) {
      batch.set(ev2Ref, {
        ownerId: uid,
        name: 'Sankranti 2027',
        type: 'festival',
        startDateKey: '2027-01-10',
        endDateKey: '2027-01-17',
        description: 'Upcoming festival week — plan oil, jaggery, and dry fruit stock.',
        notes: 'Confirm supplier delivery by Jan 8.',
        createdAt: now,
        updatedAt: now,
      });
      opsCount++;
    }

    const sampleRecords: {
      daysAgo: number;
      cash: number;
      upi: number;
      credit: number;
      other: number;
      dayType: DayType;
      closed: boolean;
      eventIds: string[];
      notes: string;
    }[] = [
      {
        daysAgo: 5,
        cash: 480000,
        upi: 245000,
        credit: 75000,
        other: 0,
        dayType: 'normal',
        closed: false,
        eventIds: [],
        notes: 'Regular weekday sales. Steady morning rush.',
      },
      {
        daysAgo: 4,
        cash: 0,
        upi: 0,
        credit: 0,
        other: 0,
        dayType: 'closed',
        closed: true,
        eventIds: [],
        notes: 'Weekly shop maintenance and family function.',
      },
      {
        daysAgo: 3,
        cash: 620000,
        upi: 380000,
        credit: 120000,
        other: 0,
        dayType: 'special',
        closed: false,
        eventIds: [ev1Id],
        notes: 'Strong bulk orders started ahead of year-end.',
      },
      {
        daysAgo: 1,
        cash: 710000,
        upi: 425000,
        credit: 90000,
        other: 25000,
        dayType: 'special',
        closed: false,
        eventIds: [ev1Id],
        notes: 'Busy evening counter. Restocked cooking oil and rice.',
      },
      {
        daysAgo: 0,
        cash: 540000,
        upi: 310000,
        credit: 60000,
        other: 0,
        dayType: 'special',
        closed: false,
        eventIds: [ev1Id],
        notes: 'Good daily sales with steady UPI payments.',
      },
    ];

    for (const r of sampleRecords) {
      const dateKey = shiftDate(r.daysAgo);
      const recRef = doc(db, 'users', uid, 'dailyRecords', dateKey);
      if ((await getDoc(recRef)).exists()) continue;
      const total = r.cash + r.upi + r.credit + r.other;
      batch.set(recRef, {
        ownerId: uid,
        dateKey,
        sales: {
          totalPaise: total,
          cashPaise: r.cash,
          upiPaise: r.upi,
          creditPaise: r.credit,
          otherPaise: r.other,
        },
        notes: r.notes,
        dayType: r.dayType,
        eventIds: r.eventIds,
        isShopClosed: r.closed,
        createdAt: now,
        updatedAt: now,
      });
      opsCount++;
    }

    const sampleExpenses: {
      id: string;
      daysAgo: number;
      category: ExpenseCategory;
      expenseType: ExpenseType;
      paymentMethod: PaymentMethod;
      amountPaise: number;
      description: string;
    }[] = [
      {
        id: 'sample_exp_stock_1',
        daysAgo: 1,
        category: 'stock_purchase',
        expenseType: 'stock_purchase',
        paymentMethod: 'upi',
        amountPaise: 1250000,
        description: 'Wholesale groceries and cooking oil restock',
      },
      {
        id: 'sample_exp_transport_1',
        daysAgo: 1,
        category: 'transportation',
        expenseType: 'operating',
        paymentMethod: 'cash',
        amountPaise: 35000,
        description: 'Auto delivery charges from wholesale market',
      },
      {
        id: 'sample_exp_electric_1',
        daysAgo: 3,
        category: 'electricity',
        expenseType: 'operating',
        paymentMethod: 'upi',
        amountPaise: 145000,
        description: 'Monthly shop electricity bill',
      },
    ];

    for (const ex of sampleExpenses) {
      const expRef = doc(db, 'users', uid, 'expenses', ex.id);
      if ((await getDoc(expRef)).exists()) continue;
      batch.set(expRef, {
        ownerId: uid,
        dateKey: shiftDate(ex.daysAgo),
        category: ex.category,
        description: ex.description,
        amountPaise: ex.amountPaise,
        expenseType: ex.expenseType,
        paymentMethod: ex.paymentMethod,
        createdAt: now,
        updatedAt: now,
      });
      opsCount++;
    }

    if (opsCount > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  shopName?: string;
  ownerName?: string;
  events: Array<{
    id?: string;
    name: string;
    type: EventType;
    startDateKey: string;
    endDateKey: string;
    description: string;
    notes: string;
  }>;
  dailyRecords: Array<{
    dateKey: string;
    sales: SalesBreakdown;
    notes: string;
    dayType: DayType;
    eventIds: string[];
    isShopClosed: boolean;
  }>;
  expenses: Array<{
    id?: string;
    dateKey: string;
    category: ExpenseCategory;
    description: string;
    amountPaise: number;
    expenseType: ExpenseType;
    paymentMethod: PaymentMethod;
  }>;
}

export async function restoreBackupBatch(uid: string, payload: BackupPayload): Promise<number> {
  const now = serverTimestamp();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  try {
    for (const ev of payload.events || []) {
      if (!ev.name || !DATE_KEY_REGEX.test(ev.startDateKey) || !DATE_KEY_REGEX.test(ev.endDateKey)) {
        continue;
      }
      const safeId =
        ev.id && /^[a-zA-Z0-9_-]{1,128}$/.test(ev.id)
          ? ev.id
          : doc(collection(db, 'users', uid, 'events')).id;
      const evRef = doc(db, 'users', uid, 'events', safeId);
      const exists = ev.id ? (await getDoc(evRef)).exists() : false;
      const fields = {
        name: clampString(ev.name, 120),
        type: ev.type,
        startDateKey: ev.startDateKey,
        endDateKey: ev.endDateKey >= ev.startDateKey ? ev.endDateKey : ev.startDateKey,
        description: clampString(ev.description || '', 500),
        notes: clampString(ev.notes || '', 500),
        updatedAt: now,
      };
      if (exists) {
        ops.push((b) => b.update(evRef, fields));
      } else {
        ops.push((b) => b.set(evRef, { ownerId: uid, ...fields, createdAt: now }));
      }
    }

    for (const r of payload.dailyRecords || []) {
      if (!DATE_KEY_REGEX.test(r.dateKey)) continue;
      const cashPaise = Math.max(0, Math.round(r.sales.cashPaise || 0));
      const upiPaise = Math.max(0, Math.round(r.sales.upiPaise || 0));
      const creditPaise = Math.max(0, Math.round(r.sales.creditPaise || 0));
      const otherPaise = Math.max(0, Math.round(r.sales.otherPaise || 0));
      const closed = Boolean(r.isShopClosed);
      const totalPaise = closed ? 0 : cashPaise + upiPaise + creditPaise + otherPaise;
      const recRef = doc(db, 'users', uid, 'dailyRecords', r.dateKey);
      const exists = (await getDoc(recRef)).exists();
      const fields = {
        sales: {
          totalPaise,
          cashPaise: closed ? 0 : cashPaise,
          upiPaise: closed ? 0 : upiPaise,
          creditPaise: closed ? 0 : creditPaise,
          otherPaise: closed ? 0 : otherPaise,
        },
        notes: clampString(r.notes || '', 1000),
        dayType: closed ? 'closed' : r.dayType === 'closed' ? 'normal' : r.dayType,
        eventIds: (r.eventIds || []).filter((id) => /^[a-zA-Z0-9_-]+$/.test(id)).slice(0, 10),
        isShopClosed: closed,
        updatedAt: now,
      };
      if (exists) {
        ops.push((b) => b.update(recRef, fields));
      } else {
        ops.push((b) => b.set(recRef, { ownerId: uid, dateKey: r.dateKey, ...fields, createdAt: now }));
      }
    }

    for (const ex of payload.expenses || []) {
      if (!DATE_KEY_REGEX.test(ex.dateKey) || !ex.amountPaise || ex.amountPaise <= 0) continue;
      const safeId =
        ex.id && /^[a-zA-Z0-9_-]{1,128}$/.test(ex.id)
          ? ex.id
          : doc(collection(db, 'users', uid, 'expenses')).id;
      const expRef = doc(db, 'users', uid, 'expenses', safeId);
      const exists = ex.id ? (await getDoc(expRef)).exists() : false;
      const fields = {
        dateKey: ex.dateKey,
        category: ex.category,
        description: clampString(ex.description || '', 300),
        amountPaise: Math.round(ex.amountPaise),
        expenseType: ex.expenseType,
        paymentMethod: ex.paymentMethod,
        updatedAt: now,
      };
      if (exists) {
        ops.push((b) => b.update(expRef, fields));
      } else {
        ops.push((b) => b.set(expRef, { ownerId: uid, ...fields, createdAt: now }));
      }
    }

    let written = 0;
    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((fn) => fn(batch));
      await batch.commit();
      written += chunk.length;
    }
    return written;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}
