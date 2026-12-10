import useDataChanged from '@/hooks/useDataChanged';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ArrowLeft,
  Plus,
  Users,
  Receipt,
  Wallet,
  CheckCircle,
  RotateCcw,
  UserPlus,
  TrendingUp,
  TrendingDown,
  Minus,
  IndianRupee,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import axiosInstance from '@/utils/axiosInstance';
import { toast } from 'sonner';
import AddSpendDialog from './AddSpendDialog';
import InviteMemberDialog from './InviteMemberDialog';

// ─── Helper ──────────────────────────────────────────────────────────────────

const getInitials = (name = '') =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

const formatCurrency = (val) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(val) || 0);

// ─── Main Component ───────────────────────────────────────────────────────────

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = useSelector((store) => store.auth?.user);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusLoading, setStatusLoading] = useState(false);
  const [isAddSpendOpen, setIsAddSpendOpen] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [confirmStatusModal, setConfirmStatusModal] = useState({ isOpen: false, newStatus: null });

  const fetchEventDetails = useCallback(async ({ silent } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await axiosInstance.get(`/split-events/${id}`);
      setData(res.data.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load event details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useDataChanged(() => fetchEventDetails({ silent: true }));

  useEffect(() => {
    fetchEventDetails();
  }, [fetchEventDetails]);

  const handleStatusChange = async () => {
    const newStatus = confirmStatusModal.newStatus;
    setConfirmStatusModal({ isOpen: false, newStatus: null });
    if (!newStatus) return;

    const label = newStatus === 'completed' ? 'Complete' : 'Reopen';
    setStatusLoading(true);
    try {
      await axiosInstance.put(`/split-events/${id}/status`, { status: newStatus });
      toast.success(`Event ${newStatus === 'completed' ? 'completed' : 'reopened'} successfully!`);
      fetchEventDetails();
    } catch (err) {
      toast.error(err?.response?.data?.message || `Failed to ${label.toLowerCase()} event`);
    } finally {
      setStatusLoading(false);
    }
  };

  const handleAcceptInvite = async () => {
    try {
      await axiosInstance.post(`/split-events/${id}/accept`);
      toast.success('You have joined this event!');
      fetchEventDetails();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to accept invite');
    }
  };

  // ── Loading skeleton ──────────────────────────────────────────────────────
  if (loading || !data) {
    return (
      <div className="p-4 md:p-8 flex flex-col gap-6 max-w-[1600px] mx-auto w-full animate-pulse">
        <div className="h-8 w-32 bg-slate-800 rounded-xl" />
        <div className="h-12 w-64 bg-slate-800 rounded-2xl" />
        <div className="h-10 w-full bg-slate-800 rounded-2xl" />
        <div className="h-64 w-full bg-slate-800 rounded-2xl" />
      </div>
    );
  }

  const { event, members, transactions, settlementSummary } = data;
  const settlement = settlementSummary?.settlements || data.settlement || [];
  const memberBalances = settlementSummary?.memberBalances || [];
  const totalSpent = settlementSummary?.totalSpent || 0;
  const perMemberShare = settlementSummary?.perMemberShare || 0;
  const isCompleted = event.status === 'completed';

  // Current user's role in this event
  const myPublicId = currentUser?.id || currentUser?.publicId;
  const isAdmin = event.admin === myPublicId;
  const myMembership = members.find((m) => m.user_id === myPublicId);
  const isPending = myMembership?.status === 'pending';
  const isAccepted = myMembership?.status === 'accepted' || isAdmin;

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 bg-background min-h-full max-w-[1600px] mx-auto w-full animate-in fade-in duration-700">
      {/* Back button */}
      <Button
        variant="ghost"
        className="w-fit text-slate-400 hover:text-white hover:bg-white/5 -ml-2"
        onClick={() => navigate('/split')}
      >
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Events
      </Button>

      {/* Event Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-black tracking-tight text-slate-100 leading-none">
              {event.name}
            </h1>
            <Badge
              className={`text-[10px] uppercase tracking-wider font-bold border-0 ${
                isCompleted
                  ? 'bg-slate-700/60 text-slate-400'
                  : 'bg-indigo-500/20 text-indigo-300'
              }`}
            >
              {isCompleted ? <CheckCircle className="w-3 h-3 mr-1" /> : null}
              {event.status}
            </Badge>
          </div>
          {/* Quick stats */}
          <div className="flex items-center gap-4 mt-1">
            <span className="text-sm text-slate-400">
              <span className="font-bold text-indigo-300 text-lg">{formatCurrency(totalSpent)}</span>
              <span className="ml-1">total spent</span>
            </span>
            <span className="text-slate-700">•</span>
            <span className="text-sm text-slate-400">
              <span className="font-bold text-white">{members.filter((m) => m.status === 'accepted').length}</span>
              <span className="ml-1">members</span>
            </span>
            <span className="text-slate-700">•</span>
            <span className="text-sm text-slate-400">
              <span className="font-bold text-white">{transactions.length}</span>
              <span className="ml-1">transactions</span>
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 flex-wrap">
          {/* Accept Invite — shown to pending members */}
          {isPending && (
            <Button
              id="accept-invite-btn"
              onClick={handleAcceptInvite}
              className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm border-none shadow-lg shadow-emerald-600/20"
            >
              <CheckCircle className="w-4 h-4 mr-2" /> Accept Invite
            </Button>
          )}
          {/* Add Spend — all accepted members + admin */}
          {!isCompleted && isAccepted && (
            <Button
              id="add-spend-btn"
              onClick={() => setIsAddSpendOpen(true)}
              className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm border-none shadow-lg shadow-indigo-600/20"
            >
              <Plus className="w-4 h-4 mr-2" /> Add Spend
            </Button>
          )}
          {/* Complete Event — admin only */}
          {!isCompleted && isAdmin && (
            <Button
              id="complete-event-btn"
              variant="outline"
              onClick={() => setConfirmStatusModal({ isOpen: true, newStatus: 'completed' })}
              disabled={statusLoading}
              className="h-10 px-5 rounded-xl border-indigo-500/40 text-indigo-300 hover:bg-indigo-500/10 hover:text-indigo-200 font-bold text-sm"
            >
              <CheckCircle className="w-4 h-4 mr-2" /> Complete Event
            </Button>
          )}
          {/* Reopen Event — admin only */}
          {isCompleted && isAdmin && (
            <Button
              id="reopen-event-btn"
              variant="outline"
              onClick={() => setConfirmStatusModal({ isOpen: true, newStatus: 'active' })}
              disabled={statusLoading}
              className="h-10 px-5 rounded-xl border-amber-500/40 text-amber-400 hover:bg-amber-500/10 font-bold text-sm"
            >
              <RotateCcw className="w-4 h-4 mr-2" /> Reopen Event
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="expenses" className="w-full">
        <TabsList className="bg-slate-900/60 border border-white/8 p-1 rounded-2xl mb-6 w-full md:w-auto gap-1">
          <TabsTrigger
            value="expenses"
            className="flex-1 md:flex-none rounded-xl data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-600/20 text-slate-400 font-semibold text-sm transition-all"
          >
            <Receipt className="w-4 h-4 mr-2" /> Expenses
          </TabsTrigger>
          <TabsTrigger
            value="members"
            className="flex-1 md:flex-none rounded-xl data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-600/20 text-slate-400 font-semibold text-sm transition-all"
          >
            <Users className="w-4 h-4 mr-2" /> Members
          </TabsTrigger>
          <TabsTrigger
            value="balances"
            className="flex-1 md:flex-none rounded-xl data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-600/20 text-slate-400 font-semibold text-sm transition-all"
          >
            <Wallet className="w-4 h-4 mr-2" /> Balances
          </TabsTrigger>
        </TabsList>

        {/* ── Expenses Tab ─────────────────────────────────────────────── */}
        <TabsContent value="expenses" className="mt-0">
          <Card className="bg-slate-900/50 backdrop-blur-md border-white/5 rounded-2xl overflow-hidden">
            <CardHeader className="border-b border-white/5 pb-4">
              <CardTitle className="text-white text-base font-bold">Transactions</CardTitle>
              {isCompleted && (
                <CardDescription className="text-amber-400/80 text-xs flex items-center gap-1 mt-1">
                  <CheckCircle className="w-3 h-3" /> Event is completed — no new transactions can be added.
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-slate-500 text-xs font-bold uppercase tracking-wider pl-6">Date</TableHead>
                    <TableHead className="text-slate-500 text-xs font-bold uppercase tracking-wider">Description</TableHead>
                    <TableHead className="text-slate-500 text-xs font-bold uppercase tracking-wider">Paid By</TableHead>
                    <TableHead className="text-right text-slate-500 text-xs font-bold uppercase tracking-wider pr-6">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.length === 0 ? (
                    <TableRow className="border-white/5">
                      <TableCell colSpan={4} className="text-center text-slate-500 py-12">
                        <div className="flex flex-col items-center gap-2">
                          <Receipt className="w-8 h-8 text-slate-700" />
                          <p>No transactions yet</p>
                          {!isCompleted && (
                            <Button
                              size="sm"
                              onClick={() => setIsAddSpendOpen(true)}
                              className="mt-1 bg-indigo-600 hover:bg-indigo-500 text-white border-none text-xs"
                            >
                              <Plus className="w-3 h-3 mr-1" /> Add first spend
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    transactions.map((tx) => (
                      <TableRow key={tx.split_tx_id} className="border-white/5 hover:bg-white/3">
                        <TableCell className="text-slate-400 text-sm pl-6">
                          {new Date(tx.date).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </TableCell>
                        <TableCell className="text-white font-semibold text-sm">{tx.description}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar className="w-6 h-6">
                              <AvatarFallback className="bg-indigo-600/40 text-indigo-200 text-[9px] font-bold">
                                {getInitials(tx.paid_by_name || 'U')}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-slate-300 text-sm">{tx.paid_by_name || 'Unknown'}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-white font-bold pr-6">
                          {formatCurrency(tx.amount)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              {transactions.length > 0 && (
                <div className="flex justify-end items-center gap-2 px-6 py-3 border-t border-white/5">
                  <span className="text-sm text-slate-400">Total:</span>
                  <span className="text-lg font-black text-indigo-300">{formatCurrency(totalSpent)}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Members Tab ──────────────────────────────────────────────── */}
        <TabsContent value="members" className="mt-0">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {members.map((m) => (
              <div
                key={m.id}
                className="bg-slate-900/50 border border-white/5 rounded-2xl p-4 flex items-center gap-4 hover:border-indigo-500/20 transition-colors"
              >
                <Avatar className="w-10 h-10 flex-shrink-0">
                  <AvatarFallback className="bg-indigo-600 text-white text-sm font-bold">
                    {getInitials(m.user_name || m.invite_email || 'U')}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-bold text-sm truncate">
                    {m.user_name || m.invite_email || 'Unknown'}
                  </p>
                  <p className="text-slate-500 text-xs truncate">{m.invite_email || ''}</p>
                </div>
                <Badge
                  className={`text-[9px] uppercase tracking-wider font-bold border-0 flex-shrink-0 ${
                    m.status === 'accepted'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : m.status === 'pending'
                      ? 'bg-amber-500/15 text-amber-400'
                      : 'bg-red-500/15 text-red-400'
                  }`}
                >
                  {m.status}
                </Badge>
              </div>
            ))}

            {/* Invite Card — admin only */}
            {!isCompleted && isAdmin && (
              <button
                id="invite-member-btn"
                onClick={() => setIsInviteOpen(true)}
                className="group bg-transparent border-2 border-dashed border-white/10 rounded-2xl p-4 flex items-center justify-center gap-3 hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all cursor-pointer text-slate-400 hover:text-indigo-400"
              >
                <UserPlus className="w-5 h-5" />
                <span className="font-bold text-sm">Invite Member</span>
              </button>
            )}
          </div>
        </TabsContent>

        {/* ── Balances Tab ─────────────────────────────────────────────── */}
        <TabsContent value="balances" className="mt-0">
          <div className="flex flex-col gap-6">
            {/* Per-member balance breakdown */}
            {memberBalances.length > 0 && (
              <Card className="bg-slate-900/50 backdrop-blur-md border-white/5 rounded-2xl overflow-hidden">
                <CardHeader className="border-b border-white/5 pb-4">
                  <CardTitle className="text-white text-base font-bold flex items-center gap-2">
                    <IndianRupee className="w-4 h-4 text-indigo-400" /> Member Breakdown
                  </CardTitle>
                  <CardDescription className="text-slate-400 text-xs">
                    Equal split — each member's share:{' '}
                    <span className="text-indigo-300 font-bold">{formatCurrency(perMemberShare)}</span>
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {memberBalances.map((mb, idx) => {
                    const isPositive = mb.balance > 0.01;
                    const isNegative = mb.balance < -0.01;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between px-6 py-3.5 border-b border-white/5 last:border-0 hover:bg-white/2 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="w-8 h-8">
                            <AvatarFallback className="bg-indigo-600/40 text-indigo-200 text-xs font-bold">
                              {getInitials(mb.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-white font-semibold text-sm">{mb.name}</p>
                            <p className="text-slate-500 text-xs">Paid {formatCurrency(mb.paid)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isPositive ? (
                            <TrendingUp className="w-4 h-4 text-emerald-400" />
                          ) : isNegative ? (
                            <TrendingDown className="w-4 h-4 text-rose-400" />
                          ) : (
                            <Minus className="w-4 h-4 text-slate-500" />
                          )}
                          <span
                            className={`font-black text-base ${
                              isPositive
                                ? 'text-emerald-400'
                                : isNegative
                                ? 'text-rose-400'
                                : 'text-slate-500'
                            }`}
                          >
                            {isPositive ? '+' : ''}{formatCurrency(mb.balance)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Settlement instructions */}
            <Card className="bg-slate-900/50 backdrop-blur-md border-white/5 rounded-2xl overflow-hidden">
              <CardHeader className="border-b border-white/5 pb-4">
                <CardTitle className="text-white text-base font-bold flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-indigo-400" /> Settlement Instructions
                </CardTitle>
                <CardDescription className="text-slate-400 text-xs">
                  Who pays whom to settle all debts
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                {settlement.length === 0 ? (
                  <div className="text-center py-8 flex flex-col items-center gap-3">
                    <CheckCircle className="w-10 h-10 text-emerald-400/50" />
                    <p className="text-slate-400 font-semibold">All settled up!</p>
                    <p className="text-slate-600 text-sm">No outstanding debts between members.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {settlement.map((s, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-3 p-4 rounded-xl bg-slate-950/60 border border-white/5 hover:border-indigo-500/20 transition-colors"
                      >
                        {/* From */}
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <Avatar className="w-8 h-8 flex-shrink-0">
                            <AvatarFallback className="bg-rose-500/20 text-rose-300 text-xs font-bold">
                              {getInitials(s.fromName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col min-w-0">
                            <span className="text-rose-300 font-bold text-sm truncate leading-tight">{s.fromName}</span>
                            {(() => {
                              const mem = members.find(m => m.user_name === s.fromName || m.invite_email === s.fromName || m.user_id === s.from);
                              const email = mem?.invite_email;
                              if (email && email !== s.fromName) {
                                return <span className="text-rose-400/60 text-[10px] truncate leading-tight">{email}</span>;
                              }
                              return null;
                            })()}
                          </div>
                        </div>

                        {/* Arrow + Amount */}
                        <div className="flex flex-col items-center gap-0.5 flex-shrink-0 px-2">
                          <span className="text-white font-black text-lg leading-none">
                            {formatCurrency(s.amount)}
                          </span>
                          <span className="text-slate-600 text-[10px] font-medium">pays →</span>
                        </div>

                        {/* To */}
                        <div className="flex items-center gap-2 flex-1 min-w-0 justify-end text-right">
                          <div className="flex flex-col min-w-0 items-end">
                            <span className="text-emerald-300 font-bold text-sm truncate leading-tight">{s.toName}</span>
                            {(() => {
                              const mem = members.find(m => m.user_name === s.toName || m.invite_email === s.toName || m.user_id === s.to);
                              const email = mem?.invite_email;
                              if (email && email !== s.toName) {
                                return <span className="text-emerald-400/60 text-[10px] truncate leading-tight">{email}</span>;
                              }
                              return null;
                            })()}
                          </div>
                          <Avatar className="w-8 h-8 flex-shrink-0">
                            <AvatarFallback className="bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                              {getInitials(s.toName)}
                            </AvatarFallback>
                          </Avatar>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Mobile FAB for Add Spend */}
      {!isCompleted && isAccepted && (
        <button
          id="add-spend-fab"
          onClick={() => setIsAddSpendOpen(true)}
          className="md:hidden fixed bottom-6 right-6 w-14 h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-2xl shadow-indigo-500/40 flex items-center justify-center transition-all active:scale-90 z-50 border border-indigo-400/20"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Dialogs */}
      <Dialog 
        open={confirmStatusModal.isOpen} 
        onOpenChange={(v) => !v && setConfirmStatusModal({ isOpen: false, newStatus: null })}
      >
        <DialogContent className="max-w-[400px] bg-slate-950/95 border border-white/10 rounded-[24px] shadow-[0_0_50px_-12px_rgba(99,102,241,0.15)] z-[5000] backdrop-blur-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-extrabold tracking-tight text-white">
              {confirmStatusModal.newStatus === 'completed' ? 'Complete Event?' : 'Reopen Event?'}
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-400 mt-2">
              {confirmStatusModal.newStatus === 'completed'
                ? 'Are you sure? This will lock the event and create P2P debt entries for all members.'
                : 'Reopen this event to allow new transactions?'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex gap-3">
            <Button 
              variant="outline" 
              onClick={() => setConfirmStatusModal({ isOpen: false, newStatus: null })}
              className="flex-1 rounded-xl text-xs uppercase font-bold tracking-widest bg-transparent border-white/10 hover:bg-white/5 text-slate-300"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleStatusChange} 
              disabled={statusLoading}
              className={`flex-1 rounded-xl text-xs uppercase font-bold tracking-widest text-white border-none shadow-lg transition-all active:scale-95 ${
                confirmStatusModal.newStatus === 'completed' 
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-indigo-500/20' 
                  : 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 shadow-amber-500/20'
              }`}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <AddSpendDialog
        open={isAddSpendOpen}
        onClose={() => setIsAddSpendOpen(false)}
        onAdded={() => fetchEventDetails()}
        eventId={id}
      />
      <InviteMemberDialog
        open={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        onInvited={() => fetchEventDetails()}
        eventId={id}
      />
    </div>
  );
}
