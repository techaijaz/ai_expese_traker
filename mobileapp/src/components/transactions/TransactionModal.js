import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { X, Calendar, ChevronDown, ChevronUp, CheckCircle, Clock } from 'lucide-react-native';
import Button from '../common/Button';
import useAccounts from '../../hooks/useAccounts';
import useCategories from '../../hooks/useCategories';
import useExpenses from '../../hooks/useExpenses';
import { useTheme } from '../../context/ThemeContext';
import SettingsSelectModal, { SettingsSelectTrigger } from '../settings/SettingsSelectModal';
import AddCategoryModal from '../categories/AddCategoryModal';
import AddPartyModal from './AddPartyModal';
import PartyService from '../../services/PartyService';
import CategoryService from '../../services/CategoryService';
import {
  buildEditFormValues,
  mergeAccountOptions,
  mergeCategoryOptions,
  normalizeDebtTypeForForm,
  normalizeTransactionType,
  resolveEntityId,
  findCategoryByName,
  getAvailableToSpend,
  isOpeningBalanceTransaction,
} from '../../utils/transactionFormUtils';

const TAB_CONFIG = {
  expense: {
    label: '💸 Expense',
    activeColor: '#EF4444',
    bg: 'rgba(239,68,68,0.1)',
    border: 'rgba(239,68,68,0.25)',
  },
  income: {
    label: '💵 Income',
    activeColor: '#22C55E',
    bg: 'rgba(34,197,94,0.1)',
    border: 'rgba(34,197,94,0.25)',
  },
  transfer: {
    label: '⇄ Transfer',
    activeColor: '#6366F1',
    bg: 'rgba(99,102,241,0.1)',
    border: 'rgba(99,102,241,0.25)',
  },
  debt: {
    label: '🤝 Debt',
    activeColor: '#F59E0B',
    bg: 'rgba(245,158,11,0.1)',
    border: 'rgba(245,158,11,0.25)',
  },
};

const TAB_KEYS = Object.keys(TAB_CONFIG);

const formatAmount = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val || 0);

const formatDate = (date) => {
  if (!date) return 'Select Date';
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return 'Select Date';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const toDateInput = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
};

const restrictDecimals = (value, places = 2) => {
  const parts = value.split('.');
  if (parts.length > 2) return parts[0] + '.' + parts.slice(1).join('');
  if (parts[1] && parts[1].length > places) {
    return `${parts[0]}.${parts[1].slice(0, places)}`;
  }
  return value;
};

const idOf = (item) => String(item?.publicId || item?.id || '');

export default function TransactionModal({
  visible,
  onClose,
  editTransaction = null,
  onSuccess,
}) {
  const { colors } = useTheme();
  const { accounts, refresh: refreshAccounts } = useAccounts();
  const { grouped, refresh: refreshCategories } = useCategories();
  const { addTransaction, updateTransaction } = useExpenses();

  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState('');
  const [pendingStatus, setPendingStatus] = useState(0);
  const [accountId, setAccountId] = useState('');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [partyId, setPartyId] = useState('');
  const [debtType, setDebtType] = useState('');
  const [date, setDate] = useState(new Date());
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [parties, setParties] = useState([]);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [targetAccountModalOpen, setTargetAccountModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [isAddPartyOpen, setIsAddPartyOpen] = useState(false);
  const [categorySaving, setCategorySaving] = useState(false);
  const [partySaving, setPartySaving] = useState(false);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => Number(a.isActive ?? 1) === 1 && !a.isDeleted),
    [accounts],
  );

  const accountOptions = useMemo(
    () => mergeAccountOptions(accounts, editTransaction),
    [accounts, editTransaction],
  );

  const targetAccountOptions = useMemo(
    () => accountOptions.filter((a) => idOf(a) !== String(accountId)),
    [accountOptions, accountId],
  );

  const categoryOptions = useMemo(
    () => mergeCategoryOptions(grouped, type, editTransaction),
    [grouped, type, editTransaction],
  );

  const selectedAccount = accountOptions.find((a) => idOf(a) === String(accountId));
  const accountBalance = selectedAccount ? Number(selectedAccount.balance || 0) : 0;

  const effectiveBalance = useMemo(() => {
    let balance = accountBalance;
    if (editTransaction && editTransaction.type?.toLowerCase() === 'expense') {
      const originalAccountId = String(
        editTransaction.accountId?.publicId ||
          editTransaction.accountId?.id ||
          editTransaction.accountId ||
          '',
      );
      if (String(accountId) === originalAccountId) {
        balance += Number(editTransaction.amount || 0);
      }
    }
    return balance;
  }, [accountBalance, editTransaction, accountId]);

  const availableToSpend = useMemo(
    () => getAvailableToSpend(selectedAccount, effectiveBalance),
    [selectedAccount, effectiveBalance],
  );

  const displayAvailable = useMemo(
    () => getAvailableToSpend(selectedAccount, accountBalance),
    [selectedAccount, accountBalance],
  );

  const selectedParty = useMemo(
    () => parties.find((p) => idOf(p) === String(partyId)),
    [parties, partyId],
  );

  const isTransfer = type === 'transfer';
  const isDebt = type === 'debt';
  const isRepayment = type === 'repayment';
  const isPartyType = isDebt || isRepayment;

  const resetForm = useCallback(() => {
    const defaultAccount = activeAccounts.find((a) => a.isDefault);
    setType('expense');
    setAmount('');
    setDescription('');
    setNotes('');
    setTags('');
    setPendingStatus(0);
    setAccountId(defaultAccount ? idOf(defaultAccount) : '');
    setTargetAccountId('');
    setCategoryId('');
    setPartyId('');
    setDebtType('');
    setDate(new Date());
    setShowAdvanced(false);
    setError('');
  }, [activeAccounts]);

  const loadParties = useCallback(async () => {
    try {
      const res = await PartyService.getAll();
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      setParties(Array.isArray(list) ? list : []);
    } catch {
      setParties([]);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    loadParties();

    if (editTransaction) {
      const values = buildEditFormValues(editTransaction, grouped);
      if (!values) return;

      setType(values.type);
      setAmount(values.amount);
      setDescription(values.description);
      setNotes(values.notes);
      setTags(values.tags);
      setPendingStatus(values.pendingStatus);
      setAccountId(values.accountId);
      setTargetAccountId(values.targetAccountId);
      setCategoryId(values.categoryId);
      setPartyId(values.partyId);
      setDebtType(values.debtType);
      setDate(values.date);
      setShowAdvanced(
        Boolean(values.notes || values.tags || Number(values.pendingStatus) === 1),
      );
    } else {
      resetForm();
    }
  }, [visible, editTransaction, resetForm, loadParties, accounts.length, grouped]);

  useEffect(() => {
    if (!visible || editTransaction || accountId || !activeAccounts.length) return;
    const defaultAccount = activeAccounts.find((a) => a.isDefault) || activeAccounts[0];
    if (defaultAccount) setAccountId(idOf(defaultAccount));
  }, [visible, editTransaction, activeAccounts, accountId]);

  const handleTypeChange = (nextType) => {
    setType(nextType);
    setCategoryId('');
    setTargetAccountId('');
    if (nextType === 'debt') setDebtType('LENT');
    else setDebtType('');
    setError('');
  };

  const handleClose = () => {
    resetForm();
    onClose?.();
  };

  const validate = () => {
    const parsedAmount = parseFloat(amount);
    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      return 'Amount must be positive';
    }
    if (!accountId) return 'Account is required';
    if (['expense', 'income'].includes(type) && !categoryId) {
      if (!isOpeningBalanceTransaction({ title: description })) {
        return 'Classification is required';
      }
    }
    if (type === 'transfer') {
      if (!targetAccountId) return 'Target account is required';
      if (String(accountId) === String(targetAccountId)) {
        return 'Source and Target Account cannot be same';
      }
    }
    if (type === 'debt' || type === 'repayment') {
      if (!partyId) return 'Party is required';
      if (!debtType) {
        return type === 'repayment'
          ? 'Please select repayment direction'
          : 'Please select Lent or Borrowed';
      }
    }
    if (type === 'expense' && parsedAmount > availableToSpend) {
      const isCreditCard = selectedAccount?.type === 'CREDIT_CARD';
      return isCreditCard
        ? `Insufficient credit limit. Available: ${formatAmount(availableToSpend)}`
        : `Insufficient balance. Available: ${formatAmount(availableToSpend)}`;
    }
    return '';
  };

  const handleSubmit = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');

    const selectedCategory = categoryOptions.find((c) => idOf(c) === String(categoryId));
    const selectedPartyName = parties.find((p) => idOf(p) === String(partyId))?.name;
    const defaultTitle =
      selectedCategory?.name ||
      selectedPartyName ||
      (type === 'transfer' ? 'Transfer' : 'Transaction');

    const payload = {
      date,
      accountId,
      type,
      amount: parseFloat(amount),
      title: description?.trim() || defaultTitle,
      categoryId: categoryId || null,
      notes: notes || '',
      tags: tags
        ? tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
      pendingStatus: Number(pendingStatus) === 1 ? 1 : 0,
    };

    if (type === 'transfer') payload.targetAccountId = targetAccountId || null;
    if (type === 'debt' || type === 'repayment') {
      payload.partyId = partyId || null;
      payload.debtType = debtType?.toUpperCase() || null;
      payload.categoryId = null;
    }

    if (isOpeningBalanceTransaction({ title: payload.title })) {
      const openingCategory = findCategoryByName(grouped, 'Opening Balance');
      if (openingCategory) {
        payload.categoryId = resolveEntityId(openingCategory);
      }
    }

    try {
      const txId = editTransaction?.publicId || editTransaction?.id;
      const res = editTransaction
        ? await updateTransaction(txId, payload)
        : await addTransaction(payload);

      if (res?.success !== false) {
        await refreshAccounts();
        onSuccess?.();
        handleClose();
      } else {
        setError(res?.message || 'Failed to save transaction.');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save transaction.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddCategory = async (data) => {
    setCategorySaving(true);
    try {
      const res = await CategoryService.create(data);
      if (res.success) {
        await refreshCategories();
        const created = res.data?.category || res.data;
        const newId = idOf(created);
        if (newId) setCategoryId(newId);
        setIsAddCategoryOpen(false);
      } else {
        Alert.alert('Error', res.message || 'Failed to create category');
      }
    } finally {
      setCategorySaving(false);
    }
  };

  const handleAddParty = async ({ name, relation }) => {
    setPartySaving(true);
    try {
      const res = await PartyService.create({ name, relation });
      const party = res?.data?.party || res?.data || res;
      const newParty = party?.name ? party : { name, relation, publicId: party?.publicId, id: party?.id };
      setParties((prev) => [newParty, ...prev]);
      const newId = idOf(newParty);
      if (newId) setPartyId(newId);
      setIsAddPartyOpen(false);
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to create contact');
    } finally {
      setPartySaving(false);
    }
  };

  const activeCfg = TAB_CONFIG[type] || TAB_CONFIG.expense;
  const activeIdx = TAB_KEYS.indexOf(type);
  const accountLabel =
    accountOptions.find((a) => idOf(a) === String(accountId))?.name || 'Select Account';
  const targetLabel =
    targetAccountOptions.find((a) => idOf(a) === String(targetAccountId))?.name || 'Select Target';
  const categoryLabel =
    categoryOptions.find((c) => idOf(c) === String(categoryId))?.name || 'Select Category';
  const partyLabel =
    parties.find((p) => idOf(p) === String(partyId))?.name || 'Select Party';

  const dateOptions = useMemo(() => {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return [
      { value: toDateInput(today), label: `Today — ${formatDate(today)}` },
      { value: toDateInput(yesterday), label: `Yesterday — ${formatDate(yesterday)}` },
    ];
  }, []);

  const FieldLabel = ({ children, right }) => (
    <View className="flex-row items-center justify-between mb-2 ml-1">
      <Text className="text-[10px] font-bold uppercase tracking-widest" style={{ color: colors.text3 }}>
        {children}
      </Text>
      {right}
    </View>
  );

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
        >
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
            <View
              className="rounded-t-[32px] px-6 pt-3 pb-8 max-h-[92%]"
              style={{ backgroundColor: colors.bg2, borderTopWidth: 1, borderColor: colors.border }}
            >
              <View className="w-12 h-1.5 rounded-full self-center mb-5" style={{ backgroundColor: colors.bg4 }} />

              <View className="flex-row items-center justify-between mb-4">
                <View className="flex-row items-center gap-3 flex-1">
                  <View
                    className="w-11 h-11 rounded-2xl items-center justify-center"
                    style={{ backgroundColor: `${colors.primary}22` }}
                  >
                    <Text className="text-xl">{editTransaction ? '✏️' : '💳'}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-xl font-black" style={{ color: colors.text }}>
                      {editTransaction ? 'Edit Record' : 'New Transaction'}
                    </Text>
                    <Text className="text-[11px] mt-0.5" style={{ color: colors.text3 }}>
                      Design your financial record below.
                    </Text>
                  </View>
                </View>
                <TouchableOpacity onPress={handleClose} className="p-2">
                  <X size={20} color={colors.text3} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {/* Type tabs */}
                <View
                  className="flex-row p-1 rounded-2xl mb-5 gap-1 relative overflow-hidden"
                  style={{ backgroundColor: colors.bg3, borderWidth: 1.5, borderColor: activeCfg.border }}
                >
                  <View
                    style={{
                      position: 'absolute',
                      top: 4,
                      bottom: 4,
                      left: `${activeIdx * 25 + 1}%`,
                      width: '23%',
                      backgroundColor: activeCfg.bg,
                      borderWidth: 1.5,
                      borderColor: activeCfg.border,
                      borderRadius: 10,
                    }}
                  />
                  {TAB_KEYS.map((key) => {
                    const cfg = TAB_CONFIG[key];
                    const isActive = type === key;
                    return (
                      <TouchableOpacity
                        key={key}
                        onPress={() => handleTypeChange(key)}
                        className="flex-1 py-2.5 rounded-xl items-center z-10"
                      >
                        <Text
                          className="text-[10px] font-black uppercase tracking-wider text-center"
                          style={{ color: isActive ? cfg.activeColor : colors.text3 }}
                        >
                          {cfg.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {error ? (
                  <Text className="text-red text-sm mb-3 font-medium">{error}</Text>
                ) : null}

                {/* Amount */}
                <FieldLabel>Amount to Process</FieldLabel>
                <View
                  className="flex-row items-center gap-3 p-4 rounded-2xl border mb-5"
                  style={{ backgroundColor: colors.bg3, borderColor: colors.border }}
                >
                  <Text className="text-2xl font-extrabold" style={{ color: colors.primary }}>
                    ₹
                  </Text>
                  <TextInput
                    value={amount}
                    onChangeText={(v) => setAmount(restrictDecimals(v.replace(/[^0-9.]/g, '')))}
                    placeholder="0.00"
                    placeholderTextColor={`${colors.text3}33`}
                    keyboardType="decimal-pad"
                    className="flex-1 text-2xl font-black"
                    style={{ color: colors.text }}
                  />
                </View>

                {/* Date + Classification */}
                <View className="flex-row gap-3 mb-4">
                  <View className="flex-1">
                    <FieldLabel>Process Date</FieldLabel>
                    <TouchableOpacity
                      onPress={() => setDateModalOpen(true)}
                      className="flex-row items-center h-12 px-4 rounded-xl border"
                      style={{ backgroundColor: colors.bg3, borderColor: colors.border }}
                    >
                      <Calendar size={16} color={colors.primary} />
                      <Text className="text-sm font-semibold ml-3" style={{ color: colors.text }}>
                        {formatDate(date)}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View className="flex-1">
                    <FieldLabel
                      right={
                        <TouchableOpacity
                          onPress={() =>
                            isPartyType ? setIsAddPartyOpen(true) : setIsAddCategoryOpen(true)
                          }
                        >
                          <Text className="text-[10px] font-black uppercase" style={{ color: colors.primary }}>
                            + New
                          </Text>
                        </TouchableOpacity>
                      }
                    >
                      {isPartyType ? 'Liable Party' : 'Classification'}
                    </FieldLabel>
                    {isPartyType ? (
                      <SettingsSelectTrigger
                        label="Select Party"
                        value={partyLabel}
                        onPress={() => setPartyModalOpen(true)}
                      />
                    ) : (
                      <SettingsSelectTrigger
                        label="Select Category"
                        value={categoryLabel}
                        onPress={() => setCategoryModalOpen(true)}
                      />
                    )}
                  </View>
                </View>

                {/* Source account */}
                <FieldLabel
                  right={
                    selectedAccount ? (
                      <Text className="text-[10px] font-bold" style={{ color: colors.primary }}>
                        {selectedAccount.type === 'CREDIT_CARD' ? 'Avail' : 'Bal'}:{' '}
                        {formatAmount(displayAvailable)}
                      </Text>
                    ) : null
                  }
                >
                  Source Account
                </FieldLabel>
                <View className="mb-4">
                  <SettingsSelectTrigger
                    label="Select Account"
                    value={accountLabel}
                    onPress={() => setAccountModalOpen(true)}
                  />
                </View>

                {/* Target account */}
                {isTransfer && (
                  <View className="mb-4">
                    <FieldLabel>Target Account</FieldLabel>
                    <SettingsSelectTrigger
                      label="Select Target"
                      value={targetLabel}
                      onPress={() => setTargetAccountModalOpen(true)}
                    />
                  </View>
                )}

                {/* Debt direction */}
                {(isDebt || isRepayment) && (
                  <View className="mb-4">
                    <FieldLabel>Direction</FieldLabel>
                    <View className="flex-row gap-3">
                      {(isRepayment
                        ? [
                            { value: 'REPAY_IN', label: '📥 Received', hint: 'They paid you' },
                            { value: 'REPAY_OUT', label: '📤 Paid back', hint: 'You paid them' },
                          ]
                        : [
                            { value: 'LENT', label: '💸 Lent', hint: 'You gave' },
                            { value: 'BORROWED', label: '🤝 Borrow', hint: 'You took' },
                          ]
                      ).map((opt) => (
                        <TouchableOpacity
                          key={opt.value}
                          onPress={() => setDebtType(opt.value)}
                          className="flex-1 py-3 px-2 rounded-xl border items-center"
                          style={{
                            backgroundColor: debtType === opt.value ? 'rgba(245,158,11,0.1)' : colors.bg3,
                            borderColor: debtType === opt.value ? 'rgba(245,158,11,0.35)' : colors.border,
                          }}
                        >
                          <Text
                            className="text-[13px] font-bold"
                            style={{ color: debtType === opt.value ? '#F59E0B' : colors.text3 }}
                          >
                            {opt.label}
                          </Text>
                          <Text className="text-[9px] opacity-70 mt-0.5" style={{ color: colors.text3 }}>
                            {opt.hint}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {/* Party balance card */}
                {isPartyType && selectedParty && (
                  <View
                    className="flex-row items-center gap-3 px-4 py-3 rounded-2xl border mb-4"
                    style={{
                      backgroundColor:
                        (selectedParty.netDebt || 0) >= 0
                          ? 'rgba(34,197,94,0.1)'
                          : 'rgba(239,68,68,0.1)',
                      borderColor:
                        (selectedParty.netDebt || 0) >= 0
                          ? 'rgba(34,197,94,0.25)'
                          : 'rgba(239,68,68,0.25)',
                    }}
                  >
                    <Text className="text-xl">
                      {(selectedParty.netDebt || 0) === 0
                        ? '✅'
                        : (selectedParty.netDebt || 0) > 0
                          ? '📥'
                          : '📤'}
                    </Text>
                    <View className="flex-1">
                      <Text
                        className="text-[10px] font-bold uppercase tracking-wider mb-0.5"
                        style={{
                          color: (selectedParty.netDebt || 0) >= 0 ? '#22C55E' : '#EF4444',
                        }}
                      >
                        Balance with {selectedParty.name}
                      </Text>
                      <Text
                        className="text-sm font-black"
                        style={{
                          color: (selectedParty.netDebt || 0) >= 0 ? '#22C55E' : '#EF4444',
                        }}
                      >
                        {(selectedParty.netDebt || 0) === 0
                          ? 'No balance'
                          : (selectedParty.netDebt || 0) > 0
                            ? `+${formatAmount(selectedParty.netDebt)} — ${selectedParty.name} owes you`
                            : `${formatAmount(selectedParty.netDebt)} — You owe ${selectedParty.name}`}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Description */}
                <FieldLabel>Description / Note</FieldLabel>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="What was this for? (Optional)"
                  placeholderTextColor={`${colors.text3}33`}
                  className="h-11 px-4 rounded-xl border text-sm font-medium mb-4"
                  style={{ backgroundColor: colors.bg3, borderColor: colors.border, color: colors.text }}
                />

                {/* Advanced toggle */}
                <TouchableOpacity
                  onPress={() => setShowAdvanced(!showAdvanced)}
                  className="flex-row items-center gap-2 mb-4"
                >
                  {showAdvanced ? (
                    <ChevronUp size={16} color={colors.text3} />
                  ) : (
                    <ChevronDown size={16} color={colors.text3} />
                  )}
                  <Text className="text-[10px] font-bold uppercase tracking-widest" style={{ color: colors.text3 }}>
                    {showAdvanced ? 'Hide Extra Details' : 'Add Notes, Tags or Status'}
                  </Text>
                </TouchableOpacity>

                {showAdvanced && (
                  <View className="mb-4">
                    <FieldLabel>Additional Notes</FieldLabel>
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="Any specific details you want to remember…"
                      placeholderTextColor={`${colors.text3}33`}
                      multiline
                      numberOfLines={3}
                      className="px-4 py-3 rounded-2xl border text-sm font-medium mb-4"
                      style={{
                        backgroundColor: colors.bg3,
                        borderColor: colors.border,
                        color: colors.text,
                        minHeight: 64,
                        textAlignVertical: 'top',
                      }}
                    />

                    <FieldLabel>Tags</FieldLabel>
                    <TextInput
                      value={tags}
                      onChangeText={setTags}
                      placeholder="food, travel, rent…"
                      placeholderTextColor={`${colors.text3}33`}
                      className="h-11 px-4 rounded-xl border text-sm font-medium mb-4"
                      style={{ backgroundColor: colors.bg3, borderColor: colors.border, color: colors.text }}
                    />

                    <FieldLabel>Status</FieldLabel>
                    <TouchableOpacity
                      onPress={() => setPendingStatus(Number(pendingStatus) === 1 ? 0 : 1)}
                      className="flex-row items-center gap-3 h-11 px-4 rounded-xl border"
                      style={{
                        backgroundColor:
                          Number(pendingStatus) === 1 ? 'rgba(245,158,11,0.1)' : colors.bg3,
                        borderColor:
                          Number(pendingStatus) === 1 ? 'rgba(245,158,11,0.35)' : colors.border,
                      }}
                    >
                      {Number(pendingStatus) === 1 ? (
                        <Clock size={18} color="#F59E0B" />
                      ) : (
                        <CheckCircle size={18} color={colors.text3} />
                      )}
                      <Text
                        className="text-sm font-semibold"
                        style={{ color: Number(pendingStatus) === 1 ? '#F59E0B' : colors.text3 }}
                      >
                        {Number(pendingStatus) === 1 ? 'Pending' : 'Completed'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>

              <View className="flex-row gap-3 mt-4">
                <Button variant="outline" className="flex-1" onPress={handleClose} textClassName="normal-case">
                  Cancel
                </Button>
                <Button
                  className="flex-[2]"
                  onPress={handleSubmit}
                  loading={loading}
                  textClassName="normal-case"
                >
                  {editTransaction ? 'Update Record' : 'Save Entry'}
                </Button>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <SettingsSelectModal
        visible={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title="Source Account"
        options={accountOptions.map((a) => ({
          value: idOf(a),
          label: `${a.name}${a.isDefault ? ' ★' : ''}${Number(a.isActive) !== 1 ? ' (inactive)' : ''}`,
        }))}
        selectedValue={accountId}
        onSelect={setAccountId}
      />

      <SettingsSelectModal
        visible={targetAccountModalOpen}
        onClose={() => setTargetAccountModalOpen(false)}
        title="Target Account"
        options={targetAccountOptions.map((a) => ({
          value: idOf(a),
          label: a.name,
        }))}
        selectedValue={targetAccountId}
        onSelect={setTargetAccountId}
      />

      <SettingsSelectModal
        visible={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title="Classification"
        options={categoryOptions.map((c) => ({
          value: idOf(c),
          label: c.name,
        }))}
        selectedValue={categoryId}
        onSelect={setCategoryId}
      />

      <SettingsSelectModal
        visible={partyModalOpen}
        onClose={() => setPartyModalOpen(false)}
        title="Counterparty"
        options={parties.map((p) => ({
          value: idOf(p),
          label: `${p.name}${p.relation ? ` • ${p.relation}` : ''}${
            p.netDebt != null ? ` • Bal: ${formatAmount(p.netDebt)}` : ''
          }`,
        }))}
        selectedValue={partyId}
        onSelect={setPartyId}
      />

      <SettingsSelectModal
        visible={dateModalOpen}
        onClose={() => setDateModalOpen(false)}
        title="Process Date"
        options={dateOptions}
        selectedValue={toDateInput(date)}
        onSelect={(v) => setDate(new Date(v))}
      />

      <AddCategoryModal
        visible={isAddCategoryOpen}
        onClose={() => setIsAddCategoryOpen(false)}
        onSave={handleAddCategory}
        loading={categorySaving}
        defaultType={type?.toUpperCase() || 'EXPENSE'}
      />

      <AddPartyModal
        visible={isAddPartyOpen}
        onClose={() => setIsAddPartyOpen(false)}
        onSave={handleAddParty}
        loading={partySaving}
      />
    </>
  );
}
