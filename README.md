# ShopLedger

**ShopLedger** is a responsive single-shop management, daily financial ledger, and business analytics web application designed for small retail businesses. It replaces manual notebooks with structured daily data entry, accurate ₹ calculations, festival and seasonal event tracking, and clear historical reports across mobile and desktop.

## Features

- **Owner Authentication**: Secure single-owner sign-in with Google Sign-In via Firebase Authentication. All records are strictly scoped to the signed-in owner.
- **Dashboard**: Today's snapshot (sales, operating expenses, stock purchases, estimated operating surplus), monthly summary, unrecorded/missing-day alerts, interactive 14-day and 30-day sales vs operating expenditure chart, recent daily records, and upcoming festivals/seasons.
- **Daily Records**:
  - One unique record per business date (`YYYY-MM-DD`, interpreted in `Asia/Kolkata`) to prevent duplicate entries.
  - Full payment breakdown (Cash, UPI, Credit, Other) with live total matching validation.
  - Explicit **Shop closed** status so holidays are not confused with missing days or zero-sales days.
  - Inline linked expenses for the same date, day type selection, festival/season linking (with quick inline event creation), and daily notes.
  - Month filter, search by date/note/event, open/closed/missing-day filters, edit history, and confirmation dialogs before deletion.
- **Expense Management**:
  - Multiple entries per date across 8 categories: Stock purchase, Transportation, Electricity, Rent, Maintenance, Staff expenses, Packaging, and Miscellaneous.
  - Clear distinction between **Operating expenses**, **Stock purchases**, and **Other expenditure**.
  - Tracks payment method (`Cash`, `UPI`, `Bank transfer`, `On credit (unpaid)`, `Other`).
- **Festivals & Seasons**:
  - Create and manage festivals, seasonal periods, and special occasions with start/end dates and notes.
  - Automatically computes total sales, open/closed days, average daily sales, average daily operating expenses, and estimated average daily surplus.
  - Compares event-period performance against normal non-event open days and equivalent events from the previous year (YoY).
- **Analytics & Reports**:
  - Filters for Daily, Weekly, Monthly, Yearly, Custom date range, and Event-wise reporting.
  - Tracks Total Sales, Operating Expenses, Stock Purchases, Estimated Operating Surplus (`Sales − Operating expenses`), Expense Ratio, Cash Movement (Cash + UPI + Other received minus non-credit expenses paid), Credit Sales recorded, Highest/Lowest sales days, and day coverage.
  - Interactive Recharts visualizations, payment method split, expenditure category breakdown, event impact table, and CSV export.
- **Settings & Backup**:
  - Manage shop name and owner display name.
  - Export complete JSON backups or individual CSV files for daily records and expenses.
  - Restore JSON backups safely without overwriting immutable metadata.
  - Optional one-click sample data loader (5 daily records, 3 expenses, 2 events).

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4
- **Charts & Utilities**: Recharts, date-fns, Lucide React
- **Backend & Database**: Firebase Authentication (Google Sign-In) & Cloud Firestore
- **Security**: Hardened `firestore.rules` with ESLint validation via `@firebase/eslint-plugin-security-rules`

## Financial Calculation Notes

To avoid misleading profit figures in version 1 (before inventory and Cost of Goods Sold are tracked):

- **Total Sales** = `Cash + UPI + Credit + Other`
- **Estimated Operating Surplus** = `Total Sales − Operating Expenses`
- **Stock Purchases** are tracked separately because unsold inventory remains a business asset.
- **Cash Movement** = `(Cash + UPI + Other Sales) − Non-Credit Paid Expenses`
- **Expense Ratio** = `(Operating Expenses / Total Sales) × 100`

All monetary values are stored and calculated in **integer paise** to prevent floating-point rounding drift and formatted using Indian numbering (`en-IN`, `₹`).

## Project Structure

```text
├── firebase-blueprint.json   # Data schema blueprint (IR)
├── firestore.rules           # Production Firestore security rules
├── security_spec.md          # Security invariants & test scenarios
├── eslint.config.js          # ESLint config for Firestore security rules
├── index.html                # Entry HTML and font configuration
├── src/
│   ├── components/           # Layout, modals, confirm dialog, toast, error boundary
│   ├── context/              # LedgerContext (Auth state, live listeners, CRUD)
│   ├── firebase/             # Firebase SDK init and structured error handler
│   ├── pages/                # Login, Dashboard, DailyRecords, Expenses, Events, Analytics, Settings
│   ├── services/             # Firestore queries, mutations, seeding, backup/restore
│   ├── types/                # Domain models and option constants
│   ├── utils/                # Date/INR formatting, CSV helpers, financial calculations
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
└── vite.config.ts
```

## Firestore Data Model

All data is strictly isolated per authenticated owner under `/users/{userId}`:

- `/users/{userId}` — Shop profile (`ownerId`, `shopName`, `ownerName`, `timezone`, `currency`, timestamps)
- `/users/{userId}/dailyRecords/{dateKey}` — Unique daily record keyed by `YYYY-MM-DD`
- `/users/{userId}/expenses/{expenseId}` — Individual expenditure entries linked by `dateKey`
- `/users/{userId}/events/{eventId}` — Festivals, seasons, and special occasion date ranges

## Scripts

```bash
npm run dev      # Start Vite development server on port 3000
npm run build    # Build production bundle into dist/
npm run preview  # Preview production build locally
npm run lint     # Run TypeScript type-checking (tsc --noEmit)
```

To lint Firestore security rules:

```bash
npx eslint firestore.rules
```

## Security Reminder

Please review and audit `firestore.rules` before sharing the application broadly or moving beyond single-owner usage. All writes require verified Google accounts, strict schema keys, server timestamps (`request.time`), integer bounds, exact payment sum validation, and closed-day zero-sales enforcement.
