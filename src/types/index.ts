import { Timestamp } from 'firebase/firestore';

export type DayType = 'normal' | 'festival' | 'seasonal' | 'special' | 'closed';

export type ExpenseCategory =
  | 'stock_purchase'
  | 'transportation'
  | 'electricity'
  | 'rent'
  | 'maintenance'
  | 'staff'
  | 'packaging'
  | 'miscellaneous';

export type ExpenseType = 'operating' | 'stock_purchase' | 'other';

export type PaymentMethod = 'cash' | 'upi' | 'bank' | 'credit' | 'other';

export type EventType = 'festival' | 'season' | 'seasonal' | 'special';

export type AppPage =
  | 'dashboard'
  | 'records'
  | 'expenses'
  | 'events'
  | 'analytics'
  | 'settings';

export interface UserProfile {
  ownerId: string;
  shopName: string;
  ownerName: string;
  timezone: 'Asia/Kolkata';
  currency: 'INR';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SalesBreakdown {
  totalPaise: number;
  cashPaise: number;
  upiPaise: number;
  creditPaise: number;
  otherPaise: number;
}

export interface DailyRecord {
  id: string; // Equals dateKey (YYYY-MM-DD)
  ownerId: string;
  dateKey: string;
  sales: SalesBreakdown;
  notes: string;
  dayType: DayType;
  eventIds: string[];
  isShopClosed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Expense {
  id: string;
  ownerId: string;
  dateKey: string;
  category: ExpenseCategory;
  description: string;
  amountPaise: number;
  expenseType: ExpenseType;
  paymentMethod: PaymentMethod;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ShopEvent {
  id: string;
  ownerId: string;
  name: string;
  type: EventType;
  startDateKey: string;
  endDateKey: string;
  description: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; defaultType: ExpenseType }[] = [
  { value: 'stock_purchase', label: 'Stock purchase', defaultType: 'stock_purchase' },
  { value: 'transportation', label: 'Transportation', defaultType: 'operating' },
  { value: 'electricity', label: 'Electricity', defaultType: 'operating' },
  { value: 'rent', label: 'Rent', defaultType: 'operating' },
  { value: 'maintenance', label: 'Maintenance', defaultType: 'operating' },
  { value: 'staff', label: 'Staff expenses', defaultType: 'operating' },
  { value: 'packaging', label: 'Packaging', defaultType: 'operating' },
  { value: 'miscellaneous', label: 'Miscellaneous', defaultType: 'other' },
];

export const EXPENSE_TYPES: { value: ExpenseType; label: string; hint: string }[] = [
  { value: 'operating', label: 'Operating expense', hint: 'Rent, electricity, transport, staff, upkeep' },
  { value: 'stock_purchase', label: 'Stock purchase', hint: 'Inventory bought for resale (tracked separately)' },
  { value: 'other', label: 'Other expenditure', hint: 'Non-routine or miscellaneous business spend' },
];

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'credit', label: 'On credit (unpaid)' },
  { value: 'other', label: 'Other' },
];

export const DAY_TYPES: { value: DayType; label: string }[] = [
  { value: 'normal', label: 'Normal day' },
  { value: 'festival', label: 'Festival' },
  { value: 'seasonal', label: 'Seasonal' },
  { value: 'special', label: 'Special occasion' },
  { value: 'closed', label: 'Shop closed' },
];

export const EVENT_TYPES: { value: EventType; label: string }[] = [
  { value: 'festival', label: 'Festival' },
  { value: 'season', label: 'Season' },
  { value: 'seasonal', label: 'Seasonal period' },
  { value: 'special', label: 'Special occasion' },
];
