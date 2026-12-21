import { getActiveLocale } from '../i18n';

// Web does not provide Expo native notifications.
export type ReminderEvent = { id: number; event_date: string; event_time?: string | null };
export type NotificationStatus = {
  granted: boolean;
  canAskAgain: boolean;
  status: string;
  remoteRegistered: boolean;
  hasProjectId: boolean;
  lastError: string | null;
};
export async function getNotificationStatus(): Promise<NotificationStatus> {
  return { granted: false, canAskAgain: false, status: 'web', remoteRegistered: false, hasProjectId: false, lastError: null };
}
export async function requestNotificationPermissionsOnLaunch(): Promise<boolean> { return false; }
export async function setupNotifications(_askPermission=true, _identity?:string): Promise<void> {}
export async function unregisterNotifications(): Promise<void> {}
export function subscribeNotificationResponses(_onResponse:(data:Record<string,unknown>)=>void):()=>void { return ()=>{}; }
export async function notifyIncomingMessage(_kind:'message'|'health'|'billing'='message'): Promise<void> {}
export async function notifyChildActivity(
  _kind:'checkin'|'pickup'|'absent'|'report'|'health'|'alert'|'event'|'order'|'care_receipt'|'announcement'|'pickup_request'='pickup',
  _childId?:number,
  _eventId?:number,
  _orderStatus?:string, _paymentStatus?:string,
): Promise<void> {}
export async function notifyBillingEvent(_kind:'invoice_generated'|'payment_due'|'payment_requested', _key:string, _invoiceId?:number, _childId?:number): Promise<void> {}
export async function syncBillingNotifications(_userId:number, _daycareId:number): Promise<void> {}
export async function scheduleEventReminder(_event: ReminderEvent, _userId: number, _daycareId: number): Promise<void> {
  throw new Error(getActiveLocale() === 'am' ? 'የስልክ ማስታወሻዎች በአንድሮይድ መተግበሪያ ላይ ብቻ ይሰራሉ።' : 'Phone reminders are available in the Android app.');
}
export async function cancelEventReminder(_eventId: number, _userId: number, _daycareId: number): Promise<void> {}
export async function clearAccountReminders(): Promise<void> {}
