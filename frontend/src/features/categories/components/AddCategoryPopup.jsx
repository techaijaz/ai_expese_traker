import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import catagorySchemaObj from '@/schema/catagorySchema';
import { useDispatch } from 'react-redux';
import useApi from '@/hooks/useApi';
import { addCatagory, updateCategory } from '@/features/categories/state/categorySlice';
import { toast } from 'sonner';
import { cn } from '@/utils/utils';
import { useMediaQuery } from '@/hooks/use-media-query';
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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeftRight, Check, Pencil, Plus, ShoppingCart, Tag, TrendingUp } from 'lucide-react';
import { CATEGORY_ICON_LIST, DEFAULT_CATEGORY_ICON, knownCategoryIcon } from '../categoryIcons';
import CategoryIcon from './CategoryIcon';

const { addCategorySchema } = catagorySchemaObj;

const TYPE_CONFIG = {
  EXPENSE: {
    label: 'Expense',
    Icon: ShoppingCart,
    color: 'var(--red)',
    bg: 'var(--red-bg)',
    border: 'var(--red-border)',
    glow: 'rgba(239, 68, 68, 0.15)',
  },
  INCOME: {
    label: 'Income',
    Icon: TrendingUp,
    color: 'var(--green)',
    bg: 'var(--green-bg)',
    border: 'var(--green-border)',
    glow: 'rgba(16, 185, 129, 0.15)',
  },
  TRANSFER: {
    label: 'Transfer',
    Icon: ArrowLeftRight,
    color: 'var(--accent)',
    bg: 'var(--accent-glow)',
    border: 'rgba(91, 141, 239, 0.15)',
    glow: 'rgba(91, 141, 239, 0.1)',
  },
};

const AddCategoryPopup = ({
  open = true,
  onClose,
  onSave,
  editCategory = null,
  defaultType = 'EXPENSE',
}) => {
  const dispatch = useDispatch();
  const { error, loading, makeRequest } = useApi();
  const [selectedIcon, setSelectedIcon] = useState(DEFAULT_CATEGORY_ICON);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(addCategorySchema),
    defaultValues: { name: '', type: defaultType, icon: DEFAULT_CATEGORY_ICON },
  });

  const selectedType = watch('type');

  useEffect(() => {
    if (open) {
      if (editCategory) {
        setValue('name', editCategory.name || '');
        setValue('type', editCategory.type || defaultType);
        setValue('icon', knownCategoryIcon(editCategory.icon));
        setSelectedIcon(knownCategoryIcon(editCategory.icon));
      } else {
        reset({ name: '', type: defaultType, icon: DEFAULT_CATEGORY_ICON });
        setSelectedIcon(DEFAULT_CATEGORY_ICON);
      }
    }
  }, [editCategory, open, reset, setValue, defaultType]);

  const onSubmit = async (formData) => {
    const payload = {
      name: formData.name,
      type: formData.type,
      icon: selectedIcon,
    };
    try {
      let res;
      if (editCategory) {
        res = await makeRequest({
          url: `/categories/${editCategory.id}`,
          method: 'patch',
          data: payload,
        });
        if (res?.data) dispatch(updateCategory(res.data));
      } else {
        res = await makeRequest({ url: '/categories', method: 'post', data: payload });
        if (res?.data) dispatch(addCatagory(res.data));
      }
      toast.success(editCategory ? 'Category updated.' : 'Category added.');
      if (onSave && res?.data) onSave(res.data.publicId || res.data.id);
      onClose();
    } catch {
      // Error is already handled by useApi and the error useEffect
    }
  };

  useEffect(() => {
    if (error) toast.error(error || 'Failed to save category.');
  }, [error]);

  const isDesktop = useMediaQuery('(min-width: 768px)');

  if (!open) return null;

  const formContent = (
    <form autoComplete="off" id="category-form" onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* ── Type Tabs (Sliding Pill Style) ── */}
      <div className="space-y-2.5">
        <label className="block text-sm font-bold text-text ml-1">
          Category Type
        </label>
        <div 
          className="relative flex bg-bg3 p-1 rounded-2xl gap-1 overflow-hidden border-[1.5px] transition-all duration-300"
          style={{ borderColor: TYPE_CONFIG[selectedType]?.border }}
        >
          {/* Sliding Colored Pill */}
          {(() => {
            const keys = Object.keys(TYPE_CONFIG);
            const activeIdx = keys.indexOf(selectedType);
            const safeIdx = activeIdx === -1 ? 0 : activeIdx;
            const conf = TYPE_CONFIG[selectedType] || TYPE_CONFIG.EXPENSE;
            return (
              <div
                style={{
                  position: 'absolute',
                  top: 4,
                  bottom: 4,
                  left: `calc(${(safeIdx * 100) / keys.length}% + 4px)`,
                  width: `calc(${100 / keys.length}% - 8px)`,
                  background: conf.bg,
                  border: `1.5px solid ${conf.border}`,
                  boxShadow: `0 0 16px 2px ${conf.glow}`,
                  borderRadius: 12,
                  transition: 'left 0.35s cubic-bezier(0.34,1.56,0.64,1), background 0.3s ease, border-color 0.3s ease',
                }}
              />
            );
          })()}
          
          {Object.entries(TYPE_CONFIG).map(([key, conf]) => {
            const isActive = selectedType === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setValue('type', key)}
                className={cn(
                  "relative z-10 flex-1 py-2.5 flex items-center justify-center gap-2 rounded-xl transition-all duration-300",
                  isActive ? "scale-100" : "scale-95 opacity-60 hover:opacity-100"
                )}
              >
                <conf.Icon size={18} style={{ color: isActive ? conf.color : 'var(--text3)' }} aria-hidden="true" />
                <span 
                  className="text-xs font-bold "
                  style={{ color: isActive ? conf.color : 'var(--text3)' }}
                >
                  {conf.label}
                </span>
              </button>
            );
          })}
        </div>
        {errors.type && (
          <p className="mt-1.5 text-xs font-medium text-red ml-1">
            {errors.type.message}
          </p>
        )}
      </div>

      {/* ── Category Name ── */}
      <div className="space-y-2">
        <label className="block text-sm font-bold text-text ml-1">
          Category Name
        </label>
        <div className={cn(
          "flex items-center gap-3 p-3.5 bg-bg3 border rounded-2xl transition-all focus-within:ring-2 focus-within:ring-accent/20 focus-within:border-accent/40",
          errors.name ? "border-red/40" : "border-border"
        )}>
          <div className="w-10 h-10 flex items-center justify-center bg-bg2 rounded-xl border border-border shadow-sm text-text2">
            <CategoryIcon name={selectedIcon} />
          </div>
          <Input
            type="text"
            {...register('name')}
            autoComplete="off"
            placeholder="e.g. Shopping, Bills, Salary…"
            className="flex-1 bg-transparent border-none shadow-none focus-visible:ring-0 text-sm font-semibold text-text placeholder:text-text3/30 p-0 h-auto"
          />
        </div>
        {errors.name && (
          <p className="mt-1.5 text-xs font-medium text-red ml-1">
            {errors.name.message}
          </p>
        )}
      </div>

      {/* ── Icon Picker ── */}
      <div className="space-y-2.5">
        <label className="block text-sm font-bold text-text ml-1">
          Icon
          <span className="ml-2 text-xs font-normal text-text3">
            {CATEGORY_ICON_LIST.find(([n]) => n === selectedIcon)?.[1]}
          </span>
        </label>
        <div className="bg-bg3/50 border border-border p-3 rounded-2xl backdrop-blur-[2px]">
          <div className="grid grid-cols-6 sm:grid-cols-8 gap-2 max-h-[160px] overflow-y-auto pr-1 hide-scrollbar">
            {CATEGORY_ICON_LIST.slice(0, 42).map(([name, title]) => (
              <button
                key={name}
                type="button"
                title={title}
                aria-label={title}
                aria-pressed={selectedIcon === name}
                onClick={() => {
                  setSelectedIcon(name);
                  setValue('icon', name);
                }}
                className={cn(
                  "aspect-square min-h-11 flex items-center justify-center rounded-xl cursor-pointer border transition-all duration-200 active:scale-[0.94]",
                  selectedIcon === name
                    ? "bg-bg3 border-2 border-accent text-accent"
                    : "bg-bg3 border-border text-text2 hover:bg-bg4",
                )}
              >
                <CategoryIcon name={name} size={22} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Actions for Mobile ── */}
      {!isDesktop && (
        <div className="flex gap-4 pt-4">
          <DrawerClose asChild>
            <Button
              variant="outline"
              className="flex-1 h-14 bg-bg3 border border-border hover:bg-bg4 text-text3 hover:text-text rounded-2xl text-xs font-bold transition-all"
            >
              Cancel
            </Button>
          </DrawerClose>
          <Button
            type="submit"
            disabled={loading}
            className={cn(
              "flex-[2] h-14 rounded-2xl text-white text-[15px] font-bold transition-all flex items-center justify-center gap-2",
              loading
                ? "bg-bg4 cursor-not-allowed text-text3"
                : "bg-accent active:brightness-90 active:scale-[0.98]"
            )}
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                {editCategory ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                {editCategory ? 'Update Category' : 'Create Category'}
              </>
            )}
          </Button>
        </div>
      )}
    </form>
  );

  const desktopFooter = (
    <div className="flex gap-4 mt-8 pt-6 border-t border-border/50 justify-end">
      <Button
        variant="outline"
        onClick={onClose}
        className="h-11 px-8 rounded-xl bg-bg3 border-border text-xs font-bold text-text3 hover:text-text hover:bg-bg4 transition-all"
      >
        Cancel
      </Button>
      <Button
        form="category-form"
        type="submit"
        disabled={loading}
        className={cn(
          "h-11 px-10 rounded-xl text-white font-bold text-[15px] transition-all min-w-[180px] flex items-center justify-center gap-2",
          loading
            ? "bg-bg4 cursor-not-allowed text-text3 shadow-none"
            : "bg-accent active:brightness-90 active:scale-[0.98]"
        )}
      >
        {loading ? (
          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        ) : (
          <>
             {editCategory ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
             {editCategory ? 'Update Category' : 'Create Category'}
          </>
        )}
      </Button>
    </div>
  );

  return (
    <>
      {isDesktop ? (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
          <DialogContent className="max-w-[520px] p-8 gap-0 bg-bg2 border-border rounded-[32px] shadow-2xl backdrop-blur-md z-[3001] outline-none">
            <DialogHeader className="mb-8">
              <div className="flex items-center gap-4 mb-2">
                <div 
                  className="p-3 rounded-2xl transition-all duration-500"
                  style={{ background: TYPE_CONFIG[selectedType]?.bg }}
                >
                  {editCategory ? <Pencil size={24} style={{ color: TYPE_CONFIG[selectedType]?.color }} aria-hidden="true" /> : <Tag size={24} style={{ color: TYPE_CONFIG[selectedType]?.color }} aria-hidden="true" />}
                </div>
                <div>
                  <DialogTitle className="text-2xl font-bold tracking-tight text-text flex items-center gap-2">
                    {editCategory ? 'Edit category' : 'New category'}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-text3 font-medium">
                    Define how you want to track your financial flow.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <div className="max-h-[60vh] overflow-y-auto px-1 hide-scrollbar">
              {formContent}
            </div>
            {desktopFooter}
          </DialogContent>
        </Dialog>
      ) : (
        <Drawer open={open} onOpenChange={(v) => !v && onClose()}>
          <DrawerContent className="px-6 pb-10 max-h-[96vh] bg-bg2 border-border rounded-t-[40px] z-[3001] outline-none">
            <div className="mx-auto w-12 h-1.5 rounded-full bg-bg4 mb-6 mt-3" />
            <DrawerHeader className="px-0 mb-6 text-left">
              <div className="flex items-center gap-4">
                <div 
                  className="p-2.5 rounded-2xl"
                  style={{ background: TYPE_CONFIG[selectedType]?.bg }}
                >
                  {editCategory ? <Pencil size={20} style={{ color: TYPE_CONFIG[selectedType]?.color }} aria-hidden="true" /> : <Plus size={20} style={{ color: TYPE_CONFIG[selectedType]?.color }} aria-hidden="true" />}
                </div>
                <div>
                  <DrawerTitle className="text-xl font-bold tracking-tight text-text">
                    {editCategory ? 'Modify Category' : 'Create Category'}
                  </DrawerTitle>
                  <DrawerDescription className="text-xs text-text3 font-medium mt-1">
                    Set up a new bucket for your transactions.
                  </DrawerDescription>
                </div>
              </div>
            </DrawerHeader>
            <div className="overflow-y-auto pr-1 -mr-1 hide-scrollbar pb-4">
              {formContent}
            </div>
          </DrawerContent>
        </Drawer>
      )}
    </>
  );
};

export default AddCategoryPopup;
