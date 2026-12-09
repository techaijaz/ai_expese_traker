import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '@/features/auth/state/authSlice';
import { persistor } from '@/redux/store';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import { 
  LayoutDashboard, 
  ArrowLeftRight, 
  Building2, 
  Wallet, 
  RefreshCcw, 
  Handshake, 
  TrendingUp, 
  FileText, 
  Settings,
  ShieldCheck,
  Users,
  LogOut,
  X,
} from 'lucide-react';

export default function SideMenu({ isOpen, setIsOpen }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const userData = user?.user || user;
  const isActive = (path) => location.pathname === path;

  const handleLogout = async (e) => {
    e.preventDefault();
    try {
      const response = await api.put('/users/logout', {});
      if (response?.success) {
        persistor.pause();
        persistor.purge().then(() => {
          localStorage.clear();
          dispatch(logout());
          toast.success(response.message || 'Logged out successfully');
          navigate('/');
        });
      } else {
        toast.error(response?.message || 'Failed to log out');
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'An error occurred');
    }
  };

  const NavItem = ({ to, icon: Icon, label }) => {
    const active = isActive(to);
    
    return (
      <Link
        to={to}
        onClick={() => setIsOpen(false)}
        className={`nav-item group relative ${active ? 'active' : ''}`}
      >
        <span className={`nav-icon transition-transform duration-200 group-hover:scale-110 ${active ? 'text-accent' : 'text-text3 group-hover:text-text'}`}>
          <Icon size={18} />
        </span>
        <span className="flex-1 font-medium">{label}</span>
        {active && (
          <div className="absolute left-0 top-[20%] bottom-[20%] w-1 bg-accent rounded-r-full shadow-[0_0_15px_var(--accent)] animate-in fade-in slide-in-from-left-1 duration-300" />
        )}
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
        className={`sidebar fixed inset-y-0 left-0 z-[999] transform transition-all duration-300 ease-in-out premium-shadow ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:relative lg:translate-x-0 lg:border-r border-border`}
      >
        <div className="sidebar-logo flex items-center justify-between">
          <Link to="/dashboard" className="logo-wrap hover:opacity-80 transition-opacity">
            <img src="/logo-mark.png" alt="Capistat" className="h-8 w-8 rounded-lg shadow-[0_0_20px_rgba(var(--accent-rgb),0.3)]" />
            <div>
              <div className="logo-text">capistat</div>
              <div className="logo-sub">Capital Statistic</div>
            </div>
          </Link>
          
          <button 
            className="lg:hidden p-2 text-text3 hover:text-text transition-colors"
            onClick={() => setIsOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav overflow-y-auto hide-scrollbar px-3 py-4">
          <NavItem to="/dashboard" icon={LayoutDashboard} label={t('common.dashboard')} />
          <NavItem to="/transactions" icon={ArrowLeftRight} label={t('common.transactions')} />
          <NavItem to="/accounts" icon={Building2} label={t('common.accounts')} />

          <div className="nav-section px-2 mt-6 mb-2">{t('common.finance')}</div>
          <NavItem to="/budget" icon={Wallet} label={t('common.budget')} />
          <NavItem to="/recurring" icon={RefreshCcw} label={t('common.recurring')} />
          <NavItem to="/loans" icon={Handshake} label={t('common.loans')} />
          <NavItem to="/split" icon={Users} label="Bill Split" />
          <NavItem to="/net-worth" icon={TrendingUp} label={t('common.net_worth')} />

          <div className="nav-section px-2 mt-6 mb-2">{t('common.insights')}</div>
          <NavItem to="/reports" icon={FileText} label={t('common.reports')} />
          <NavItem to="/settings" icon={Settings} label={t('common.settings')} />

          {userData?.role === 'admin' && (
            <>
              <div className="nav-section px-2 mt-6 mb-2">Administration</div>
              <NavItem to="/admin/dashboard" icon={ShieldCheck} label="Dashboard" />
              <NavItem to="/admin/users" icon={Users} label="Users" />
            </>
          )}
        </nav>

        <div className="sidebar-bottom px-3 py-4 mt-auto border-t border-border">
          <button 
            onClick={handleLogout} 
            className="flex items-center gap-3 w-full px-3 py-2.5 text-text3 hover:text-red hover:bg-red-bg rounded-lg transition-all duration-200 font-medium text-sm"
          >
            <LogOut size={18} />
            <span>{t('common.logout')}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
