import { useState, useEffect, useRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import accountSchemaObj from '@/schema/accountSchema';
const { assetSchema } = accountSchemaObj;

import { Loader2, Calendar as CalendarIcon } from 'lucide-react';
import { spendableAccounts } from '@/utils/transactionFormUtils';
import useFormat from '@/hooks/useFormat';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/utils/utils';
import { restrictDecimals, moneyProps, toMoneyText } from '@/utils/format';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { useMediaQuery } from '@/hooks/use-media-query';
import { ASSET_TYPES, isMetal, hasQuantity, defaultUnit, rateOf, percentOf, signedPercent, buildAssetPayload, karatToPercent, percentToKarat, metalName } from '@/features/assets/assetLots';

const LABEL = 'text-[10px] font-bold uppercase tracking-[0.2em] text-text3 ml-1';
const FIELD = 'w-full h-11 px-4 bg-bg3 border border-border rounded-xl text-sm font-semibold shadow-none focus-visible:ring-2 focus-visible:ring-accent/20';
const FieldError = ({ text }) => (text ? <p className="text-[10px] font-medium text-red mt-0.5 ml-1">{text}</p> : null);

const emptyForm = {
  type: 'GOLD',
  salePercent: String(karatToPercent(22)),
  name: 'Gold 22K',
  quantity: '',
  unit: '',
  pricePerUnit: '',
  initialValue: '',
  currentValue: '',
  acquiredAt: new Date(),
  description: '',
  associatedAccountId: 'NONE',
};

const Pill = ({ active, children, ...props }) => (
  <button
    type="button"
    className={cn(
      'h-9 px-4 rounded-full border text-sm font-semibold transition-colors',
      active ? 'border-accent bg-accent/10 text-accent' : 'border-border bg-bg3 text-text2 hover:text-text',
    )}
    {...props}
  >
    {children}
  </button>
);

/** Gold is typed in karat, silver in percent; either way what is kept is the percent. */
const purityStart = (type) => (type === 'GOLD' ? { mode: 'K', text: '22' } : { mode: 'P', text: '100' });

/** Add a purchase (a lot) of gold, silver, land, a flat, a vehicle or anything else, or edit one. */
const AddAssetPopup = ({ isOpen, onClose, onSuccess, assetToEdit = null }) => {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [loading, setLoading] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [rates, setRates] = useState([]);
  const { formatDate, formatAmount, currencySymbol, decimalPlaces } = useFormat();
  const [mode, setMode] = useState('K');
  const [purityText, setPurityText] = useState('22');
  const nameTouched = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    api.get('/assets/rates').then((r) => r.success && setRates(r.data)).catch(() => {});
    if (!assetToEdit) api.get('/accounts').then((r) => r.success && setAccounts(r.data)).catch(() => {});
  }, [isOpen, assetToEdit]);

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(assetSchema), defaultValues: emptyForm });

  // The input holds what is typed (karat or percent); the form holds the percent that is saved
  const percentOfText = (m, text) => (text === '' ? '' : String(m === 'K' ? karatToPercent(text) : Number(text)));
  const setPurity = (m, text) => {
    setMode(m);
    setPurityText(text);
    setValue('salePercent', percentOfText(m, text));
  };
  const switchMode = (m) => {
    if (m === mode) return;
    const pct = percentOfText(mode, purityText);
    setPurity(m, pct === '' ? '' : String(m === 'K' ? percentToKarat(pct) : pct));
  };

  useEffect(() => {
    if (!isOpen) return;
    nameTouched.current = false;
    if (!assetToEdit) {
      reset(emptyForm);
      return setPurity(purityStart('GOLD').mode, purityStart('GOLD').text);
    }
    setMode('P');
    setPurityText(assetToEdit.salePercent == null ? '' : String(Number(assetToEdit.salePercent)));
    const qty = Number(assetToEdit.quantity) || 1;
    reset({
      type: assetToEdit.type || 'GOLD',
      salePercent: assetToEdit.salePercent == null ? '' : String(Number(assetToEdit.salePercent)),
      name: assetToEdit.name || '',
      quantity: String(qty),
      unit: assetToEdit.unit || '',
      pricePerUnit: toMoneyText(Number(assetToEdit.initialValue) / qty, decimalPlaces),
      initialValue: toMoneyText(assetToEdit.initialValue, decimalPlaces),
      currentValue: toMoneyText(assetToEdit.currentValue, decimalPlaces),
      acquiredAt: assetToEdit.acquiredAt ? new Date(assetToEdit.acquiredAt) : new Date(),
      description: assetToEdit.description || '',
      associatedAccountId: 'NONE',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetToEdit, isOpen, reset, decimalPlaces]);

  const v = watch();
  const metal = isMetal(v.type);
  const byQuantity = hasQuantity(v.type);
  const byRate = metal && Number(v.salePercent) > 0;
  const unit = v.unit || (metal && !byRate ? '' : defaultUnit(v.type));
  const cost = metal ? Number(v.initialValue) || 0 : (Number(v.quantity) || 0) * (Number(v.pricePerUnit) || 0);
  const todayRate = byRate ? rateOf(rates, v.type) : null;
  const worthNow = todayRate != null ? ((Number(v.quantity) || 0) * todayRate * Number(v.salePercent)) / 100 : null;

  // A new gold or silver lot is named from its sale value until the person types a name of their own
  useEffect(() => {
    if (!assetToEdit && metal && !nameTouched.current) setValue('name', metalName(v.type, mode, purityText));
  }, [assetToEdit, metal, v.type, mode, purityText, setValue]);

  const pickType = (type) => {
    setValue('type', type);
    if (isMetal(type)) setPurity(purityStart(type).mode, purityStart(type).text);
    else setPurity('P', '');
    setValue('unit', defaultUnit(type));
  };

  const onSubmit = async (data) => {
    const { payload, errors: problems } = buildAssetPayload(data, { isEdit: Boolean(assetToEdit), original: assetToEdit });
    if (problems) {
      Object.entries(problems).forEach(([field, message]) => setError(field, { message }));
      return;
    }
    setLoading(true);
    try {
      const response = assetToEdit
        ? await api.patch(`/assets/${assetToEdit.id || assetToEdit.publicId}`, payload)
        : await api.post('/assets', payload);
      if (response.success) {
        toast.success(assetToEdit ? 'Asset updated' : 'Asset added');
        onSuccess?.();
        onClose();
      }
    } catch (error) {
      console.error('Error saving asset:', error);
      toast.error(error.response?.data?.message || 'Failed to save asset');
    } finally {
      setLoading(false);
    }
  };

  const numberInput = (name, places, extra = {}) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Input
          {...field}
          inputMode="decimal"
          autoComplete="off"
          onChange={(e) => field.onChange(restrictDecimals(e.target.value.replace(/[^0-9.]/g, ''), places))}
          className={cn(FIELD, errors[name] && 'border-red/50')}
          {...extra}
        />
      )}
    />
  );

  const moneyInput = (name) => (
    <div className="relative">
      <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-text3/50 text-sm">{currencySymbol}</span>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <Input
            {...moneyProps(decimalPlaces, field)}
            type="text"
            autoComplete="off"
            onInput={(e) => {
              const next = restrictDecimals(e.target.value.replace(/[^0-9.]/g, ''), decimalPlaces);
              e.target.value = next;
              field.onChange(next);
            }}
            className={cn(FIELD, 'pl-10', errors[name] && 'border-red/50')}
          />
        )}
      />
    </div>
  );

  const formContent = (
    <form autoComplete="off" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <label className={LABEL}>What did you buy?</label>
        <div className="flex flex-wrap gap-2">
          {ASSET_TYPES.map((t) => (
            <Pill key={t.id} active={v.type === t.id} disabled={Boolean(assetToEdit)} onClick={() => pickType(t.id)}>
              {t.label}
            </Pill>
          ))}
        </div>
      </div>

      {metal && (
        <div className="space-y-1.5">
          <label className={LABEL}>Sale value (share the sarafa pays back)</label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Input
                inputMode="decimal"
                autoComplete="off"
                value={purityText}
                placeholder="Leave blank to set its worth yourself"
                onChange={(e) => setPurity(mode, restrictDecimals(e.target.value.replace(/[^0-9.]/g, ''), 2))}
                className={cn(FIELD, 'pr-10', errors.salePercent && 'border-red/50')}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-text3">{mode === 'K' ? 'K' : '%'}</span>
            </div>
            {v.type === 'GOLD' && (
              <>
                <Pill active={mode === 'K'} onClick={() => switchMode('K')}>
                  Karat
                </Pill>
                <Pill active={mode === 'P'} onClick={() => switchMode('P')}>
                  %
                </Pill>
              </>
            )}
          </div>
          {byRate && (
            <p className="ml-1 text-[11px] text-text3">
              {v.type === 'GOLD' ? `${percentToKarat(v.salePercent)}K · ` : ''}
              {Number(v.salePercent)}% of today&apos;s pure rate. Type what your sarafa gives, e.g. 80.
            </p>
          )}
          <FieldError text={errors.salePercent?.message} />
        </div>
      )}

      <div className="space-y-1.5">
        <label className={LABEL}>Name</label>
        <Input
          {...register('name', { onChange: () => (nameTouched.current = true) })}
          placeholder="e.g. Flat, Pune"
          className={cn(FIELD, errors.name && 'border-red/50')}
        />
        <FieldError text={errors.name?.message} />
      </div>

      <div className="space-y-1.5">
        <label className={LABEL}>Bought on</label>
        <Controller
          name="acquiredAt"
          control={control}
          render={({ field }) => (
            <Popover open={dateOpen} onOpenChange={setDateOpen} modal={false}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" className={cn('w-full h-11 justify-start text-left font-semibold text-sm bg-bg3 border-border rounded-xl px-4', errors.acquiredAt && 'border-red/50')}>
                  <CalendarIcon className="mr-2 h-4 w-4 opacity-50" />
                  {field.value ? formatDate(field.value) : 'Pick a date'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 border-[var(--border)] bg-[var(--bg-popup)] rounded-2xl shadow-2xl z-[5000] pointer-events-auto" align="end">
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
        <FieldError text={errors.acquiredAt?.message} />
      </div>

      {byQuantity ? (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={LABEL}>Quantity</label>
              <div className="relative">
                {numberInput('quantity', 4, { className: cn(FIELD, 'pr-14', errors.quantity && 'border-red/50') })}
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-text3">{unit}</span>
              </div>
              <FieldError text={errors.quantity?.message} />
            </div>
            <div className="space-y-1.5">
              <label className={LABEL}>{metal ? 'Total paid' : `Price per ${unit || 'unit'}`}</label>
              {metal ? moneyInput('initialValue') : moneyInput('pricePerUnit')}
              <FieldError text={metal ? errors.initialValue?.message : errors.pricePerUnit?.message} />
            </div>
          </div>
          {v.type === 'LAND' && (
            <div className="space-y-1.5">
              <label className={LABEL}>Measured in</label>
              <Select value={v.unit || 'sq ft'} onValueChange={(u) => setValue('unit', u)}>
                <SelectTrigger className="h-11 bg-bg3 border-border rounded-xl text-sm font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[9999]">
                  {['sq ft', 'sq m', 'sq yd', 'acre', 'gunta', 'bigha'].map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="flex items-baseline justify-between rounded-xl bg-bg3 px-4 py-2.5">
            <span className="text-sm text-text3">{metal ? 'Paid per gram' : 'Total cost'}</span>
            <span className="font-mono font-bold text-text">{metal ? formatAmount((Number(v.quantity) > 0 ? cost / Number(v.quantity) : 0), null, 2) : formatAmount(cost, null, 2)}</span>
          </div>
        </>
      ) : (
        <div className="space-y-1.5">
          <label className={LABEL}>What it cost</label>
          {moneyInput('initialValue')}
          <FieldError text={errors.initialValue?.message} />
        </div>
      )}

      {!byRate && (
        <div className="space-y-1.5">
          <label className={LABEL}>Worth today</label>
          {moneyInput('currentValue')}
          <FieldError text={errors.currentValue?.message} />
        </div>
      )}

      {byRate && (
        <p className="rounded-xl bg-bg3 px-4 py-2.5 text-sm text-text2">
          {todayRate != null ? (
            <>
              Today&apos;s pure {v.type === 'GOLD' ? 'gold (24K)' : 'silver (999)'} rate is {formatAmount(todayRate, null, 2)}/{unit}, so selling this brings{' '}
              <b className="text-text">{formatAmount(worthNow, null, 0)}</b>
              {percentOf(cost, worthNow) != null && <> · {signedPercent(percentOf(cost, worthNow))}</>}
            </>
          ) : (
            <>No rate is set for {v.type === 'GOLD' ? 'gold' : 'silver'} yet, so this counts at what it cost. Set the rate on the Assets page.</>
          )}
        </p>
      )}

      {!assetToEdit && (
        <div className="space-y-1.5">
          <label className={LABEL}>Paid from (optional)</label>
          <Controller
            name="associatedAccountId"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger className="h-11 bg-bg3 border-border rounded-xl text-sm font-semibold">
                  <SelectValue placeholder="Select account" />
                </SelectTrigger>
                <SelectContent className="z-[9999]">
                  <SelectItem value="NONE">
                    <span className="font-semibold text-text3">None (gift, inheritance or paid earlier)</span>
                  </SelectItem>
                  {spendableAccounts(accounts).map((account) => (
                    <SelectItem key={account.publicId || account.id} value={account.publicId || String(account.id)}>
                      {account.name} ({formatAmount(account.balance)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <p className="ml-1 text-[11px] text-text3">An expense for the cost is added to that account. Changing the cost later changes it too.</p>
        </div>
      )}
      {assetToEdit?.hasPurchase && (
        <p className="ml-1 text-[11px] text-text3">This was paid from an account. Changing the cost, date or name also changes that expense.</p>
      )}

      <div className="space-y-1.5">
        <label className={LABEL}>Note (optional)</label>
        <Textarea
          {...register('description')}
          placeholder="Shop, bill number, location…"
          rows={2}
          className={cn('w-full p-4 bg-bg3 border border-border rounded-xl text-sm font-semibold resize-none shadow-none', errors.description && 'border-red/50')}
        />
        <FieldError text={errors.description?.message} />
      </div>

      {/* On a phone the buttons stay in view while the form scrolls above them */}
      <div className="flex gap-3 pt-2 max-md:sticky max-md:bottom-0 max-md:bg-bg2 max-md:pb-2">
        {!isDesktop && (
          <DrawerClose asChild>
            <Button variant="outline" type="button" className="flex-1 h-12 rounded-2xl text-[10px] uppercase font-bold tracking-widest bg-bg3 border-border">
              Cancel
            </Button>
          </DrawerClose>
        )}
        <Button type="submit" disabled={loading} className="flex-[2] h-12 rounded-2xl font-black text-[10px] uppercase tracking-widest active:scale-95">
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {loading ? 'Saving…' : assetToEdit ? 'Save changes' : 'Save asset'}
        </Button>
      </div>
    </form>
  );

  const title = assetToEdit ? 'Edit asset' : 'Add asset';
  const subtitle = 'Each purchase is its own row, so you can see what you paid for each';

  if (isDesktop) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-[520px] max-h-[92vh] overflow-y-auto bg-bg2 border-border p-6 rounded-3xl shadow-2xl z-[5000]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold tracking-tight text-text">{title}</DialogTitle>
            <DialogDescription className="text-xs text-text3">{subtitle}</DialogDescription>
          </DialogHeader>
          {formContent}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    // repositionInputs off: vaul moves the sheet when the keyboard opens and leaves a blank strip when it closes
    <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()} repositionInputs={false}>
      <DrawerContent className="bg-bg2 border-border px-6 pt-2 rounded-t-3xl max-h-[92dvh] flex flex-col overflow-hidden z-[5000]">
        <DrawerHeader className="text-left px-0 shrink-0">
          <DrawerTitle className="text-xl font-bold tracking-tight text-text">{title}</DrawerTitle>
          <DrawerDescription className="text-xs text-text3">{subtitle}</DrawerDescription>
        </DrawerHeader>
        <div data-vaul-no-drag className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
          {formContent}
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default AddAssetPopup;
