import React, { useState, useEffect } from 'react';
import api from '@/utils/httpMethods';
import { 
  Users,
  Search, 
  MoreVertical, 
  Shield, 
  User as UserIcon,
  ShieldCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Activity,
  Pencil,
  Trash2,
  Ban,
  UserCog
} from 'lucide-react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import useFormat from '@/hooks/useFormat';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { cn } from '@/utils/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import AdminUserDetailsModal from './AdminUserDetailsModal';

dayjs.extend(relativeTime);

const AdminUserList = () => {
  const { formatDate } = useFormat();
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [roleDialog, setRoleDialog] = useState({ isOpen: false, user: null });
  const [blockDialog, setBlockDialog] = useState({ isOpen: false, user: null });
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, user: null });
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const handleDelete = async () => {
    if (!deleteDialog.user || deleteConfirmText.toLowerCase() !== 'delete') return;
    try {
      await api.delete(`/admin/users/${deleteDialog.user.id}`);
      
      setUsers(users.filter(u => u.id !== deleteDialog.user.id));
      setTotalRecords(prev => prev - 1);
      toast.success('User deleted successfully');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete user');
    } finally {
      setDeleteDialog({ isOpen: false, user: null });
      setDeleteConfirmText('');
    }
  };

  const handleRoleToggle = async () => {
    if (!roleDialog.user) return;
    try {
      const newRole = roleDialog.user.role === 'admin' ? 'user' : 'admin';
      await api.put(`/admin/users/${roleDialog.user.id}/role`, { role: newRole });
      
      setUsers(users.map(u => u.id === roleDialog.user.id ? { ...u, role: newRole } : u));
      toast.success(`User role updated to ${newRole} successfully`);
    } catch (error) {
      toast.error('Failed to update user role');
    } finally {
      setRoleDialog({ isOpen: false, user: null });
    }
  };

  const handleBlockToggle = async () => {
    if (!blockDialog.user) return;
    try {
      const newBlockStatus = !blockDialog.user.isBlocked;
      await api.put(`/admin/users/${blockDialog.user.id}/block`, { isBlocked: newBlockStatus });
      
      setUsers(users.map(u => u.id === blockDialog.user.id ? { ...u, isBlocked: newBlockStatus } : u));
      toast.success(`User ${newBlockStatus ? 'blocked' : 'unblocked'} successfully`);
    } catch (error) {
      toast.error('Failed to update user block status');
    } finally {
      setBlockDialog({ isOpen: false, user: null });
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [page, search]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/users', { page, search });
      setUsers(response.data?.users || []);
      setTotalPages(response.data?.totalPages || 1);
      setTotalRecords(response.data?.totalUsers || response.data?.users?.length || 0);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  const startRecord = (page - 1) * 20 + 1; // Assuming 20 per page
  const endRecord = Math.min(page * 20, totalRecords);

  const getRoleStyle = (user) => {
    if (user.role === 'admin') {
      return {
        badge: 'dark:bg-[#1e1416] dark:text-[#f1465d] bg-rose-50 text-rose-600 border-rose-100 dark:border-[#f1465d]/20 shadow-sm',
        label: 'ADMIN NODE',
        icon: <ShieldCheck className="w-3 h-3 mr-1" />
      };
    }
    if (user.plan === 'pro') {
      return {
        badge: 'dark:bg-[#14162e] dark:text-[#7d88f4] bg-indigo-50 text-indigo-600 border-indigo-100 dark:border-[#7d88f4]/20 shadow-sm',
        label: 'PRO NODE',
        icon: <Shield className="w-3 h-3 mr-1" />
      };
    }
    return {
      badge: 'dark:bg-[#141b25] dark:text-[#5ba1f5] bg-sky-50 text-sky-600 border-sky-100 dark:border-[#5ba1f5]/20 shadow-sm',
      label: 'BASIC NODE',
      icon: <UserIcon className="w-3 h-3 mr-1" />
    };
  };

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 bg-background min-h-full max-w-[1600px] mx-auto w-full animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-primary mb-1">
            <Users size={18} />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em]">Population Index</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100">User Matrix</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Monitor and manage access credentials across the neural network.</p>
        </div>
        
        <div className="relative group w-full md:w-96">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-400 transition-colors group-hover:text-primary">
            <Search size={18} />
          </div>
          <input 
            type="text" 
            placeholder="Search by identity or contact..."
            className="w-full pl-12 pr-4 py-3 bg-white/50 dark:bg-[#0c1322]/50 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all text-sm placeholder:text-slate-400 dark:text-slate-100 text-slate-900 backdrop-blur-md"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card className="border-none shadow-none bg-transparent overflow-visible">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-[#0c1322]/80 backdrop-blur-xl overflow-hidden">
          
          {/* ── MOBILE VIEW (LIST) ── */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/40">
            {loading && users.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Scanning Database...</p>
              </div>
            ) : users.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center gap-4 text-center p-8">
                <Search className="w-10 h-10 text-slate-300 dark:text-slate-700" />
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">No Entities Found</p>
                <p className="text-xs text-slate-500">No users match your current filter criteria.</p>
              </div>
            ) : (
              users.map((user) => {
                const roleStyle = getRoleStyle(user);
                return (
                  <div key={user.id} className="p-4 flex flex-col gap-4 active:bg-slate-50 dark:active:bg-white/5 transition-colors">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/5 flex items-center justify-center overflow-hidden shadow-sm">
                            {user.avatar ? (
                              <img src={user.avatar} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-primary font-black text-sm">{user.firstName.charAt(0)}</span>
                            )}
                          </div>
                          <div className={cn("absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#0c1322]", user.isVerified ? 'bg-emerald-500' : 'bg-amber-500')}></div>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-1 leading-tight">
                            {user.firstName} {user.lastName}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 uppercase tracking-tight mt-0.5">
                            {user.email}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className={cn(
                          "inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-black tracking-widest border",
                          roleStyle.badge
                        )}>
                          {roleStyle.icon}
                          {roleStyle.label}
                        </span>
                        <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase mt-1">
                          {user.isVerified ? 'Verified' : 'Pending'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/40">
                      <div className="flex flex-col mt-2">
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-widest font-bold">
                          Last Login
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {user.lastLoginAt ? dayjs(user.lastLoginAt).fromNow() : 'System Origin'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-primary/10 hover:text-primary transition-all flex items-center justify-center shadow-sm">
                              <MoreVertical className="w-3.5 h-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => {
                              setSelectedUserId(user.id);
                              setIsDetailsModalOpen(true);
                            }}>
                              <UserCog className="w-4 h-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toast.info('Manage Role Feature')}>
                              <Shield className="w-4 h-4 mr-2" />
                              Manage Role
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-amber-500 focus:text-amber-500" onClick={() => toast.warning('Block User Feature')}>
                              <Ban className="w-4 h-4 mr-2" />
                              Block User
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-rose-500 focus:text-rose-500" onClick={() => {
                              setTimeout(() => {
                                setDeleteConfirmText('');
                                setDeleteDialog({ isOpen: true, user });
                              }, 100);
                            }}>
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* ── DESKTOP VIEW (TABLE) ── */}
          <div className="hidden md:block overflow-x-auto">
            <Table className="min-w-[1000px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent border-b border-slate-200 dark:border-slate-800/50 h-16">
                  <TableHead className="w-[300px] pl-8 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Entity / Identity</TableHead>
                  <TableHead className="w-[160px] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Access Tier</TableHead>
                  <TableHead className="w-[140px] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Integrity Status</TableHead>
                  <TableHead className="w-[140px] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Initialization</TableHead>
                  <TableHead className="w-[160px] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Last Activity</TableHead>
                  <TableHead className="w-[100px] text-right pr-8 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Protocol</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-64 text-center">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="w-8 h-8 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                        <p className="text-xs font-medium text-slate-500">Scanning Database...</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : users.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="h-[400px] text-center">
                      <div className="flex flex-col items-center justify-center gap-4">
                        <Search className="w-12 h-12 text-slate-300 dark:text-slate-700" />
                        <p className="text-lg font-bold text-slate-900 dark:text-slate-100">No Entities Found</p>
                        <p className="text-sm text-slate-500">No users match your current filter criteria.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => {
                    const roleStyle = getRoleStyle(user);
                    return (
                      <TableRow 
                        key={user.id} 
                        className="group border-b border-slate-100 dark:border-slate-800/40 hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors h-20"
                      >
                        <TableCell className="pl-8">
                          <div className="flex items-center gap-4">
                            <div className="relative">
                              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/5 flex items-center justify-center overflow-hidden shadow-sm group-hover:scale-105 transition-transform">
                                {user.avatar ? (
                                  <img src={user.avatar} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-primary font-black text-sm">{user.firstName.charAt(0)}</span>
                                )}
                              </div>
                              <div className={cn("absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#0c1322]", user.isVerified ? 'bg-emerald-500' : 'bg-amber-500')}></div>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-primary transition-colors">
                                {user.firstName} {user.lastName}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 uppercase tracking-tight mt-0.5">
                                {user.email}
                              </span>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <span className={cn(
                            "inline-flex items-center px-2.5 py-1 rounded-md text-[9px] font-black tracking-widest border transition-all",
                            roleStyle.badge
                          )}>
                            {roleStyle.icon}
                            {roleStyle.label}
                          </span>
                        </TableCell>

                        <TableCell>
                          <div className={cn("flex items-center gap-1.5 text-xs font-bold", user.isVerified ? 'text-emerald-500' : 'text-amber-500')}>
                            {user.isVerified ? <CheckCircle2 size={14} /> : <Activity size={14} />}
                            <span className="uppercase tracking-wider text-[10px]">{user.isVerified ? 'Verified' : 'Pending'}</span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 font-mono">
                              {formatDate(user.createdAt)}
                            </span>
                            <span className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider mt-0.5">
                              Log Start
                            </span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              {user.lastLoginAt ? dayjs(user.lastLoginAt).fromNow() : 'System Origin'}
                            </span>
                            <span className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider mt-0.5">
                              Last Login
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="text-right pr-8">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="w-8 h-8 rounded-lg hover:bg-primary/10 hover:text-primary text-slate-400 md:opacity-0 md:group-hover:opacity-100 transition-all">
                                <MoreVertical size={16} />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => {
                                setTimeout(() => {
                                  setSelectedUserId(user.id);
                                  setIsDetailsModalOpen(true);
                                }, 100);
                              }}>
                                <UserCog className="w-4 h-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => {
                                setTimeout(() => setRoleDialog({ isOpen: true, user }), 100);
                              }}>
                                <Shield className="w-4 h-4 mr-2" />
                                Manage Role
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                className={user.isBlocked ? "text-emerald-500 focus:text-emerald-500 dark:focus:text-emerald-500" : "text-amber-500 focus:text-amber-500 dark:focus:text-amber-500"} 
                                onSelect={() => {
                                  setTimeout(() => setBlockDialog({ isOpen: true, user }), 100);
                                }}
                              >
                                {user.isBlocked ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <Ban className="w-4 h-4 mr-2" />}
                                {user.isBlocked ? 'Unblock User' : 'Block User'}
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-rose-500 focus:text-rose-500 dark:focus:text-rose-500" onClick={() => {
                                setTimeout(() => {
                                  setDeleteConfirmText('');
                                  setDeleteDialog({ isOpen: true, user });
                                }, 100);
                              }}>
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* ── PAGINATION FOOTER ── */}
        <div className="flex flex-col md:flex-row justify-between items-center px-8 py-6 bg-slate-50/30 dark:bg-transparent border-t border-slate-100 dark:border-slate-800/50 gap-6">
          <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider order-2 md:order-1">
            Showing <span className="text-slate-900 dark:text-slate-200 font-bold">{startRecord}-{endRecord}</span> of <span className="text-slate-900 dark:text-slate-200 font-bold">{totalRecords}</span> entries
          </div>

          <div className="flex items-center gap-1 order-1 md:order-2">
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-primary transition-colors disabled:opacity-20"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                .map((p, i, arr) => {
                  const showEllipsis = i > 0 && p - arr[i - 1] > 1;
                  return (
                    <React.Fragment key={p}>
                      {showEllipsis && <span className="px-2 text-slate-300 dark:text-slate-700 text-[10px]">...</span>}
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                          "w-8 h-8 rounded-lg text-[11px] font-bold transition-all duration-300",
                          p === page 
                            ? "bg-primary/10 text-primary dark:bg-primary dark:text-white shadow-[0_0_15px_rgba(var(--primary),0.3)]" 
                            : "text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/5"
                        )}
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </Button>
                    </React.Fragment>
                  );
                })}
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-primary transition-colors disabled:opacity-20"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          <div className="hidden lg:flex items-center gap-3 order-3 opacity-50">
            <ShieldCheck size={14} className="text-slate-400" />
            <span className="text-[10px] font-black text-slate-400 dark:text-slate-600 uppercase tracking-widest">
              Classified Stream
            </span>
          </div>
        </div>
      </Card>

      <AdminUserDetailsModal 
        isOpen={isDetailsModalOpen} 
        onClose={() => setIsDetailsModalOpen(false)} 
        userId={selectedUserId}
        onUserUpdate={(updatedData) => {
          setUsers(users.map(u => u.id === selectedUserId ? { ...u, ...updatedData } : u));
        }}
        onUserDelete={(deletedId) => {
          setUsers(users.filter(u => u.id !== deletedId));
          setTotalRecords(prev => prev - 1);
        }}
      />

      <Dialog open={roleDialog.isOpen} onOpenChange={(open) => !open && setRoleDialog({ isOpen: false, user: null })}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-primary">Change Role</DialogTitle>
            <DialogDescription className="pt-2">
              Are you sure you want to change {roleDialog.user?.firstName}'s role from <strong>{roleDialog.user?.role}</strong> to <strong>{roleDialog.user?.role === 'admin' ? 'user' : 'admin'}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button variant="ghost" onClick={() => setRoleDialog({ isOpen: false, user: null })}>
              Cancel
            </Button>
            <Button onClick={handleRoleToggle}>
              Confirm Change
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={blockDialog.isOpen} onOpenChange={(open) => !open && setBlockDialog({ isOpen: false, user: null })}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className={blockDialog.user?.isBlocked ? "text-emerald-500" : "text-amber-500"}>
              {blockDialog.user?.isBlocked ? 'Unblock User' : 'Block User'}
            </DialogTitle>
            <DialogDescription className="pt-2">
              Are you sure you want to {blockDialog.user?.isBlocked ? 'unblock' : 'block'} <strong>{blockDialog.user?.firstName}</strong>?
              {!blockDialog.user?.isBlocked && " They will not be able to log in while blocked."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button variant="ghost" onClick={() => setBlockDialog({ isOpen: false, user: null })}>
              Cancel
            </Button>
            <Button 
              className={blockDialog.user?.isBlocked ? "bg-emerald-500 hover:bg-emerald-600 text-white" : "bg-amber-500 hover:bg-amber-600 text-white"}
              onClick={handleBlockToggle}
            >
              {blockDialog.user?.isBlocked ? 'Unblock' : 'Block'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialog.isOpen} onOpenChange={(open) => {
        if (!open) {
          setDeleteDialog({ isOpen: false, user: null });
          setDeleteConfirmText('');
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-rose-500">Delete User</DialogTitle>
            <DialogDescription className="pt-2">
              Are you sure you want to delete <strong>{deleteDialog.user?.firstName} {deleteDialog.user?.lastName}</strong>?
              This action will soft-delete their account. Type <strong>delete</strong> below to confirm.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <input 
              type="text" 
              placeholder="Type 'delete' to confirm"
              className="w-full px-4 py-2 bg-white/50 dark:bg-[#0c1322]/50 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-rose-500/40 focus:ring-4 focus:ring-rose-500/10 transition-all text-sm placeholder:text-slate-400 dark:text-slate-100 text-slate-900"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button variant="ghost" onClick={() => {
              setDeleteDialog({ isOpen: false, user: null });
              setDeleteConfirmText('');
            }}>
              Cancel
            </Button>
            <Button 
              className="bg-rose-500 hover:bg-rose-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={handleDelete}
              disabled={deleteConfirmText.toLowerCase() !== 'delete'}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminUserList;

