import { useEffect, useId, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { Checkbox } from '@/components/ui/checkbox';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import {
  addAccount,
  updateAccount as updateAccountAction,
} from '@/features/accounts/state/accountSlice';
import api from '@/utils/httpMethods';
import accountSchema from '@/schema/accountSchema';
import { restrictDecimals, moneyProps, toMoneyText } from '@/utils/format';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useMediaQuery } from '@/hooks/use-media-query';
import useFormat from '@/hooks/useFormat';

// Cash is not here: the one Cash account is made at onboarding.
const NEW_TYPES = { BANK: 'Bank', CREDIT_CARD: 'Card', WALLET: 'Wallet', INVESTMENT: 'Invest' };
const NEEDS_DIGITS = ['BANK', 'CREDIT_CARD'];
const INPUT = 'h-11 bg-bg3 border-border rounded-[14px] text-sm text-text';

function Field({ label, help, error, children }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-bold text-text">{label}</label>
      {children(id)}
      {error && <p className="text-xs text-[var(--red)]">{error}</p>}
      {help && <p className="text-xs text-text3">{help}</p>}
    </div>
  );
}

function AccountForm({ account, initialType, onClose, onSaved }) {
  const isEdit = !!account;
  const { currencySymbol: symbol, decimalPlaces } = useFormat();
  const [loading, setLoading] = useState(false);
  const [balanceLoading, setBalanceLoading] = useState(isEdit && account.type !== 'INVESTMENT');
  // The opening balance as saved; null until it has loaded
  const [opening, setOpening] = useState(null);
  const [openingFailed, setOpeningFailed] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(accountSchema.addAccountSchema),
    defaultValues: {
      type: account?.type || initialType || 'BANK',
      name: account?.name || '',
      balance: toMoneyText(account?.balance, decimalPlaces),
      accountNumber: account?.accountNumber || '',
      creditLimit: toMoneyText(account?.creditLimit, decimalPlaces),
      creditCardType: account?.creditCardType || '',
      statementDay: account?.statementDay || '',
      dueDay: account?.dueDay || '',
      lastBillAmount: toMoneyText(account?.lastBillAmount, decimalPlaces),
      investedAmount: toMoneyText(account?.investedAmount, decimalPlaces),
      // Only investments have this; a card's negative balance must not leak into it.
      currentAmount: account?.type === 'INVESTMENT' ? toMoneyText(account.currentAmount ?? account.balance, decimalPlaces) : '',
      isDefault: Number(account?.isDefault) || 0,
    },
  });

  const type = watch('type');
  const isCard = type === 'CREDIT_CARD';
  const canBeDefault = type !== 'INVESTMENT' && (!isCard || watch('creditCardType') === 'RUPAY');

  useEffect(() => {
    if (!balanceLoading) return;
    // The form edits the opening balance, not today's balance.
    api
      .get(`/accounts/${account.publicId || account.id}/opening-balance`)
      .then((res) => {
        const amount = Number(res?.data?.amount ?? 0);
        setOpening(amount);
        setValue('balance', toMoneyText(amount, decimalPlaces));
      })
      .catch(() => {
        // Today's balance must not be saved as the opening one
        setValue('balance', '');
        setOpeningFailed(true);
      })
      .finally(() => setBalanceLoading(false));
  }, [account, balanceLoading, setValue, decimalPlaces]);

  const onSubmit = async (data) => {
    const investment = data.type === 'INVESTMENT';
    const card = data.type === 'CREDIT_CARD';
    const payload = {
      name: data.name,
      type: data.type,
      balance: Number((investment ? data.investedAmount : data.balance) || 0),
      accountNumber: NEEDS_DIGITS.includes(data.type) ? data.accountNumber : '',
      isDefault: canBeDefault ? data.isDefault : 0,
      creditLimit: card ? Number(data.creditLimit || 0) : 0,
      creditCardType: card ? data.creditCardType || null : null,
      statementDay: card && data.statementDay ? Number(data.statementDay) : null,
      dueDay: card && data.dueDay ? Number(data.dueDay) : null,
      investedAmount: investment ? Number(data.investedAmount || 0) : 0,
      currentAmount: investment ? Number(data.currentAmount ?? data.investedAmount ?? 0) : 0,
    };
    // A typed bill goes with the statement it was typed for, so it is only sent when it changed
    const bill = data.lastBillAmount ?? null;
    const billBefore = account?.lastBillAmount === null || account?.lastBillAmount === undefined ? null : Number(account.lastBillAmount);
    if (isEdit && card && bill !== billBefore) payload.lastBillAmount = bill;
    // Saving an untouched opening balance would rewrite the account's history
    if (isEdit && (investment || opening === null || payload.balance === opening)) delete payload.balance;

    setLoading(true);
    try {
      const res = isEdit
        ? await api.patch(`/accounts/${account.publicId || account.id}`, payload)
        : await api.post('/accounts', payload);
      toast.success(isEdit ? 'Changes saved' : 'Account added');
      onSaved(res?.data);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save the account');
    } finally {
      setLoading(false);
    }
  };

  const money = (name, label, props, help) => (
    <Field label={label} help={help} error={errors[name]?.message}>
      {(id) => (
        <div className="relative">
          <span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-text3">{symbol}</span>
          <Input
            id={id}
            {...moneyProps(decimalPlaces, register(name))}
            onInput={(e) => {
              e.target.value = restrictDecimals(e.target.value.replace(/[^0-9.]/g, ''), decimalPlaces);
            }}
            className={`${INPUT} pl-8`}
            {...props}
          />
        </div>
      )}
    </Field>
  );

  const digits = (name, label, maxLength, placeholder, help) => (
    <Field label={label} help={help} error={errors[name]?.message}>
      {(id) => (
        <Input
          id={id}
          {...register(name)}
          inputMode="numeric"
          maxLength={maxLength}
          placeholder={placeholder}
          className={INPUT}
        />
      )}
    </Field>
  );

  return (
    <form autoComplete="off" noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {!isEdit && !initialType && (
        <Controller
          name="type"
          control={control}
          render={({ field }) => (
            <Tabs value={field.value} onValueChange={field.onChange}>
              <TabsList className="grid w-full grid-cols-4 h-11 rounded-xl bg-bg3">
                {Object.entries(NEW_TYPES).map(([value, label]) => (
                  <TabsTrigger key={value} value={value} className="h-9 rounded-lg text-text2 data-[state=active]:bg-bg2 data-[state=active]:text-text">
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          )}
        />
      )}

      <Field label="Name" error={errors.name?.message}>
        {(id) => <Input id={id} {...register('name')} placeholder={isCard ? 'e.g. SBI Card' : 'e.g. HDFC Savings'} maxLength={50} className={INPUT} />}
      </Field>

      {NEEDS_DIGITS.includes(type) &&
        digits('accountNumber', 'Last 4 digits', 4, '1234', 'Bank SMS are matched to this account by these digits.')}

      <div className="grid grid-cols-2 gap-3 items-start">
        {type === 'INVESTMENT' ? (
          <>
            {money('investedAmount', 'Invested')}
            {money('currentAmount', 'Current value')}
          </>
        ) : (
          money(
            'balance',
            isCard
              ? isEdit ? 'Owed when you added it' : 'Owed today'
              : isEdit ? 'Balance when you added it' : 'Balance today',
            { disabled: balanceLoading || openingFailed },
            openingFailed ? 'Could not load it. Close and open again to change it.' : undefined,
          )
        )}
        {isCard && (
          <>
            {money('creditLimit', 'Credit limit')}
            {digits('statementDay', 'Statement day', 2, '1 to 31')}
            {digits('dueDay', 'Due day', 2, '1 to 31')}
          </>
        )}
      </div>

      {isCard && isEdit &&
        money(
          'lastBillAmount',
          'Latest bill (optional)',
          {},
          'The amount on your latest statement. Pay next shows it until the next statement comes.',
        )}

      {isCard && (
        <Field label="Card network (optional)">
          {(id) => (
            <Controller
              name="creditCardType"
              control={control}
              render={({ field }) => (
                <Select value={field.value || undefined} onValueChange={field.onChange}>
                  <SelectTrigger id={id} className={INPUT}>
                    <SelectValue placeholder="Visa, Mastercard or RuPay" />
                  </SelectTrigger>
                  <SelectContent className="z-[6000] bg-bg2 border-border text-text">
                    <SelectItem value="VISA">Visa</SelectItem>
                    <SelectItem value="MASTERCARD">Mastercard</SelectItem>
                    <SelectItem value="RUPAY">RuPay</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          )}
        </Field>
      )}

      {canBeDefault && (
        <Controller
          name="isDefault"
          control={control}
          render={({ field }) => (
            <div className="flex items-center justify-between gap-3 text-sm text-text">
              <label htmlFor="isDefault" className="flex-1 cursor-pointer">Use as default account</label>
              <Checkbox id="isDefault" checked={Number(field.value) === 1} onCheckedChange={(v) => field.onChange(v === true ? 1 : 0)} />
            </div>
          )}
        />
      )}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onClose} className="rounded-xl bg-bg2 border-border text-text">
          Cancel
        </Button>
        <Button type="submit" disabled={loading || balanceLoading} className="rounded-xl text-white bg-accent active:brightness-90 active:scale-[0.98]">
          {loading ? 'Saving…' : isEdit ? 'Save changes' : 'Add account'}
        </Button>
      </div>
    </form>
  );
}

function AccountModal({ onClose, ...props }) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const title = props.account ? `Edit ${props.account.name}` : 'Add account';
  const about = props.account ? 'Change the details of this account.' : 'Bank, card, wallet or investment.';
  const onOpenChange = (open) => !open && onClose();
  const form = <AccountForm {...props} onClose={onClose} />;

  if (isDesktop) {
    return (
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[440px] max-h-[90vh] overflow-y-auto bg-bg2 border-border p-6 rounded-2xl z-[5000]">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-text">{title}</DialogTitle>
            <DialogDescription className="text-sm text-text3">{about}</DialogDescription>
          </DialogHeader>
          {form}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[92vh] bg-bg2 border-border px-4 rounded-t-3xl z-[5000]">
        <DrawerHeader className="text-left px-0">
          <DrawerTitle className="text-lg font-bold text-text">{title}</DrawerTitle>
          <DrawerDescription className="text-xs text-text3">{about}</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto pb-8">{form}</div>
      </DrawerContent>
    </Drawer>
  );
}

export default function AddAccounts({
  btnLabel = '+ Add account',
  customTrigger = null,
  editAccount = null,
  onEditClose = null,
  type = null,
}) {
  const dispatch = useDispatch();
  const [isOpen, setIsOpen] = useState(false);

  if (editAccount) {
    return (
      <AccountModal
        account={editAccount}
        onClose={() => onEditClose?.()}
        onSaved={(acc) => dispatch(updateAccountAction(acc))}
      />
    );
  }

  return (
    <>
      <div onClick={() => setIsOpen(true)} className="inline-block cursor-pointer">
        {customTrigger ?? (
          <Button className="rounded-xl font-semibold text-sm text-white bg-accent active:brightness-90 active:scale-[0.98]">
            {btnLabel}
          </Button>
        )}
      </div>
      {isOpen && (
        <AccountModal
          initialType={type}
          onClose={() => setIsOpen(false)}
          onSaved={(acc) => dispatch(addAccount(acc))}
        />
      )}
    </>
  );
}
