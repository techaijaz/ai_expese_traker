import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, Building2, LayoutDashboard, MoreHorizontal, Plus } from 'lucide-react';
import { isActivePath } from './pageMeta';

/** Phone only: the screens used every day, with Add in the middle. */
export default function BottomBar({ onNewTransaction, onMore }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const item = 'flex min-h-12 flex-1 flex-col items-center justify-center gap-1 text-[10px] font-bold';

  const tab = (to, Icon, label) => (
    <Link to={to} className={`${item} ${isActivePath(pathname, to) ? 'text-accent' : 'text-text3'}`}>
      <Icon size={20} />
      {label}
    </Link>
  );

  return (
    <nav aria-label="Bottom menu" className="relative z-10 flex shrink-0 items-center border-t border-border bg-bg2 px-2 pt-1 pb-[max(8px,env(safe-area-inset-bottom))] md:hidden">
      {tab('/dashboard', LayoutDashboard, t('common.dashboard'))}
      {tab('/transactions', ArrowLeftRight, t('common.transactions'))}
      <button type="button" onClick={onNewTransaction} aria-label={t('common.new_transaction')} className="-mt-6 mx-1 flex h-14 w-14 shrink-0 items-center justify-center rounded-[999px] border-4 border-bg2 bg-accent active:brightness-90 active:scale-[0.98] text-white">
        <Plus size={24} strokeWidth={3} />
      </button>
      {tab('/accounts', Building2, t('common.accounts'))}
      <button type="button" onClick={onMore} className={`${item} text-text3`}>
        <MoreHorizontal size={20} />
        More
      </button>
    </nav>
  );
}
