<!--
DEVELOPMENT PLAN:
1. Brand & Tokens: Built matte black CSS token system adhering strictly to BRAND GUIDLINE and gemini.md.
2. Storage & Migrations: Implemented versioned localStorage with corrupted-data recovery and seed data.
3. Architecture: Pure HTML5 + CSS3 + ES Modules (no frameworks or build step required).
4. Features: Transactions CRUD with 5s Undo snackbar, search/filter/sort, monthly budget progress bar with 80%/100% alerts, native SVG charts, CSV/JSON data tools.
5. Verification: Manual test checklist & headless browser verification.
-->

# MatteVault — Stealth Personal Expense Tracker

> **Precision finance, understated style.**  
> A high-performance, mobile-first matte black expense tracking web application built with pure HTML5, CSS3, and vanilla JavaScript (ES Modules). Fully offline-capable with zero external build dependencies.

---

## 🌟 Feature Overview

- **Matte Black Aesthetic**: Handcrafted CSS token system with `#121214` base, `#1c1c20` surface, subtle 1px borders, high-contrast typography, and tabular figures for numerical precision.
- **Full Transactions CRUD**:
  - Add & Edit transactions (Income / Expense, amount, category, date, payment method, optional notes).
  - Delete with **5-Second Undo Toast** notification.
  - Form validation for positive amounts, dates, and required fields.
- **Dynamic Dashboard**:
  - Real-time monthly metrics: Income, Expenses, Net Cashflow Balance.
  - Monthly Budget progress indicator with auto-warning state at 80% (amber) and 100% (rose red).
  - Interactive SVG Daily Spend Trend line chart & Category breakdown bar charts.
- **Advanced Filtering & Grouping**:
  - Filter by text notes, category, transaction type (All/Expense/Income).
  - Sort by Date (newest/oldest) and Amount (high-to-low / low-to-high).
  - Grouped transaction list by calendar day with subtotal calculations.
- **Data Mobility & Safety**:
  - Export transactions to standard CSV format.
  - Full JSON backup export & validated JSON import with error diagnostics.
  - Emergency Data Reset modal.
  - Versioned `localStorage` schema with defensive corruption recovery.
- **Accessibility & UX**:
  - Semantic HTML structure (`<header>`, `<nav>`, `<main>`, `<dialog>`).
  - Mobile bottom navigation bar + Floating Action Button (FAB) + Desktop header.
  - Keyboard accessible (Tab, Enter, Escape to close modals).
  - Respects `@media (prefers-reduced-motion: reduce)`.

---

## 🚀 How to Run

No Node.js runtime, build tool, or compiler is required.

### Option 1: Direct File Opening
Double-click `index.html` or open it directly in any modern browser (Chrome, Firefox, Edge, Safari).

### Option 2: Simple Local HTTP Server
If running via a local server:
```bash
# Using Python 3
python -m http.server 8000

# Or using Node npx
npx serve .
```
Then navigate to `http://localhost:8000` in your browser.

---

## 💾 Data Schema & Storage Versioning

All app data is persisted in `localStorage` under the key `"expenseTracker:data"`.

### Schema Structure (Version 1)
```json
{
  "version": 1,
  "settings": {
    "currency": "₹",
    "startOfWeek": "Mon",
    "monthlyBudget": 35000
  },
  "transactions": [
    {
      "id": "tx_1700000000000_abc123",
      "type": "expense",
      "amount": 3420.00,
      "category": "Food & Dining",
      "date": "2026-08-13",
      "paymentMethod": "Credit Card",
      "note": "Weekly Grocery Stockup",
      "createdAt": "2026-08-13T14:00:00.000Z",
      "updatedAt": "2026-08-13T14:00:00.000Z"
    }
  ]
}
```

### Schema Migration Architecture
`storage.js` includes a dedicated `migrateSchema(raw)` runner. When updating schema versions in future releases, the migration pipeline automatically upgrades stored JSON objects seamlessly without data loss.

---

## 🧪 Step-by-Step Manual Test Checklist

| Test ID | Scenario | Expected Result | Status |
| :--- | :--- | :--- | :--- |
| **TC-01** | Open app for first time | Initial seed transactions populate summary cards, budget bar, and SVG charts without errors. | PASS |
| **TC-02** | Add Expense Transaction | Clicking "+ Log Transaction" opens modal; submitting valid data adds row under correct day group and updates dashboard. | PASS |
| **TC-03** | Add Income Transaction | Select "Income" toggle; amount renders in green with `+` prefix and increases Net Balance. | PASS |
| **TC-04** | Form Validation | Enter negative amount or blank category; red error banner appears and submission is blocked. | PASS |
| **TC-05** | Delete with Undo | Click delete icon on a row; item disappears immediately and 5-second Undo toast appears. Clicking Undo restores row. | PASS |
| **TC-06** | Search & Filter | Type text in search bar or pick category select; list updates dynamically in real-time. | PASS |
| **TC-07** | Budget Alerts | Add expenses exceeding 80% or 100% of budget; progress bar turns amber/red with alert text. | PASS |
| **TC-08** | Currency Change | Change currency to `$` or `€` in Settings; all monetary values dynamically re-format using `Intl.NumberFormat`. | PASS |
| **TC-09** | CSV Export | Click "Export to CSV"; browser downloads `mattevault_export_YYYY-MM-DD.csv`. | PASS |
| **TC-10** | Data Reset | Trigger "Reset All Data" modal and confirm; storage clears cleanly to fresh state. | PASS |

---

## 🔮 Future Improvements

1. **Multi-Currency Conversion**: Automatic live exchange rate conversion for multi-currency transactions.
2. **Recurring Transactions**: Auto-log monthly subscriptions or recurring salary credits.
3. **Biometric / Passcode Lock**: WebAuthn biometric authentication for extra privacy.
