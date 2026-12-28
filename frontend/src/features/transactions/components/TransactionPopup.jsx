import { useEffect, useState, useRef, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Undo2, UserPlus } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { z } from 'zod';
import transactionSchemaObj from '@/schema/transactionSchema';
const { popupTransactionSchema } = transactionSchemaObj;
import useApi from '@/hooks/useApi';
import {
  addTransaction,
  updateTransaction,
} from '@/features/transactions/state/transactionSlice';
import useFormat from '@/hooks/useFormat';
import AddCategoryPopup from '@/features/categories/components/AddCategoryPopup';
import { updateAccount } from '@/features/accounts/state/accountSlice';
import api from '@/utils/httpMethods';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useMediaQuery } from '@/hooks/use-media-query';
import { restrictDecimals, moneyProps, toMoneyText } from '@/utils/format';
import AddPartyPopup from '@/features/settings/components/AddPartyPopup';
import { closedNote, moveOf, openFirst, personLabel } from '@/features/loans/closedParty';
import {
  buildEditFormValues,
  findCategoryByName,
  getAvailableToSpend,
  isOpeningBalanceTransaction,
  mergeAccountOptions,
  mergeCategoryOptions,
  resolveEntityId,
  spendableAccounts,
  selectFieldValue,
} from '@/utils/transactionFormUtils';
import { setCategories } from '@/features/categories/state/categorySlice';


const TYPES = [
  { value: 'expense', label: 'Expense', Icon: ArrowUpRight },
  { value: 'income', label: 'Income', Icon: ArrowDownLeft },
  { value: 'transfer', label: 'Transfer', Icon: ArrowLeftRight },
  { value: 'debt', label: 'Debt', Icon: UserPlus },
  { value: 'repayment', label: 'Repay', Icon: Undo2 },
];

const TransactionPopup = ({
  open,
  setOpen,
  onSuccess,
  editTransaction = null,
  prefill = null,
}) => {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const dispatch = useDispatch();
  const { accounts = [] } = useSelector((state) => state.accounts);
  const groupedCategories = useSelector(
    (state) => state.category?.categories,
  ) || { INCOME: [], EXPENSE: [], TRANSFER: [] };
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [isAddPartyOpen, setIsAddPartyOpen] = useState(false);
  const [parties, setParties] = useState([]);
  const [dateOpen, setDateOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const { data: transData, loading, makeRequest } = useApi();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
    setValue,
    getValues,
    control,
  } = useForm({
    resolver: zodResolver(popupTransactionSchema),
    mode: 'onChange',
    defaultValues: {
      type: 'expense',
      date: new Date(),
      amount: '',
      account: '',
      description: '',
      notes: '',
      tags: '',
      pendingStatus: 0,
      category: '',
      toaccount: '',
      debttype: '',
      partyId: '',
    },
  });

  const { formatAmount, formatDate, currencySymbol, decimalPlaces } =
    useFormat();

  const transactionType = watch('type');
  const selectedAccountId = watch('account');
  const pendingStatus = watch('pendingStatus');

  const activeAccounts = useMemo(() => 
    accounts.filter((a) => Number(a.isActive) === 1 && !a.isDeleted),
    [accounts]
  );

  const accountOptions = useMemo(
    () => mergeAccountOptions(accounts, editTransaction),
    [accounts, editTransaction],
  );

  // Money going out (an expense, money lent, a repayment you make) is paid from a spendable account;
  // transfers and money coming in keep every account
  const debtNow = watch('debttype');
  const paysOut =
    transactionType === 'expense' ||
    (transactionType === 'debt' && debtNow === 'LENT') ||
    (transactionType === 'repayment' && debtNow === 'REPAY_OUT');
  const ownAccountId = editTransaction ? String(resolveEntityId(editTransaction.accountId)) : '';
  const fromOptions = useMemo(
    () =>
      paysOut
        ? accountOptions.filter((a) => a.type !== 'INVESTMENT' || String(resolveEntityId(a)) === ownAccountId)
        : accountOptions,
    [accountOptions, paysOut, ownAccountId],
  );

  // Switching to money going out while an investment is chosen: move to a spendable account
  useEffect(() => {
    if (!paysOut || !selectedAccountId || String(selectedAccountId) === ownAccountId) return;
    const chosen = accountOptions.find((a) => String(resolveEntityId(a)) === String(selectedAccountId));
    if (chosen?.type !== 'INVESTMENT') return;
    const spendable = spendableAccounts(accounts);
    const next = spendable.find((a) => a.isDefault) || spendable[0];
    setValue('account', next ? String(resolveEntityId(next)) : '');
  }, [paysOut, selectedAccountId, ownAccountId, accountOptions, accounts, setValue]);

  const targetAccountOptions = useMemo(() => 
    accountOptions.filter((a) => String(resolveEntityId(a)) !== String(selectedAccountId)),
    [accountOptions, selectedAccountId]
  );

  const debtType = watch('debttype');
  const selectedPartyId = watch('partyId');
  const isTransfer = transactionType === 'transfer';
  const isDebt = transactionType === 'debt';
  const isRepayment = transactionType === 'repayment';
  const isPartyType = isDebt || isRepayment;

  const selectedParty = useMemo(
    () => parties.find((p) => String(resolveEntityId(p)) === String(selectedPartyId)),
    [parties, selectedPartyId],
  );

  const categoryOptions = useMemo(
    () => mergeCategoryOptions(groupedCategories, transactionType, editTransaction),
    [groupedCategories, transactionType, editTransaction],
  );

  // open people first; a closed one stays pickable, for paying back what is on record
  const filteredParties = useMemo(() => openFirst(parties), [parties]);

  const amountNow = watch('amount');
  // an entry being edited has already moved this person's balance, so only its change is judged
  const alreadyMoved =
    editTransaction && String(resolveEntityId(editTransaction.partyId) || '') === String(selectedPartyId)
      ? moveOf(editTransaction.debtType, editTransaction.amount)
      : 0;
  const closedWarning = isPartyType && selectedParty ? closedNote(selectedParty, debtType, amountNow, formatAmount, alreadyMoved) : ''

  const selectedAccount = accountOptions.find(
    (a) => String(resolveEntityId(a)) === String(selectedAccountId),
  );
  const accountBalance = selectedAccount
    ? Number(selectedAccount.balance || 0)
    : 0;

  const effectiveBalance = useMemo(() => {
    let balance = accountBalance;
    if (editTransaction && editTransaction.type?.toLowerCase() === 'expense') {
      const originalAccountId = String(
        editTransaction.accountId?.publicId || 
        editTransaction.accountId?.id || 
        editTransaction.accountId || ''
      );
      if (String(selectedAccountId) === originalAccountId) {
        balance += Number(editTransaction.amount || 0);
      }
    }
    return balance;
  }, [accountBalance, editTransaction, selectedAccountId]);

  const availableToSpend = useMemo(
    () => getAvailableToSpend(selectedAccount, effectiveBalance),
    [selectedAccount, effectiveBalance],
  );

  const displayAvailable = useMemo(
    () => getAvailableToSpend(selectedAccount, accountBalance),
    [selectedAccount, accountBalance],
  );

  // What the form was last started with: an entry being edited, a prefill, or a new one
  const startedWith = useRef(null);

  useEffect(() => {
    if (!open) {
      startedWith.current = null;
      setShowAdvanced(false);
      return;
    }

    let values;
    if (editTransaction) {
      values = buildEditFormValues(editTransaction, groupedCategories);
      if (!values) return;
      values = { ...values, amount: toMoneyText(values.amount, decimalPlaces) };
    } else {
      const preferred = activeAccounts.find((a) => a.isDefault);
      const defaultAccount = preferred?.type === 'INVESTMENT' ? spendableAccounts(accounts)[0] : preferred;
      values = {
        type: 'expense',
        date: new Date(),
        amount: '',
        account: defaultAccount
          ? String(resolveEntityId(defaultAccount))
          : '',
        description: '',
        notes: '',
        tags: '',
        pendingStatus: 0,
        category: '',
        toaccount: '',
        debttype: '',
        partyId: '',
        ...prefill,
      };
    }

    const startingWith = editTransaction || prefill || 'new';
    if (startedWith.current !== startingWith) {
      startedWith.current = startingWith;
      reset(values);
      setShowAdvanced(
        Boolean(editTransaction && (values.notes || values.tags || Number(values.pendingStatus) === 1)),
      );
      return;
    }

    // Accounts or categories that arrive later only fill what is still empty,
    // so nothing the user has typed is ever replaced.
    if (getValues('type') !== values.type) return;
    for (const field of ['account', 'category', 'toaccount']) {
      if (!getValues(field) && values[field]) setValue(field, values[field]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editTransaction, prefill, accounts.length, groupedCategories]);

  useEffect(() => {
    if (!open || !editTransaction) return;

    const hasCategories =
      (groupedCategories.INCOME?.length || 0) +
        (groupedCategories.EXPENSE?.length || 0) +
        (groupedCategories.TRANSFER?.length || 0) >
      0;

    if (!hasCategories) {
      api
        .get('/categories')
        .then((res) => {
          const grouped = res?.data?.grouped || res?.grouped || res?.data || {};
          dispatch(setCategories(grouped));
        })
        .catch(() => {});
    }
  }, [open, editTransaction, groupedCategories, dispatch]);

  useEffect(() => {
    if (open) {
      const fetchData = async () => {
        try {
          const partyRes = await api.get('/parties');
          setParties(partyRes.data.data || partyRes.data || []);
        } catch (e) {
          console.error('Failed to fetch parties');
        }
      };
      fetchData();
    }
  }, [open]);

  const onSubmit = async (data) => {
    if (data.type === 'expense' && data.amount > availableToSpend) {
      const isCreditCard = selectedAccount?.type === 'CREDIT_CARD';
      toast.error(
        isCreditCard
          ? `Insufficient credit limit. Available: ${formatAmount(availableToSpend)}`
          : `Insufficient balance. Available: ${formatAmount(availableToSpend)}`,
      );
      return;
    }
    if (
      data.type === 'transfer' &&
      String(data.account) === String(data.toaccount)
    ) {
      toast.error('Choose two different accounts');
      return;
    }

    try {
      const url = editTransaction
        ? `/transactions/${editTransaction.publicId || editTransaction.id}`
        : '/transactions';
      const method = editTransaction ? 'patch' : 'post';

      const selectedCategory = categoryOptions.find(
        (c) => String(resolveEntityId(c)) === String(data.category),
      );
      const selectedPartyName = parties.find(
        (p) => String(resolveEntityId(p)) === String(data.partyId),
      )?.name;

      const defaultTitle =
        selectedCategory?.name ||
        selectedPartyName ||
        (data.type === 'transfer' ? 'Transfer' : 'Transaction');

      const payload = {
        date: data.date,
        accountId: data.account,
        type: data.type,
        amount: data.amount,
        title: data.description?.trim() || defaultTitle,
        categoryId: data.category || null,
        notes: data.notes || '',
        tags: data.tags
          ? data.tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
          : [],
        pendingStatus: Number(data.pendingStatus) === 1 ? 1 : 0,
      };

      if (
        isOpeningBalanceTransaction({ title: payload.title }) &&
        !payload.categoryId
      ) {
        const openingCategory = findCategoryByName(
          groupedCategories,
          'Opening Balance',
        );
        if (openingCategory) {
          payload.categoryId = resolveEntityId(openingCategory);
        }
      }

      if (payload.type === 'transfer') {
        payload.targetAccountId = data.toaccount || null;
      }

      if (payload.type === 'debt' || payload.type === 'repayment') {
        payload.partyId = data.partyId || null;
        payload.debtType = data.debttype?.toUpperCase() || null;
        payload.categoryId = null;
      }

      const res = await makeRequest({ url, method, data: payload });

      const transactionData =
        res?.data?.transaction ||
        res?.data?.data?.transaction ||
        res?.data?.data;
      if (transactionData) {
        if (editTransaction) {
          dispatch(updateTransaction(transactionData));
        } else {
          dispatch(addTransaction(transactionData));
        }
      }

      const updatedAccounts =
        res?.data?.updatedAccounts ||
        res?.data?.data?.updatedAccounts ||
        [];
      updatedAccounts.forEach((acc) => dispatch(updateAccount(acc)));

      toast.success(
        editTransaction ? 'Updated successfully!' : 'Transaction saved!',
      );
      await onSuccess?.();
      setOpen(false);
    } catch (error) {
      toast.error(
        `Failed to ${editTransaction ? 'update' : 'save'} transaction: ` +
          (error?.response?.data?.message || error?.message || 'Unknown error'),
      );
    }
  };

  const handleClose = () => setOpen(false);

  const formContent = (
    <form autoComplete="off" id="txn-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {/* ── Type Tabs ── */}
      <Tabs
        value={transactionType}
        onValueChange={(type) => {
          setValue('type', type);
          setValue('category', '');
          setValue('toaccount', '');
          if (type === 'debt') setValue('debttype', 'LENT');
          if (type === 'repayment') setValue('debttype', 'REPAY_IN');
        }}
      >
        <TabsList className="grid h-auto w-full grid-cols-5 gap-1 rounded-2xl bg-bg3 p-1">
          {TYPES.map(({ value, label, Icon }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="min-w-0 flex-col gap-1 rounded-xl px-0 py-2 text-[11px] font-bold text-text3 data-[state=active]:bg-accent data-[state=active]:text-white"
            >
              <Icon size={18} />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* ── Amount Input ── */}
      <div className="space-y-2">
        <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1">
          Amount
        </Label>
        <div
          className={cn(
            'flex items-center gap-3 p-4 bg-bg3 border rounded-2xl transition-all group focus-within:ring-2 focus-within:ring-accent/20 focus-within:border-accent/40',
            errors.amount ? 'border-red/50' : 'border-border',
          )}
        >
          <span className="text-2xl md:text-3xl font-extrabold text-accent">
            {currencySymbol}
          </span>
          <Input
            {...moneyProps(decimalPlaces, register('amount'))}
            type="text"
            autoComplete="off"
            onInput={(e) => {
              const nextValue = e.target.value.replace(/[^0-9.]/g, '');
              e.target.value = restrictDecimals(nextValue, decimalPlaces);
            }}
            className="flex-1 bg-transparent border-none shadow-none focus-visible:ring-0 text-2xl md:text-3xl font-black text-text placeholder:text-text3/20 w-full tracking-tight p-0 h-auto"
          />
        </div>
        {errors.amount && (
          <p className="text-[11px] font-medium text-red mt-1 ml-1">
            {errors.amount.message}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
        {/* Date */}
        <div className="space-y-2">
          <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1">
            Date
          </Label>
          <Controller
            name="date"
            control={control}
            render={({ field }) => (
              <Popover open={dateOpen} onOpenChange={setDateOpen} modal={false}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      'w-full justify-start text-left font-semibold h-12 px-4 bg-bg3 border-border rounded-xl hover:bg-bg4 transition-all text-sm group',
                      !field.value && 'text-text3/40',
                      errors.date && 'border-red/50',
                    )}
                  >
                    <span className="material-symbols-outlined mr-3 !text-[18px] text-accent group-hover:scale-110 transition-transform">
                      calendar_today
                    </span>
                    {field.value instanceof Date && !isNaN(field.value)
                      ? formatDate(field.value)
                      : 'Select Date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 border-[var(--border)] bg-[var(--bg-popup)] rounded-2xl shadow-2xl z-[5000] pointer-events-auto" align="start">
                  <Calendar
                    mode="single"
                    selected={field.value}
                    onSelect={(date) => {
                      if (date) {
                        field.onChange(date);
                        setDateOpen(false);
                      }
                    }}
                    initialFocus
                    className="p-3"
                  />
                </PopoverContent>
              </Popover>
            )}
          />
          {errors.date && (
            <p className="text-[11px] font-medium text-red">
              {errors.date.message}
            </p>
          )}
        </div>

        {/* Classification / Party */}
        <div className="space-y-2">
          <div className="flex justify-between items-center px-1">
            <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3">
              {isPartyType ? 'Person' : 'Category'}
            </Label>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                isPartyType ? setIsAddPartyOpen(true) : setIsAddCategoryOpen(true);
              }}
              className="text-[10px] text-accent font-black hover:underline uppercase tracking-wider"
            >
              + New
            </button>
          </div>
          {isPartyType ? (
            <Controller
              name="partyId"
              control={control}
              render={({ field }) => (
                <Select
                  onValueChange={field.onChange}
                  value={selectFieldValue(field.value)}
                >
                  <SelectTrigger
                    className={cn(
                      'h-12 bg-bg3 border-border rounded-xl text-sm font-semibold',
                      errors.partyId && 'border-red/50',
                    )}
                  >
                    <SelectValue placeholder="Select Party" />
                  </SelectTrigger>
                  <SelectContent className="z-[4000]">
                    {filteredParties.map((p) => (
                      <SelectItem key={resolveEntityId(p)} value={resolveEntityId(p)}>
                        {personLabel(p)} ({[p.relation, `Bal: ${formatAmount(p.netDebt || 0)}`].filter(Boolean).join(' • ')})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          ) : (
            <Controller
              name="category"
              control={control}
              render={({ field }) => (
                <Select
                  onValueChange={field.onChange}
                  value={selectFieldValue(field.value)}
                >
                  <SelectTrigger
                    className={cn(
                      'h-12 bg-bg3 border-border rounded-xl text-sm font-semibold',
                      errors.category && 'border-red/50',
                    )}
                  >
                    <SelectValue placeholder="Select Category" />
                  </SelectTrigger>
                  <SelectContent className="z-[4000]">
                    {categoryOptions.map((c) => (
                      <SelectItem
                        key={resolveEntityId(c)}
                        value={resolveEntityId(c)}
                      >
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          )}
          {(errors.partyId || errors.category) && (
            <p className="text-[11px] font-medium text-red">
              {errors.partyId?.message || errors.category?.message}
            </p>
          )}
        </div>

        {/* From account */}
        <div className="space-y-2">
          <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1 flex justify-between">
            From account
            {selectedAccount && (
              <span className="text-accent normal-case font-bold tracking-tight">
                {selectedAccount.type === 'CREDIT_CARD' ? 'Avail' : 'Bal'}:{' '}
                {formatAmount(displayAvailable)}
              </span>
            )}
          </Label>
          <Controller
            name="account"
            control={control}
            render={({ field }) => (
              <Select
                onValueChange={field.onChange}
                value={selectFieldValue(field.value)}
              >
                <SelectTrigger
                  className={cn(
                    'h-12 bg-bg3 border-border rounded-xl text-sm font-semibold',
                    errors.account && 'border-red/50',
                  )}
                >
                  <SelectValue placeholder="Select Account" />
                </SelectTrigger>
                <SelectContent className="z-[4000]">
                  {fromOptions.map((a) => (
                    <SelectItem
                      key={resolveEntityId(a)}
                      value={resolveEntityId(a)}
                    >
                      {a.name}
                      {a.isDefault ? ' ★' : ''}
                      {Number(a.isActive) !== 1 ? ' (inactive)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.account && (
            <p className="text-[11px] font-medium text-red">
              {errors.account.message}
            </p>
          )}
        </div>

        {/* To account (Transfer only) */}
        {isTransfer && (
          <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
            <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1">
              To account
            </Label>
            <Controller
              name="toaccount"
              control={control}
              render={({ field }) => (
                <Select
                  onValueChange={field.onChange}
                  value={selectFieldValue(field.value)}
                >
                  <SelectTrigger
                    className={cn(
                      'h-12 bg-bg3 border-border rounded-xl text-sm font-semibold',
                      errors.toaccount && 'border-red/50',
                    )}
                  >
                    <SelectValue placeholder="Select Target" />
                  </SelectTrigger>
                  <SelectContent className="z-[4000]">
                    {targetAccountOptions.map((a) => (
                      <SelectItem
                        key={resolveEntityId(a)}
                        value={resolveEntityId(a)}
                      >
                        {a.name}
                        {Number(a.isActive) !== 1 ? ' (inactive)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.toaccount && (
              <p className="text-[11px] font-medium text-red">
                {errors.toaccount?.message}
              </p>
            )}
          </div>
        )}
      </div>

      {/* ── Debt / Repayment Direction ── */}
      {(isDebt || isRepayment) && (
        <div className="space-y-2">
          <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1">
            Direction
          </Label>
          <div className="grid grid-cols-2 gap-3">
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
              <button
                key={opt.value}
                type="button"
                onClick={() => setValue('debttype', opt.value)}
                className="flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl border text-center transition-all duration-200"
                style={{
                  background:
                    debtType === opt.value ? 'var(--amber-bg)' : 'var(--bg3)',
                  borderColor:
                    debtType === opt.value
                      ? 'var(--amber-border)'
                      : 'var(--border)',
                  color:
                    debtType === opt.value ? 'var(--amber)' : 'var(--text3)',
                  fontWeight: debtType === opt.value ? 700 : 500,
                }}
              >
                <span className="text-[13px] font-bold">{opt.label}</span>
                <span className="text-[9px] opacity-70">{opt.hint}</span>
              </button>
            ))}
          </div>
          {errors.debttype && (
            <p className="text-[11px] font-medium text-red ml-1">
              {errors.debttype.message}
            </p>
          )}
        </div>
      )}

      {closedWarning && (
        <p className="rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-bg)] p-3 text-sm text-text">{closedWarning}</p>
      )}

      {/* ── Party Net Balance Info Card ── */}
      {isPartyType && selectedParty && (
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-2xl border animate-in fade-in slide-in-from-top-2 duration-300"
          style={{
            background:
              (selectedParty.netDebt || 0) >= 0
                ? 'var(--green-bg)'
                : 'var(--red-bg)',
            borderColor:
              (selectedParty.netDebt || 0) >= 0
                ? 'var(--green-border)'
                : 'var(--red-border)',
          }}
        >
          <span className="text-xl">
            {(selectedParty.netDebt || 0) === 0
              ? '✅'
              : (selectedParty.netDebt || 0) > 0
                ? '📥'
                : '📤'}
          </span>
          <div className="flex-1">
            <div
              className="text-[10px] font-bold uppercase tracking-wider mb-0.5"
              style={{
                color:
                  (selectedParty.netDebt || 0) >= 0
                    ? 'var(--green)'
                    : 'var(--red)',
              }}
            >
              Balance with {selectedParty.name}
            </div>
            <div
              className="text-sm font-black"
              style={{
                color:
                  (selectedParty.netDebt || 0) >= 0
                    ? 'var(--green)'
                    : 'var(--red)',
              }}
            >
              {(selectedParty.netDebt || 0) === 0
                ? 'No balance'
                : (selectedParty.netDebt || 0) > 0
                  ? `+${formatAmount(selectedParty.netDebt)} — ${selectedParty.name} owes you`
                  : `${formatAmount(selectedParty.netDebt)} — You owe ${selectedParty.name}`}
            </div>
          </div>
        </div>
      )}

      {/* ── Title / Description ── */}
      <div className="space-y-2">
        <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1">
          Description / Note
        </Label>
        <Input
          {...register('description')}
          placeholder="What was this for? (Optional)"
          className={cn(
            'h-11 bg-bg3 border-border rounded-xl text-sm font-medium focus:ring-2 focus:ring-accent/20 focus:border-accent/40 transition-all placeholder:text-text3/20',
            errors.description && 'border-red/50',
          )}
        />
        {errors.description && (
          <p className="text-[11px] font-medium text-red ml-1">
            {errors.description.message}
          </p>
        )}
      </div>

      {/* ── Advanced Options Toggle ── */}
      <div className="pt-2">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-text3 hover:text-accent transition-colors group"
        >
          <span
            className={cn(
              'material-symbols-outlined !text-[16px] transition-transform duration-300',
              showAdvanced && 'rotate-180',
            )}
          >
            expand_more
          </span>
          {showAdvanced ? 'Hide Extra Details' : 'Add Notes, Tags or Status'}
        </button>
      </div>

      {showAdvanced && (
        <div className="space-y-5 animate-in fade-in slide-in-from-top-4 duration-500">
          {/* ── Notes ── */}
          <div className="space-y-2">
            <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1">
              Additional Notes
            </Label>
            <Textarea
              {...register('notes')}
              placeholder="Any specific details you want to remember…"
              className="bg-bg3 border-border rounded-2xl resize-none h-16 text-sm font-medium focus:ring-2 focus:ring-accent/20 focus:border-accent/40 transition-all placeholder:text-text3/20"
            />
          </div>

          {/* ── Tags + Pending Status Row ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1">
                Tags
              </Label>
              <Input
                {...register('tags')}
                placeholder="food, travel, rent…"
                className="h-11 bg-bg3 border-border rounded-xl text-sm font-medium focus:ring-2 focus:ring-accent/20 focus:border-accent/40 transition-all placeholder:text-text3/20"
              />
            </div>
            <div className="space-y-2">
              <Label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1">
                Status
              </Label>
              <button
                type="button"
                onClick={() => setValue('pendingStatus', Number(pendingStatus) === 1 ? 0 : 1)}
                className={cn(
                  'relative flex items-center gap-3 w-full h-11 px-4 rounded-xl border text-sm font-semibold transition-all duration-300',
                  Number(pendingStatus) === 1
                    ? 'bg-amber-bg border-amber-border text-amber'
                    : 'bg-bg3 border-border text-text3 hover:text-text hover:border-border/80',
                )}
                style={
                  Number(pendingStatus) === 1
                    ? {
                        color: 'var(--amber)',
                        borderColor: 'var(--amber-border)',
                        background: 'var(--amber-bg)',
                      }
                    : {}
                }
              >
                <span
                  className="material-symbols-outlined !text-[18px] transition-all"
                  style={{
                    color: Number(pendingStatus) === 1 ? 'var(--amber)' : 'var(--text3)',
                  }}
                >
                  {Number(pendingStatus) === 1 ? 'schedule' : 'check_circle'}
                </span>
                {Number(pendingStatus) === 1 ? 'Pending' : 'Completed'}
                <span
                  className="ml-auto w-9 h-5 rounded-full flex items-center px-0.5 transition-all duration-300"
                  style={{
                    background: Number(pendingStatus) === 1
                      ? 'var(--amber)'
                      : 'var(--border)',
                  }}
                >
                  <span
                    className="w-4 h-4 rounded-full bg-white shadow transition-transform duration-300"
                    style={{
                      transform: Number(pendingStatus) === 1
                        ? 'translateX(16px)'
                        : 'translateX(0)',
                    }}
                  />
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons for Mobile */}
      {!isDesktop && (
        <div className="sticky bottom-0 -mx-1 flex gap-3 border-t border-border bg-bg2 px-1 pt-3">
          <DrawerClose asChild>
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-2xl text-[10px] uppercase font-bold tracking-widest bg-bg3 border-border"
            >
              Cancel
            </Button>
          </DrawerClose>
          <Button
            type="submit"
            disabled={loading}
            className="flex-[2] h-12 rounded-2xl bg-accent active:brightness-90 active:scale-[0.98] text-white font-black text-[10px] uppercase tracking-widest shadow-lg shadow-accent/20"
          >
            {loading
              ? 'Processing…'
              : editTransaction
                ? 'Update Record'
                : `Save ${TYPES.find((type) => type.value === transactionType)?.label.toLowerCase() ?? ''}`}
          </Button>
        </div>
      )}
    </form>
  );

  const desktopFooter = (
    <div className="flex gap-4 mt-8 justify-end">
      <Button
        variant="outline"
        onClick={handleClose}
        className="h-11 px-8 rounded-xl bg-bg3 border-border text-[10px] font-bold uppercase tracking-widest text-text3 hover:text-text hover:bg-bg4 transition-all"
      >
        Cancel
      </Button>
      <Button
        form="txn-form"
        type="submit"
        disabled={loading}
        className="h-11 px-10 rounded-xl bg-accent active:brightness-90 active:scale-[0.98] text-white font-black text-[10px] uppercase tracking-widest shadow-xl shadow-accent/20 hover:scale-[1.02] active:scale-[0.98] transition-all min-w-[180px]"
      >
        {loading ? (
          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        ) : editTransaction ? (
          'Update Transaction'
        ) : (
          'Confirm Transaction'
        )}
      </Button>
    </div>
  );

  return (
    <>
      {isDesktop ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-[580px] p-8 gap-0 bg-bg2 border-border rounded-3xl shadow-2xl backdrop-blur-sm z-[1001]">
            <DialogHeader className="mb-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-xl bg-accent-glow">
                  <span className="material-symbols-outlined text-accent text-xl font-bold">
                    {editTransaction ? 'edit_note' : 'account_balance_wallet'}
                  </span>
                </div>
                <DialogTitle className="text-2xl font-black tracking-tighter text-text">
                  {editTransaction ? 'Edit Transaction' : 'Smart Transaction'}
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs text-text3 font-medium">
                Precise financial record entry for your firm's ledger.
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-[65vh] overflow-y-auto px-1 hide-scrollbar">
              {formContent}
            </div>
            {desktopFooter}
            <AddCategoryPopup
              open={isAddCategoryOpen}
              onClose={() => setIsAddCategoryOpen(false)}
              onSave={(id) => {
                setIsAddCategoryOpen(false);
                setValue('category', String(id));
              }}
              defaultType={transactionType?.toUpperCase() || 'EXPENSE'}
            />

            <AddPartyPopup
              open={isAddPartyOpen}
              onClose={() => setIsAddPartyOpen(false)}
              onSave={(party) => {
                setParties((prev) => [party, ...prev]);
                setValue('partyId', String(party.publicId || party.id));
                setIsAddPartyOpen(false);
              }}
            />
          </DialogContent>
        </Dialog>
      ) : (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="px-6 pb-8 max-h-[92vh] bg-bg2 border-border rounded-t-[32px] z-[1001]">
            <DrawerHeader className="px-0 mb-4 text-left">
              <div className="flex items-center gap-3">
                <div className="p-1.5 rounded-lg bg-accent-glow">
                  <span className="material-symbols-outlined text-accent text-lg font-bold">
                    {editTransaction ? 'edit_note' : 'add_card'}
                  </span>
                </div>
                <DrawerTitle className="text-xl font-extrabold tracking-tight text-text">
                  {editTransaction ? 'Edit Record' : 'New Transaction'}
                </DrawerTitle>
              </div>
              <DrawerDescription className="text-[11px] text-text3 font-medium mt-1">
                Add the details below.
              </DrawerDescription>
            </DrawerHeader>
            <div className="overflow-y-auto pr-1 -mr-1 hide-scrollbar">
              {formContent}
            </div>
            <AddCategoryPopup
              open={isAddCategoryOpen}
              onClose={() => setIsAddCategoryOpen(false)}
              onSave={(id) => {
                setIsAddCategoryOpen(false);
                setValue('category', String(id));
              }}
              defaultType={transactionType?.toUpperCase() || 'EXPENSE'}
            />

            <AddPartyPopup
              open={isAddPartyOpen}
              onClose={() => setIsAddPartyOpen(false)}
              onSave={(party) => {
                setParties((prev) => [party, ...prev]);
                setValue('partyId', String(party.publicId || party.id));
                setIsAddPartyOpen(false);
              }}
            />
          </DrawerContent>
        </Drawer>
      )}
    </>
  );
};

export default TransactionPopup;
