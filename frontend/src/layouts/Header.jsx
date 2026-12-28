import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import PeriodPicker from '@/components/common/PeriodPicker';
import NotificationDropdown from '@/components/common/NotificationDropdown';
import { useTheme } from '@/context/ThemeContext';
import useLogout from '@/hooks/useLogout';
import { pageMeta } from './pageMeta';
import { getBackendOrigin } from '@/utils/backendOrigin';
import { 
  Menu, 
  Bot,
  Plus, 
  Sun, 
  Moon, 
  Monitor,
  Palette,
  Check
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

const ACCENTS = [
  { name: 'Light Blue', value: 'lightblue', color: '#3b82f6' },
  { name: 'Tomato', value: 'tomato', color: '#ef4444' },
  { name: 'Orange', value: 'orange', color: '#f58a38' },
  { name: 'Mint', value: 'mint', color: '#10b981' },
  { name: 'Purple', value: 'purple', color: '#8b5cf6' },
  { name: 'Brown', value: 'brown', color: '#92400e' },
];

export default function Header({ onMenuToggle, onNewTransaction, onAssistant }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme, accentColor, setAccentColor } = useTheme();
  const user = useSelector((state) => state.auth.user);
  const handleLogout = useLogout();
  const onHome = location.pathname === '/dashboard';
  // The home screen greets instead of naming itself
  const hour = new Date().getHours();
  const greeting = `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}${user?.firstName ? `, ${user.firstName}` : ''}`;
  const meta = onHome
    ? { title: greeting, sub: new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) }
    : pageMeta(location.pathname, t);

  const initials = user
    ? (
        (user.firstName?.[0] || '') + (user.lastName?.[0] || '')
      ).toUpperCase() || '?'
    : '?';

  const backendBase = getBackendOrigin();
  const avatarUrl = user?.avatar 
    ? (user.avatar.startsWith('http') ? user.avatar : `${backendBase.replace(/\/$/, '')}/${user.avatar.replace(/^\//, '')}`)
    : null;

  return (
    <header className="topbar glass-topbar">
      {/* Mobile Toggle */}
      <Button 
        variant="ghost" 
        size="icon" 
        className="hidden md:inline-flex lg:hidden shrink-0" 
        onClick={onMenuToggle}
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Page Title */}
      <div className="flex-1 min-w-0 mr-4">
        <h1 className="topbar-title truncate">{meta.title}</h1>
        <p className={`topbar-sub truncate ${onHome ? '' : 'hidden sm:block'}`}>{meta.sub}</p>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Period of the dashboard totals; on phones it sits in the page */}
        {onHome && (
          <div className="hidden md:block">
            <PeriodPicker />
          </div>
        )}

        {/* Global Add Button */}
        <Button
          onClick={onNewTransaction}
          aria-label={t('common.new_transaction')}
          className="hidden md:inline-flex h-10 px-5 shrink-0 bg-accent active:brightness-90 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4 stroke-[3px]" />
          <span>{t('common.new_transaction')}</span>
        </Button>

        <Button variant="ghost" size="icon" className="shrink-0 text-text2" onClick={onAssistant} aria-label="AI assistant">
          <Bot className="h-5 w-5" />
        </Button>

        {/* Notifications */}
        <NotificationDropdown />

        {/* Theme & Settings Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="avatar" aria-label="Account menu">
              <Avatar className="h-10 w-10 shrink-0 overflow-hidden rounded-2xl border border-border/10 shadow-lg transition-colors hover:border-accent/30 cursor-pointer">
                {avatarUrl && (
                  <AvatarImage src={avatarUrl} alt="User Avatar" referrerPolicy="no-referrer" className="object-cover" />
                )}
                <AvatarFallback className="bg-accent text-white text-[11px] font-black uppercase rounded-2xl">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 bg-[color-mix(in_srgb,var(--bg2)_80%,transparent)] backdrop-blur-xl border border-[var(--border2)] shadow-[0_8px_32px_rgba(0,0,0,0.2)]">
            <DropdownMenuLabel>
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-bold leading-none">{user?.firstName} {user?.lastName}</p>
                <p className="text-xs leading-none text-muted-foreground">{user?.email}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            
            {/* Theme Submenu */}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2">
                {theme === 'light' ? <Sun className="h-4 w-4" /> : theme === 'dark' ? <Moon className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
                <span>Theme</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent className="bg-[color-mix(in_srgb,var(--bg2)_80%,transparent)] backdrop-blur-xl border border-[var(--border2)] shadow-[0_8px_32px_rgba(0,0,0,0.2)]">
                  <DropdownMenuItem onClick={() => setTheme('light')} className="gap-2">
                    <Sun className="h-4 w-4" />
                    <span>Light</span>
                    {theme === 'light' && <Check className="ml-auto h-4 w-4" />}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTheme('dark')} className="gap-2">
                    <Moon className="h-4 w-4" />
                    <span>Dark</span>
                    {theme === 'dark' && <Check className="ml-auto h-4 w-4" />}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTheme('system')} className="gap-2">
                    <Monitor className="h-4 w-4" />
                    <span>System</span>
                    {theme === 'system' && <Check className="ml-auto h-4 w-4" />}
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>

            {/* Accent Submenu */}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2">
                <Palette className="h-4 w-4" />
                <span>Accent Color</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent className="bg-[color-mix(in_srgb,var(--bg2)_80%,transparent)] backdrop-blur-xl border border-[var(--border2)] shadow-[0_8px_32px_rgba(0,0,0,0.2)]">
                  {ACCENTS.map((acc) => (
                    <DropdownMenuItem 
                      key={acc.value} 
                      onClick={() => setAccentColor(acc.value)}
                      className="gap-2"
                    >
                      <div className="h-3 w-3 rounded-full" style={{ backgroundColor: acc.color }} />
                      <span>{acc.name}</span>
                      {accentColor === acc.value && <Check className="ml-auto h-4 w-4" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>

            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/settings')} className="cursor-pointer">
              Account Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-[var(--red)] focus:text-[var(--red)] focus:bg-[var(--red-bg)]">
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
