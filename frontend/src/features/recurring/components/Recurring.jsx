import { useEffect, useState, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import useApi from '@/hooks/useApi';
import api from '@/utils/httpMethods';
import { getCurrencySymbol, formatAmount } from '@/utils/format';
import useFormat from '@/hooks/useFormat';
import { cn, formatDate as utilsFormatDate } from '@/utils/utils';
import AddRecurringPopup from './AddRecurringPopup';
import RecurringHistoryPopup from './RecurringHistoryPopup';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useMediaQuery } from '@/hooks/use-media-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import PremiumKpiCard from '@/components/ui/PremiumKpiCard';
import { Wallet, RefreshCcw, Clock, Zap } from 'lucide-react';

dayjs.extend(relativeTime);

const Recurring = () => {
  const { formatDate } = useFormat();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const isMobile = useMediaQuery('(max-width: 640px)');

  const [tasks, setTasks] = useState([]);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [search, setSearch] = useState('');

  const { loading, makeRequest } = useApi();

  const preferences = useSelector(
    (state) =>
      state.auth.user?.user?.preferences || state.auth.user?.preferences,
  );
  const { currency = 'INR' } = preferences || {};
  const currencySymbol = getCurrencySymbol(currency);

  const fetchTasks = async () => {
    try {
      const res = await makeRequest({
        url: '/recurring',
        method: 'get',
      });
      if (res) {
        setTasks(res.data || []);
      }
    } catch (error) {
      toast.error('Failed to load standing orders');
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const handleToggleStatus = async (task) => {
    try {
      const res = await api.patch(`/recurring/${task.id}/toggle`);
      if (res.data) {
        toast.success(
          `Rule ${Number(task.status) === 1 ? 'Paused' : 'Resumed'}`,
        );
        fetchTasks();
      }
    } catch (error) {
      toast.error('Toggle failed');
    }
  };

  const handleDelete = async () => {
    if (!selectedTask) return;
    setIsDeleting(true);
    try {
      await api.delete(`/recurring/${selectedTask.id}`);
      toast.success('Standing order terminated');
      fetchTasks();
      setIsDeleteOpen(false);
    } catch (error) {
      toast.error('Termination failed');
    } finally {
      setIsDeleting(false);
    }
  };

  const stats = useMemo(() => {
    const activeTasks = tasks.filter((t) => Number(t.status) === 1);
    const monthlyOutflow = activeTasks.reduce((acc, t) => {
      if (t.type !== 'EXPENSE') return acc;
      let factor = 1;
      switch (t.frequency) {
        case 'DAILY':
          factor = 30;
          break;
        case 'WEEKLY':
          factor = 4.3;
          break;
        case 'QUARTERLY':
          factor = 1 / 3;
          break;
        case 'YEARLY':
          factor = 1 / 12;
          break;
      }
      return acc + t.amount * factor;
    }, 0);

    const nextTasks = activeTasks.sort(
      (a, b) => new Date(a.nextDueDate) - new Date(b.nextDueDate),
    );
    const nextDue = nextTasks[0]?.nextDueDate;

    return {
      count: activeTasks.length,
      monthlyOutflow,
      nextDue,
      autoCount: activeTasks.filter((t) => t.entryType === 'auto').length,
    };
  }, [tasks]);

  const filteredTasks = tasks.filter(
    (t) =>
      (t.title?.toLowerCase() || '').includes(search.toLowerCase()) ||
      (t.categoryId?.name?.toLowerCase() || '').includes(search.toLowerCase()),
  );

  const { user } = useSelector((state) => state.auth);
  const userObj = user?.user || user;
  const isPro = userObj?.role === 'admin' || userObj?.plan === 'pro';

  const limitReached = !isPro && tasks.length >= 1;

  const handleAddNew = () => {
    if (limitReached) {
      toast.error(
        'Basic plan limit reached (1 recurring rule). Upgrade to PRO to add more.',
      );
      return;
    }
    setSelectedTask(null);
    setIsPopupOpen(true);
  };

  return (
    <div className="page-body p-4 sm:p-6 md:p-8 min-h-screen bg-bg pb-32 sm:pb-8">
      {/* Header Section */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-text">
            Standing Orders
          </h1>
          <p className="text-sm text-text3 font-medium">
            Manage autonomous and assisted recurring transactions.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative group flex-1 sm:w-64 md:w-80">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg opacity-40 group-focus-within:opacity-100 group-focus-within:text-accent transition-all z-10">
              🔍
            </span>
            <Input
              type="text"
              placeholder="Search protocols..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-12 bg-bg2 border border-border/60 rounded-2xl pl-12 pr-4 text-sm text-text font-medium outline-none focus-visible:ring-4 focus-visible:ring-accent/5 focus-visible:border-accent/40 transition-all placeholder:text-text3/30"
            />
          </div>
          {!isMobile && (
            <Button
              onClick={handleAddNew}
              className="h-12 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-accent to-accent2 px-6 text-[11px] font-black uppercase tracking-widest text-white shadow-xl shadow-accent/20 transition-all hover:scale-[1.02] active:scale-[0.98] border-none"
            >
              <span className="text-sm">{limitReached ? '🔒' : '+'}</span>{' '}
              Establish Rule
            </Button>
          )}
        </div>
      </div>

      {/* KPI Overview */}
      <div className="mb-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <PremiumKpiCard
          title="Est. Monthly Outflow"
          value={formatAmount(stats.monthlyOutflow, currency)}
          color="red"
          icon={Wallet}
          subtitle="Projected recurring expenses"
          delay={100}
        />
        <PremiumKpiCard
          title="Active Protocols"
          value={stats.count}
          color="primary"
          icon={RefreshCcw}
          subtitle={`${stats.autoCount} automation rules active`}
          delay={200}
        />
        <PremiumKpiCard
          title="Next Execution"
          value={stats.nextDue ? formatDate(stats.nextDue) : 'N/A'}
          color="amber"
          icon={Clock}
          subtitle={
            stats.nextDue ? dayjs(stats.nextDue).fromNow() : 'No upcoming tasks'
          }
          delay={300}
        />
        <PremiumKpiCard
          title="System Health"
          value="100%"
          color="green"
          icon={Zap}
          subtitle="All standing orders processed"
          delay={400}
        />
      </div>

      {/* Grid List */}
      {loading && tasks.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center space-y-6">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-accent border-t-transparent shadow-lg shadow-accent/10" />
          <p className="text-xs font-black uppercase tracking-widest text-accent animate-pulse">
            Synchronizing rules…
          </p>
        </div>
      ) : tasks.length === 0 ? (
        <div
          onClick={handleAddNew}
          className="flex h-80 cursor-pointer flex-col items-center justify-center rounded-[40px] border-2 border-dashed border-border/40 bg-bg2/30 transition-all hover:bg-bg2/50 hover:border-accent/40 group"
        >
          <div className="mb-6 text-6xl group-hover:scale-110 transition-transform duration-500 grayscale opacity-40 group-hover:grayscale-0 group-hover:opacity-100">
            {limitReached ? '🔒' : '🤖'}
          </div>
          <p className="text-lg font-black text-text tracking-tight">
            Zero automation rules found
          </p>
          <p className="mt-2 text-sm text-text3 font-medium max-w-[280px] text-center px-4">
            {limitReached
              ? 'Upgrade to PRO to unlock advanced automation protocols.'
              : 'Deploy your first recurring protocol to automate your financial life.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-6">
          {filteredTasks.map((task) => (
            <RecurringCard
              key={task.id}
              task={task}
              currency={currency}
              onEdit={() => {
                setSelectedTask(task);
                setIsPopupOpen(true);
              }}
              onHistory={() => {
                setSelectedTask(task);
                setIsHistoryOpen(true);
              }}
              onDelete={() => {
                setSelectedTask(task);
                setIsDeleteOpen(true);
              }}
              onToggle={() => handleToggleStatus(task)}
              formatDate={formatDate}
            />
          ))}

          {!limitReached && (
            <div
              onClick={handleAddNew}
              className="flex min-h-[220px] w-full sm:w-[calc(50%-12px)] xl:w-[calc(33.33%-16px)] cursor-pointer flex-col items-center justify-center rounded-[32px] border-2 border-dashed border-border/40 bg-bg2/20 transition-all hover:bg-bg2/40 hover:border-accent/40 group"
            >
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-bg3 text-2xl text-text3 group-hover:bg-accent group-hover:text-white transition-all duration-300 shadow-sm">
                +
              </div>
              <div className="text-[11px] font-black uppercase tracking-widest text-text mt-4">
                New Protocol
              </div>
              <div className="mt-1 text-[10px] font-medium text-text3">
                Deploy automated ledger rule
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mobile FAB */}
      {isMobile &&
        !limitReached &&
        !isPopupOpen &&
        !isHistoryOpen &&
        !isDeleteOpen && (
          <div className="fixed right-6 bottom-24 z-[99999] isolate">
            <Button
              size="icon"
              onClick={handleAddNew}
              className="h-16 w-16 flex items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent2 text-white shadow-[0_20px_50px_rgba(0,0,0,0.3),0_0_20px_var(--accent-glow)] active:scale-95 transition-all animate-in fade-in zoom-in duration-300 backdrop-blur-md border border-white/20 hover:opacity-90"
            >
              <span className="text-3xl font-light">+</span>
            </Button>
          </div>
        )}

      {/* Popups */}
      <AddRecurringPopup
        open={isPopupOpen}
        setOpen={setIsPopupOpen}
        editTask={selectedTask}
        onSuccess={fetchTasks}
      />

      <RecurringHistoryPopup
        open={isHistoryOpen}
        setOpen={setIsHistoryOpen}
        task={selectedTask}
      />

      {isDeleteOpen && (
        <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
          <DialogContent className="max-w-[400px] p-6 bg-bg2 border-border rounded-3xl shadow-2xl z-[1002]">
            <DialogHeader className="mb-4">
              <DialogTitle className="text-xl font-bold text-text">Confirm Delete</DialogTitle>
              <DialogDescription className="text-sm text-text3 mt-2">
                Are you sure you want to terminate this standing order? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-3 justify-end mt-4">
              <Button
                variant="outline"
                onClick={() => setIsDeleteOpen(false)}
                className="rounded-xl bg-bg3 border-border text-text hover:bg-bg4 hover:text-text"
              >
                Cancel
              </Button>
              <Button
                onClick={handleDelete}
                disabled={isDeleting}
                className="rounded-xl bg-red-500 hover:bg-red-600 text-white"
              >
                {isDeleting ? 'Terminating...' : 'Terminate'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

const RecurringCard = ({
  task,
  currency,
  onEdit,
  onHistory,
  onDelete,
  onToggle,
  formatDate,
}) => {
  const isActive = Number(task.status) === 1;

  return (
    <div
      className={cn(
        'group relative rounded-[32px] bg-bg2 p-6 transition-all duration-300 hover:shadow-xl hover:-translate-y-1',
        'w-full sm:w-[calc(50%-12px)] xl:w-[calc(33.33%-16px)]',
        isActive
          ? 'shadow-md shadow-black/5'
          : 'opacity-70 grayscale-[0.3]',
      )}
    >
      {/* Header Info */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="flex items-center gap-4 flex-1 overflow-hidden">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[20px] bg-gradient-to-br from-bg3 to-bg2 text-3xl group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500 shadow-sm shadow-black/5">
            {task.categoryId?.icon || (task.type === 'TRANSFER' ? '⇄' : '📝')}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-text truncate mb-1.5 group-hover:text-accent transition-colors">
              {task.title}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold">
              <span className="text-text3 px-2 py-0.5 rounded-md bg-bg3/50 truncate max-w-[100px]">
                {task.accountId?.name}
              </span>
              {task.toAccountId && (
                <>
                  <span className="text-text3/40">→</span>
                  <span className="text-accent px-2 py-0.5 rounded-md bg-accent/10 truncate max-w-[100px]">
                    {task.toAccountId?.name}
                  </span>
                </>
              )}
              <span className="text-text3 bg-bg3/50 px-2 py-0.5 rounded-md ml-auto">
                {task.frequency}
              </span>
            </div>
          </div>
        </div>

        {/* Toggle Switch */}
        <button
          onClick={onToggle}
          className={cn(
            'relative h-7 w-12 shrink-0 rounded-full p-1 transition-colors duration-300 ease-in-out shadow-inner',
            isActive ? 'bg-accent' : 'bg-bg4',
          )}
        >
          <div
            className={cn(
              'h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-300 ease-in-out',
              isActive ? 'translate-x-5' : 'translate-x-0',
            )}
          />
        </button>
      </div>

      {/* Financials Section */}
      <div className="mb-6 rounded-2xl bg-bg3/40 p-5 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-text3 mb-1">
            Amount
          </p>
          <p
            className={cn(
              'text-2xl font-black tracking-tight',
              task.type === 'INCOME' ? 'text-green' : 'text-text',
            )}
          >
            {task.type === 'INCOME' ? '+' : '-'}
            {formatAmount(task.amount, currency)}
          </p>
        </div>
        <div className="text-right flex flex-col items-end">
          <p className="text-[10px] font-bold uppercase tracking-wider text-text3 mb-1">
            Next Due
          </p>
          <div className="px-3 py-1.5 rounded-lg bg-bg2 shadow-sm text-sm font-bold text-text">
            {formatDate(task.nextDueDate)}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/20">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              'px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider',
              task.entryType === 'auto'
                ? 'bg-accent/10 text-accent'
                : 'bg-warning/10 text-warning',
            )}
          >
            {task.entryType === 'auto' ? 'Auto' : 'Manual'}
          </div>
          <Button
            variant="ghost"
            onClick={onHistory}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-transparent hover:bg-bg3 text-[10px] font-bold uppercase tracking-wider text-text3 hover:text-text transition-colors h-auto"
          >
            <span>📜</span> Logs
          </Button>
        </div>

        <div className="flex gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={onEdit}
            className="h-9 w-9 rounded-xl bg-transparent hover:bg-accent/10 text-text3 hover:text-accent transition-colors"
            title="Configure"
          >
            <span className="material-symbols-outlined !text-[18px]">
              edit
            </span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onDelete}
            className="h-9 w-9 rounded-xl bg-transparent hover:bg-red/10 text-text3 hover:text-red transition-colors"
            title="Terminate"
          >
            <span className="material-symbols-outlined !text-[18px]">
              delete
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Recurring;
