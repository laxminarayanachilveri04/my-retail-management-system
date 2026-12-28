# ShopLedger Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Single-Owner Isolation**: Every document under `/users/{userId}` and its subcollections (`dailyRecords`, `expenses`, `events`) can only be read, listed, created, updated, or deleted when `request.auth != null`, `request.auth.uid == userId`, and `ownerId == request.auth.uid`.
2. **Email Verification**: All writes require `request.auth.token.email_verified == true`.
3. **One Record Per Date**: `/users/{userId}/dailyRecords/{dateKey}` requires `dateKey` to match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` and equal `request.resource.data.dateKey`.
4. **Integer Paise Arithmetic & Sum Integrity**: All monetary fields are non-negative integers in paise (`expense.amountPaise > 0`). On every `DailyRecord`, `sales.totalPaise == sales.cashPaise + sales.upiPaise + sales.creditPaise + sales.otherPaise`.
5. **Closed-Day Sales Guard**: If `isShopClosed == true`, `sales.totalPaise` must be `0`.
6. **Immutable Metadata & Server Timestamps**: `ownerId`, `dateKey` (on daily records), and `createdAt` cannot change on update. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
7. **Event Date Ordering**: `startDateKey <= endDateKey` lexicographically for `YYYY-MM-DD` strings.
8. **Strict Key Allowlists**: Shadow fields are rejected via `hasAll` + `hasOnly` on create and `diff(existing()).affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-Tenant Read**: User B attempts `get` on `/users/userA/dailyRecords/2026-12-28`.
2. **Unverified Email Write**: User A with `email_verified: false` attempts `create` on `/users/userA/expenses/exp1`.
3. **Shadow Field Injection**: User A adds `isAdmin: true` to `/users/userA` profile create payload.
4. **Identity Spoofing**: User A sets `ownerId: "userB"` when creating `/users/userA/events/evt1`.
5. **Mismatched Sales Total**: User A submits `sales: { totalPaise: 500000, cashPaise: 100000, upiPaise: 100000, creditPaise: 0, otherPaise: 0 }`.
6. **Negative Sales**: User A submits `cashPaise: -5000` in a `DailyRecord`.
7. **Closed Day With Sales**: User A submits `isShopClosed: true` with `totalPaise: 100000`.
8. **Client-Spoofed Timestamp**: User A submits `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. **ID Poisoning**: User A tries to create `/users/userA/dailyRecords/not-a-date` or a 1.5KB string ID.
10. **Negative / Zero Expense**: User A submits `amountPaise: 0` or `amountPaise: -100` on an `Expense`.
11. **Unbounded Event Array**: User A submits 11 items in `DailyRecord.eventIds` (limit is 10).
12. **Inverted Event Date Range**: User A creates a `ShopEvent` with `startDateKey: "2027-01-20"` and `endDateKey: "2027-01-10"`.
