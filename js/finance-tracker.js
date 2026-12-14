/* =========================
   FINANCE TRACKER
========================= */
const FINANCE_STORAGE_KEY = "ener_finance_transactions";
const FINANCE_USER_STORAGE_KEY_PREFIX = `${FINANCE_STORAGE_KEY}:user:`;
const financeView = document.getElementById("finance-tracker");
const financeModal = document.getElementById("transaction-modal");
const financeDeleteModal = document.getElementById("finance-delete-modal");
const financeForm = document.getElementById("transaction-form");
const financeCategory = document.getElementById("transaction-category");
const financeTypeInputs = document.querySelectorAll(
  'input[name="transaction-type"]',
);
let financeTransactions = [];
let financeInitialized = false;
let financeStorageNeedsRecovery = false;
let financeActiveUserId = null;
let editingTransactionId = null;
let financePendingDeleteId = null;
let financeDeleteReturnFocus = null;
let financeTransactionSubmissionPending = false;
let pendingFinanceTransactionId = null;
let pendingFinanceTransactionUserId = null;
let pendingFinanceTransactionContextVersion = null;
let financeDeletePending = false;
let financeContextVersion = 0;
let financeInitializationGeneration = 0;
let financeOperationSequence = 0;
let financeTransactionOperationToken = null;
let financeDeleteOperationToken = null;

const financeCategories = {
  income: ["Salary", "Freelance", "Business", "Investment", "Other"],
  expense: [
    "Food",
    "Transport",
    "Housing",
    "Shopping",
    "Bills",
    "Health",
    "Entertainment",
    "Education",
    "Other",
  ],
};

function loadFinanceTransactions() {
  financeTransactions = [];
  financeStorageNeedsRecovery = false;
}

function isCanonicalFinanceTransaction(item, normalized) {
  if (!item || typeof item !== "object" || !normalized) return false;
  const expectedKeys = Object.keys(normalized).sort();
  const actualKeys = Object.keys(item).sort();
  return (
    actualKeys.length === expectedKeys.length &&
    actualKeys.every((key, index) => key === expectedKeys[index]) &&
    expectedKeys.every((key) => item[key] === normalized[key])
  );
}

function markFinanceStorageForRecovery() {
  financeStorageNeedsRecovery = true;
  financeTransactions = [];
  notifyFinanceStorageRecovery();
}

function notifyFinanceStorageRecovery() {
  const message =
    "Finance data could not be safely loaded. The original stored data is preserved, and changes cannot be saved until it is recovered.";
  if (typeof showToast === "function") {
    showToast(message, "error");
  } else {
    console.error(message);
  }
}

function notifyFinanceSaveFailure() {
  const message =
    "Finance changes could not be saved. Your previous transactions are unchanged. Please try again.";
  if (typeof showToast === "function") {
    showToast(message, "error");
  } else {
    console.error(message);
  }
}

function isFinanceContextCurrent(userId, contextVersion) {
  return (
    Boolean(userId) &&
    financeActiveUserId === userId &&
    financeContextVersion === contextVersion
  );
}

function createFinanceOperationToken() {
  financeOperationSequence += 1;
  return financeOperationSequence;
}

function resetFinancePendingOperations() {
  financeTransactionSubmissionPending = false;
  financeTransactionOperationToken = null;
  pendingFinanceTransactionId = null;
  pendingFinanceTransactionUserId = null;
  pendingFinanceTransactionContextVersion = null;
  financeDeletePending = false;
  financeDeleteOperationToken = null;

  const submitButton = document.getElementById("submit-transaction");
  const confirmButton = document.getElementById("confirm-finance-delete");
  if (submitButton) submitButton.disabled = false;
  if (confirmButton) confirmButton.disabled = false;
}

function handleFinanceAuthStateChange(userId) {
  const nextUserId =
    typeof userId === "string" && userId.trim() ? userId : null;
  if (nextUserId === financeActiveUserId) return false;

  financeContextVersion += 1;
  financeInitializationGeneration += 1;
  financeActiveUserId = nextUserId;
  financeTransactions = [];
  financeStorageNeedsRecovery = false;
  resetFinancePendingOperations();
  editingTransactionId = null;
  financePendingDeleteId = null;
  financeDeleteReturnFocus = null;

  closeTransactionModal(true);
  closeFinanceDeleteModal(true);
  renderFinanceDashboard();
  return true;
}

function saveFinanceTransactions(
  userId,
  transactionsSnapshot,
  contextVersion,
) {
  if (!isFinanceContextCurrent(userId, contextVersion)) {
    return false;
  }
  if (financeStorageNeedsRecovery) {
    notifyFinanceStorageRecovery();
    return false;
  }
  if (!userId) {
    console.error("Finance changes cannot be saved without an authenticated user.");
    return false;
  }
  try {
    localStorage.setItem(
      getFinanceUserStorageKey(userId),
      JSON.stringify(transactionsSnapshot),
    );
    return true;
  } catch (error) {
    console.error("Failed to save finance transactions:", error);
    return false;
  }
}

function isValidFinanceDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function getLocalFinanceDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function sanitizeFinanceTransactions(value) {
  if (!Array.isArray(value)) return [];
  const seenIds = new Set();
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const type = item.type;
    const amount = Number(item.amount);
    const category =
      typeof item.category === "string" ? item.category.trim() : "";
    const date = item.date;
    if (
      (type !== "income" && type !== "expense") ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > Number.MAX_SAFE_INTEGER ||
      !financeCategories[type].includes(category) ||
      !isValidFinanceDate(date)
    ) {
      return [];
    }

    let id = typeof item.id === "string" ? item.id.trim().slice(0, 120) : "";
    if (!id || seenIds.has(id)) {
      const baseId = `finance-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      id = baseId;
      let suffix = 1;
      while (seenIds.has(id)) id = `${baseId}-${suffix++}`;
    }
    seenIds.add(id);
    return [
      {
        id,
        type,
        amount,
        category,
        description:
          typeof item.description === "string"
            ? item.description.trim().slice(0, 80)
            : "",
        date,
      },
    ];
  });
}

function getFinanceUserStorageKey(userId) {
  return `${FINANCE_USER_STORAGE_KEY_PREFIX}${userId}`;
}

function validateCloudFinanceTransactions(rows) {
  if (!Array.isArray(rows)) {
    throw new Error("Finance data returned from the server is not a list.");
  }

  const transactions = sanitizeFinanceTransactions(rows);
  if (transactions.length !== rows.length) {
    throw new Error("Finance data returned from the server contains invalid transactions.");
  }

  const seenIds = new Set();
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const id = typeof row?.id === "string" ? row.id : "";
    if (
      !id ||
      id.trim() !== id ||
      id.length > 120 ||
      seenIds.has(id) ||
      transactions[index].id !== id ||
      !isCanonicalFinanceTransaction(row, transactions[index])
    ) {
      throw new Error(
        "Finance data returned from the server contains a non-canonical or invalid transaction.",
      );
    }
    seenIds.add(id);
  }

  return transactions;
}

function loadFinanceTransactionsForUser(userId) {
  financeTransactions = [];
  const storageKey = getFinanceUserStorageKey(userId);
  let rawValue;
  try {
    rawValue = localStorage.getItem(storageKey);
  } catch (error) {
    console.error("Failed to load user finance cache:", error);
    return false;
  }

  if (rawValue === null) return false;

  try {
    const cached = JSON.parse(rawValue);
    financeTransactions = validateCloudFinanceTransactions(cached);
    return true;
  } catch (error) {
    console.error("Failed to validate user finance cache:", error);
    return false;
  }
}

async function initializeFinanceCloudData() {
  let initializationGeneration = ++financeInitializationGeneration;
  let userCacheLoaded = false;
  let capturedUserId = null;
  let capturedContextVersion = null;
  try {
    renderFinanceDashboard();

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError) throw userError;
    if (!user?.id) {
      if (financeActiveUserId) {
        handleFinanceAuthStateChange(null);
      }
      return false;
    }

    if (initializationGeneration !== financeInitializationGeneration) {
      return false;
    }

    if (!financeActiveUserId) {
      handleFinanceAuthStateChange(user.id);
      initializationGeneration = financeInitializationGeneration;
    } else if (financeActiveUserId !== user.id) {
      return false;
    }

    capturedUserId = user.id;
    capturedContextVersion = financeContextVersion;
    if (
      initializationGeneration !== financeInitializationGeneration ||
      !isFinanceContextCurrent(capturedUserId, capturedContextVersion)
    ) {
      return false;
    }

    userCacheLoaded = loadFinanceTransactionsForUser(capturedUserId);
    if (
      initializationGeneration !== financeInitializationGeneration ||
      !isFinanceContextCurrent(capturedUserId, capturedContextVersion)
    ) {
      return false;
    }
    renderFinanceDashboard();

    const { data, error } = await supabaseClient
      .from("finance_transactions")
      .select("id,type,amount,category,date,description")
      .eq("user_id", capturedUserId)
      .order("date", { ascending: false });

    if (error) throw error;
    if (
      initializationGeneration !== financeInitializationGeneration ||
      !isFinanceContextCurrent(capturedUserId, capturedContextVersion)
    ) {
      return false;
    }

    const transactions = validateCloudFinanceTransactions(data);
    if (
      initializationGeneration !== financeInitializationGeneration ||
      !isFinanceContextCurrent(capturedUserId, capturedContextVersion)
    ) {
      return false;
    }

    financeTransactions = transactions;

    if (
      !saveFinanceTransactions(
        capturedUserId,
        transactions,
        capturedContextVersion,
      )
    ) {
      if (typeof showToast === "function") {
        showToast("Finance data loaded, but the local cache could not be saved.", "error");
      }
    }

    renderFinanceDashboard();
    return true;
  } catch (error) {
    if (
      initializationGeneration !== financeInitializationGeneration ||
      (capturedUserId &&
        !isFinanceContextCurrent(capturedUserId, capturedContextVersion))
    ) {
      return false;
    }
    console.error("Finance cloud initialization failed:", error);
    if (typeof showToast === "function") {
      showToast(`Could not load Finance data: ${error.message || error}`, "error");
    }
    if (userCacheLoaded) renderFinanceDashboard();
    return false;
  }
}

function addFinanceAmounts(total, amount) {
  return Math.min(Number.MAX_SAFE_INTEGER, total + amount);
}

function calculateFinanceStats() {
  const currentMonth = getLocalFinanceDate().slice(0, 7);
  const totals = financeTransactions.reduce(
    (result, item) => {
      if (item.type === "income") {
        result.allTimeIncome = addFinanceAmounts(
          result.allTimeIncome,
          item.amount,
        );
        if (item.date.slice(0, 7) === currentMonth) {
          result.income = addFinanceAmounts(result.income, item.amount);
        }
      } else if (item.type === "expense") {
        result.allTimeExpenses = addFinanceAmounts(
          result.allTimeExpenses,
          item.amount,
        );
        if (item.date.slice(0, 7) === currentMonth) {
          result.expenses = addFinanceAmounts(result.expenses, item.amount);
        }
      }
      return result;
    },
    { allTimeIncome: 0, allTimeExpenses: 0, income: 0, expenses: 0 },
  );
  return {
    income: totals.income,
    expenses: totals.expenses,
    balance: totals.allTimeIncome - totals.allTimeExpenses,
    savings: totals.income - totals.expenses,
  };
}

function formatFinanceAmount(amount) {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(safeAmount)} DH`;
}

function formatFinanceDate(date) {
  if (!isValidFinanceDate(date)) return "";
  return new Intl.DateTimeFormat(document.documentElement.lang || "en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function escapeFinanceHtml(value) {
  return String(value ?? "").replace(
    /[&<>'"]/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[
        character
      ],
  );
}

function updateFinanceCategoryOptions() {
  if (!financeCategory) return;
  const type =
    document.querySelector('input[name="transaction-type"]:checked')?.value ||
    "income";
  financeCategory.innerHTML = financeCategories[type]
    .map((category) => `<option value="${category}">${category}</option>`)
    .join("");
}

function renderTransactions() {
  const container = document.getElementById("finance-transactions");
  const count = document.getElementById("finance-transaction-count");
  if (!container || !count) return;
  count.textContent = `${financeTransactions.length} transaction${financeTransactions.length === 1 ? "" : "s"}`;
  if (!financeTransactions.length) {
    container.innerHTML =
      '<div class="finance-empty"><strong>No transactions yet</strong><p>Start tracking your money by adding your first income or expense.</p><button class="button button--finance finance-empty-button" type="button">+ Add Transaction</button></div>';
    return;
  }
  const sorted = [...financeTransactions].sort((a, b) =>
    `${b.date}${b.id}`.localeCompare(`${a.date}${a.id}`),
  );
  container.innerHTML = sorted
    .map((transaction) => {
      const isIncome = transaction.type === "income";
      const title = transaction.description || transaction.category;
      return `<article class="finance-transaction"><span class="finance-transaction__icon ${isIncome ? "" : "expense"}" aria-hidden="true">${isIncome ? "+" : "−"}</span><div><strong>${escapeFinanceHtml(title)}</strong><span class="finance-transaction__meta">${escapeFinanceHtml(transaction.category)}</span></div><span class="finance-transaction__date finance-transaction__meta">${formatFinanceDate(transaction.date)}</span><span class="finance-transaction__amount ${isIncome ? "" : "expense"}">${isIncome ? "+" : "−"}${formatFinanceAmount(transaction.amount)}</span><span class="finance-transaction__actions"><button class="finance-edit" type="button" data-finance-edit="${escapeFinanceHtml(transaction.id)}" aria-label="Edit ${escapeFinanceHtml(title)}">Edit</button><button class="finance-delete" type="button" data-finance-delete="${escapeFinanceHtml(transaction.id)}" aria-label="Delete ${escapeFinanceHtml(title)}">Delete</button></span></article>`;
    })
    .join("");
}

function renderCategorySpending() {
  const container = document.getElementById("finance-categories");
  if (!container) return;
  const totals = financeTransactions
    .filter((item) => item.type === "expense")
    .reduce((result, item) => {
      result[item.category] = addFinanceAmounts(
        result[item.category] || 0,
        item.amount,
      );
      return result;
    }, {});
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  if (!entries.length) {
    container.innerHTML =
      '<div class="finance-empty"><strong>No spending yet</strong><p>Your expense categories will appear here.</p></div>';
    return;
  }
  const max = entries[0][1];
  container.innerHTML = entries
    .map(
      ([category, amount]) =>
        `<div class="finance-category"><span>${escapeFinanceHtml(category)}</span><div class="finance-category__bar"><span style="width:${(amount / max) * 100}%"></span></div><strong>${formatFinanceAmount(amount)}</strong></div>`,
    )
    .join("");
}

function renderMonthlyOverview() {
  const container = document.getElementById("finance-chart");
  if (!container) return;
  const now = new Date();
  const months = Array.from(
    { length: 6 },
    (_, index) => new Date(now.getFullYear(), now.getMonth() - 5 + index, 1),
  );
  const values = months.map((month) => {
    const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
    return {
      label: new Intl.DateTimeFormat(document.documentElement.lang || "en", {
        month: "short",
      }).format(month),
      income: financeTransactions
        .filter(
          (item) => item.type === "income" && item.date.slice(0, 7) === key,
        )
        .reduce((sum, item) => addFinanceAmounts(sum, item.amount), 0),
      expenses: financeTransactions
        .filter(
          (item) => item.type === "expense" && item.date.slice(0, 7) === key,
        )
        .reduce((sum, item) => addFinanceAmounts(sum, item.amount), 0),
    };
  });
  const max = Math.max(
    1,
    ...values.flatMap((item) => [item.income, item.expenses]),
  );
  container.innerHTML = values
    .map(
      (item) =>
        `<div class="finance-chart__month"><div class="finance-chart__bars" title="${item.label}: ${formatFinanceAmount(item.income)} income, ${formatFinanceAmount(item.expenses)} expenses"><span class="finance-chart__bar" style="height:${Math.max(3, (item.income / max) * 100)}%"></span><span class="finance-chart__bar expense" style="height:${Math.max(3, (item.expenses / max) * 100)}%"></span></div><span class="finance-chart__label">${item.label}</span></div>`,
    )
    .join("");
}

function renderFinanceDashboard() {
  const stats = calculateFinanceStats();
  const values = {
    "finance-balance": stats.balance,
    "finance-income": stats.income,
    "finance-expenses": stats.expenses,
    "finance-savings": stats.savings,
  };
  Object.entries(values).forEach(([id, value]) => {
    const element = document.getElementById(id);
    if (element) element.textContent = formatFinanceAmount(value);
  });
  renderTransactions();
  renderCategorySpending();
  renderMonthlyOverview();
}

function openTransactionModal() {
  if (
    !financeModal ||
    financeTransactionSubmissionPending ||
    financeDeletePending
  ) {
    return;
  }
  editingTransactionId = null;
  pendingFinanceTransactionId = null;
  financeForm?.reset();
  updateFinanceCategoryOptions();
  setTransactionModalMode(false);
  financeModal.classList.add("is-open");
  financeModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  document.getElementById("transaction-date").value = getLocalFinanceDate();
  document.getElementById("transaction-amount").focus();
}

function setTransactionModalMode(isEditing) {
  const title = document.getElementById("transaction-modal-title");
  const submit = document.getElementById("submit-transaction");
  if (title)
    title.textContent = isEditing ? "Edit Transaction" : "Add Transaction";
  if (submit)
    submit.textContent = isEditing ? "Save Changes" : "Add Transaction";
}

function openEditTransactionModal(id) {
  const transaction = financeTransactions.find((item) => item.id === id);
  if (
    !financeModal ||
    !transaction ||
    financeTransactionSubmissionPending ||
    financeDeletePending
  ) {
    return;
  }
  editingTransactionId = transaction.id;
  document
    .querySelectorAll('input[name="transaction-type"]')
    .forEach((input) => {
      input.checked = input.value === transaction.type;
    });
  updateFinanceCategoryOptions();
  document.getElementById("transaction-amount").value = transaction.amount;
  document.getElementById("transaction-category").value = transaction.category;
  document.getElementById("transaction-description").value =
    transaction.description;
  document.getElementById("transaction-date").value = transaction.date;
  setTransactionModalMode(true);
  financeModal.classList.add("is-open");
  financeModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  document.getElementById("transaction-amount").focus();
}

function closeTransactionModal(force = false) {
  if (
    !financeModal ||
    (financeTransactionSubmissionPending && force !== true)
  ) {
    return;
  }
  financeModal.classList.remove("is-open");
  financeModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  financeForm?.reset();
  updateFinanceCategoryOptions();
  editingTransactionId = null;
  if (!financeTransactionSubmissionPending) {
    pendingFinanceTransactionId = null;
    pendingFinanceTransactionUserId = null;
    pendingFinanceTransactionContextVersion = null;
  }
  setTransactionModalMode(false);
}

function openFinanceDeleteModal(id) {
  const transaction = financeTransactions.find((item) => item.id === id);
  if (
    !financeDeleteModal ||
    !transaction ||
    financeTransactionSubmissionPending ||
    financeDeletePending
  ) {
    return;
  }
  financePendingDeleteId = transaction.id;
  financeDeleteReturnFocus = document.activeElement;
  const title = transaction.description || transaction.category;
  const name = document.getElementById("finance-delete-transaction-name");
  if (name) {
    name.textContent = title;
    name.hidden = false;
  }
  financeDeleteModal.classList.add("is-open");
  financeDeleteModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  document.getElementById("cancel-finance-delete")?.focus();
}

function closeFinanceDeleteModal(force = false) {
  if (!financeDeleteModal || (financeDeletePending && force !== true)) return;
  financeDeleteModal.classList.remove("is-open");
  financeDeleteModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  financePendingDeleteId = null;
  const returnFocus = financeDeleteReturnFocus;
  financeDeleteReturnFocus = null;
  if (returnFocus instanceof HTMLElement) returnFocus.focus();
}

async function confirmFinanceDelete() {
  if (financeDeletePending) return;
  const transactionIdToDelete = financePendingDeleteId;
  if (!transactionIdToDelete) return;
  if (financeStorageNeedsRecovery) {
    notifyFinanceStorageRecovery();
    return;
  }
  if (!financeActiveUserId) {
    const message =
      "Finance is not connected to an authenticated user. Please try again.";
    console.error(message);
    if (typeof showToast === "function") {
      showToast(message, "error");
    }
    return;
  }
  const userIdToDelete = financeActiveUserId;
  const contextVersionToDelete = financeContextVersion;
  const deleteOperationToken = createFinanceOperationToken();
  const transactionExists = financeTransactions.some(
    (item) => item.id === transactionIdToDelete,
  );
  if (!transactionExists) {
    closeFinanceDeleteModal();
    return;
  }

  const confirmButton = document.getElementById("confirm-finance-delete");
  financeDeletePending = true;
  financeDeleteOperationToken = deleteOperationToken;
  if (confirmButton) confirmButton.disabled = true;

  const completeFinanceDelete = () => {
    financeTransactions = financeTransactions.filter(
      (transaction) => transaction.id !== transactionIdToDelete,
    );
    const transactionsSnapshot = [...financeTransactions];
    const cacheSaved = saveFinanceTransactions(
      userIdToDelete,
      transactionsSnapshot,
      contextVersionToDelete,
    );

    renderFinanceDashboard();
    closeFinanceDeleteModal(true);
    if (typeof showToast === "function") {
      showToast("Transaction deleted successfully.");
    }
    if (!cacheSaved && typeof showToast === "function") {
      showToast(
        "Transaction deleted from the cloud, but the local cache could not be saved.",
        "error",
      );
    }
  };

  try {
    const { data, error: deleteError } = await supabaseClient
      .from("finance_transactions")
      .delete()
      .eq("id", transactionIdToDelete)
      .eq("user_id", userIdToDelete)
      .select("id")
      .single();

    if (deleteError) throw deleteError;
    if (
      !isFinanceContextCurrent(
        userIdToDelete,
        contextVersionToDelete,
      ) ||
      financeDeleteOperationToken !== deleteOperationToken
    ) {
      return;
    }
    if (data?.id !== transactionIdToDelete) {
      throw new Error(
        "The server returned a different transaction than the one being deleted.",
      );
    }

    completeFinanceDelete();
  } catch (deleteError) {
    if (
      !isFinanceContextCurrent(
        userIdToDelete,
        contextVersionToDelete,
      ) ||
      financeDeleteOperationToken !== deleteOperationToken
    ) {
      return;
    }

    let reconciledDelete = false;
    let reconciliationError = null;
    try {
      const { data: existingTransaction, error: reconciliationQueryError } =
        await supabaseClient
          .from("finance_transactions")
          .select("id")
          .eq("id", transactionIdToDelete)
          .eq("user_id", userIdToDelete)
          .maybeSingle();

      if (reconciliationQueryError) throw reconciliationQueryError;
      if (existingTransaction && existingTransaction.id !== transactionIdToDelete) {
        throw new Error(
          "The server returned a different transaction during Delete reconciliation.",
        );
      }
      reconciledDelete = existingTransaction === null;
    } catch (error) {
      reconciliationError = error;
    }

    if (
      !isFinanceContextCurrent(
        userIdToDelete,
        contextVersionToDelete,
      ) ||
      financeDeleteOperationToken !== deleteOperationToken
    ) {
      return;
    }

    if (reconciledDelete) {
      completeFinanceDelete();
      return;
    }

    console.error("Failed to delete finance transaction:", deleteError);
    if (typeof showToast === "function") {
      showToast(
        reconciliationError
          ? `Could not confirm Delete outcome: ${reconciliationError.message || reconciliationError}`
          : `Could not delete transaction: ${deleteError.message || deleteError}`,
        "error",
      );
    }
  } finally {
    if (financeDeleteOperationToken === deleteOperationToken) {
      financeDeletePending = false;
      financeDeleteOperationToken = null;
      if (confirmButton) confirmButton.disabled = false;
    }
  }
}

function isSameFinanceTransaction(transaction, intendedTransaction) {
  return (
    transaction?.id === intendedTransaction.id &&
    transaction?.type === intendedTransaction.type &&
    transaction?.amount === intendedTransaction.amount &&
    transaction?.category === intendedTransaction.category &&
    transaction?.description === intendedTransaction.description &&
    transaction?.date === intendedTransaction.date
  );
}

async function reconcileFinanceTransactionInsert(
  intendedTransaction,
  userId,
) {
  const { data, error } = await supabaseClient
    .from("finance_transactions")
    .select("id,type,amount,category,date,description")
    .eq("id", intendedTransaction.id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const [existingTransaction] = validateCloudFinanceTransactions([data]);
  if (!isSameFinanceTransaction(existingTransaction, intendedTransaction)) {
    throw new Error(
      "The existing transaction does not match the transaction being retried.",
    );
  }
  return existingTransaction;
}

async function handleTransactionSubmit(event) {
  event.preventDefault();
  if (financeTransactionSubmissionPending) return;
  if (financeStorageNeedsRecovery) {
    notifyFinanceStorageRecovery();
    return;
  }
  const type = document.querySelector(
    'input[name="transaction-type"]:checked',
  )?.value;
  const amountInput = document.getElementById("transaction-amount");
  const dateInput = document.getElementById("transaction-date");
  const amount = Number(amountInput?.value);
  const category = financeCategory?.value;
  const date = dateInput?.value;
  const error = document.getElementById("transaction-form-error");
  const isValid =
    financeCategories[type]?.length &&
    Number.isFinite(amount) &&
    amount > 0 &&
    amount <= Number.MAX_SAFE_INTEGER &&
    financeCategories[type].includes(category) &&
    isValidFinanceDate(date) &&
    (document.getElementById("transaction-description")?.value.length ?? 0) <=
      80;
  if (!isValid) {
    if (error) {
      error.textContent =
        "Please enter a valid amount, type, category, and date.";
      error.hidden = false;
    }
    return;
  }
  const description = (
    document.getElementById("transaction-description")?.value || ""
  )
    .trim()
    .slice(0, 80);
  if (editingTransactionId === null) {
    const userIdToInsert = financeActiveUserId;
    const contextVersionToInsert = financeContextVersion;
    if (!userIdToInsert) {
      if (error) {
        error.textContent =
          "Finance is not connected to an authenticated user. Please try again.";
        error.hidden = false;
      }
      return;
    }

    if (
      !pendingFinanceTransactionId ||
      pendingFinanceTransactionUserId !== userIdToInsert ||
      pendingFinanceTransactionContextVersion !== contextVersionToInsert
    ) {
      pendingFinanceTransactionId = `finance-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      pendingFinanceTransactionUserId = userIdToInsert;
      pendingFinanceTransactionContextVersion = contextVersionToInsert;
    }
    const transaction = {
      id: pendingFinanceTransactionId,
      type,
      amount,
      category,
      description,
      date,
    };
    const submitButton = document.getElementById("submit-transaction");
    const insertOperationToken = createFinanceOperationToken();
    financeTransactionSubmissionPending = true;
    financeTransactionOperationToken = insertOperationToken;
    if (submitButton) submitButton.disabled = true;

    const applyInsertedTransaction = (savedTransaction) => {
      if (
        !isFinanceContextCurrent(
          userIdToInsert,
          contextVersionToInsert,
        ) ||
        financeTransactionOperationToken !== insertOperationToken
      ) {
        return false;
      }

      financeTransactions = [...financeTransactions, savedTransaction];
      const transactionsSnapshot = [...financeTransactions];
      const cacheSaved = saveFinanceTransactions(
        userIdToInsert,
        transactionsSnapshot,
        contextVersionToInsert,
      );

      pendingFinanceTransactionId = null;
      pendingFinanceTransactionUserId = null;
      pendingFinanceTransactionContextVersion = null;
      renderFinanceDashboard();
      closeTransactionModal(true);
      if (typeof showToast === "function") {
        showToast("Transaction added successfully.");
      }
      if (!cacheSaved && typeof showToast === "function") {
        showToast(
          "Transaction saved to the cloud, but the local cache could not be saved.",
          "error",
        );
      }
      return true;
    };

    try {
      const { data, error: insertError } = await supabaseClient
        .from("finance_transactions")
        .insert({
          id: transaction.id,
          user_id: userIdToInsert,
          type: transaction.type,
          amount: transaction.amount,
          category: transaction.category,
          description: transaction.description,
          date: transaction.date,
        })
        .select("id,type,amount,category,date,description")
        .single();

      if (insertError) throw insertError;

      const [savedTransaction] = validateCloudFinanceTransactions([data]);
      if (!isSameFinanceTransaction(savedTransaction, transaction)) {
        throw new Error(
          "The server returned a transaction that does not match the transaction being added.",
        );
      }
      applyInsertedTransaction(savedTransaction);
    } catch (insertError) {
      if (
        !isFinanceContextCurrent(
          userIdToInsert,
          contextVersionToInsert,
        ) ||
        financeTransactionOperationToken !== insertOperationToken
      ) {
        return;
      }

      let reconciledTransaction = null;
      let reconciliationError = null;
      try {
        reconciledTransaction = await reconcileFinanceTransactionInsert(
          transaction,
          userIdToInsert,
        );
      } catch (error) {
        reconciliationError = error;
      }

      if (
        !isFinanceContextCurrent(
          userIdToInsert,
          contextVersionToInsert,
        ) ||
        financeTransactionOperationToken !== insertOperationToken
      ) {
        return;
      }

      if (reconciledTransaction) {
        applyInsertedTransaction(reconciledTransaction);
        return;
      }

      console.error("Failed to add finance transaction:", insertError);
      if (error) {
        error.textContent = reconciliationError
          ? `Could not confirm transaction: ${reconciliationError.message || reconciliationError}`
          : `Could not add transaction: ${insertError.message || insertError}. Please retry.`;
        error.hidden = false;
      }
      if (typeof showToast === "function") {
        showToast(
          reconciliationError
            ? `Could not confirm transaction: ${reconciliationError.message || reconciliationError}`
            : `Could not add transaction: ${insertError.message || insertError}. Please retry.`,
          "error",
        );
      }
    } finally {
      if (
        financeTransactionOperationToken === insertOperationToken
      ) {
        financeTransactionSubmissionPending = false;
        financeTransactionOperationToken = null;
        if (submitButton) submitButton.disabled = false;
      }
    }
    return;
  }

  if (!financeActiveUserId) {
    if (error) {
      error.textContent =
        "Finance is not connected to an authenticated user. Please try again.";
      error.hidden = false;
    }
    return;
  }

  const transactionIdToUpdate = editingTransactionId;
  const userIdToUpdate = financeActiveUserId;
  const contextVersionToUpdate = financeContextVersion;
  const transactionExists = financeTransactions.some(
    (transaction) => transaction.id === transactionIdToUpdate,
  );
  if (!transactionExists) {
    if (error) {
      error.textContent =
        "The transaction could not be found. Please close the modal and try again.";
      error.hidden = false;
    }
    return;
  }

  const submitButton = document.getElementById("submit-transaction");
  const updateOperationToken = createFinanceOperationToken();
  financeTransactionSubmissionPending = true;
  financeTransactionOperationToken = updateOperationToken;
  if (submitButton) submitButton.disabled = true;

  try {
    const { data, error: updateError } = await supabaseClient
      .from("finance_transactions")
      .update({
        type,
        amount,
        category,
        description,
        date,
      })
      .eq("id", transactionIdToUpdate)
      .eq("user_id", userIdToUpdate)
      .select("id,type,amount,category,date,description")
      .single();

    if (updateError) throw updateError;
    if (
      !isFinanceContextCurrent(
        userIdToUpdate,
        contextVersionToUpdate,
      ) ||
      financeTransactionOperationToken !== updateOperationToken
    ) {
      return;
    }

    const [updatedTransaction] = validateCloudFinanceTransactions([data]);
    if (updatedTransaction.id !== transactionIdToUpdate) {
      throw new Error(
        "The server returned a different transaction than the one being edited.",
      );
    }

    financeTransactions = financeTransactions.map((transaction) =>
      transaction.id === transactionIdToUpdate
        ? updatedTransaction
        : transaction,
    );

    const transactionsSnapshot = [...financeTransactions];
    const cacheSaved = saveFinanceTransactions(
      userIdToUpdate,
      transactionsSnapshot,
      contextVersionToUpdate,
    );

    renderFinanceDashboard();
    closeTransactionModal(true);
    if (typeof showToast === "function") {
      showToast("Transaction updated successfully.");
    }
    if (!cacheSaved && typeof showToast === "function") {
      showToast(
        "Transaction updated in the cloud, but the local cache could not be saved.",
        "error",
      );
    }
  } catch (updateError) {
    if (
      !isFinanceContextCurrent(
        userIdToUpdate,
        contextVersionToUpdate,
      ) ||
      financeTransactionOperationToken !== updateOperationToken
    ) {
      return;
    }
    console.error("Failed to update finance transaction:", updateError);
    if (error) {
      error.textContent = `Could not update transaction: ${updateError.message || updateError}`;
      error.hidden = false;
    }
    if (typeof showToast === "function") {
      showToast(
        `Could not update transaction: ${updateError.message || updateError}`,
        "error",
      );
    }
  } finally {
    if (
      financeTransactionOperationToken === updateOperationToken
    ) {
      financeTransactionSubmissionPending = false;
      financeTransactionOperationToken = null;
      if (submitButton) submitButton.disabled = false;
    }
  }
}

function deleteTransaction(id) {
  openFinanceDeleteModal(id);
}

function initFinanceTracker() {
  if (!financeView || financeInitialized) return;
  financeInitialized = true;
  loadFinanceTransactions();
  updateFinanceCategoryOptions();
  renderFinanceDashboard();
  document
    .getElementById("add-transaction-button")
    ?.addEventListener("click", openTransactionModal);
  document
    .getElementById("close-transaction-modal")
    ?.addEventListener("click", () => closeTransactionModal());
  document
    .getElementById("cancel-transaction")
    ?.addEventListener("click", () => closeTransactionModal());
  financeForm?.addEventListener("submit", handleTransactionSubmit);
  financeTypeInputs.forEach((input) =>
    input.addEventListener("change", updateFinanceCategoryOptions),
  );
  document
    .getElementById("finance-transactions")
    ?.addEventListener("click", (event) => {
      const editButton = event.target.closest("[data-finance-edit]");
      const deleteButton = event.target.closest("[data-finance-delete]");
      if (editButton) {
        openEditTransactionModal(editButton.dataset.financeEdit);
      } else if (deleteButton) {
        deleteTransaction(deleteButton.dataset.financeDelete);
      } else if (event.target.closest(".finance-empty-button")) {
        openTransactionModal();
      }
    });
  financeModal?.addEventListener("click", (event) => {
    if (event.target === financeModal) closeTransactionModal();
  });
  document
    .getElementById("close-finance-delete-modal")
    ?.addEventListener("click", () => closeFinanceDeleteModal());
  document
    .getElementById("cancel-finance-delete")
    ?.addEventListener("click", () => closeFinanceDeleteModal());
  document
    .getElementById("confirm-finance-delete")
    ?.addEventListener("click", confirmFinanceDelete);
  financeDeleteModal?.addEventListener("click", (event) => {
    if (event.target === financeDeleteModal) closeFinanceDeleteModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (financeDeleteModal?.classList.contains("is-open")) {
      closeFinanceDeleteModal();
    } else if (financeModal?.classList.contains("is-open")) {
      closeTransactionModal();
    }
  });
}

const financeNavigationTargets = new Set([
  "finance-tracker",
  "finance-transactions-section",
  "finance-categories-section",
]);

function setFinanceMode(isActive, navigationTarget = "finance-tracker") {
  if (!financeView) return;
  document
    .querySelector(".main-content")
    ?.classList.toggle("finance-mode", isActive);
  financeView.hidden = !isActive;
  if (isActive) {
    document.querySelectorAll(".nav-link").forEach((item) => {
      item.classList.remove("active", "is-active");
      item.removeAttribute("aria-current");
    });
    const activeLink = [...document.querySelectorAll("a.nav-link")].find(
      (link) => link.hash === `#${navigationTarget}`,
    );
    activeLink?.classList.add("active", "is-active");
    activeLink?.setAttribute("aria-current", "page");
  }
  if (isActive) renderFinanceDashboard();
}

document.addEventListener("ener:navigate", (event) => {
  const target = event.detail?.target;
  if (financeNavigationTargets.has(target)) {
    event.preventDefault();
    setFinanceMode(true, target);
    if (target !== "finance-tracker") {
      document.getElementById(target)?.scrollIntoView({ block: "start" });
    }
  } else {
    setFinanceMode(false);
  }
});

window.addEventListener("hashchange", () => {
  const target = window.location.hash.slice(1);
  if (!financeNavigationTargets.has(target)) {
    setFinanceMode(false);
    return;
  }
  setFinanceMode(true, target);
  if (target !== "finance-tracker") {
    window.requestAnimationFrame(() => {
      document.getElementById(target)?.scrollIntoView({ block: "start" });
    });
  }
});

window.FinanceTracker = {
  init: initFinanceTracker,
  render: renderFinanceDashboard,
  openModal: openTransactionModal,
  closeModal: closeTransactionModal,
  initializeCloudData: initializeFinanceCloudData,
  handleAuthStateChange: handleFinanceAuthStateChange,
};

window.dispatchEvent(new Event("ener:finance-tracker-ready"));

initFinanceTracker();

const initialFinanceTarget = window.location.hash.slice(1);
if (financeNavigationTargets.has(initialFinanceTarget)) {
  setFinanceMode(true, initialFinanceTarget);
  if (initialFinanceTarget !== "finance-tracker") {
    window.requestAnimationFrame(() => {
      document
        .getElementById(initialFinanceTarget)
        ?.scrollIntoView({ block: "start" });
    });
  }
}
