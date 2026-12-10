import useDataChanged from '@/hooks/useDataChanged';
import React, { useState, useEffect } from 'react';
import { Plus, Users, ArrowRight, Clock, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import axiosInstance from '@/utils/axiosInstance';
import { useNavigate } from 'react-router-dom';
import CreateEventPopup from './CreateEventPopup';

export default function SplitDashboard() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async ({ silent } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await axiosInstance.get('/split-events');
      setEvents(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useDataChanged(() => fetchEvents({ silent: true }));

  const handleCreated = (newEvent) => {
    setEvents((prev) => [newEvent, ...prev]);
    navigate(`/split/${newEvent.publicId}`);
  };

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 bg-background min-h-full max-w-[1600px] mx-auto w-full animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-2">
        <div className="flex items-center gap-4">
          <div className="relative group">
            <div className="absolute inset-0 bg-indigo-500/20 blur-xl rounded-full group-hover:bg-indigo-500/30 transition-all duration-700" />
            <div className="relative w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center border border-indigo-500/30 shadow-2xl shadow-indigo-500/20 transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3">
              <Users className="w-7 h-7 text-white" />
            </div>
          </div>
          <div className="flex flex-col">
            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100 leading-none">
              Bill <span className="text-indigo-400 italic">Split</span>
            </h1>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-1 uppercase tracking-[0.2em]">
              Shared Expenses &amp; Group Trips
            </p>
          </div>
        </div>

        <Button
          id="create-event-btn-desktop"
          onClick={() => setIsCreateOpen(true)}
          className="hidden md:flex h-12 px-8 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black uppercase tracking-widest text-[11px] shadow-2xl shadow-indigo-500/20 transition-all active:scale-95 items-center gap-3 border-none"
        >
          <div className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors">
            <Plus className="w-4 h-4 transition-transform group-hover:rotate-90" />
          </div>
          Create Event
        </Button>
      </div>

      {/* Stats Row */}
      {!loading && events.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: 'Total Events',
              value: events.length,
              icon: <Users className="w-4 h-4 text-indigo-400" />,
              color: 'bg-indigo-500/10 border-indigo-500/20',
            },
            {
              label: 'Active',
              value: events.filter((e) => e.status === 'active').length,
              icon: <Clock className="w-4 h-4 text-emerald-400" />,
              color: 'bg-emerald-500/10 border-emerald-500/20',
            },
            {
              label: 'Completed',
              value: events.filter((e) => e.status === 'completed').length,
              icon: <CheckCircle2 className="w-4 h-4 text-slate-400" />,
              color: 'bg-slate-500/10 border-slate-500/20',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-2xl border p-4 flex items-center gap-3 ${stat.color}`}
            >
              <div className="w-8 h-8 rounded-lg bg-black/20 flex items-center justify-center flex-shrink-0">
                {stat.icon}
              </div>
              <div>
                <p className="text-xl font-black text-white leading-none">{stat.value}</p>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">
                  {stat.label}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Events Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-36 rounded-2xl bg-slate-900/40 border border-white/5 animate-pulse"
            />
          ))
        ) : events.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-20 h-20 rounded-3xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
              <Users className="w-10 h-10 text-indigo-400/60" />
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-slate-300">No events yet</p>
              <p className="text-sm text-slate-500 mt-1">
                Create an event to start splitting expenses with your group
              </p>
            </div>
            <Button
              id="create-event-empty-state-btn"
              onClick={() => setIsCreateOpen(true)}
              className="mt-2 h-11 px-8 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm border-none"
            >
              <Plus className="w-4 h-4 mr-2" /> Create your first event
            </Button>
          </div>
        ) : (
          events.map((event) => (
            <div
              key={event.publicId}
              onClick={() => navigate(`/split/${event.publicId}`)}
              className="group cursor-pointer rounded-2xl bg-slate-900/50 backdrop-blur-md border border-white/5 hover:border-indigo-500/40 hover:bg-slate-900/80 transition-all duration-300 shadow-xl hover:shadow-indigo-500/10 hover:-translate-y-0.5 p-5 flex flex-col gap-3"
            >
              {/* Top row */}
              <div className="flex justify-between items-start gap-3">
                <h3 className="text-base font-bold text-slate-100 group-hover:text-indigo-300 transition-colors leading-tight line-clamp-1">
                  {event.name}
                </h3>
                <Badge
                  className={`text-[9px] uppercase tracking-wider font-bold flex-shrink-0 border-0 ${
                    event.status === 'completed'
                      ? 'bg-slate-700/60 text-slate-400'
                      : 'bg-indigo-500/20 text-indigo-300'
                  }`}
                >
                  {event.status === 'completed' ? (
                    <CheckCircle2 className="w-2.5 h-2.5 mr-1" />
                  ) : (
                    <Clock className="w-2.5 h-2.5 mr-1" />
                  )}
                  {event.status}
                </Badge>
              </div>

              {/* Date */}
              <p className="text-xs text-slate-500 font-medium">
                Created {new Date(event.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>

              {/* Footer */}
              <div className="flex items-center justify-end pt-2 border-t border-white/5 mt-auto">
                <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500 group-hover:text-indigo-400 transition-colors uppercase tracking-wider">
                  View Details <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Mobile FAB */}
      <button
        id="create-event-fab"
        onClick={() => setIsCreateOpen(true)}
        className="md:hidden fixed bottom-6 right-6 w-14 h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-2xl shadow-indigo-500/40 flex items-center justify-center transition-all active:scale-90 z-50 border border-indigo-400/20"
      >
        <Plus className="w-6 h-6" />
      </button>

      <CreateEventPopup
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={handleCreated}
      />
    </div>
  );
}
