/**
 * Utility functions for MatteVault Expense Tracker
 */

/**
 * Escapes unsafe HTML characters to prevent XSS attacks.
 * @param {string} str 
 * @returns {string}
 */
export function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Formats a numeric amount with currency symbol and locale formatting.
 * @param {number} amount 
 * @param {string} symbol 
 * @returns {string}
 */
export function formatCurrency(amount, symbol = '₹') {
  const num = Number(amount) || 0;
  
  // Map currency symbols to reasonable locale defaults
  let locale = 'en-IN';
  if (symbol === '$') locale = 'en-US';
  else if (symbol === '€') locale = 'de-DE';
  else if (symbol === '£') locale = 'en-GB';
  else if (symbol === '¥') locale = 'ja-JP';

  try {
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Math.abs(num));

    const sign = num < 0 ? '-' : '';
    return `${sign}${symbol}${formatted}`;
  } catch (e) {
    const sign = num < 0 ? '-' : '';
    return `${sign}${symbol}${Math.abs(num).toFixed(2)}`;
  }
}

/**
 * Generates a unique string ID.
 * @returns {string}
 */
export function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'tx_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 9);
}

/**
 * Returns today's date in YYYY-MM-DD format.
 * @returns {string}
 */
export function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats an ISO date string (YYYY-MM-DD) into a human readable string.
 * @param {string} dateStr 
 * @param {'full'|'short'|'monthYear'} style 
 * @returns {string}
 */
export function formatDate(dateStr, style = 'short') {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length < 3) return dateStr;

  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(date.getTime())) return dateStr;

  if (style === 'full') {
    return date.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  } else if (style === 'monthYear') {
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
  } else {
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
}

/**
 * Converts an array of transactions to a downloadable CSV file.
 * @param {Array} transactions 
 */
export function exportToCSV(transactions) {
  if (!transactions || !transactions.length) return false;

  const headers = ['ID', 'Type', 'Amount', 'Category', 'Date', 'Payment Method', 'Note', 'Created At'];
  const rows = transactions.map(tx => [
    `"${(tx.id || '').replace(/"/g, '""')}"`,
    `"${(tx.type || '').replace(/"/g, '""')}"`,
    tx.amount || 0,
    `"${(tx.category || '').replace(/"/g, '""')}"`,
    `"${(tx.date || '').replace(/"/g, '""')}"`,
    `"${(tx.paymentMethod || '').replace(/"/g, '""')}"`,
    `"${(tx.note || '').replace(/"/g, '""')}"`,
    `"${(tx.createdAt || '').replace(/"/g, '""')}"`
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `mattevault_export_${getTodayISO()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}

/**
 * Validates and parses JSON import file content.
 * @param {string} jsonString 
 * @returns {{ success: boolean, data?: object, error?: string }}
 */
export function parseJSONImport(jsonString) {
  try {
    const parsed = JSON.parse(jsonString);
    
    if (!parsed || typeof parsed !== 'object') {
      return { success: false, error: 'Imported file must be a valid JSON object.' };
    }

    if (!Array.isArray(parsed.transactions)) {
      return { success: false, error: 'JSON missing required "transactions" array.' };
    }

    const invalidEntries = [];
    parsed.transactions.forEach((tx, idx) => {
      if (!tx.type || !['expense', 'income'].includes(tx.type)) {
        invalidEntries.push(`Item #${idx + 1}: Invalid or missing transaction type.`);
      }
      if (typeof tx.amount !== 'number' || isNaN(tx.amount) || tx.amount <= 0) {
        invalidEntries.push(`Item #${idx + 1}: Amount must be a positive number.`);
      }
      if (!tx.category || typeof tx.category !== 'string') {
        invalidEntries.push(`Item #${idx + 1}: Missing or invalid category.`);
      }
      if (!tx.date || typeof tx.date !== 'string') {
        invalidEntries.push(`Item #${idx + 1}: Missing or invalid date.`);
      }
    });

    if (invalidEntries.length > 0) {
      return {
        success: false,
        error: `Found ${invalidEntries.length} invalid transaction(s):\n` + invalidEntries.slice(0, 5).join('\n') + (invalidEntries.length > 5 ? `\n...and ${invalidEntries.length - 5} more.` : '')
      };
    }

    return { success: true, data: parsed };
  } catch (e) {
    return { success: false, error: 'Malformed JSON format: ' + e.message };
  }
}

/**
 * Category Icon Mapper (SVG paths)
 */
export const CATEGORY_ICONS = {
  'Food & Dining': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8v6a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8"/><path d="M10 2v6"/><path d="M14 2v6"/><path d="M18 2v6"/><path d="M14 16v6"/></svg>`,
  'Transportation': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C2.05 10.95 2 11.22 2 11.5V16c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`,
  'Shopping': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  'Housing & Utilities': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  'Entertainment': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>`,
  'Health & Medical': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
  'Salary & Wages': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>`,
  'Freelance & Business': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
  'Investments': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`,
  'Other': `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`
};
