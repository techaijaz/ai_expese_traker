import React, { useState, useEffect } from 'react';
import { useMediaQuery } from '@/hooks/use-media-query';
import { toast } from 'sonner';
import axiosInstance from '@/utils/axiosInstance';
import { CalendarDays, AlignLeft, Layers, Wallet, Loader2 } from 'lucide-react';
import useFormat from '@/hooks/useFormat';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/utils/utils';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addSpendSchema } from '@/schema/splitSchema';
import { useSelector } from 'react-redux';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { moneyProps } from '@/utils/format';

const FIELD_CLASS =
  'w-full h-11 bg-slate-950/40 border border-white/5 rounded-xl text-sm text-white placeholder:text-slate-600 focus-visible:ring-1 focus-visible:ring-indigo-500/50 focus-visible:border-indigo-500/50 hover:border-white/10 outline-none transition-all shadow-none px-3';
const LABEL_CLASS =
  'text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-1.5 flex items-center gap-1.5 select-none';

export default function AddSpendDialog({ open, onClose, onAdded, eventId }) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [loading, setLoading] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  
  const { accounts: reduxAccounts = [] } = useSelector((state) => state.accounts);
  const { categories: reduxCategories = {} } = useSelector((state) => state.category);

  const accounts = reduxAccounts.filter((a) => Number(a.isActive) === 1 && !a.isDeleted);
  const categories = reduxCategories.EXPENSE || [];
  
  const { currencySymbol, formatDate, decimalPlaces } = useFormat();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(addSpendSchema),
    defaultValues: {
      amount: '',
      description: '',
      categoryId: '',
      accountId: '',
      date: new Date(),
    },
  });



  const handleClose = () => {
    reset({
      amount: '',
      description: '',
      categoryId: '',
      accountId: '',
      date: new Date(),
    });
    onClose();
  };

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      const res = await axiosInstance.post(`/split-events/${eventId}/transactions`, {
        amount: Number(data.amount),
        description: data.description,
        categoryId: data.categoryId || undefined,
        accountId: data.accountId,
        date: typeof data.date === 'string' ? data.date : data.date.toISOString().split('T')[0],
      });
      toast.success('Spend added successfully!');
      onAdded(res.data.data);
      handleClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add spend');
    } finally {
      setLoading(false);
    }
  };

  const onError = (errors) => {
    console.error('Form Validation Failed:', errors);
    toast.error('Please check the form for errors.');
  };

  const formContent = (
    <form autoComplete="off" onSubmit={handleSubmit(onSubmit, onError)} className="space-y-5 mt-5">
      {/* Amount Header visualizer */}
      <div>
        <div className={cn(
          "relative bg-slate-950/60 border rounded-2xl p-4 flex flex-col items-center justify-center gap-1.5 focus-within:border-indigo-500/40 focus-within:ring-1 focus-within:ring-indigo-500/40 transition-all",
          errors.amount ? "border-red-500/50" : "border-white/5"
        )}>
          <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 flex items-center gap-1.5 select-none">
            Expense Amount
          </label>
          <div className="flex items-center justify-center w-full relative">
            <span className="text-3xl font-extrabold text-indigo-400 mr-1 select-none">{currencySymbol}</span>
            <Input
              {...moneyProps(decimalPlaces, register('amount'))}
              type="number"
              min="0.01"
              step="0.01"
              className="w-full text-3xl font-black text-center bg-transparent text-white border-none focus-visible:ring-0 focus-visible:border-none focus:outline-none placeholder:text-slate-800 min-w-0 h-10 shadow-none px-0 py-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              disabled={loading}
              autoComplete="off"
              autoFocus
            />
          </div>
        </div>
        {errors.amount && <p className="text-[11px] font-medium text-red-500 mt-1.5 ml-1">{errors.amount.message}</p>}
      </div>

      {/* Description */}
      <div>
        <label className={LABEL_CLASS}>
          <AlignLeft className="w-3 h-3 text-indigo-400" /> Description
        </label>
        <Input
          {...register('description')}
          type="text"
          placeholder="e.g. Hotel booking, Dinner..."
          className={cn(FIELD_CLASS, errors.description && "border-red-500/50")}
          disabled={loading}
          autoComplete="off"
        />
        {errors.description && <p className="text-[11px] font-medium text-red-500 mt-1.5 ml-1">{errors.description.message}</p>}
      </div>

      {/* Account */}
      <div>
        <label className={LABEL_CLASS}>
          <Wallet className="w-3 h-3 text-indigo-400" /> Account
        </label>
        <Controller
          name="accountId"
          control={control}
          render={({ field }) => (
            <Select onValueChange={field.onChange} value={field.value} disabled={loading}>
              <SelectTrigger className={cn("h-11 bg-slate-950/40 border-white/5 rounded-xl text-sm text-white focus:ring-indigo-500/50 focus:border-indigo-500/50 hover:border-white/10 data-[placeholder]:text-slate-500 transition-all", errors.accountId && "border-red-500/50")}>
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent className="z-[6000] bg-slate-950/95 border-white/10 text-white backdrop-blur-md">
                {accounts.map((acc) => (
                  <SelectItem
                    key={String(acc.publicId || acc.id)}
                    value={String(acc.publicId || acc.id)}
                    className="focus:bg-white/10 focus:text-white transition-colors cursor-pointer m-1"
                  >
                    <span className="font-medium">{acc.name}</span>{' '}
                    <span className="text-emerald-400 font-bold text-xs ml-1.5">
                      ({currencySymbol}{Number(acc.balance).toFixed(2)})
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.accountId && <p className="text-[11px] font-medium text-red-500 mt-1.5 ml-1">{errors.accountId.message}</p>}
      </div>

      {/* Category */}
      <div>
        <label className={LABEL_CLASS}>
          <Layers className="w-3 h-3 text-indigo-400" /> Category{' '}
          <span className="text-slate-600 normal-case">(optional)</span>
        </label>
        <Controller
          name="categoryId"
          control={control}
          render={({ field }) => (
            <Select onValueChange={field.onChange} value={field.value} disabled={loading}>
              <SelectTrigger className="h-11 bg-slate-950/40 border-white/5 rounded-xl text-sm text-white focus:ring-indigo-500/50 focus:border-indigo-500/50 hover:border-white/10 data-[placeholder]:text-slate-500 transition-all">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent className="z-[6000] bg-slate-950/95 border-white/10 text-white backdrop-blur-md">
                {categories.map((cat) => (
                  <SelectItem
                    key={String(cat.publicId || cat.id)}
                    value={String(cat.publicId || cat.id)}
                    className="focus:bg-white/10 focus:text-white transition-colors cursor-pointer m-1"
                  >
                    {cat.icon ? `${cat.icon} ` : ''}
                    <span className="font-medium">{cat.name}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.categoryId && <p className="text-[11px] font-medium text-red-500 mt-1.5 ml-1">{errors.categoryId.message}</p>}
      </div>

      {/* Date */}
      <div>
        <label className={LABEL_CLASS}>
          <CalendarDays className="w-3 h-3 text-indigo-400" /> Date
        </label>
        <Controller
          name="date"
          control={control}
          render={({ field }) => (
            <Popover open={dateOpen} onOpenChange={setDateOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  className={cn(
                    FIELD_CLASS,
                    "justify-start text-left font-semibold border-white/5 hover:bg-slate-950/60 hover:text-white",
                    !field.value && "text-slate-500",
                    errors.date && "border-red-500/50"
                  )}
                >
                  {field.value ? formatDate(field.value) : <span>Pick a date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 z-[6000] border-white/10 bg-slate-950 rounded-2xl" align="start">
                <Calendar
                  mode="single"
                  selected={field.value instanceof Date ? field.value : new Date(field.value)}
                  onSelect={(d) => {
                    if (d) {
                      field.onChange(d);
                      setDateOpen(false);
                    }
                  }}
                  initialFocus
                  className="p-3 text-white"
                />
              </PopoverContent>
            </Popover>
          )}
        />
        {errors.date && <p className="text-[11px] font-medium text-red-500 mt-1.5 ml-1">{errors.date.message}</p>}
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        {!isDesktop && (
          <DrawerClose asChild>
            <Button
              variant="outline"
              type="button"
              className="flex-1 h-11 rounded-xl text-[11px] uppercase font-bold tracking-widest bg-transparent border-white/10 hover:bg-white/5 text-slate-300"
            >
              Cancel
            </Button>
          </DrawerClose>
        )}
        <Button
          type="submit"
          disabled={loading}
          className="flex-[2] h-11 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-extrabold text-[11px] uppercase tracking-widest shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/30 transition-all active:scale-95 border-none"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-white" /> Adding...
            </span>
          ) : (
            'Add Spend'
          )}
        </Button>
      </div>
    </form>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
        <DialogContent className="max-w-[440px] bg-slate-950/95 border border-white/10 p-6 rounded-[24px] shadow-[0_0_50px_-12px_rgba(99,102,241,0.15)] z-[5000] backdrop-blur-md">
          <DialogHeader className="pb-2">
            <DialogTitle className="text-xl font-extrabold tracking-tight text-white">
              Add Spend
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Record a shared expense for this event.
            </DialogDescription>
          </DialogHeader>
          {formContent}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={(v) => !v && handleClose()}>
      <DrawerContent className="bg-slate-950/95 border-t border-white/10 px-6 pb-8 rounded-t-[24px] z-[5000] backdrop-blur-md">
        <DrawerHeader className="text-left px-0 pt-4 pb-2">
          <DrawerTitle className="text-xl font-extrabold tracking-tight text-white">
            Add Spend
          </DrawerTitle>
          <DrawerDescription className="text-xs text-slate-400">
            Record a shared expense for this event.
          </DrawerDescription>
        </DrawerHeader>
        {formContent}
      </DrawerContent>
    </Drawer>
  );
}
