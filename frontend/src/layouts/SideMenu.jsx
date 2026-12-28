import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import useLogout from '@/hooks/useLogout';
import { isActivePath } from './pageMeta';
import { 
  LayoutDashboard, 
  ArrowLeftRight, 
  Building2, 
  Wallet, 
  RefreshCcw, 
  Handshake, 
  TrendingUp, 
  HandCoins,
  FileText, 
  ChartLine,
  Settings,
  ShieldCheck,
  Users,
  Contact,
  LogOut,
  X,
} from 'lucide-react';

export default function SideMenu({ isOpen, setIsOpen }) {
  const { t } = useTranslation();
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);
  const handleLogout = useLogout();

  const userData = user?.user || user;

  const NavItem = ({ to, icon: Icon, label }) => {
    const active = isActivePath(location.pathname, to);
    
    return (
      <Link
        to={to}
        onClick={() => setIsOpen(false)}
        className={`nav-item group ${active ? 'active' : ''}`}
      >
        <span className={`nav-icon transition-transform duration-200 group-hover:scale-110 ${active ? '' : 'text-text3 group-hover:text-text'}`}>
          <Icon size={20} />
        </span>
        <span className="flex-1">{label}</span>
      </Link>
    );
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-[998] lg:hidden backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className={`sidebar fixed inset-y-0 left-0 z-[999] transform transition-all duration-300 ease-in-out ${
          isOpen ? 'translate-x-0 premium-shadow' : '-translate-x-[calc(100%+12px)]'
        } lg:relative lg:translate-x-0 lg:premium-shadow`}
      >
        <div className="sidebar-logo flex items-center justify-between">
          <Link to="/dashboard" className="logo-wrap hover:opacity-80 transition-opacity">
            <img src="/logo-mark.png" alt="Capistat" className="h-8 w-8 rounded-lg shadow-[0_0_20px_rgba(var(--accent-rgb),0.3)]" />
            <div>
              <div className="logo-text">Capistat</div>
            </div>
          </Link>
          
          <button 
            aria-label="Close menu"
            className="lg:hidden p-2 text-text3 hover:text-text transition-colors"
            onClick={() => setIsOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav overflow-y-auto hide-scrollbar">
          <NavItem to="/dashboard" icon={LayoutDashboard} label={t('common.dashboard')} />
          <NavItem to="/transactions" icon={ArrowLeftRight} label={t('common.transactions')} />
          <NavItem to="/accounts" icon={Building2} label={t('common.accounts')} />

          <div className="nav-section">{t('common.finance')}</div>
          <NavItem to="/budget" icon={Wallet} label={t('common.budget')} />
          <NavItem to="/recurring" icon={RefreshCcw} label={t('common.recurring')} />
          <NavItem to="/loans" icon={Handshake} label={t('common.loans')} />
          <NavItem to="/people" icon={Contact} label={t('common.people')} />
          <NavItem to="/split" icon={Users} label={t('common.bill_split')} />
          <NavItem to="/net-worth" icon={TrendingUp} label={t('common.net_worth')} />
          <NavItem to="/zakat" icon={HandCoins} label={t('common.zakat')} />

          <div className="nav-section">{t('common.insights')}</div>
          <NavItem to="/reports" icon={FileText} label={t('common.reports')} />
          <NavItem to="/analysis" icon={ChartLine} label={t('common.analysis')} />

          {userData?.role === 'admin' && (
            <>
              <div className="nav-section">{t('common.administration')}</div>
              <NavItem to="/admin/dashboard" icon={ShieldCheck} label={t('common.dashboard')} />
              <NavItem to="/admin/users" icon={Users} label={t('common.users')} />
            </>
          )}
        </nav>

        <div className="sidebar-bottom mt-auto">
          <NavItem to="/settings" icon={Settings} label={t('common.settings')} />
          <button 
            onClick={handleLogout} 
            className="nav-item w-full !mb-0 hover:!bg-red-bg hover:!text-red"
          >
            <LogOut size={20} />
            <span>{t('common.logout')}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
