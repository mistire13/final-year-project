import axios from "axios";
import { Platform } from "react-native";
import type { Dataset } from "./model";
import { assertLivePortalRequest, isPortalPreviewPath } from "./previewPolicy";
import { getActiveLocale, getDictionary, translateApiError } from "../i18n";

const currentPath = () => typeof window !== "undefined" ? window.location.pathname : "";

const PORTAL_TOKEN_KEY = "ankelba_portal_token";

import { getApiBaseUrl } from "../utils/host";
import { installWakeupRetry } from "../api/retry";

export const portalClient = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});
installWakeupRetry(portalClient);

export const portalTokenStorage = {
  getToken: (): string | null => {
    if (isPortalPreviewPath(currentPath())) return null;
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage.getItem(PORTAL_TOKEN_KEY);
      }
      return null;
    } catch {
      return null;
    }
  },
  setToken: (token: string): void => {
    if (isPortalPreviewPath(currentPath())) return;
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(PORTAL_TOKEN_KEY, token);
      }
    } catch {}
  },
  clearToken: (): void => {
    if (isPortalPreviewPath(currentPath())) return;
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(PORTAL_TOKEN_KEY);
      }
    } catch {}
  },
};

portalClient.interceptors.request.use((config) => {
  assertLivePortalRequest(currentPath());
  const token = portalTokenStorage.getToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.headers) {
    config.headers["Accept-Language"] = getActiveLocale();
  }
  return config;
});

export const portalApi = {
  async packages() { return (await portalClient.get('/saas/packages')).data; },
  async publicPaymentSettings() { return (await portalClient.get('/saas/payment-settings')).data; },
  async createPaymentIntent(body: unknown) { return (await portalClient.post('/saas/payment-intents',body)).data; },
  async verifyPaymentIntent(id: number | string, body: unknown) { return (await portalClient.post(`/saas/payment-intents/${id}/verify`,body,{timeout:90000})).data; },
  async paymentIntentStatus(id: number | string, token: string) { return (await portalClient.post(`/saas/payment-intents/${id}/status`,{token})).data; },
  async cancelPaymentIntent(id: string, token: string) { return (await portalClient.post(`/saas/payment-intents/${id}/cancel`,{token,acknowledge_unpaid:true})).data; },
  async extractReceiptReference(id: number | string, token: string, file: File) { return (await portalClient.post(`/saas/payment-intents/${id}/ocr`,file,{headers:{'Content-Type':file.type,'x-payment-token':token},timeout:90000})).data; },
  async createRenewalIntent(provider:'telebirr'|'cbe'|'abyssinia') { return (await portalClient.post('/saas/subscription/payment-intents',{provider})).data; },
  async createUpgradeIntent(body:{provider:'telebirr'|'cbe'|'abyssinia';billing_cycle:'monthly'|'six_month'|'annual';package_code?:'premium'}) { return (await portalClient.post('/saas/subscription/upgrade',{package_code:'premium',...body})).data; },
  async cancelUpgradeIntent() { return (await portalClient.post('/saas/subscription/upgrade/cancel',{})).data; },
  async resumeRenewalIntent(id: number | string, token: string) { return (await portalClient.post(`/saas/subscription/payment-intents/${id}/resume`,{token})).data; },
  async applyRenewalIntent(id: number | string, token: string) { return (await portalClient.post(`/saas/subscription/payment-intents/${id}/apply`,{token})).data; },
  async applicationStatus(email: string, password: string) { return (await portalClient.post('/saas/application-status',{email,password})).data; },
  async subscription() { return (await portalClient.get('/saas/subscription')).data; },
  async cancelSubscription(body?: { reason?: string; version?: number; request_key?: string }) { return (await portalClient.post('/saas/subscription/cancel', body || {})).data; },
  async resumeSubscription(body?: { reason?: string; version?: number; request_key?: string }) { return (await portalClient.post('/saas/subscription/resume', body || {})).data; },
  async exportDaycareData() { return (await portalClient.get('/saas/subscription/export-data')).data; },
  async session() {
    const token = portalTokenStorage.getToken();
    if (!token) return null;
    try {
      return (await portalClient.get("/auth/me")).data.user;
    } catch (error: any) {
      if (error.response?.status === 401 || error.response?.status === 403) {
        portalTokenStorage.clearToken();
        return null;
      }
      throw error;
    }
  },
  async login(email: string, password: string) {
    const { data } = await portalClient.post("/auth/login", { email, password });
    if (data.user?.role === "super_admin") {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("ankelba_operator_token", data.token);
      }
    } else if (data.user?.role === "parent") {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("ankelba_auth_token", data.token);
      }
    } else {
      portalTokenStorage.setToken(data.token);
    }
    return data.user;
  },
  async logout() {
    try {
      await portalClient.post("/auth/logout");
    } finally {
      portalTokenStorage.clearToken();
    }
  },
  async changePassword(currentPassword: string, newPassword: string) {
    const { data } = await portalClient.patch("/auth/change-password", {
      current_password: currentPassword,
      new_password: newPassword,
    });
    portalTokenStorage.clearToken();
    return data;
  },
  async snapshot(date: string, staff = false): Promise<Dataset> {
    return (
      await portalClient.get("/portal/" + (staff ? "workspace" : "snapshot"), {
        params: { date, days: 30 },
      })
    ).data;
  },
  async save(path: string, body: unknown, method: "post" | "patch" | "delete" = "post") {
    return (await (method === "delete" ? portalClient.delete(path,{data:body}) : portalClient[method](path, body))).data;
  },
  async getBiometricSlots(guardianLinkId?: number): Promise<{
    occupied_slots: number[];
    enrollments?: Array<{ guardian_link_id: number; user_id: number; guardian_name: string; child_id: number | null; child_name: string | null; slot_id: number; enrolled_at: string | null }>;
    next_slot: number | null;
    capacity: number;
    guardian_enrolled?: boolean;
    linked_slot?: number | null;
  }> {
    const { data } = await portalClient.get("/biometric/slots", { params: guardianLinkId ? { guardian_link_id: guardianLinkId } : undefined });
    return data;
  },
  async identifyBiometricBySlot(childId: number, slotId: number) {
    const { data } = await portalClient.post("/biometric/identify", { child_id: childId, slot_id: slotId });
    return data;
  },
  async enrollBiometricDevice(guardianLinkId: number, slotId: number, deviceId = "R307S", recoverExisting = false) {
    const { data } = await portalClient.post("/biometric/device-enroll", {
      guardian_link_id: guardianLinkId,
      slot_id: slotId,
      device_id: deviceId,
      ...(recoverExisting ? { recover_existing: true, identity_confirmed: true } : {}),
    });
    return data;
  },
  async revokeGuardianBiometric(
    guardianLinkId: number,
    adminPassword: string,
  ): Promise<{ revoked: boolean; guardian_link_id: number; slot_id: number | null; freed_slots?: number[] }> {
    const { data } = await portalClient.post(`/biometric/guardian/${guardianLinkId}/revoke`, {
      admin_password: adminPassword,
    });
    return data;
  },
  async checkoutPickup(body: { child_id: number; method: "biometric" | "manual"; guardian_user_id?: number | null; pickup_guardian_id?: number | null; identity_confirmed: boolean; photo_confirmed?: boolean; photo_revision?: string; id_confirmed?: boolean; reason?: string; slot_id?: number }) {
    const { data } = await portalClient.post("/portal/checkout", body);
    return data;
  },
  async enrollFamily(payload: any) {
    const { data } = await portalClient.post("/children/enroll-family", payload);
    return data;
  },
  async registerDaycare(payload: any) {
    const { data } = await portalClient.post("/saas/applications", payload);
    return data;
  },
  async contactPlatformAdmin(payload: {
    category?: string;
    senderName: string;
    senderEmail: string;
    senderPhone?: string;
    daycareName?: string;
    daycareId?: number | null;
    applicationId?: number | null;
    paymentIntentId?: string | null;
    paymentReference?: string | null;
    subject: string;
    message: string;
    sourcePage?: string;
    metadata?: Record<string, any>;
  }) {
    const { data } = await portalClient.post("/saas/support-messages", payload);
    return data;
  },
  async getSuperAdminStats() {
    const { data } = await portalClient.get("/super-admin/stats");
    return data;
  },
  async getSuperAdminDaycares(params?: any) {
    const { data } = await portalClient.get("/super-admin/daycares", { params });
    return data;
  },
  async getSuperAdminDaycare(id: number | string) {
    const { data } = await portalClient.get(`/super-admin/daycares/${id}`);
    return data;
  },
  async approveDaycare(id: number | string, payload?: any) {
    const { data } = await portalClient.patch(`/super-admin/daycares/${id}/approve`, payload || {});
    return data;
  },
  async rejectDaycare(id: number | string, reason?: string) {
    const { data } = await portalClient.patch(`/super-admin/daycares/${id}/reject`, { reason });
    return data;
  },
  async suspendDaycare(id: number | string, reason?: string) {
    const { data } = await portalClient.patch(`/super-admin/daycares/${id}/suspend`, { reason });
    return data;
  },
  async purgeApplication(id: number | string) {
    const { data } = await portalClient.delete(`/super-admin/applications/${id}`);
    return data;
  },
  async getSuperAdminApplications(params?: any) {
    const { data } = await portalClient.get("/super-admin/applications", { params });
    return data;
  },
  async activateDaycare(id: number | string) {
    const { data } = await portalClient.patch(`/super-admin/daycares/${id}/activate`);
    return data;
  },
  async getSuperAdminUsers(params?: any) {
    const { data } = await portalClient.get("/super-admin/users", { params });
    return data;
  },
  async getSuperAdminAuditLogs(params?: any) {
    const { data } = await portalClient.get("/super-admin/audit-logs", { params });
    return data;
  },
  async getSuperAdminSystemHealth() {
    const { data } = await portalClient.get("/super-admin/system-health");
    return data;
  },

  async getBroadcast() {
    const { data } = await portalClient.get("/saas/broadcast");
    return data;
  },
  async setBroadcast(payload: { message: string; level?: string; active?: boolean }) {
    const { data } = await portalClient.post("/super-admin/broadcast", payload);
    return data;
  },
  async updateDaycareSettings(payload: any) {
    const { data } = await portalClient.patch("/portal/settings", payload);
    return data;
  },

  // ─── Daycare Child Care Fee and Finance Management ────────────
  async getFinancesOverview() {
    const { data } = await portalClient.get("/finances/overview");
    return data;
  },
  async getInvoices(params?: { status?: string; childId?: number | string; billingPeriod?: string; search?: string }) {
    const { data } = await portalClient.get("/finances/invoices", { params });
    return data;
  },
  async getInvoice(id: number | string) {
    const { data } = await portalClient.get(`/finances/invoices/${id}`);
    return data;
  },
  async createInvoice(payload: { child_id: number; parent_id?: number | null; invoice_type?: string; billing_period?: string; title: string; amount: number; due_date: string; notes?: string }) {
    const { data } = await portalClient.post("/finances/invoices", payload);
    return data;
  },
  async generateMonthlyInvoices(payload: { billingPeriod: string; dueDate?: string; defaultFee?: number }) {
    const { data } = await portalClient.post("/finances/invoices/generate-monthly", payload);
    return data;
  },
  async recordInvoicePayment(id: number | string, payload: { amount_paid: number; payment_method: string; reference_code?: string; notes?: string }) {
    const { data } = await portalClient.post(`/finances/invoices/${id}/payments`, payload);
    return data;
  },
  async getParentBills() {
    const { data } = await portalClient.get("/finances/parent/my-bills");
    return data;
  },
};

// Operator sessions never overwrite daycare/parent credentials in this browser.
const operatorClient = axios.create({baseURL:getApiBaseUrl(),timeout:30000});
installWakeupRetry(operatorClient);
const operatorKey='ankelba_operator_token';
operatorClient.interceptors.request.use(config=>{
  const token=window.localStorage.getItem(operatorKey);
  if(token) config.headers.Authorization=`Bearer ${token}`;
  if(config.headers) config.headers['Accept-Language']=getActiveLocale();
  return config;
});
export const operatorApi={
  async session(){
    if(!window.localStorage.getItem(operatorKey))return null;
    try{return (await operatorClient.get('/auth/me')).data.user;}
    catch(e:any){if([401,403].includes(e.response?.status)){window.localStorage.removeItem(operatorKey);return null;}throw e;}
  },
  async login(email:string,password:string){
    const {data}=await operatorClient.post('/auth/login',{email,password});
    if(data.user.role!=='super_admin')throw new Error(getActiveLocale()==='am'?'የዋና መድረክ አስተዳዳሪ አካውንት ያስፈልጋል።':'A platform operator account is required.');
    window.localStorage.setItem(operatorKey,data.token);return data.user;
  },
  async logout(){try{await operatorClient.post('/auth/logout');}finally{window.localStorage.removeItem(operatorKey);}},
  async changePassword(currentPassword: string, newPassword: string) {
    const { data } = await operatorClient.patch('/auth/change-password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
    window.localStorage.removeItem(operatorKey);
    return data;
  },
  async updateLanguage(preferred_language: 'en' | 'am') {
    const { data } = await operatorClient.patch('/auth/language', { preferred_language });
    return data;
  },
  async getSuperAdminStats(){return (await operatorClient.get('/super-admin/stats')).data;},
  async getSuperAdminRevenue(params?: { limit?: number; offset?: number }){return (await operatorClient.get('/super-admin/revenue', { params })).data;},
  async getSuperAdminDaycares(){return (await operatorClient.get('/super-admin/daycares')).data;},
  async getSuperAdminDaycare(id: number | string){return (await operatorClient.get(`/super-admin/daycares/${id}`)).data;},
  async getSuperAdminApplications(params?: any){return (await operatorClient.get('/super-admin/applications',{params})).data;},
  async getSuperAdminApplication(id: number | string){return (await operatorClient.get(`/super-admin/applications/${id}`)).data;},
  async getSuperAdminSupportMessages(params?: { status?: string; category?: string; search?: string; daycareId?: number | string; limit?: number; offset?: number }){return (await operatorClient.get('/super-admin/support-messages', { params })).data;},
  async updateSuperAdminSupportMessage(id: number | string, body: { status: string; admin_notes?: string; version?: number }){return (await operatorClient.patch(`/super-admin/support-messages/${id}`, body)).data;},
  async getSuperAdminAuditLogs(){return (await operatorClient.get('/super-admin/audit-logs')).data;},
  async getSuperAdminSystemHealth(){return (await operatorClient.get('/super-admin/system-health')).data;},
  async getSuperAdminUsers(params:any){return (await operatorClient.get('/super-admin/users',{params})).data;},
  async getBroadcast(){return (await operatorClient.get('/saas/broadcast')).data;},
  async setBroadcast(body:any){return (await operatorClient.post('/super-admin/broadcast',body)).data;},
  async approveDaycare(id:number,body:any={}){return (await operatorClient.patch(`/super-admin/daycares/${id}/approve`,body)).data;},
  async rejectDaycare(id:number,reason:string){return (await operatorClient.patch(`/super-admin/daycares/${id}/reject`,{reason})).data;},
  async suspendDaycare(id:number,reason:string){return (await operatorClient.patch(`/super-admin/daycares/${id}/suspend`,{reason})).data;},
  async activateDaycare(id:number){return (await operatorClient.patch(`/super-admin/daycares/${id}/activate`)).data;},
  async deleteDaycare(id:number,body:{version:number;confirmation:string;reason:string}){return (await operatorClient.delete(`/super-admin/daycares/${id}`,{data:body})).data;},
  async packages(){return (await operatorClient.get('/super-admin/packages')).data;},
  async paymentIntents(params: {search?:string;status?:string;provider?:string;limit?:number;offset?:number} = {}){return (await operatorClient.get('/saas/super-admin/payment-intents',{params})).data;},
  async reviewPaymentIntent(id:number|string,body:unknown){return (await operatorClient.post(`/saas/super-admin/payment-intents/${id}/review`,body)).data;},
  async resolvePaymentIntent(id:number|string,body:unknown){return (await operatorClient.post(`/saas/super-admin/payment-intents/${id}/resolve`,body)).data;},
  async recoverPaymentIntent(id:number|string,body:unknown){return (await operatorClient.post(`/saas/super-admin/payment-intents/${id}/recover`,body)).data;},
  async applyPaymentIntent(id:number|string,body:unknown){return (await operatorClient.post(`/saas/super-admin/payment-intents/${id}/apply`,body)).data;},
  async subscriptionPaymentSettings(){return (await operatorClient.get('/saas/super-admin/subscription-payment-settings')).data;},
  async saveSubscriptionPaymentSettings(body:unknown){return (await operatorClient.patch('/saas/super-admin/subscription-payment-settings',body)).data;},
  async savePackage(code:string,body:any){return (await operatorClient.patch(`/super-admin/packages/${code}`,body)).data;},
  async subscription(id:number){return (await operatorClient.get(`/super-admin/daycares/${id}/subscription`)).data;},
  async subscriptionAction(id:number,body:any){return (await operatorClient.post(`/super-admin/daycares/${id}/subscription`,body)).data;},
  async authorizeRenewalRestart(id:number,body:{version:number;reason:string;acknowledge_restart:true}){
    return (await operatorClient.post(`/super-admin/daycares/${id}/renewal-restart`,body)).data;
  },
};

export function apiError(error: any) {
  const dict = getDictionary(getActiveLocale());
  if (!error) return dict.errors.serverError;
  if (typeof error === "string") return translateApiError(error, dict);
  if (error.response?.data?.fields && Array.isArray(error.response.data.fields)) {
    return error.response.data.fields.map((f: any) => f.message || f.error).join(". ");
  }
  return translateApiError(error, dict);
}

