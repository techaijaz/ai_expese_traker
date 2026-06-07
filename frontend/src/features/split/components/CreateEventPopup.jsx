import React, { useState, useEffect } from 'react';
import { useMediaQuery } from '@/hooks/use-media-query';
import { toast } from 'sonner';
import axiosInstance from '@/utils/axiosInstance';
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
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function CreateEventPopup({ open, onClose, onCreated }) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');

  // Cleanup to prevent screen freeze
  useEffect(() => {
    return () => {
      document.body.style.pointerEvents = '';
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    };
  }, []);

  const handleClose = () => {
    onClose();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Event name is required');
      return;
    }

    setLoading(true);
    try {
      const res = await axiosInstance.post('/split-events', {
        name: name.trim(),
        currency: 'INR', // Defaulting for now
      });
      toast.success('Event created successfully!');
      onCreated(res.data.data);
      setName('');
      handleClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create event');
    } finally {
      setLoading(false);
    }
  };

  const formContent = (
    <form autoComplete="off" onSubmit={onSubmit} className="space-y-5 mt-4">
      <div className="space-y-1.5">
        <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400 ml-1">
          Event Name
        </label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Goa Trip"
          className="w-full h-12 px-4 bg-slate-900/50 border border-white/10 rounded-2xl text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary/50 outline-none transition-all shadow-none"
          type="text"
          disabled={loading}
        />
      </div>

      <div className="flex gap-3 pt-4">
        {!isDesktop && (
          <DrawerClose asChild>
            <Button
              variant="outline"
              type="button"
              className="flex-1 h-12 rounded-2xl text-[11px] uppercase font-bold tracking-widest bg-transparent border-white/10 hover:bg-white/5"
            >
              Cancel
            </Button>
          </DrawerClose>
        )}
        <Button
          type="submit"
          disabled={loading}
          className="flex-[2] h-12 rounded-2xl bg-primary hover:bg-primary/90 text-white font-black text-[11px] uppercase tracking-widest shadow-lg shadow-primary/20 transition-all active:scale-95 border-none"
        >
          {loading ? 'Creating...' : 'Create Event'}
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
              Create Event
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Start a new group to share expenses.
            </DialogDescription>
          </DialogHeader>
          {formContent}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={(v) => !v && handleClose()}>
      <DrawerContent className="bg-slate-950 border-white/10 p-6 rounded-t-3xl min-h-[40vh] z-[5000]">
        <DrawerHeader className="text-left px-0">
          <DrawerTitle className="text-xl font-bold tracking-tight text-white">
            Create Event
          </DrawerTitle>
          <DrawerDescription className="text-xs text-slate-400">
            Start a new group to share expenses.
          </DrawerDescription>
        </DrawerHeader>
        <div className="pb-8">{formContent}</div>
      </DrawerContent>
    </Drawer>
  );
}
