import { useState, useEffect, useCallback } from 'react';
import SplitService from '../services/SplitService';

/**
 * useSplit Custom Hook (SRP).
 * Manages split events listing, event details, and settlement state logic.
 */
export default function useSplit() {
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const res = await SplitService.getAllEvents();
    if (res.success) {
      setEvents(res.data);
    } else {
      setError(res.message);
    }
    setIsLoading(false);
  }, []);

  const createEvent = async (eventData) => {
    setIsLoading(true);
    const res = await SplitService.createEvent(eventData);
    if (res.success) await fetchEvents();
    setIsLoading(false);
    return res;
  };

  const getEventDetails = async (id) => {
    return await SplitService.getEventDetails(id);
  };

  const inviteMember = async (eventId, inviteData) => {
    return await SplitService.inviteMember(eventId, inviteData);
  };

  const acceptInvite = async (eventId) => {
    const res = await SplitService.acceptInvite(eventId);
    if (res.success) await fetchEvents();
    return res;
  };

  const addSpend = async (eventId, spendData) => {
    return await SplitService.addSpend(eventId, spendData);
  };

  const getSettlement = async (eventId) => {
    return await SplitService.getSettlement(eventId);
  };

  const updateStatus = async (eventId, status) => {
    const res = await SplitService.updateStatus(eventId, status);
    if (res.success) await fetchEvents();
    return res;
  };

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return {
    events,
    isLoading,
    error,
    refresh: fetchEvents,
    createEvent,
    getEventDetails,
    inviteMember,
    acceptInvite,
    addSpend,
    getSettlement,
    updateStatus,
  };
}
