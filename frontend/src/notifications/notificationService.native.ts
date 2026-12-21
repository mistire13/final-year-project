import { orderNotice } from './orderNotice';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';
import { apiClient } from '../api/client';
import { getActiveLocale } from '../i18n';

export type ReminderEvent = { id: number; event_date: string; event_time?: string | null };
export type NotificationStatus = {
  granted: boolean;
  canAskAgain: boolean;
  status: string;
  remoteRegistered: boolean;
  hasProjectId: boolean;
  lastError: string | null;
};
const TOKEN_KEY = 'ankelba_expo_push_token';
const BILLING_SEEN_KEY = 'ankelba_notified_billing_keys';
const REMINDER_PREFIX = 'ankelba-event-';
let remoteRegistered = false;
let lastRegistrationError: string | null = null;
let registrationGeneration = 0;
let registration: Promise<void> | null = null;
let permissionPrompt: Promise<boolean> | null = null;
let registrationIdentity: string | undefined;
let channelsConfigured = false;
const notifiedBillingMemory = new Set<string>();

Notifications.setNotificationHandler({ handleNotification: async () => ({
  shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
}) });

function resolvedProjectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId ??
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
    undefined
  );
}

async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android' || channelsConfigured) return;
  await Promise.all([
    Notifications.setNotificationChannelAsync('messages', { name:'Messages', importance:Notifications.AndroidImportance.HIGH, sound:'default' }),
    Notifications.setNotificationChannelAsync('activity', { name:'Daycare updates', importance:Notifications.AndroidImportance.HIGH, sound:'default' }),
    Notifications.setNotificationChannelAsync('billing', { name:'Care fees & billing', importance:Notifications.AndroidImportance.HIGH, sound:'default' }),
    Notifications.setNotificationChannelAsync('reminders', { name:'Event reminders', importance:Notifications.AndroidImportance.HIGH, sound:'default' }),
  ]);
  channelsConfigured = true;
}

async function permission(ask: boolean): Promise<boolean> {
  if (ask && permissionPrompt) return permissionPrompt;
  const run = async () => {
    await ensureChannels();
    let result = await Notifications.getPermissionsAsync();
    if (!result.granted && ask && result.canAskAgain) {
      result = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true },
      });
    }
    return result.granted;
  };
  if (!ask) return run();
  permissionPrompt = run().finally(() => {
    permissionPrompt = null;
  });
  return permissionPrompt;
}

export async function getNotificationStatus(): Promise<NotificationStatus> {
  const hasProjectId = Boolean(resolvedProjectId());
  try {
    const result = await Notifications.getPermissionsAsync();
    return {
      granted: Boolean(result.granted),
      canAskAgain: Boolean(result.canAskAgain),
      status: String(result.status || (result.granted ? 'granted' : 'denied')),
      remoteRegistered,
      hasProjectId,
      lastError: lastRegistrationError,
    };
  } catch (err: any) {
    return {
      granted: false,
      canAskAgain: false,
      status: 'unknown',
      remoteRegistered: false,
      hasProjectId,
      lastError: err?.message || lastRegistrationError,
    };
  }
}

export async function requestNotificationPermissionsOnLaunch(): Promise<boolean> {
  try {
    return await permission(true);
  } catch {
    return false;
  }
}

export async function setupNotifications(askPermission=true, identity?:string): Promise<void> {
  if (registration && registrationIdentity === identity) return registration;
  const generation=++registrationGeneration;
  const previous=registration;
  registrationIdentity=identity;
  const current=(async()=>{
    if(previous) await previous;
    if(generation===registrationGeneration) await register(generation,askPermission);
  })();
  registration=current;
  try { await current; }
  finally { if(registration===current) { registration=null; registrationIdentity=undefined; } }
}

async function register(generation:number,askPermission:boolean): Promise<void> {
  remoteRegistered=false;
  try {
    const granted = await permission(askPermission);
    if (!granted) {
      lastRegistrationError = 'Notification permission not granted on this device.';
      return;
    }
    const projectId = resolvedProjectId();
    // Local notifications remain available on builds without an Expo project.
    if (!projectId) return;
    if (generation!==registrationGeneration) return;
    let tokenResult: Notifications.ExpoPushToken;
    try {
      tokenResult = projectId
        ? await Notifications.getExpoPushTokenAsync({ projectId })
        : await Notifications.getExpoPushTokenAsync();
    } catch (tokenErr: any) {
      lastRegistrationError = tokenErr?.message || 'Push token unavailable (check EAS projectId and Firebase setup).';
      return;
    }
    const token=tokenResult?.data;
    if (!token || generation!==registrationGeneration) {
      lastRegistrationError = 'Empty push token returned by Expo notifications.';
      return;
    }
    const old=await SecureStore.getItemAsync(TOKEN_KEY);
    if (generation!==registrationGeneration) return;
    if (old && old!==token) await apiClient.delete('/notifications/devices',{data:{token:old}}).catch(()=>{});
    if (generation!==registrationGeneration) return;
    await apiClient.post('/notifications/devices',{token});
    await SecureStore.setItemAsync(TOKEN_KEY,token);
    lastRegistrationError = null;
    remoteRegistered=generation===registrationGeneration;
  } catch (err: any) {
    lastRegistrationError = err?.message || 'Failed to register device for notifications.';
    remoteRegistered=false;
  }
}

export async function unregisterNotifications(): Promise<void> {
  const generation=++registrationGeneration;
  const previous=registration;
  registrationIdentity=undefined;
  const current=(async()=>{
    if(previous) await previous;
    if(generation!==registrationGeneration) return;
    remoteRegistered=false;
    const token=await SecureStore.getItemAsync(TOKEN_KEY).catch(()=>null);
    if(generation!==registrationGeneration) return;
    if (token) {
      // Retain the token if offline, so the next signed-in registration can
      // transfer ownership or remove the previous token after rotation.
      const removed=await apiClient.delete('/notifications/devices',{data:{token}}).then(()=>true).catch(()=>false);
      if(removed) await SecureStore.deleteItemAsync(TOKEN_KEY).catch(()=>{});
    }
    await clearAccountReminders();
  })();
  registration=current;
  try { await current; }
  finally { if(registration===current) { registration=null; registrationIdentity=undefined; } }
}

export function subscribeNotificationResponses(onResponse:(data:Record<string,unknown>)=>void):()=>void {
  const subscription=Notifications.addNotificationResponseReceivedListener(response=>onResponse(response.notification.request.content.data ?? {}));
  void Notifications.getLastNotificationResponseAsync().then(response=>{
    if(response) { onResponse(response.notification.request.content.data ?? {}); void Notifications.clearLastNotificationResponseAsync(); }
  }).catch(()=>{});
  return ()=>subscription.remove();
}

export async function notifyIncomingMessage(kind:'message'|'health'|'billing'='message'): Promise<void> {
  if (remoteRegistered || AppState.currentState !== 'active') return;
  try {
    const {data}=await apiClient.get('/notifications/preferences');
    const category=kind==='health'?'activity':kind==='billing'?'billing':'messages';
    const prefAllowed = kind === 'health'
      ? data?.notifications?.activity !== false
      : kind === 'billing'
      ? (data?.notifications?.billing ?? data?.notifications?.messages) !== false
      : data?.notifications?.messages !== false;
    if (!prefAllowed || !await permission(false)) return;
    const am = getActiveLocale() === 'am';
    await Notifications.scheduleNotificationAsync({
      content:{
        title: am ? 'አንቀልባ' : 'Ankelba',
        body: kind === 'health'
          ? (am ? 'ዴይኬሩ ስለ ልጅዎ የጤና መረጃ ልኳል።' : 'Your daycare shared a health update.')
          : kind === 'billing'
          ? (am ? 'የዴይኬር ክፍያ ማሳወቂያ ደርሶዎታል።' : 'You have a daycare care-fee billing update.')
          : (am ? 'አዲስ መልዕክት ደርሶዎታል።' : 'You have a new message in Ankelba. Tap to read it.'),
        data:{type:kind==='billing'?'billing':kind==='health'?'health':'message'},
        sound:'default',
      },
      trigger: Platform.OS==='android' ? {channelId:category} : null,
    });
  } catch { /* Live in-app messaging remains available if alerts are disabled. */ }
}

async function seenBillingKeys(): Promise<string[]> {
  try {
    const raw = await SecureStore.getItemAsync(BILLING_SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

async function markBillingKeySeen(key: string): Promise<boolean> {
  if (notifiedBillingMemory.has(key)) return false;
  const persisted = await seenBillingKeys();
  if (persisted.includes(key)) {
    notifiedBillingMemory.add(key);
    return false;
  }
  notifiedBillingMemory.add(key);
  const next = [...persisted, key].slice(-120);
  await SecureStore.setItemAsync(BILLING_SEEN_KEY, JSON.stringify(next)).catch(() => {});
  return true;
}

export async function notifyBillingEvent(
  kind: 'invoice_generated' | 'payment_due' | 'payment_requested',
  key: string,
  invoiceId?: number,
  childId?: number,
): Promise<void> {
  try {
    if (!await permission(false)) return;
    if (!await markBillingKeySeen(key)) return;
    const am = getActiveLocale() === 'am';
    const body = kind === 'payment_due'
      ? (am ? 'የክፍያ ቀን ደርሷል። ለመክፈል በአንቀልባ ውስጥ ክፍያዎችን ይክፈቱ።' : 'A care fee payment is due. Open Bills in Ankelba to pay or submit your receipt.')
      : kind === 'payment_requested'
      ? (am ? 'የክፍያ ጥያቄ ደረሰኝዎን እየጠበቀ ነው።' : 'A payment request is awaiting your receipt in Ankelba.')
      : (am ? 'አዲስ የወርሃዊ ክፍያ ደረሰኝ ተዘጋጅቷል። በአንቀልባ ውስጥ ክፍያዎችን ይክፈቱ።' : 'A new care fee invoice is ready. Open Bills in Ankelba to view and pay.');
    await Notifications.scheduleNotificationAsync({
      content: {
        title: am ? 'አንቀልባ · ክፍያ' : 'Ankelba Billing',
        body,
        data: {
          type: kind === 'payment_due' ? 'payment_due' : 'invoice',
          ...(invoiceId ? { eventId: invoiceId } : {}),
          ...(childId ? { childId } : {}),
        },
        sound: 'default',
      },
      trigger: Platform.OS === 'android' ? { channelId: 'billing', type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1 } : null,
    });
  } catch { /* Non-fatal if OS alerts are disabled. */ }
}

export async function syncBillingNotifications(userId: number, daycareId: number): Promise<void> {
  if (!userId || !daycareId || remoteRegistered) return;
  try {
    const [inboxRes, prefsRes] = await Promise.all([
      apiClient.get('/notifications'),
      apiClient.get('/notifications/preferences').catch(() => ({ data: {} })),
    ]);
    const billingPref = prefsRes?.data?.notifications?.billing ?? prefsRes?.data?.notifications?.messages;
    if (billingPref === false) return;
    const items: any[] = inboxRes?.data?.billing?.recent || [];
    if (!items.length) return;
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const dueItem = items.find(i => i.is_due_today || i.is_overdue);
    if (dueItem) {
      await notifyBillingEvent('payment_due', `due:${daycareId}:${userId}:${dueItem.id}:${todayStr}`, Number(dueItem.id), Number(dueItem.child_id));
      return;
    }
    const latest = items[0];
    if (latest?.id) {
      await notifyBillingEvent('invoice_generated', `inv:${daycareId}:${userId}:${latest.id}`, Number(latest.id), Number(latest.child_id));
    }
  } catch { /* Keep sync silent if offline. */ }
}

export async function notifyChildActivity(
  kind:'checkin'|'pickup'|'absent'|'report'|'health'|'alert'|'event'|'order'|'care_receipt'|'announcement'|'pickup_request'='pickup',
  childId?:number,
  eventId?:number,
  orderStatus?:string, paymentStatus?:string,
): Promise<void> {
  if (remoteRegistered || AppState.currentState !== 'active') return;
  try {
    const {data}=await apiClient.get('/notifications/preferences');
    const channel = ['alert','event','announcement'].includes(kind) ? 'activity' : ['order','care_receipt'].includes(kind) ? 'billing' : 'activity';
    const prefAllowed = ['alert','event','announcement'].includes(kind)
      ? data?.notifications?.announcements !== false
      : ['order','care_receipt'].includes(kind)
      ? (data?.notifications?.billing ?? data?.notifications?.messages) !== false
      : data?.notifications?.activity !== false;
    if (!prefAllowed || !await permission(false)) return;
    const am = getActiveLocale() === 'am';
    const bodies: Record<string, string> = {
      pickup: am ? 'ልጅዎ ከዴይኬር በሰላም ተወስዷል።' : 'Your child has been picked up from daycare.',
      checkin: am ? 'ልጅዎ በዴይኬር ተቀብሏል።' : 'Your child has arrived at daycare.',
      absent: am ? 'ልጅዎ ዛሬ አለመገኘቱ ተመዝግቧል።' : 'An absence was recorded for today.',
      report: am ? 'የዛሬ የልጅዎ ሪፖርት ደርሷል።' : 'Your child’s daily report is ready to read.',
      health: am ? 'ዴይኬሩ ስለ ልጅዎ የጤና ወይም የሁኔታ መረጃ መዝግቧል።' : 'Your daycare recorded a health or incident update.',
      alert: am ? 'ከዴይኬሩ አስቸኳይ ማሳሰቢያ ደርሷል።' : 'An urgent daycare alert was posted.',
      event: am ? 'አዲስ የዴይኬር ዝግጅት ተጨምሯል።' : 'A new daycare event was added to the calendar.',
      order: orderNotice(orderStatus, paymentStatus, am),
      announcement: am ? 'ዴይኬሩ አዲስ ማስታወቂያ ለጥፏል።' : 'Your daycare posted a new announcement. Tap to read it.',
      pickup_request: am ? 'ልጅዎን ለመውሰድ የቀረበ ጥያቄ ፈቃድዎን ይጠብቃል።' : 'A new pickup contact needs your approval. Review the request in Ankelba.',
      care_receipt: am ? 'የወርሃዊ ክፍያዎ ተረጋግጧል።' : 'Your care fee payment was confirmed.',
    };
    await Notifications.scheduleNotificationAsync({
      content:{
        title: am ? 'አንቀልባ' : 'Ankelba',
        body: bodies[kind] || bodies.pickup,
        data:{type:kind, ...(childId ? {childId} : {}), ...(eventId ? {eventId} : {})},
        sound:'default',
      },
      trigger: Platform.OS==='android' ? {channelId:channel} : null,
    });
  } catch { /* In-app notifications remain available if alerts are disabled. */ }
}

function reminderId(eventId:number,userId:number,daycareId:number):string {
  return `${REMINDER_PREFIX}${daycareId}-${userId}-${eventId}`;
}

export async function scheduleEventReminder(event:ReminderEvent,userId:number,daycareId:number):Promise<void> {
  const am = getActiveLocale() === 'am';
  if (!await permission(true)) throw new Error(am ? 'የዝግጅት ማስታወሻዎችን ለማግኘት በአንድሮይድ ቅንብሮች ማሳወቂያን ይፍቀዱ።' : 'Allow notifications in Android settings to receive event reminders.');
  const day=String(event.event_date).slice(0,10);
  const time=event.event_time ? String(event.event_time).slice(0,5) : '09:00';
  const eventAt=new Date(`${day}T${time}:00+03:00`).getTime();
  if (!Number.isFinite(eventAt) || eventAt<=Date.now()) throw new Error(am ? 'ይህ ዝግጅት አስቀድሞ ጀምሯል ወይም ሰዓቱ አልተገኘም።' : 'This event has already started or its time is unavailable.');
  const date=new Date(Math.max(Date.now()+5000,eventAt-60*60*1000));
  const identifier=reminderId(event.id,userId,daycareId);
  await Notifications.cancelScheduledNotificationAsync(identifier);
  await Notifications.scheduleNotificationAsync({ identifier,
    content:{
      title: am ? 'የአንቀልባ የዝግጅት ማስታወሻ' : 'Ankelba event reminder',
      body: am ? 'አንድ ዝግጅት በቅርቡ ይጀምራል። ዝርዝሩን ለማየት አንቀልባን ይክፈቱ።' : 'An event is coming up. Open Ankelba for details.',
      data:{type:'event',eventId:event.id}
    },
    trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date,channelId:'reminders'},
  });
}

export async function cancelEventReminder(eventId:number,userId:number,daycareId:number):Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(reminderId(eventId,userId,daycareId));
}

export async function clearAccountReminders():Promise<void> {
  const scheduled=await Notifications.getAllScheduledNotificationsAsync().catch(()=>[]);
  await Promise.all(scheduled.filter(item=>item.identifier.startsWith(REMINDER_PREFIX))
    .map(item=>Notifications.cancelScheduledNotificationAsync(item.identifier)));
}
