/**
 * MatteVault Application Logic Controller
 * Manages UI view switching, transaction CRUD, dashboard metrics, SVG charts,
 * search/filter/sort, undo toasts, and settings.
 */

import {
  escapeHTML,
  formatCurrency,
  generateId,
  getTodayISO,
  formatDate,
  exportToCSV,
  parseJSONImport,
  CATEGORY_ICONS
} from './utils.js';

import {
  getTransactions,
  saveTransaction,
  deleteTransaction,
  restoreTransaction,
  getSettings,
  updateSettings,
  importData,
  resetStorageData
} from './storage.js';

// Predefined Categories
const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Transportation',
  'Shopping',
  'Housing & Utilities',
  'Entertainment',
  'Health & Medical',
  'Other'
];

const INCOME_CATEGORIES = [
  'Salary & Wages',
  'Freelance & Business',
  'Investments',
  'Other'
];

// App State
let activeView = 'dashboard';
let undoTimeout = null;
let pendingUndoTx = null;

// DOM Element References
const elements = {
  navTabs: document.querySelectorAll('.nav-tab, .bottom-nav-item'),
  views: document.querySelectorAll('.view-panel'),
  
  // Dashboard
  dashIncome: document.getElementById('dash-income'),
  dashExpense: document.getElementById('dash-expense'),
  dashNet: document.getElementById('dash-net'),
  budgetSpentText: document.getElementById('budget-spent-text'),
  budgetLimitText: document.getElementById('budget-limit-text'),
  budgetProgressBar: document.getElementById('budget-progress-bar'),
  budgetStatusBadge: document.getElementById('budget-status-badge'),
  trendChartContainer: document.getElementById('trend-chart-container'),
  categoryChartContainer: document.getElementById('category-chart-container'),
  
  // Transactions Filter & List
  filterSearch: document.getElementById('filter-search'),
  filterType: document.getElementById('filter-type'),
  filterCategory: document.getElementById('filter-category'),
  filterSort: document.getElementById('filter-sort'),
  transactionsContainer: document.getElementById('transactions-list-container'),
  
  // Transaction Modal
  modalTx: document.getElementById('modal-transaction'),
  modalTxTitle: document.getElementById('modal-tx-title'),
  formTx: document.getElementById('form-transaction'),
  btnOpenAddModal: document.getElementById('btn-open-add-modal'),
  fabAddTx: document.getElementById('fab-add-transaction'),
  btnCloseTxModal: document.getElementById('btn-close-tx-modal'),
  btnCancelTx: document.getElementById('btn-cancel-tx'),
  typeBtns: document.querySelectorAll('.type-btn'),
  txId: document.getElementById('tx-id'),
  txType: document.getElementById('tx-type'),
  txAmount: document.getElementById('tx-amount'),
  txCategory: document.getElementById('tx-category'),
  txDate: document.getElementById('tx-date'),
  txPaymentMethod: document.getElementById('tx-payment-method'),
  txNote: document.getElementById('tx-note'),
  txFormError: document.getElementById('tx-form-error'),
  
  // Settings & Tools
  settingCurrency: document.getElementById('setting-currency'),
  settingBudget: document.getElementById('setting-budget'),
  btnSaveSettings: document.getElementById('btn-save-settings'),
  btnExportCSV: document.getElementById('btn-export-csv'),
  btnExportJSON: document.getElementById('btn-export-json'),
  inputImportJSON: document.getElementById('input-import-json'),
  btnOpenResetModal: document.getElementById('btn-open-reset-modal'),
  modalReset: document.getElementById('modal-reset'),
  btnCloseResetModal: document.getElementById('btn-close-reset-modal'),
  btnCancelReset: document.getElementById('btn-cancel-reset'),
  btnConfirmReset: document.getElementById('btn-confirm-reset'),
  
  // Toast
  toastContainer: document.getElementById('toast-container'),
  analyticsCategoryBars: document.getElementById('analytics-category-bars')
};

/**
 * Main Initialization
 */
document.addEventListener('DOMContentLoaded', () => {
  initEventListeners();
  populateCategoryDropdowns();
  loadSettingsUI();
  renderAllViews();
});

/**
 * Attaches Event Listeners
 */
function initEventListeners() {
  // Navigation Tabs
  elements.navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetView = tab.getAttribute('data-view');
      switchView(targetView);
    });
  });

  // Modal Open Triggers
  elements.btnOpenAddModal?.addEventListener('click', () => openTransactionModal());
  elements.fabAddTx?.addEventListener('click', () => openTransactionModal());
  
  // Modal Close Triggers
  elements.btnCloseTxModal?.addEventListener('click', () => closeTransactionModal());
  elements.btnCancelTx?.addEventListener('click', () => closeTransactionModal());

  // Type Switcher Buttons in Form
  elements.typeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-type');
      setFormType(type);
    });
  });

  // Transaction Form Submit
  elements.formTx?.addEventListener('submit', handleTransactionSubmit);

  // Filters & Search
  elements.filterSearch?.addEventListener('input', () => renderTransactionsList());
  elements.filterType?.addEventListener('change', () => renderTransactionsList());
  elements.filterCategory?.addEventListener('change', () => renderTransactionsList());
  elements.filterSort?.addEventListener('change', () => renderTransactionsList());

  // Settings Handlers
  elements.btnSaveSettings?.addEventListener('click', handleSaveSettings);
  elements.btnExportCSV?.addEventListener('click', handleExportCSV);
  elements.btnExportJSON?.addEventListener('click', handleExportJSON);
  elements.inputImportJSON?.addEventListener('change', handleImportJSON);

  // Reset Modal Handlers
  elements.btnOpenResetModal?.addEventListener('click', () => openModal(elements.modalReset));
  elements.btnCloseResetModal?.addEventListener('click', () => closeModal(elements.modalReset));
  elements.btnCancelReset?.addEventListener('click', () => closeModal(elements.modalReset));
  elements.btnConfirmReset?.addEventListener('click', handleConfirmReset);

  // Keyboard Navigation (Escape to close modals)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeTransactionModal();
      closeModal(elements.modalReset);
    }
  });
}

/**
 * Switch Active View
 * @param {string} viewName 
 */
function switchView(viewName) {
  activeView = viewName;
  
  // Update Tab Active Classes
  elements.navTabs.forEach(tab => {
    if (tab.getAttribute('data-view') === viewName) {
      tab.classList.add('active');
    } else {
      tab.classList.remove('active');
    }
  });

  // Toggle View Panels
  elements.views.forEach(panel => {
    if (panel.id === `view-${viewName}`) {
      panel.style.display = 'block';
    } else {
      panel.style.display = 'none';
    }
  });

  // Re-render target view
  renderAllViews();
}

/**
 * Re-renders content across active screens.
 */
function renderAllViews() {
  const settings = getSettings();
  const currency = settings.currency || '₹';

  // Update Currency Labels
  document.querySelectorAll('.currency-symbol-label').forEach(el => {
    el.textContent = currency;
  });

  renderDashboard();
  renderTransactionsList();
  renderAnalytics();
}

/**
 * Populates category dropdown options based on Expense/Income selection.
 */
function populateCategoryDropdowns() {
  const filterCatSelect = elements.filterCategory;
  if (!filterCatSelect) return;

  // Combine unique categories for filter dropdown
  const allCats = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];
  filterCatSelect.innerHTML = `<option value="all">All Categories</option>` + 
    allCats.map(cat => `<option value="${escapeHTML(cat)}">${escapeHTML(cat)}</option>`).join('');

  updateFormCategoryDropdown('expense');
}

/**
 * Updates Modal Form category options based on type.
 * @param {'expense'|'income'} type 
 */
function updateFormCategoryDropdown(type) {
  const select = elements.txCategory;
  if (!select) return;
  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  select.innerHTML = categories.map(cat => `<option value="${escapeHTML(cat)}">${escapeHTML(cat)}</option>`).join('');
}

/**
 * Sets Form Type state (Expense vs Income toggle).
 * @param {'expense'|'income'} type 
 */
function setFormType(type) {
  elements.txType.value = type;
  elements.typeBtns.forEach(btn => {
    if (btn.getAttribute('data-type') === type) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  updateFormCategoryDropdown(type);
}

/**
 * --------------------------------------------------------------------------
 * DASHBOARD VIEW & CHARTS
 * --------------------------------------------------------------------------
 */
function renderDashboard() {
  const transactions = getTransactions();
  const settings = getSettings();
  const currency = settings.currency || '₹';
  const budgetLimit = settings.monthlyBudget || 35000;

  // Filter current month transactions
  const now = new Date();
  const currentMonthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  let totalIncome = 0;
  let totalExpense = 0;

  const currentMonthTxs = transactions.filter(tx => {
    return tx.date && tx.date.startsWith(currentMonthYear);
  });

  currentMonthTxs.forEach(tx => {
    if (tx.type === 'income') totalIncome += tx.amount;
    else if (tx.type === 'expense') totalExpense += tx.amount;
  });

  const netBalance = totalIncome - totalExpense;

  // Update Summary Metrics
  elements.dashIncome.textContent = formatCurrency(totalIncome, currency);
  elements.dashExpense.textContent = formatCurrency(totalExpense, currency);
  elements.dashNet.textContent = formatCurrency(netBalance, currency);

  // Budget Progress Calculation
  elements.budgetSpentText.textContent = formatCurrency(totalExpense, currency);
  elements.budgetLimitText.textContent = formatCurrency(budgetLimit, currency);

  const budgetPct = budgetLimit > 0 ? Math.min(Math.round((totalExpense / budgetLimit) * 100), 100) : 0;
  elements.budgetProgressBar.style.width = `${budgetPct}%`;
  elements.budgetStatusBadge.textContent = `${budgetPct}% Spent`;

  // Apply Budget Threshold Warnings
  elements.budgetProgressBar.classList.remove('warning', 'exceeded');
  elements.budgetStatusBadge.classList.remove('normal', 'warning', 'exceeded');

  if (budgetPct >= 100) {
    elements.budgetProgressBar.classList.add('exceeded');
    elements.budgetStatusBadge.classList.add('exceeded');
    elements.budgetStatusBadge.textContent = `${budgetPct}% (Budget Exceeded!)`;
  } else if (budgetPct >= 80) {
    elements.budgetProgressBar.classList.add('warning');
    elements.budgetStatusBadge.classList.add('warning');
    elements.budgetStatusBadge.textContent = `${budgetPct}% (Near Limit)`;
  } else {
    elements.budgetStatusBadge.classList.add('normal');
  }

  // Render Charts
  renderTrendChart(currentMonthTxs, now.getFullYear(), now.getMonth() + 1, currency);
  renderCategoryChart(currentMonthTxs, currency);
}

/**
 * Renders Native SVG Daily Spend Trend Chart
 */
function renderTrendChart(monthTxs, year, month, currency) {
  const container = elements.trendChartContainer;
  if (!container) return;

  const daysInMonth = new Date(year, month, 0).getDate();
  const dailySpend = new Array(daysInMonth).fill(0);

  monthTxs.forEach(tx => {
    if (tx.type === 'expense') {
      const day = parseInt(tx.date.split('-')[2], 10);
      if (day >= 1 && day <= daysInMonth) {
        dailySpend[day - 1] += tx.amount;
      }
    }
  });

  const maxSpend = Math.max(...dailySpend, 1000);
  const width = 600;
  const height = 200;
  const padding = 30;

  // Build SVG Path points
  const points = dailySpend.map((amt, idx) => {
    const x = padding + (idx / (daysInMonth - 1)) * (width - 2 * padding);
    const y = height - padding - (amt / maxSpend) * (height - 2 * padding);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const pathD = `M ${points.join(' L ')}`;
  const areaD = `M ${padding},${height - padding} L ${points.join(' L ')} L ${width - padding},${height - padding} Z`;

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" style="width: 100%; height: 100%; overflow: visible;">
      <!-- Gridlines -->
      <line x1="${padding}" y1="${padding}" x2="${width - padding}" y2="${padding}" stroke="var(--border-subtle)" stroke-dasharray="4"/>
      <line x1="${padding}" y1="${height / 2}" x2="${width - padding}" y2="${height / 2}" stroke="var(--border-subtle)" stroke-dasharray="4"/>
      <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" stroke="var(--border-default)"/>
      
      <!-- Gradient Fill -->
      <defs>
        <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent-primary)" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="var(--accent-primary)" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <path d="${areaD}" fill="url(#trendGradient)" />

      <!-- Polyline Path -->
      <path d="${pathD}" fill="none" stroke="var(--accent-primary)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>

      <!-- Data Dots -->
      ${dailySpend.map((amt, idx) => {
        if (amt === 0) return '';
        const x = padding + (idx / (daysInMonth - 1)) * (width - 2 * padding);
        const y = height - padding - (amt / maxSpend) * (height - 2 * padding);
        return `<circle cx="${x}" cy="${y}" r="4" fill="var(--bg-surface)" stroke="var(--accent-primary)" stroke-width="2">
          <title>Day ${idx + 1}: ${formatCurrency(amt, currency)}</title>
        </circle>`;
      }).join('')}
    </svg>
  `;
}

/**
 * Renders Native SVG Category Breakdown Chart
 */
function renderCategoryChart(monthTxs, currency) {
  const container = elements.categoryChartContainer;
  if (!container) return;

  const categoryTotals = {};
  let totalExpense = 0;

  monthTxs.forEach(tx => {
    if (tx.type === 'expense') {
      categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
      totalExpense += tx.amount;
    }
  });

  const sortedCats = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  if (sortedCats.length === 0) {
    container.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: center; height: 100%; color: var(--text-muted); font-size: 0.875rem;">
        No expense data recorded this month.
      </div>
    `;
    return;
  }

  const colors = ['#6366f1', '#10b981', '#f59e0b', '#ec4899'];

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 12px; height: 100%; justify-content: center;">
      ${sortedCats.map(([cat, amt], idx) => {
        const pct = totalExpense > 0 ? Math.round((amt / totalExpense) * 100) : 0;
        const color = colors[idx % colors.length];
        return `
          <div>
            <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 4px;">
              <span style="font-weight: 600; color: var(--text-primary);">${escapeHTML(cat)}</span>
              <span class="number-display" style="color: var(--text-secondary);">${formatCurrency(amt, currency)} (${pct}%)</span>
            </div>
            <div style="width: 100%; height: 8px; background-color: var(--bg-base); border-radius: 99px; overflow: hidden;">
              <div style="width: ${pct}%; height: 100%; background-color: ${color}; border-radius: 99px; transition: width 0.3s ease;"></div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

/**
 * --------------------------------------------------------------------------
 * TRANSACTIONS LIST & FILTERS
 * --------------------------------------------------------------------------
 */
function renderTransactionsList() {
  const container = elements.transactionsContainer;
  if (!container) return;

  let transactions = getTransactions();
  const settings = getSettings();
  const currency = settings.currency || '₹';

  // Apply Search Filter
  const query = elements.filterSearch?.value.trim().toLowerCase() || '';
  if (query) {
    transactions = transactions.filter(tx => {
      const noteMatch = (tx.note || '').toLowerCase().includes(query);
      const catMatch = (tx.category || '').toLowerCase().includes(query);
      return noteMatch || catMatch;
    });
  }

  // Apply Type Filter
  const typeFilter = elements.filterType?.value || 'all';
  if (typeFilter !== 'all') {
    transactions = transactions.filter(tx => tx.type === typeFilter);
  }

  // Apply Category Filter
  const catFilter = elements.filterCategory?.value || 'all';
  if (catFilter !== 'all') {
    transactions = transactions.filter(tx => tx.category === catFilter);
  }

  // Apply Sorting
  const sortOrder = elements.filterSort?.value || 'date-desc';
  transactions.sort((a, b) => {
    if (sortOrder === 'date-desc') return new Date(b.date) - new Date(a.date);
    if (sortOrder === 'date-asc') return new Date(a.date) - new Date(b.date);
    if (sortOrder === 'amount-desc') return b.amount - a.amount;
    if (sortOrder === 'amount-asc') return a.amount - b.amount;
    return 0;
  });

  // Empty State Render
  if (transactions.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>
        </div>
        <h3 class="empty-title">No Transactions Found</h3>
        <p class="empty-subtitle">Try adjusting your search terms or filters, or log a new transaction to get started.</p>
        <button type="button" class="btn btn-primary" onclick="document.getElementById('btn-open-add-modal').click()">+ Log Transaction</button>
      </div>
    `;
    return;
  }

  // Group Transactions by Day
  const groupedByDay = {};
  transactions.forEach(tx => {
    const day = tx.date;
    if (!groupedByDay[day]) groupedByDay[day] = [];
    groupedByDay[day].push(tx);
  });

  // Render Day Groups HTML
  container.innerHTML = Object.entries(groupedByDay).map(([dayDate, txGroup]) => {
    // Calculate Day Subtotal
    let daySubtotal = 0;
    txGroup.forEach(tx => {
      if (tx.type === 'income') daySubtotal += tx.amount;
      else daySubtotal -= tx.amount;
    });

    const dayTitle = formatDate(dayDate, 'full');
    const subtotalText = formatCurrency(daySubtotal, currency);
    const subtotalSignClass = daySubtotal >= 0 ? 'income' : 'expense';

    return `
      <div class="day-group">
        <div class="day-header">
          <span class="day-title">${escapeHTML(dayTitle)}</span>
          <span class="day-subtotal ${subtotalSignClass}">Subtotal: ${subtotalText}</span>
        </div>

        ${txGroup.map(tx => {
          const iconSVG = CATEGORY_ICONS[tx.category] || CATEGORY_ICONS['Other'];
          const isIncome = tx.type === 'income';
          const sign = isIncome ? '+' : '-';
          const amountClass = isIncome ? 'income' : 'expense';

          return `
            <div class="transaction-row" data-id="${tx.id}">
              <div class="tx-left">
                <div class="tx-category-icon" aria-hidden="true">${iconSVG}</div>
                <div class="tx-details">
                  <span class="tx-category-name">${escapeHTML(tx.category)}</span>
                  <div class="tx-meta">
                    ${tx.note ? `<span>${escapeHTML(tx.note)}</span> • ` : ''}
                    <span class="tx-payment-method">${escapeHTML(tx.paymentMethod || 'UPI / Direct')}</span>
                  </div>
                </div>
              </div>

              <div class="tx-right">
                <span class="tx-amount ${amountClass} number-display">
                  ${sign}${formatCurrency(tx.amount, currency)}
                </span>
                <div class="tx-actions">
                  <button type="button" class="btn btn-ghost btn-icon-only btn-edit-tx" data-id="${tx.id}" title="Edit Transaction" aria-label="Edit Transaction">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  </button>
                  <button type="button" class="btn btn-ghost btn-icon-only btn-delete-tx" data-id="${tx.id}" title="Delete Transaction" aria-label="Delete Transaction">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }).join('');

  // Attach Row Action Event Handlers
  container.querySelectorAll('.btn-edit-tx').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-id');
      const tx = transactions.find(t => t.id === id);
      if (tx) openTransactionModal(tx);
    });
  });

  container.querySelectorAll('.btn-delete-tx').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-id');
      handleDeleteWithUndo(id);
    });
  });
}

/**
 * --------------------------------------------------------------------------
 * MODAL & FORM HANDLERS
 * --------------------------------------------------------------------------
 */
function openTransactionModal(txToEdit = null) {
  elements.txFormError.style.display = 'none';

  if (txToEdit) {
    elements.modalTxTitle.textContent = 'Edit Transaction';
    elements.txId.value = txToEdit.id;
    setFormType(txToEdit.type || 'expense');
    elements.txAmount.value = txToEdit.amount;
    elements.txCategory.value = txToEdit.category;
    elements.txDate.value = txToEdit.date;
    elements.txPaymentMethod.value = txToEdit.paymentMethod || 'UPI / Direct';
    elements.txNote.value = txToEdit.note || '';
  } else {
    elements.modalTxTitle.textContent = 'Log Transaction';
    elements.txId.value = '';
    setFormType('expense');
    elements.txAmount.value = '';
    elements.txDate.value = getTodayISO();
    elements.txPaymentMethod.value = 'UPI / Direct';
    elements.txNote.value = '';
  }

  openModal(elements.modalTx);
}

function closeTransactionModal() {
  closeModal(elements.modalTx);
}

function handleTransactionSubmit(e) {
  e.preventDefault();
  
  const id = elements.txId.value || generateId();
  const type = elements.txType.value || 'expense';
  const amount = parseFloat(elements.txAmount.value);
  const category = elements.txCategory.value;
  const date = elements.txDate.value;
  const paymentMethod = elements.txPaymentMethod.value;
  const note = elements.txNote.value.trim();

  // Validation
  if (isNaN(amount) || amount <= 0) {
    showFormError('Please enter a valid amount greater than 0.');
    return;
  }
  if (!category) {
    showFormError('Please select a category.');
    return;
  }
  if (!date) {
    showFormError('Please select a valid date.');
    return;
  }

  const txData = {
    id,
    type,
    amount,
    category,
    date,
    paymentMethod,
    note
  };

  saveTransaction(txData);
  closeTransactionModal();
  renderAllViews();
  showToast('Transaction saved successfully.');
}

function showFormError(msg) {
  elements.txFormError.textContent = msg;
  elements.txFormError.style.display = 'block';
}

/**
 * Delete with 5-Second Undo Toast
 * @param {string} id 
 */
function handleDeleteWithUndo(id) {
  const result = deleteTransaction(id);
  if (!result) return;

  const { deletedTx, index } = result;
  renderAllViews();

  // Show Undo Toast
  showUndoToast(deletedTx, index);
}

function showUndoToast(deletedTx, originalIndex) {
  // Clear any existing pending undo timeout
  if (undoTimeout) clearTimeout(undoTimeout);

  elements.toastContainer.innerHTML = `
    <div class="toast">
      <span style="font-size: 0.875rem;">Transaction deleted</span>
      <button type="button" class="btn btn-primary btn-sm" id="btn-undo-action">Undo</button>
      <div class="toast-progress-bar"></div>
    </div>
  `;

  const btnUndo = document.getElementById('btn-undo-action');
  btnUndo?.addEventListener('click', () => {
    restoreTransaction(deletedTx, originalIndex);
    elements.toastContainer.innerHTML = '';
    if (undoTimeout) clearTimeout(undoTimeout);
    renderAllViews();
    showToast('Transaction restored.');
  });

  undoTimeout = setTimeout(() => {
    elements.toastContainer.innerHTML = '';
    undoTimeout = null;
  }, 5000);
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.animation = 'slideUp 200ms ease-out forwards';
  toast.innerHTML = `<span style="font-size: 0.875rem;">${escapeHTML(message)}</span>`;
  
  elements.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

/**
 * Modal Generic Helpers
 */
function openModal(modalEl) {
  if (!modalEl) return;
  modalEl.classList.add('open');
  modalEl.setAttribute('aria-hidden', 'false');
}

function closeModal(modalEl) {
  if (!modalEl) return;
  modalEl.classList.remove('open');
  modalEl.setAttribute('aria-hidden', 'true');
}

/**
 * --------------------------------------------------------------------------
 * ANALYTICS & SETTINGS
 * --------------------------------------------------------------------------
 */
function renderAnalytics() {
  const container = elements.analyticsCategoryBars;
  if (!container) return;

  const transactions = getTransactions();
  const settings = getSettings();
  const currency = settings.currency || '₹';

  const categoryTotals = {};
  let totalExpense = 0;

  transactions.forEach(tx => {
    if (tx.type === 'expense') {
      categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
      totalExpense += tx.amount;
    }
  });

  const sorted = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);

  if (sorted.length === 0) {
    container.innerHTML = `<p style="color: var(--text-muted); font-size: 0.875rem;">No expense data recorded.</p>`;
    return;
  }

  container.innerHTML = sorted.map(([cat, amt]) => {
    const pct = totalExpense > 0 ? Math.round((amt / totalExpense) * 100) : 0;
    return `
      <div style="margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; font-size: 0.875rem; margin-bottom: 6px;">
          <span style="font-weight: 600; color: var(--text-primary);">${escapeHTML(cat)}</span>
          <span class="number-display" style="color: var(--text-secondary);">${formatCurrency(amt, currency)} (${pct}%)</span>
        </div>
        <div style="width: 100%; height: 10px; background-color: var(--bg-base); border-radius: 99px; overflow: hidden;">
          <div style="width: ${pct}%; height: 100%; background-color: var(--accent-primary); border-radius: 99px;"></div>
        </div>
      </div>
    `;
  }).join('');
}

function loadSettingsUI() {
  const settings = getSettings();
  if (elements.settingCurrency) elements.settingCurrency.value = settings.currency || '₹';
  if (elements.settingBudget) elements.settingBudget.value = settings.monthlyBudget || 35000;
}

function handleSaveSettings() {
  const currency = elements.settingCurrency?.value || '₹';
  const monthlyBudget = parseFloat(elements.settingBudget?.value) || 35000;

  updateSettings({ currency, monthlyBudget });
  renderAllViews();
  showToast('Settings saved successfully.');
}

function handleExportCSV() {
  const transactions = getTransactions();
  if (!transactions.length) {
    alert('No transactions available to export.');
    return;
  }
  exportToCSV(transactions);
}

function handleExportJSON() {
  const settings = getSettings();
  const transactions = getTransactions();
  const data = { version: 1, settings, transactions };
  
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mattevault_backup_${getTodayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function handleImportJSON(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    const content = event.target.result;
    const result = parseJSONImport(content);
    
    if (!result.success) {
      alert('Import Failed:\n' + result.error);
      return;
    }

    importData(result.data);
    loadSettingsUI();
    renderAllViews();
    showToast('Data imported successfully!');
    e.target.value = ''; // Reset input
  };
  reader.readAsText(file);
}

function handleConfirmReset() {
  resetStorageData();
  closeModal(elements.modalReset);
  loadSettingsUI();
  renderAllViews();
  showToast('All app data has been reset.');
}
