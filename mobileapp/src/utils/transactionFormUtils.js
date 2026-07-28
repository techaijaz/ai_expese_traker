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
    return Number(account.creditLimit || 0) + bal;
  }
  return bal;
};

export const isOpeningBalanceTransaction = (transaction) => {
  const title = (transaction?.title || transaction?.description || '')
    .trim()
    .toLowerCase();
  return title === 'opening balance' || title === 'initial balance';
};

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

export const mergeAccountOptions = (accounts, transaction) => {
  const active = (accounts || []).filter(
    (a) => Number(a.isActive ?? 1) === 1 && !a.isDeleted,
  );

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

  (groupedCategories?.[type] || []).forEach(appendCategory);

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

export const buildEditFormValues = (transaction, groupedCategories = null) => {
  if (!transaction) return null;

  const type = normalizeTransactionType(transaction.type);
  let categoryId = resolveEntityId(transaction.categoryId);

  if (!categoryId && groupedCategories) {
    const linked = findCategoryInGroups(groupedCategories, transaction.categoryId);
    if (linked) categoryId = resolveEntityId(linked);
  }

  if (!categoryId && isOpeningBalanceTransaction(transaction) && groupedCategories) {
    const openingCategory = findCategoryByName(groupedCategories, 'Opening Balance');
    if (openingCategory) categoryId = resolveEntityId(openingCategory);
  }

  return {
    type,
    amount: String(transaction.amount || ''),
    description: transaction.title || transaction.description || '',
    notes: transaction.notes || '',
    tags: (transaction.tags || []).join(', '),
    pendingStatus: Number(transaction.pendingStatus) === 1 ? 1 : 0,
    accountId: resolveEntityId(transaction.accountId),
    targetAccountId: resolveEntityId(transaction.targetAccountId),
    categoryId,
    partyId: resolveEntityId(transaction.partyId),
    debtType: normalizeDebtTypeForForm(transaction.debtType, type),
    date: transaction.date ? new Date(transaction.date) : new Date(),
  };
};
