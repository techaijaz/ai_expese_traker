import React, { useState } from 'react';
import { useMediaQuery } from '@/hooks/use-media-query';
import { toast } from 'sonner';
import axiosInstance from '@/utils/axiosInstance';
import { Mail, Loader2, UserPlus } from 'lucide-react';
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

export default function InviteMemberDialog({ open, onClose, onInvited, eventId }) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');

  const handleClose = () => {
    setEmail('');
    onClose();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      toast.error('Please enter an email address');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      toast.error('Please enter a valid email address');
      return;
    }

    setLoading(true);
    try {
      await axiosInstance.post(`/split-events/${eventId}/invite`, { email: trimmed });
      toast.success(`Invite sent to ${trimmed}!`);
      onInvited?.();
      handleClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to send invite');
    } finally {
      setLoading(false);
    }
  };

  const formContent = (
    <form autoComplete="off" onSubmit={onSubmit} className="space-y-5 mt-4">
      <div>
        <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-1.5 flex items-center gap-1.5">
          <Mail className="w-3 h-3 text-indigo-400" /> Email Address
        </label>
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="member@example.com"
          className="w-full h-11 bg-slate-900/70 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500/60 outline-none transition-all shadow-none px-3"
          disabled={loading}
          autoFocus
        />
        <p className="text-[10px] text-slate-600 mt-1.5 ml-0.5">
          Only registered AIEXPENSER users can be invited.
        </p>
      </div>

      <div className="flex gap-3 pt-1">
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
          className="flex-[2] h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[11px] uppercase tracking-widest shadow-lg shadow-indigo-600/20 transition-all active:scale-95 border-none"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Sending...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <UserPlus className="w-4 h-4" /> Send Invite
            </span>
          )}
        </Button>
      </div>
    </form>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
        <DialogContent className="max-w-[420px] bg-slate-950 border-white/10 p-6 rounded-3xl shadow-2xl z-[5000]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold tracking-tight text-white">
              Invite Member
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Invite an existing AIEXPENSER user to this event.
            </DialogDescription>
          </DialogHeader>
          {formContent}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={(v) => !v && handleClose()}>
      <DrawerContent className="bg-slate-950 border-white/10 px-6 pb-8 rounded-t-3xl z-[5000]">
        <DrawerHeader className="text-left px-0 pt-4">
          <DrawerTitle className="text-xl font-bold tracking-tight text-white">
            Invite Member
          </DrawerTitle>
          <DrawerDescription className="text-xs text-slate-400">
            Invite an existing AIEXPENSER user to this event.
          </DrawerDescription>
        </DrawerHeader>
        {formContent}
      </DrawerContent>
    </Drawer>
  );
}
