import { apiClient } from "../api/client";
import { useAuth } from "./AuthContext";
import { scheduleEventReminder, cancelEventReminder, ReminderEvent } from "../notifications/notificationService";
import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from "react";
export type Guardian = {
  id: number;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  authorized: boolean;
  enrolled: boolean;
  photo: "mother" | "father" | null;
};
export type PreviewOrder = {
  reference: string;
  total: number;
  method: "pay_at_daycare" | "digital" | "demo" | "bank_transfer";
  items: { name: string; quantity: number; price: number }[];
  note: string;
  payment_status?: string;
};
type State = {
  persistenceError: string;
  reminders: number[];
  toggleReminder: (eventId: number, event?: ReminderEvent) => void;
  readAnnouncementIds: number[];
  preferencesLoaded: boolean;
  markAnnouncementRead: (announcementId: number) => void;
  guardians: Guardian[];
  saveGuardian: (guardian: Guardian) => void;
  order: PreviewOrder | null;
  setOrder: (order: PreviewOrder) => void;
  preferences: Record<string, boolean>;
  preferencesSaving: boolean;
  togglePreference: (key: string) => void;
};
const Context = createContext<State | null>(null);
export function DesignProvider({ children }: { children: ReactNode }) {
  const {user}=useAuth();
  const [persistenceError,setPersistenceError]=useState("");
  const [guardians,setGuardians]=useState<Guardian[]>([]);
  const [reminders, setReminders] = useState<number[]>([]);
  const [readAnnouncementIds, setReadAnnouncementIds] = useState<number[]>([]);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [order, setOrder] = useState<PreviewOrder | null>(null);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const preferenceRequest = useRef(0);
  const preferenceBusy = useRef(false);
  const [preferences, setPreferences] = useState<Record<string, boolean>>({
    activity: true,
    messages: true,
    announcements: true,
    billing: true,
  });
  useEffect(()=>{preferenceRequest.current++;preferenceBusy.current=false;setPreferencesSaving(false);setOrder(null);setGuardians([]);setReminders([]);setReadAnnouncementIds([]);setPreferencesLoaded(false);setPersistenceError('');setPreferences({activity:true,messages:true,announcements:true,billing:true});},[user?.id,user?.daycare_id]);
  useEffect(()=>{
    let active=true;
    if(!user?.daycare_id){setPreferencesLoaded(true);return;}
    apiClient.get('/notifications/preferences')
      .then(({data})=>{
        if(!active)return;
        setReminders(data.reminders||[]);
        setReadAnnouncementIds(Array.isArray(data.read_announcement_ids)?data.read_announcement_ids.map(Number):[]);
        setPreferences(p=>({...p,...data.notifications}));
      })
      .catch(()=>{if(active)setPersistenceError('Preferences could not be loaded. Retry after reconnecting.');})
      .finally(()=>{if(active)setPreferencesLoaded(true);});
    return()=>{active=false;};
  },[user?.id,user?.daycare_id]);
  const persist=async(body:any)=>{try{await apiClient.patch('/notifications/preferences',body);setPersistenceError('');}catch{setPersistenceError('Your preference was not saved. Check your connection and try again.');}};
  const markAnnouncementRead=(announcementId:number)=>{
    setReadAnnouncementIds(ids=>ids.includes(announcementId)?ids:[...ids,announcementId]);
    void apiClient.patch('/notifications/preferences',{read_announcement_id:announcementId}).catch(()=>{});
  };
  const saveGuardian = (guardian: Guardian) =>
    setGuardians((list) =>
      list.some((g) => g.id === guardian.id)
        ? list.map((g) => (g.id === guardian.id ? guardian : g))
        : [...list, guardian],
    );
  return (
    <Context.Provider
      value={{
        persistenceError,
        reminders,
        toggleReminder: (id, event) => {
          const enabled=!reminders.includes(id);
          setReminders(ids=>enabled?[...ids,id]:ids.filter(x=>x!==id));
          void persist({reminder:{event_id:id,enabled}});
          if (user?.id && user?.daycare_id) {
            if (enabled && event) {
              void scheduleEventReminder(event, user.id, user.daycare_id).catch((err: any) => {
                if (err?.message) setPersistenceError(err.message);
              });
            } else if (!enabled) {
              void cancelEventReminder(id, user.id, user.daycare_id).catch(() => {});
            }
          }
        },
        readAnnouncementIds,
        preferencesLoaded,
        markAnnouncementRead,
        guardians,
        saveGuardian,
        order,
        setOrder,
        preferences,
        preferencesSaving,
        togglePreference: (key) => {
          if (preferenceBusy.current) return;
          preferenceBusy.current = true;
          setPreferencesSaving(true);
          const request = preferenceRequest.current;
          const enabled=!preferences[key];
          void apiClient.patch('/notifications/preferences',{notifications:{[key]:enabled}})
            .then(()=>{if(request===preferenceRequest.current){setPreferences(p=>({...p,[key]:enabled}));setPersistenceError('');}})
            .catch(()=>{if(request===preferenceRequest.current)setPersistenceError('Your preference was not saved. Check your connection and try again.');})
            .finally(()=>{if(request===preferenceRequest.current){preferenceBusy.current=false;setPreferencesSaving(false);}});
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useDesign() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("DesignProvider is required");
  return ctx;
}
