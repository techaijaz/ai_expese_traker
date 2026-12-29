import { useState, useEffect, useRef } from 'react';
import api from '@/utils/httpMethods';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Wallet, 
  Activity, 
  TrendingUp,
  Building,
  Ban,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import useFormat from '@/hooks/useFormat';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { cn } from '@/utils/utils';
import { toast } from 'sonner';

dayjs.extend(relativeTime);

const AdminUserDetailsModal = ({ isOpen, onClose, userId, onUserUpdate, onUserDelete }) => {
  const { formatDate, formatAmount } = useFormat();
  const [loading, setLoading] = useState(false);
  const [userDetails, setUserDetails] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, action: null, title: '', description: '' });
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // The parent may pass a new onClose on every render; a ref keeps the fetch from running again for that
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!(isOpen && userId)) {
      setUserDetails(null);
      return undefined;
    }
    let current = true;
    setLoading(true);
    api
      .get(`/admin/users/${userId}`)
      .then((response) => current && setUserDetails(response.data))
      .catch((error) => {
        if (!current) return;
        console.error('Failed to fetch user details:', error);
        toast.error('Failed to fetch user details');
        onCloseRef.current();
      })
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [isOpen, userId]);

  const handleActionClick = (actionType) => {
    let config = { isOpen: true, action: actionType };
    if (actionType === 'block') {
      config.title = 'Block User';
      config.description = 'Are you sure you want to block this user? They will no longer be able to log in and access their data.';
    } else if (actionType === 'delete') {
      config.title = 'Delete User';
      config.description = 'Are you sure you want to delete this user? This action will soft-delete their account. Type delete below to confirm.';
    } else if (actionType === 'role') {
      config.title = 'Change Role';
      config.description = 'Are you sure you want to change this user\'s role? This might grant or revoke administrative privileges.';
    }
    setConfirmDialog(config);
  };

  const [acting, setActing] = useState(false);
  const confirmAction = async () => {
    if (acting) return;
    setActing(true);
    try {
      // API call placeholders
      if (confirmDialog.action === 'block') {
        const newBlockStatus = !userDetails.isBlocked;
        await api.put(`/admin/users/${userId}/block`, { isBlocked: newBlockStatus });
        setUserDetails(prev => ({ ...prev, isBlocked: newBlockStatus }));
        if (onUserUpdate) onUserUpdate({ isBlocked: newBlockStatus });
        toast.success(`User ${newBlockStatus ? 'blocked' : 'unblocked'} successfully`);
        setConfirmDialog(prev => ({ ...prev, isOpen: false }));
      } else if (confirmDialog.action === 'delete') {
        await api.delete(`/admin/users/${userId}`);
        toast.success('User deleted successfully');
        if (onUserDelete) onUserDelete(userId);
        onClose(); // close details modal too
      } else if (confirmDialog.action === 'role') {
        const newRole = userDetails.role === 'admin' ? 'user' : 'admin';
        await api.put(`/admin/users/${userId}/role`, { role: newRole });
        setUserDetails(prev => ({ ...prev, role: newRole }));
        if (onUserUpdate) onUserUpdate({ role: newRole });
        toast.success(`User role updated to ${newRole} successfully`);
      }
    } catch {
      toast.error('Action failed');
    } finally {
      setActing(false);
      setConfirmDialog({ isOpen: false, action: null, title: '', description: '' });
      setDeleteConfirmText('');
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden bg-bg border-border">
          {loading || !userDetails ? (
            <div className="h-96 flex flex-col items-center justify-center gap-4">
              <div className="w-8 h-8 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
              <p className="text-xs font-medium text-text3 uppercase tracking-widest">Retrieving Secure Data...</p>
            </div>
          ) : (
            <div className="flex flex-col h-[85vh] sm:h-auto sm:max-h-[85vh]">
              
              {/* Header Profile Section */}
              <div className="relative p-8 bg-bg2 border-b border-border">
                <div className="absolute top-0 left-0 w-full h-1 bg-primary" />
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                  <div className="relative">
                    <div className="w-20 h-20 rounded-2xl bg-bg3 border-2 border-bg2 flex items-center justify-center overflow-hidden shadow-xl">
                      {userDetails.avatar ? (
                        <img src={userDetails.avatar} className="w-full h-full object-cover" alt="User" />
                      ) : (
                        <span className="text-primary font-black text-3xl">{userDetails.firstName.charAt(0)}</span>
                      )}
                    </div>
                    <div className={cn("absolute -bottom-2 -right-2 w-6 h-6 rounded-full border-[3px] border-bg2 flex items-center justify-center", userDetails.isVerified ? 'bg-green' : 'bg-amber')}>
                      {userDetails.isVerified ? <CheckCircle2 className="w-3 h-3 text-white" /> : <AlertCircle className="w-3 h-3 text-white" />}
                    </div>
                  </div>
                  
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold text-text tracking-tight">
                      {userDetails.firstName} {userDetails.lastName}
                    </h2>
                    <p className="text-sm text-text3 font-mono mt-1">
                      {userDetails.email}
                    </p>
                    <div className="flex items-center gap-3 mt-3">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black tracking-widest uppercase bg-primary/10 text-primary border border-primary/20">
                        {userDetails.role}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 mt-4 sm:mt-0">
                    <p className="text-[10px] text-text3 uppercase font-bold tracking-widest">
                      Joined {formatDate(userDetails.createdAt)}
                    </p>
                    <p className="text-xs text-text2 font-medium">
                      Last active: {userDetails.lastLoginAt ? dayjs(userDetails.lastLoginAt).fromNow() : 'Never'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Scrollable Content */}
              <ScrollArea className="flex-1 p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Financial Stats */}
                  <div className="col-span-1 md:col-span-2 grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card className="p-4 bg-bg2 border-border shadow-sm">
                      <div className="flex items-center gap-2 text-text3 mb-2">
                        <Wallet className="w-4 h-4" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Net Worth</span>
                      </div>
                      <div className="text-xl font-black text-text">
                        {formatAmount(userDetails.stats.netWorth)}
                      </div>
                    </Card>
                    <Card className="p-4 bg-bg2 border-border shadow-sm">
                      <div className="flex items-center gap-2 text-green mb-2">
                        <TrendingUp className="w-4 h-4" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Total Assets</span>
                      </div>
                      <div className="text-xl font-black text-text">
                        {formatAmount(userDetails.stats.assets)}
                      </div>
                    </Card>
                    <Card className="p-4 bg-bg2 border-border shadow-sm">
                      <div className="flex items-center gap-2 text-red mb-2">
                        <TrendingUp className="w-4 h-4 rotate-180" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Liabilities</span>
                      </div>
                      <div className="text-xl font-black text-text">
                        {formatAmount(userDetails.stats.liabilities)}
                      </div>
                    </Card>
                    <Card className="p-4 bg-bg2 border-border shadow-sm">
                      <div className="flex items-center gap-2 text-accent mb-2">
                        <Activity className="w-4 h-4" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Transactions</span>
                      </div>
                      <div className="text-xl font-black text-text">
                        {userDetails.stats.totalTransactions.toLocaleString()}
                      </div>
                    </Card>
                  </div>

                  {/* Accounts List */}
                  <div className="col-span-1 md:col-span-2">
                    <h3 className="text-sm font-bold text-text mb-4 flex items-center gap-2">
                      <Building className="w-4 h-4 text-text3" />
                      Associated Accounts ({userDetails.stats.totalAccounts})
                    </h3>
                    {userDetails.accounts && userDetails.accounts.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {userDetails.accounts.map(acc => (
                          <div key={acc.publicId} className="flex flex-col p-4 rounded-xl bg-bg2 border border-border shadow-sm">
                            <span className="text-xs font-bold text-text2 uppercase tracking-wider mb-1">
                              {acc.type}
                            </span>
                            <span className="text-sm font-bold text-text truncate mb-3">
                              {acc.name}
                            </span>
                            <span className={cn(
                              "text-lg font-black tracking-tight",
                              acc.balance >= 0 ? 'text-green' : 'text-red'
                            )}>
                              {formatAmount(acc.balance)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-8 text-center rounded-xl bg-bg2 border border-dashed border-border">
                        <p className="text-sm text-text3">No accounts created by this user yet.</p>
                      </div>
                    )}
                  </div>

                </div>
              </ScrollArea>

              {/* Action Buttons Footer */}
              <div className="p-6 bg-bg3 border-t border-border flex flex-wrap justify-end gap-3">
                <Button 
                  variant="outline" 
                  className="bg-bg2 border-border text-text2 hover:bg-bg3"
                  onClick={() => handleActionClick('role')}
                >
                  <ShieldCheck className="w-4 h-4 mr-2" />
                  Change Role
                </Button>
                <Button 
                  variant="outline" 
                  className={userDetails.isBlocked 
                    ? "bg-bg2 border-border text-green hover:bg-green-bg"
                    : "bg-bg2 border-border text-amber hover:bg-amber-bg"}
                  onClick={() => handleActionClick('block')}
                >
                  {userDetails.isBlocked ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <Ban className="w-4 h-4 mr-2" />}
                  {userDetails.isBlocked ? 'Unblock User' : 'Block User'}
                </Button>
                <Button 
                  variant="outline" 
                  className="bg-bg2 border-border text-red hover:bg-red-bg"
                  onClick={() => handleActionClick('delete')}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete User
                </Button>
              </div>

            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog */}
      <Dialog open={confirmDialog.isOpen} onOpenChange={(open) => {
        if (!open) {
          setConfirmDialog({ ...confirmDialog, isOpen: false });
          setDeleteConfirmText('');
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className={cn(
              confirmDialog.action === 'delete' ? 'text-red' :
              confirmDialog.action === 'block' ? 'text-amber' : 'text-primary'
            )}>
              {confirmDialog.title}
            </DialogTitle>
            <DialogDescription className="pt-2">
              {confirmDialog.description}
            </DialogDescription>
          </DialogHeader>
          
          {confirmDialog.action === 'delete' && (
            <div className="py-4">
              <input 
                type="text" 
                placeholder="Type 'delete' to confirm"
                className="w-full px-4 py-2 bg-bg2 border border-border rounded-xl focus:outline-none focus:border-red focus:ring-4 focus:ring-red-bg transition-all text-sm placeholder:text-text3 text-text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
              />
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button variant="ghost" onClick={() => {
              setConfirmDialog({ ...confirmDialog, isOpen: false });
              setDeleteConfirmText('');
            }}>
              Cancel
            </Button>
            <Button 
              className={cn(
                confirmDialog.action === 'delete' ? 'bg-red hover:bg-red text-white disabled:opacity-50 disabled:cursor-not-allowed' :
                confirmDialog.action === 'block' ? 'bg-amber hover:bg-amber text-white' : ''
              )}
              loading={acting}
              onClick={confirmAction}
              disabled={confirmDialog.action === 'delete' && deleteConfirmText.toLowerCase() !== 'delete'}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AdminUserDetailsModal;
