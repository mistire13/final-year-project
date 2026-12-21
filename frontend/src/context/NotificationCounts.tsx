import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { alertUnreadMessage } from '../services/realtime';
import { apiClient } from '../api/client';
import { useRealtime } from '../hooks/useRealtime';
import { useAuth } from './AuthContext';

const Counts = createContext({ total: 0, unread: 0, refresh: () => {} });
export const useNotificationCounts = () => useContext(Counts);

export function NotificationCounts({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth();
  const [counts, setCounts] = useState({ total: 0, unread: 0 });
  const newestMessage = useRef<number | null>(null);
  const revision = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const refresh = useCallback(() => {
    if (!token || !user?.id || AppState.currentState === 'background') return;
    const request = ++revision.current;
    clearTimeout(timer.current);
    // Several message reads can arrive together. Only apply the newest count.
    timer.current = setTimeout(async () => {
      try {
        const { data } = await apiClient.get('/notifications');
        if (request !== revision.current) return;
        // Do not replay old chats at sign-in. Recover messages missed during a disconnect.
        const recent = data.unread_messages?.recent ?? [];
        const latest = recent[0];
        if (latest && newestMessage.current !== null && latest.id > newestMessage.current) {
          alertUnreadMessage(token, latest.id, latest.push_event_type);
        }
        newestMessage.current = Math.max(newestMessage.current ?? 0, latest?.id ?? 0);
        setCounts({
          total: Number(data.total_badges) || 0,
          unread: Number(data.unread_messages?.count) || 0,
        });
      } catch { /* Retain the previous count until the next refresh. */ }
    }, 100);
  }, [token, user?.id]);
  useRealtime(event => {
    if (event.type === 'ready' || event.type === 'message.changed' || event.type === 'message.read' ||
        event.type === 'pickup.recorded' || event.type === 'resource.changed') refresh();
  });
  useEffect(() => {
    newestMessage.current = null;
    setCounts({ total: 0, unread: 0 });
    refresh();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const fallback = setInterval(refresh, 60000);
    return () => {
      revision.current++;
      clearTimeout(timer.current);
      clearInterval(fallback);
      subscription.remove();
    };
  }, [refresh]);
  return <Counts.Provider value={{ ...counts, refresh }}>{children}</Counts.Provider>;
}
