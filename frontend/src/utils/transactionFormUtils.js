/** Resolve publicId / id from nested API refs or raw strings. */
export const resolveEntityId = (ref) => {
  if (ref == null || ref === '') return '';
  if (typeof ref === 'object') {
    return String(ref.publicId || ref.id || '');
  }
  return String(ref);
};

/**
 * Amount available to spend (expense / outbound transfer).
 * Credit cards store used amount as negative balance; available = creditLimit + balance.
 */
export const getAvailableToSpend = (account, balance) => {
  const bal =
    balance !== undefined && balance !== null
      ? Number(balance)
      : Number(account?.balance || 0);
  if (account?.type === 'CREDIT_CARD') {
    // A card with no limit set has no limit (the server lets it spend)
    if (!Number(account.creditLimit)) return Infinity;
    return Number(account.creditLimit) + bal;
  }
  return bal;
};

const MONEY_OUT = { debt: ['LENT'], repayment: ['REPAY_OUT', 'REPAYMENT_OUT'] };

/**
 * What an existing entry did to one account's balance (negative: took money out). Editing frees that
 * up again, so the form adds it back: the same sum the server uses before it checks an edit.
 */
export const entryEffectOn = (entry, accountId) => {
  if (!entry || !accountId) return 0;
  const amount = Number(entry.amount || 0);
  const type = String(entry.type || '').toLowerCase();
  const debtType = String(entry.debtType || '').toUpperCase();
  const from = String(resolveEntityId(entry.accountId));
  const to = String(resolveEntityId(entry.targetAccountId));
  let effect = 0;
  if (from === String(accountId)) {
    const out = type === 'expense' || type === 'transfer' || (MONEY_OUT[type] || []).includes(debtType);
    effect += out ? -amount : amount;
  }
  if (type === 'transfer' && to === String(accountId)) effect += amount;
  return effect;
};

/** Radix Select needs undefined (not "") when nothing is selected. */
export const selectFieldValue = (value) => {
  const id = value == null || value === '' ? '' : String(value);
  return id || undefined;
};

export const isOpeningBalanceTransaction = (transaction) => {
  const title = (transaction?.title || transaction?.description || '')
    .trim()
    .toLowerCase();
  return title === 'opening balance' || title === 'initial balance';
};

/** Entries that set a balance rather than earn or spend, and so have no category. */
export const isBalanceEntry = (transaction) =>
  isOpeningBalanceTransaction(transaction) || (transaction?.title || transaction?.description || '').trim().toLowerCase() === 'balance correction';

export const findCategoryByName = (groupedCategories, name) => {
  const target = (name || '').trim().toLowerCase();
  if (!target) return null;

  for (const group of ['INCOME', 'EXPENSE', 'TRANSFER', 'DEBT']) {
    const found = (groupedCategories?.[group] || []).find(
      (c) => (c.name || '').trim().toLowerCase() === target,
    );
    if (found) return found;
  }
  return null;
};

export const findCategoryInGroups = (groupedCategories, categoryRef) => {
  const id = resolveEntityId(categoryRef);
  if (!id) return null;

  for (const group of ['INCOME', 'EXPENSE', 'TRANSFER', 'DEBT']) {
    const found = (groupedCategories?.[group] || []).find(
      (c) => resolveEntityId(c) === id,
    );
    if (found) return found;
  }

  if (typeof categoryRef === 'object' && categoryRef?.name) {
    return categoryRef;
  }

  return null;
};

export const normalizeTransactionType = (type) => {
  const normalized = (type || 'expense').toLowerCase();
  if (['expense', 'income', 'transfer', 'debt', 'repayment'].includes(normalized)) {
    return normalized;
  }
  return 'expense';
};

export const normalizeDebtTypeForForm = (debtType, transactionType) => {
  const dt = (debtType || '').toUpperCase();
  const type = normalizeTransactionType(transactionType);

  if (type === 'repayment') {
    if (dt === 'REPAY_OUT' || dt === 'REPAYMENT_OUT') return 'REPAY_OUT';
    if (dt === 'REPAY_IN' || dt === 'REPAYMENT_IN') return 'REPAY_IN';
    return dt || '';
  }

  if (type === 'debt') {
    if (dt === 'BORROWED' || dt === 'BORROW') return 'BORROWED';
    if (dt === 'LENT' || dt === 'LEND') return 'LENT';
    return dt || '';
  }

  return '';
};

export const buildEditFormValues = (transaction, groupedCategories = null) => {
  if (!transaction) return null;

  const type = normalizeTransactionType(transaction.type);
  let category = resolveEntityId(transaction.categoryId);

  if (!category && groupedCategories) {
    const linked = findCategoryInGroups(groupedCategories, transaction.categoryId);
    if (linked) category = resolveEntityId(linked);
  }

  if (!category && isOpeningBalanceTransaction(transaction) && groupedCategories) {
    const openingCategory = findCategoryByName(groupedCategories, 'Opening Balance');
    if (openingCategory) category = resolveEntityId(openingCategory);
  }

  return {
    type,
    date: transaction.date ? new Date(transaction.date) : new Date(),
    amount: transaction.amount != null ? String(transaction.amount) : '',
    account: resolveEntityId(transaction.accountId),
    description: transaction.title || transaction.description || '',
    notes: transaction.notes || '',
    tags: Array.isArray(transaction.tags)
      ? transaction.tags.join(', ')
      : '',
    pendingStatus: Number(transaction.pendingStatus) === 1 ? 1 : 0,
    category,
    toaccount: resolveEntityId(transaction.targetAccountId),
    debttype: normalizeDebtTypeForForm(transaction.debtType, type),
    partyId: resolveEntityId(transaction.partyId),
  };
};

/**
 * Accounts that take new entries. `keepIds` stay listed so that editing an item
 * does not lose the account it already uses.
 */
export const activeAccounts = (accounts, ...keepIds) =>
  (accounts || []).filter(
    (a) =>
      !a.isDeleted &&
      (Number(a.isActive ?? 1) === 1 || keepIds.includes(resolveEntityId(a))),
  );

/**
 * Accounts money can be spent from: not an investment, which is put into or redeemed, not paid from.
 * Transfers use `activeAccounts` instead, so an SIP can still go in and a redemption come out.
 * `keepIds` stay listed so editing an old entry keeps its account.
 */
export const spendableAccounts = (accounts, ...keepIds) =>
  activeAccounts(accounts, ...keepIds).filter(
    (a) => a.type !== 'INVESTMENT' || keepIds.includes(resolveEntityId(a)),
  );

export const mergeAccountOptions = (accounts, transaction) => {
  const active = activeAccounts(accounts);

  if (!transaction) return active;

  const merged = [...active];
  const seen = new Set(active.map((a) => resolveEntityId(a)));

  const appendIfMissing = (ref) => {
    const id = resolveEntityId(ref);
    if (!id || seen.has(id)) return;
    seen.add(id);
    merged.unshift({
      id,
      publicId: id,
      name: ref?.name || 'Account',
      isActive: 0,
    });
  };

  appendIfMissing(transaction.accountId);
  appendIfMissing(transaction.targetAccountId);

  return merged;
};

export const mergeCategoryOptions = (groupedCategories, transactionType, transaction) => {
  const type = (transactionType || 'expense').toUpperCase();
  const list = [];
  const seen = new Set();

  const appendCategory = (cat) => {
    if (!cat) return;
    const catId = resolveEntityId(cat);
    if (!catId || seen.has(catId)) return;
    seen.add(catId);
    list.push({
      ...cat,
      id: catId,
      publicId: catId,
      name: cat.name || 'Category',
      type: cat.type || type,
    });
  };

  // Current transaction type list first
  (groupedCategories?.[type] || []).forEach(appendCategory);

  // Linked category may belong to another type (Opening Balance is INCOME)
  const linked = findCategoryInGroups(groupedCategories, transaction?.categoryId);
  if (linked) appendCategory(linked);

  if (typeof transaction?.categoryId === 'object' && transaction.categoryId?.name) {
    appendCategory(transaction.categoryId);
  }

  if (isOpeningBalanceTransaction(transaction)) {
    appendCategory(findCategoryByName(groupedCategories, 'Opening Balance'));
  }

  return list;
};
