/**
 * Storage Layer for MatteVault Expense Tracker
 * Manages localStorage, schema versioning, migrations, and seed data.
 */

const STORAGE_KEY = 'expenseTracker:data';
const CURRENT_VERSION = 1;

/**
 * Default sample transactions for initial onboarding preview.
 */
const SEED_TRANSACTIONS = [
  {
    id: 'tx_seed_1',
    type: 'income',
    amount: 75000,
    category: 'Salary & Wages',
    date: getOffsetDate(0),
    note: 'Monthly Salary Credit',
    paymentMethod: 'Bank Transfer',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tx_seed_2',
    type: 'expense',
    amount: 18500,
    category: 'Housing & Utilities',
    date: getOffsetDate(-1),
    note: 'Apartment Rent & Wifi',
    paymentMethod: 'UPI / Direct',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tx_seed_3',
    type: 'expense',
    amount: 3420,
    category: 'Food & Dining',
    date: getOffsetDate(-2),
    note: 'Weekly Grocery Stockup',
    paymentMethod: 'Credit Card',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tx_seed_4',
    type: 'expense',
    amount: 1200,
    category: 'Transportation',
    date: getOffsetDate(-3),
    note: 'Fuel & Highway Tolls',
    paymentMethod: 'Debit Card',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tx_seed_5',
    type: 'expense',
    amount: 4500,
    category: 'Shopping',
    date: getOffsetDate(-5),
    note: 'Noise Cancelling Headphones',
    paymentMethod: 'Credit Card',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tx_seed_6',
    type: 'income',
    amount: 12000,
    category: 'Freelance & Business',
    date: getOffsetDate(-7),
    note: 'UI Design Consultation',
    paymentMethod: 'Bank Transfer',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tx_seed_7',
    type: 'expense',
    amount: 850,
    category: 'Entertainment',
    date: getOffsetDate(-8),
    note: 'Movie Tickets & Snacks',
    paymentMethod: 'UPI / Direct',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

function getOffsetDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const DEFAULT_STATE = {
  version: CURRENT_VERSION,
  settings: {
    currency: '₹',
    startOfWeek: 'Mon',
    monthlyBudget: 35000
  },
  transactions: SEED_TRANSACTIONS
};

/**
 * Migration runner system to migrate data across schema versions.
 * @param {object} raw 
 * @returns {object}
 */
export function migrateSchema(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_STATE };
  }

  let data = { ...raw };
  let version = data.version || 0;

  // Migration v0 -> v1 (if needed)
  if (version < 1) {
    data.version = 1;
    data.settings = data.settings || { currency: '₹', startOfWeek: 'Mon', monthlyBudget: 35000 };
    data.transactions = Array.isArray(data.transactions) ? data.transactions : [];
  }

  // Future migrations can be appended here (e.g., if version < 2)

  return data;
}

/**
 * Loads data safely from localStorage with corruption recovery.
 * @returns {object}
 */
export function loadStorageData() {
  try {
    const item = localStorage.getItem(STORAGE_KEY);
    if (!item) {
      const initial = { ...DEFAULT_STATE };
      saveStorageData(initial);
      return initial;
    }
    const parsed = JSON.parse(item);
    const migrated = migrateSchema(parsed);
    return migrated;
  } catch (err) {
    console.error('[Storage Error] Corrupted localStorage data detected:', err);
    // Recover safely with default state
    const safeData = { ...DEFAULT_STATE };
    saveStorageData(safeData);
    return safeData;
  }
}

/**
 * Persists the entire state object into localStorage.
 * @param {object} data 
 */
export function saveStorageData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('[Storage Error] Failed to save data:', err);
    return false;
  }
}

/**
 * Returns all transactions.
 * @returns {Array}
 */
export function getTransactions() {
  const data = loadStorageData();
  return data.transactions || [];
}

/**
 * Saves a new or updated transaction.
 * @param {object} tx 
 * @returns {object} updated transaction
 */
export function saveTransaction(tx) {
  const data = loadStorageData();
  const now = new Date().toISOString();
  
  const existingIdx = data.transactions.findIndex(item => item.id === tx.id);
  if (existingIdx >= 0) {
    data.transactions[existingIdx] = {
      ...data.transactions[existingIdx],
      ...tx,
      updatedAt: now
    };
  } else {
    const newTx = {
      ...tx,
      createdAt: now,
      updatedAt: now
    };
    data.transactions.unshift(newTx);
  }

  saveStorageData(data);
  return tx;
}

/**
 * Deletes a transaction by ID.
 * @param {string} id 
 * @returns {{ deletedTx: object, index: number } | null}
 */
export function deleteTransaction(id) {
  const data = loadStorageData();
  const index = data.transactions.findIndex(item => item.id === id);
  if (index === -1) return null;

  const [deletedTx] = data.transactions.splice(index, 1);
  saveStorageData(data);
  return { deletedTx, index };
}

/**
 * Restores a deleted transaction back into memory (for Undo functionality).
 * @param {object} tx 
 * @param {number} index 
 */
export function restoreTransaction(tx, index = 0) {
  const data = loadStorageData();
  if (index >= 0 && index <= data.transactions.length) {
    data.transactions.splice(index, 0, tx);
  } else {
    data.transactions.unshift(tx);
  }
  saveStorageData(data);
}

/**
 * Returns current settings.
 * @returns {object}
 */
export function getSettings() {
  const data = loadStorageData();
  return data.settings || DEFAULT_STATE.settings;
}

/**
 * Updates application settings.
 * @param {object} newSettings 
 */
export function updateSettings(newSettings) {
  const data = loadStorageData();
  data.settings = { ...data.settings, ...newSettings };
  saveStorageData(data);
  return data.settings;
}

/**
 * Overwrites all storage data with imported data object.
 * @param {object} importedData 
 */
export function importData(importedData) {
  const data = loadStorageData();
  const mergedSettings = { ...data.settings, ...(importedData.settings || {}) };
  const newTransactions = Array.isArray(importedData.transactions) ? importedData.transactions : [];
  
  const newState = {
    version: CURRENT_VERSION,
    settings: mergedSettings,
    transactions: newTransactions
  };
  saveStorageData(newState);
  return newState;
}

/**
 * Resets all transaction and settings data to clean baseline.
 */
export function resetStorageData() {
  const cleanState = {
    version: CURRENT_VERSION,
    settings: {
      currency: '₹',
      startOfWeek: 'Mon',
      monthlyBudget: 35000
    },
    transactions: []
  };
  saveStorageData(cleanState);
  return cleanState;
}
