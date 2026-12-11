import React, { useEffect, useState, useRef } from "react";
import "./portal.css";
import { PageTransition } from "./WebMotion.web";
import "./saas.css";
import "./profile-detail.css";
import { operatorApi as portalApi, apiError } from "./api";

import { Badge, Button, Card, Icon, PasswordInput, openDataUrlSafe } from "./ui.web";
import { formatTargetEntity, formatAuditDetails } from "./auditUtils";
import { OperatorSubscriptions } from "./SubscriptionViews.web";
import { AccountSecurity } from "./AccountSecurity.web";
import { SuperAdminRevenue, PlatformRevenueData } from "./SuperAdminRevenue.web";
import DaycareProfilePage, { DaycareProfileRecord } from "./DaycareProfilePage.web";
import SuperAdminMessages from "./SuperAdminMessages.web";
import VeritasReceiptDetails from "./VeritasReceiptDetails.web";
import { hydrateLocaleIfUnset, useLanguage } from "../context/LanguageContext";
import { formatCurrencyETB } from "../i18n";
import { LanguageSwitcher } from "../components/LanguageSwitcher";

const logo = require("../../design/figma-exports/ankelba-symbol.png");

type DaycareItem = DaycareProfileRecord;

interface PlatformStats {
  total_daycares: number;
  pending_approvals: number;
  active_daycares: number;
  suspended_daycares: number;
  total_children: number;
  total_users: number;
  active_trials: number;
  active_subscriptions?: number;
  overdue_subscriptions?: number;
  expiring_soon_subscriptions?: number;
  pending_payment_reviews?: number;
  pending_payment_amount_etb?: number;
  pending_renewal_payment_reviews?: number;
  pending_renewal_payment_amount_etb?: number;
  confirmed_revenue_etb?: number;
  this_month_revenue_etb?: number;
  active_mrr_etb?: number;
  open_support_messages?: number;
  unassigned_support_messages?: number;
}

interface PlatformUser {
  id: number;
  name: string;
  email: string;
  status: string;
  created_at: string;
  role: string;
  daycare_id: number | null;
  daycare_name: string | null;
}

interface PlatformAuditLog {
  id: number;
  actor_id: number;
  action: string;
  target_table: string;
  target_id: number;
  metadata: any;
  created_at: string;
  daycare_id: number | null;
  actor_name: string;
  actor_email: string;
  daycare_name: string | null;
}

interface SystemHealthInfo {
  status: string;
  db_connected: boolean;
  db_latency_ms: number;
  db_size: string;
  uptime_seconds: number;
  node_version: string;
  environment: string;
  table_counts: {
    daycares_count: string;
    users_count: string;
    children_count: string;
    audit_count: string;
  };
  security_isolation: {
    tenant_isolation: string;
    rbac_enforced: boolean;
    jwt_state_revocation: boolean;
    pickup_biometrics: string;
  };
}

type SuperAdminPage =
  | "overview"
  | "revenue"
  | "daycares"
  | "applications"
  | "subscriptions"
  | "messages"
  | "users"
  | "audit"
  | "health";

export default function SuperAdmin() {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  // Auth state
  const [checkingSession, setCheckingSession] = useState(true);
  const [user, setUser] = useState<any | null>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Navigation & UI state
  const [activePage, setActivePage] = useState<SuperAdminPage>("overview");
  const [subscriptionId,setSubscriptionId]=useState<number>();
  const [messageDaycareFilter, setMessageDaycareFilter] = useState<{ id: number; name: string } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError,setDataError]=useState("");
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  // Platform Data
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [revenue, setRevenue] = useState<PlatformRevenueData | null>(null);
  const [daycares, setDaycares] = useState<DaycareItem[]>([]);
  const [applicationsList, setApplicationsList] = useState<any[]>([]);
  const [applicationTab, setApplicationTab] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [recentSupportMessages, setRecentSupportMessages] = useState<any[]>([]);
  const [supportRefreshSeq, setSupportRefreshSeq] = useState(0);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [userTotal,setUserTotal]=useState(0);
  const [userPage,setUserPage]=useState(0);
  const userRequest=useRef(0);
  const [usersLoading,setUsersLoading]=useState(false);
  const [usersError,setUsersError]=useState('');
  const [auditLogs, setAuditLogs] = useState<PlatformAuditLog[]>([]);
  const [health, setHealth] = useState<SystemHealthInfo | null>(null);
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [broadcastLevel, setBroadcastLevel] = useState<"info" | "warning" | "alert">("info");
  const [broadcastActive, setBroadcastActive] = useState(false);
  const [broadcastSaving, setBroadcastSaving] = useState(false);

  // Filters & Searches
  const [daycareTab, setDaycareTab] = useState<"all" | "active" | "suspended" | "pending" | "expiring">("all");
  const [daycareSearch, setDaycareSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | "admin" | "caregiver" | "parent" | "super_admin">("all");
  const [userSearch, setUserSearch] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const loadUserDirectory=async()=>{
    const revision=++userRequest.current;
    setUsersLoading(true);setUsersError('');
    try {
      const result=await portalApi.getSuperAdminUsers({search:userSearch,role:userRoleFilter,limit:50,offset:userPage*50});
      if(revision===userRequest.current){setUsers(result.data);setUserTotal(result.total);}
    } catch(error){if(revision===userRequest.current)setUsersError(apiError(error));}
    finally{if(revision===userRequest.current)setUsersLoading(false);}
  };
  useEffect(()=>{
    if(user?.role!=='super_admin')return;
    setUsersLoading(true);
    const timer=setTimeout(()=>void loadUserDirectory(),200);
    return()=>{clearTimeout(timer);userRequest.current++;};
  },[user?.id,userSearch,userRoleFilter,userPage]);
  useEffect(()=>setUserPage(0),[userSearch,userRoleFilter]);

  // Modals state
  const [approveModal, setApproveModal] = useState<{
    open: boolean;
    daycare: DaycareItem | null;
    plan: "trial" | "standard" | "premium";
    trialDays: number;
  }>({
    open: false,
    daycare: null,
    plan: "standard",
    trialDays: 30,
  });

  const [rejectModal, setRejectModal] = useState<{
    open: boolean;
    daycare: DaycareItem | null;
    reason: string;
  }>({
    open: false,
    daycare: null,
    reason: isAm ? "ማመልከቻው የመድረኩን የማረጋገጫ መስፈርቶች አያሟላም።" : "Application does not meet current platform verification standards.",
  });

  const [inspectModal, setInspectModal] = useState<{
    open: boolean;
    daycare: DaycareItem | null;
  }>({
    open: false,
    daycare: null,
  });

  const [approveVerifiedRef, setApproveVerifiedRef] = useState("");
  const [approveEvidenceRef, setApproveEvidenceRef] = useState("");
  const [approveReason, setApproveReason] = useState("");
  const [approvePaymentConfirmed, setApprovePaymentConfirmed] = useState(false);

  const [actionBusyId, setActionBusyId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DaycareItem | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [actionError, setActionError] = useState('');
  useEffect(() => { setActionError(''); }, [approveModal.open, rejectModal.open]);
  const clearSubViews = () => {
    setApproveModal({ open: false, daycare: null, plan: "standard", trialDays: 30 });
    setApproveVerifiedRef("");
    setApproveEvidenceRef("");
    setApproveReason("");
    setApprovePaymentConfirmed(false);
    setRejectModal({ open: false, daycare: null, reason: "" });
    setInspectModal({ open: false, daycare: null });
    setDeleteTarget(null);
  };

  const openApproveFor = (d: DaycareItem) => {
    setInspectModal({ open: false, daycare: null });
    setApproveVerifiedRef(d.payment_reference || d.payment_verification?.extracted?.reference || "");
    setApproveEvidenceRef(d.payment_verification?.extracted?.reference || "");
    setApproveReason("");
    setApprovePaymentConfirmed(false);
    setApproveModal({
      open: true,
      daycare: d,
      plan: "standard",
      trialDays: 30,
    });
  };

  const navigateTo = (path: string) => {
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Initial session check
  const checkSession = async () => {
    setCheckingSession(true);
    try {
      const me = await portalApi.session();
      if (me && me.role === "super_admin") {
        void hydrateLocaleIfUnset(me.preferred_language);
        setUser(me);
        await loadAllPlatformData();
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
      setLoginError(isAm ? "መግቢያዎን ማረጋገጥ አልተቻለም። ኢንተርኔትዎን አረጋግጠው ገጹን ያድሱ።" : "Your session could not be checked. Check your connection and reload to retry.");
    } finally {
      setCheckingSession(false);
    }
  };

  const lastRefreshTimeRef = useRef(0);

  const loadAllPlatformData = async () => {
    setDataLoading(true);
    setDataError("");
    lastRefreshTimeRef.current = Date.now();
    try {
      const [s, r, d, apps, msgs, a, h, b] = await Promise.all([
        portalApi.getSuperAdminStats(),
        portalApi.getSuperAdminRevenue({ limit: 100 }).catch(() => null),
        portalApi.getSuperAdminDaycares(),
        portalApi.getSuperAdminApplications({ status: "all" }).catch(() => null),
        portalApi.getSuperAdminSupportMessages({ limit: 8, offset: 0 }).catch(() => null),
        portalApi.getSuperAdminAuditLogs(),
        portalApi.getSuperAdminSystemHealth(),
        portalApi.getBroadcast().catch(() => null),
      ]);
      if (s) setStats(s);
      if (r) setRevenue(r);
      if (d) setDaycares(d);
      if (Array.isArray(apps)) setApplicationsList(apps);
      if (Array.isArray(msgs?.items)) setRecentSupportMessages(msgs.items);
      void loadUserDirectory();
      if (a) setAuditLogs(a);
      if (h) setHealth(h);
      if (b) {
        setBroadcastMessage(b.message || "");
        setBroadcastLevel(["info", "warning", "alert"].includes(b.level) ? b.level : "info");
        setBroadcastActive(Boolean(b.active));
      }
      setSupportRefreshSeq((seq) => seq + 1);
      setLastRefreshed(new Date());
    } catch (err) {
      setDataError(isAm ? "የመድረኩን መረጃ ማደስ አልተቻለም። የሚታየው መረጃ የቆየ ሊሆን ይችላል። 'አድስ' የሚለውን ይሞክሩ።" : "Platform records could not be refreshed. Displayed records may be out of date. Retry with Refresh.");
      showToast(apiError(err));
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    checkSession();
  }, []);

  useEffect(() => {
    if (user?.role !== "super_admin") return;
    const onVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && Date.now() - lastRefreshTimeRef.current > 15000) {
        void loadAllPlatformData();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (user?.role === "super_admin" && user.preferred_language !== locale) {
      void portalApi.updateLanguage(locale).then(() => {
        setUser((prev: any) => (prev ? { ...prev, preferred_language: locale } : prev));
      }).catch(() => {});
    }
  }, [locale, user?.id, user?.role]);

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginNotice(null);
    setLoginSubmitting(true);
    try {
      const loggedUser = await portalApi.login(loginEmail.trim(), loginPassword);
      if (loggedUser.role !== "super_admin") {
        setLoginError(isAm ? `አካውንቱ (${loggedUser.email}) የዋና አስተዳዳሪ (Super Admin) ፍቃድ የለውም።` : `Account (${loggedUser.email}) does not have Super Administrator privileges.`);
        await portalApi.logout();
        setUser(null);
        return;
      }
      void hydrateLocaleIfUnset(loggedUser.preferred_language);
      setUser(loggedUser);
      showToast(isAm ? `እንኳን ደህና መጡ፣ ${loggedUser.name || "ዋና አስተዳዳሪ"}!` : `Welcome back, ${loggedUser.name || "Super Administrator"}!`);
      await loadAllPlatformData();
    } catch (err: any) {
      setLoginError(apiError(err));
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await portalApi.logout().catch(() => {});
    setUser(null);
    setStats(null);
    setRevenue(null);
    setDaycares([]);
    setUsers([]);
    setAuditLogs([]);
    setHealth(null);
    showToast(isAm ? "ከዋና አስተዳዳሪ መቆጣጠሪያ ወጥተዋል።" : "Signed out from Super Admin console.");
  };

  const handleSaveBroadcast = async (activeOverride?: boolean) => {
    setBroadcastSaving(true);
    try {
      const nextActive = activeOverride ?? broadcastActive;
      const saved = await portalApi.setBroadcast({
        message: broadcastMessage.trim(),
        level: broadcastLevel,
        active: nextActive,
      });
      setBroadcastMessage(saved.message || "");
      setBroadcastLevel(["info", "warning", "alert"].includes(saved.level) ? saved.level : "info");
      setBroadcastActive(Boolean(saved.active));
      showToast(
        saved.active
          ? (isAm ? "የመድረክ ማስታወቂያው ታትሟል።" : "Platform announcement published.")
          : (isAm ? "የመድረክ ማስታወቂያው ተነስቷል።" : "Platform announcement cleared."),
      );
    } catch (err: any) {
      showToast(apiError(err));
    } finally {
      setBroadcastSaving(false);
    }
  };

  // Daycare Management Actions
  const handleApproveConfirm = async () => {
    if (!approveModal.daycare) return;
    const d = approveModal.daycare;
    const dId = d.id;
    const needsManualPaymentReview = d.payment_status === "verification_pending";
    setActionBusyId(dId);
    setActionError("");
    try {
      const payload = needsManualPaymentReview
        ? {
            verified_reference: approveVerifiedRef.trim(),
            evidence_reference: approveEvidenceRef.trim(),
            reason: approveReason.trim(),
            amount_and_receiver_confirmed: approvePaymentConfirmed,
          }
        : undefined;
      await portalApi.approveDaycare(dId, payload);
      showToast(isAm ? `"${d.name}" ዴይኬር በተሳካ ሁኔታ ጸድቋል።` : `Daycare "${d.name}" approved successfully.`);
      clearSubViews();
      await loadAllPlatformData();
    } catch (err: any) {
      setActionError(apiError(err));
      showToast(apiError(err));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectModal.daycare) return;
    const dId = rejectModal.daycare.id;
    setActionBusyId(dId);
    try {
      await portalApi.rejectDaycare(dId, rejectModal.reason);
      showToast(isAm ? `የ"${rejectModal.daycare.name}" ማመልከቻ ውድቅ ተደርጓል።` : `Application for "${rejectModal.daycare.name}" has been rejected.`);
      setRejectModal({ open: false, daycare: null, reason: "" });
      await loadAllPlatformData();
    } catch (err: any) {
      setActionError(apiError(err));
      showToast(apiError(err));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleSuspend = async (d: DaycareItem) => {
    const isSuspended = d.status === "suspended";
    const promptMsg = isSuspended
      ? (isAm ? `"${d.name}" ዴይኬርን መልሰው ማንቃት ይፈልጋሉ? ሰራተኞችና ወላጆች እንደገና መግባት ይችላሉ።` : `Reactivate daycare "${d.name}"? Staff and parents will regain platform access.`)
      : (isAm ? `"${d.name}" ዴይኬርን ማገድ ይፈልጋሉ? የዚህ ዴይኬር ተጠቃሚዎች በሙሉ መግባት አይችሉም።` : `Suspend daycare "${d.name}"? All users from this center will be blocked from logging in.`);

    if (!window.confirm(promptMsg)) return;

    setActionBusyId(d.id);
    try {
      if (isSuspended) {
        await portalApi.activateDaycare(d.id);
        showToast(isAm ? `"${d.name}" ዴይኬር በተሳካ ሁኔታ ነቅቷል።` : `Daycare "${d.name}" reactivated successfully.`);
      } else {
        await portalApi.suspendDaycare(d.id, "Administrative suspension");
        showToast(isAm ? `"${d.name}" ዴይኬር ታግዷል።` : `Daycare "${d.name}" has been suspended.`);
      }
      await loadAllPlatformData();
    } catch (err: any) {
      showToast(apiError(err));
    } finally {
      setActionBusyId(null);
    }
  };

  // Helpers
  const calculateDaysLeft = (dateStr: string | null) => {
    if (!dateStr) return null;
    const diff = new Date(dateStr).getTime() - Date.now();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days > 0 ? days : 0;
  };

  const formatUptime = (seconds: number) => {
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m ${seconds % 60}s`;
  };

  const getInitials = (name?: string) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const isExpiringOrOverdue = (d: DaycareItem) => {
    if (d.status !== "active" || !d.subscription_ends_at) return false;
    const endsMs = Date.parse(d.subscription_ends_at);
    return Number.isFinite(endsMs) && endsMs <= Date.now() + 5 * 86400000;
  };

  const expiringDaycares = daycares.filter(isExpiringOrOverdue);

  // Filtered Daycares
  const filteredDaycares = daycares.filter((d) => {
    if (daycareTab === "pending" && d.status !== "pending") return false;
    if (daycareTab === "active" && d.status !== "active") return false;
    if (daycareTab === "suspended" && d.status !== "suspended") return false;
    if (daycareTab === "expiring" && !isExpiringOrOverdue(d)) return false;

    if (daycareSearch.trim()) {
      const q = daycareSearch.toLowerCase();
      const matchName = d.name?.toLowerCase().includes(q);
      const matchEmail =
        d.contact_email?.toLowerCase().includes(q) ||
        d.admin_email?.toLowerCase().includes(q);
      const matchLicense = d.license_number?.toLowerCase().includes(q);
      const matchSlug = d.slug?.toLowerCase().includes(q);
      return matchName || matchEmail || matchLicense || matchSlug;
    }
    return true;
  });

  const pendingDaycares = daycares.filter((d) => d.status === "pending");

  const toApplicationRecord = (app: any): DaycareItem => ({
    id: app.id,
    name: app.daycare_name,
    business_name: app.business_name,
    tin_number: app.tin_number,
    slug: String(app.daycare_name || app.id).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
    contact_email: app.contact_email,
    contact_phone: app.contact_phone,
    address: app.city_subcity || app.address || "",
    city_subcity: app.city_subcity,
    license_number: app.license_number,
    license_document_url: app.license_document_url,
    planned_capacity: app.planned_capacity,
    operating_hours: app.operating_hours,
    center_description: app.center_description,
    status: app.status,
    subscription_plan: app.requested_plan || "standard",
    requested_plan: app.requested_plan,
    trial_ends_at: null,
    billing_cycle: app.subscription_terms?.billing_cycle || "monthly",
    subscription_status: app.status,
    subscription_terms: app.subscription_terms,
    max_children: app.subscription_terms?.max_children || (app.requested_plan === "premium" ? 150 : 50),
    created_at: app.created_at,
    updated_at: app.updated_at,
    version: 1,
    admin_name: app.admin_name,
    admin_email: app.admin_email,
    admin_phone: app.admin_phone,
    children_count: 0,
    active_children_count: 0,
    staff_count: 0,
    is_application: true,
    application_id: app.id,
    payment_intent_id: app.payment_intent_id,
    payment_reference: app.payment_reference,
    payment_status: app.payment_status,
    payment_provider: app.payment_provider,
    payment_verification: app.payment_verification,
    payment_amount: app.payment_amount,
    payment_currency: app.payment_currency,
    payment_recipient: app.payment_recipient,
    failed_payment_attempts: app.failed_payment_attempts,
    rejection_reason: app.rejection_reason,
    created_daycare_id: app.created_daycare_id,
  });

  const displayedApplications: DaycareItem[] =
    applicationTab === "pending"
      ? (applicationsList.length > 0
          ? applicationsList.filter((a) => a.status === "pending").map(toApplicationRecord)
          : pendingDaycares)
      : applicationsList
          .filter((a) => applicationTab === "all" || a.status === applicationTab)
          .map(toApplicationRecord);

  // Filtered Users
  const filteredUsers = users.filter((u) => {
    if (userRoleFilter !== "all" && u.role !== userRoleFilter) return false;
    if (userSearch.trim()) {
      const q = userSearch.toLowerCase();
      return (
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.daycare_name?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Filtered Audit Logs
  const filteredAuditLogs = auditLogs.filter((l) => {
    if (auditSearch.trim()) {
      const q = auditSearch.toLowerCase();
      const details = formatAuditDetails(l.action, l.metadata, l.target_table, l.target_id).toLowerCase();
      const entity = formatTargetEntity(l.target_table, l.target_id).toLowerCase();
      return (
        l.action?.toLowerCase().includes(q) ||
        l.actor_name?.toLowerCase().includes(q) ||
        l.actor_email?.toLowerCase().includes(q) ||
        l.daycare_name?.toLowerCase().includes(q) ||
        details.includes(q) ||
        entity.includes(q)
      );
    }
    return true;
  });

  // 1. Initial Checking Session State
  if (checkingSession) {
    return (
      <div
        className="ankelba-portal"
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#FFFBED",
        }}
      >
        <img src={logo} alt="Ankelba Logo" style={{ height: 54, marginBottom: 18 }} />
        <h2 style={{ fontFamily: "Quicksand_700Bold", color: "#10263B", margin: "0 0 8px" }}>
          {dict.superAdmin.consoleTitle}
        </h2>
        <p style={{ color: "var(--muted)", fontSize: 14, margin: "0 0 20px" }}>
          {isAm ? "የደህንነት ፍቃድን እና የመድረክ መረጃን በማረጋገጥ ላይ…" : "Verifying security authorization and tenant isolation state..."}
        </p>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: "50%",
            border: "3px solid #EEEDE6",
            borderTopColor: "#10263B",
            animation: "spin 0.8s linear infinite",
          }}
        />
        <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // 2. Unauthenticated State (Polished Login Screen with clear high-contrast buttons)
  if (!user) {
    return (
      <div
        className="ankelba-portal"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #FFFBED 0%, #F5F1E5 100%)",
          padding: 24,
        }}
      >
        <div
          style={{
            background: "#ffffff",
            borderRadius: 24,
            padding: "44px 38px",
            width: "100%",
            maxWidth: 460,
            boxShadow: "0 20px 50px rgba(16, 38, 59, 0.12)",
            textAlign: "center",
            border: "1px solid #EAE6DB",
          }}
        >
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
            <LanguageSwitcher variant="web-pill" />
          </div>
          <img src={logo} alt="Ankelba" style={{ height: 50, marginBottom: 14 }} />
          <h1
            style={{
              fontSize: 26,
              fontWeight: 800,
              color: "#10263B",
              margin: "0 0 24px",
              letterSpacing: "-0.5px",
            }}
          >
            {dict.superAdmin.consoleTitle}
          </h1>

          {loginNotice && (
            <div
              role="status"
              style={{
                background: "#eef7f2",
                color: "#215c3f",
                border: "1px solid #b7dfc8",
                borderRadius: 12,
                padding: "12px 16px",
                fontSize: 14,
                fontWeight: 600,
                marginBottom: 20,
                textAlign: "left",
              }}
            >
              {loginNotice}
            </div>
          )}

          {loginError && (
            <div
              role="alert"
              style={{
                background: "#fdf3f0",
                color: "#c0392b",
                border: "1px solid #f7cfc7",
                borderRadius: 12,
                padding: "12px 16px",
                fontSize: 14,
                fontWeight: 600,
                marginBottom: 20,
                textAlign: "left",
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
              }}
            >
              <Icon name="alert" size={16} />
              <div>{loginError}</div>
            </div>
          )}

          <form onSubmit={handleLogin} style={{ textAlign: "left" }}>
            <label htmlFor="platform-email" style={{ display: "block", fontSize: 14, fontWeight: 700, color: "#10263B", marginBottom: 6 }}>
              {dict.superAdmin.loginEmailLabel}
            </label>
            <input
              id="platform-email"
              autoComplete="username"
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder={dict.superAdmin.loginEmailPlaceholder}
              required
              style={{
                width: "100%",
                padding: "12px 14px",
                borderRadius: 10,
                border: "1.5px solid #dcd8cc",
                fontSize: 14,
                marginBottom: 16,
                fontFamily: "inherit",
                boxSizing: "border-box",
                outline: "none",
              }}
            />

            <label htmlFor="platform-password" style={{ display: "block", fontSize: 14, fontWeight: 700, color: "#10263B", marginBottom: 6 }}>
              {dict.auth.passwordLabel}
            </label>
            <PasswordInput
              id="platform-password"
              autoComplete="current-password"
              type="password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder={dict.auth.passwordPlaceholder}
              required
              style={{
                width: "100%",
                padding: "12px 14px",
                borderRadius: 10,
                border: "1.5px solid #dcd8cc",
                fontSize: 14,
                marginBottom: 22,
                fontFamily: "inherit",
                boxSizing: "border-box",
                outline: "none",
              }}
            />

            <button
              type="submit"
              disabled={loginSubmitting}
              className="p-button primary"
              style={{
                width: "100%",
                padding: "13px 0",
                borderRadius: 999,
                fontWeight: 700,
                fontSize: 15,
                cursor: loginSubmitting ? "not-allowed" : "pointer",
                opacity: loginSubmitting ? 0.7 : 1,
              }}
            >
              {loginSubmitting ? dict.superAdmin.authenticatingBtn : dict.superAdmin.authenticateBtn}
            </button>
          </form>

          <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #eeece6" }}>
            <a href="/reset-password">{dict.desk.forgotPassword}</a>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "var(--muted)" }}>
              <a
                href="/"
                style={{ cursor: "pointer", color: "#10263B", textDecoration: "underline", fontWeight: 600 }}
              >
                {dict.landing.returnHome}
              </a>
              <a
                href="/admin"
                style={{ cursor: "pointer", color: "#417B61", textDecoration: "underline", fontWeight: 600 }}
              >
                {dict.desk.adminPortal} →
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. Authenticated Super Admin Portal Workspace
  return (
    <div className="ankelba-portal">
      {dataError && <div role="alert" className="p-error">{dataError}</div>}
      {/* Toast Alert */}
      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            background: "#10263B",
            color: "#ffffff",
            padding: "14px 22px",
            borderRadius: 14,
            zIndex: 10001,
            boxShadow: "0 12px 36px rgba(16, 38, 59, 0.35)",
            fontSize: 14,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 12,
            borderLeft: "4px solid #e07a5f",
          }}
        >
          <Icon name="sparkles" size={16} />
          <span>{toast}</span>
          <button
            onClick={() => setToast(null)}
            style={{
              background: "none",
              border: "none",
              color: "#a5b4c4",
              cursor: "pointer",
              marginLeft: 10,
              fontSize: 16,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Dark Sidebar Navigation */}
      <aside
        className={"p-sidebar dark-sidebar " + (mobileMenuOpen ? "open" : "")}
        aria-label={isAm ? "የዋና አስተዳዳሪ ማውጫ" : "Super Admin Navigation"}
      >
        {/* Brand Header */}
        <div className="p-brand" style={{ padding: "0 12px 24px" }}>
          <img src={logo} alt="Ankelba Symbol" style={{ height: 42, width: 30 }} />
          <div>
            <div style={{ fontSize: 24, fontFamily: "Quicksand_700Bold", letterSpacing: "-0.5px" }}>{dict.common.appName}</div>
            <span
              style={{
                display: "block",
                color: "#e07a5f",
                fontWeight: 800,
                letterSpacing: "1.4px",
                fontSize: 11,
                textTransform: "uppercase",
                marginTop: 2,
              }}
            >
              {isAm ? "ዋና አስተዳዳሪ" : "SUPER ADMIN"}
            </span>
          </div>
        </div>

        {/* Group 1: Platform Governance */}
        <div style={{ marginBottom: 18 }}>
          <div className="p-nav-group">{dict.superAdmin.platformGov}</div>
          <nav aria-label={dict.superAdmin.platformGov}>
            <a
              href="#overview"
              className={"p-nav-link " + (activePage === "overview" ? "active" : "")}
              onClick={(e) => {
                e.preventDefault();
                setActivePage("overview");
                setMobileMenuOpen(false);
              }}
            >
              <Icon name="chart" size={18} />
              {dict.superAdmin.overviewTab}
            </a>

            <a
              href="#revenue"
              className={"p-nav-link " + (activePage === "revenue" ? "active" : "")}
              onClick={(e) => {
                e.preventDefault();
                setActivePage("revenue");
                setMobileMenuOpen(false);
              }}
            >
              <Icon name="award" size={18} />
              {dict.superAdmin.revenueTab}
            </a>

            <a
              href="#daycares"
              className={"p-nav-link " + (activePage === "daycares" ? "active" : "")}
              onClick={(e) => {
                e.preventDefault();
                setActivePage("daycares");
                setMobileMenuOpen(false);
              }}
            >
              <Icon name="home" size={18} />
              {dict.superAdmin.daycareDirectory} ({daycares.length})
            </a>

            <a
              href="#applications"
              className={"p-nav-link " + (activePage === "applications" ? "active" : "")}
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
              onClick={(e) => {
                e.preventDefault();
                setActivePage("applications");
                setMobileMenuOpen(false);
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Icon name="bell" size={18} />
                {dict.superAdmin.applicationsQueue}
              </span>
              {pendingDaycares.length > 0 && (
                <span
                  style={{
                    background: "#e07a5f",
                    color: "#fff",
                    fontSize: 14,
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: 999,
                  }}
                >
                  {pendingDaycares.length}
                </span>
              )}
            </a>
            <a
              href="#subscriptions"
              className={"p-nav-link " + (activePage === "subscriptions" ? "active" : "")}
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
              onClick={(e) => {
                e.preventDefault();
                clearSubViews();
                setActivePage("subscriptions");
                setMobileMenuOpen(false);
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Icon name="file" size={18} />
                {dict.superAdmin.billingTab}
              </span>
              {(stats?.pending_payment_reviews ?? 0) > 0 && (
                <span
                  style={{
                    background: "#b45309",
                    color: "#fff",
                    fontSize: 13,
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: 999,
                  }}
                >
                  {stats?.pending_payment_reviews}
                </span>
              )}
            </a>

            <a
              href="#messages"
              className={"p-nav-link " + (activePage === "messages" ? "active" : "")}
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
              onClick={(e) => {
                e.preventDefault();
                clearSubViews();
                setMessageDaycareFilter(null);
                setActivePage("messages");
                setMobileMenuOpen(false);
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Icon name="message" size={18} />
                {isAm ? "የድጋፍ መልዕክቶች" : "Support & Inbox"}
              </span>
              {(stats?.open_support_messages ?? 0) > 0 && (
                <span
                  style={{
                    background: "#dc2626",
                    color: "#fff",
                    fontSize: 13,
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: 999,
                  }}
                >
                  {stats?.open_support_messages}
                </span>
              )}
            </a>
          </nav>
        </div>

        {/* Group 2: Ecosystem Management */}
        <div style={{ marginBottom: 18 }}>
          <div className="p-nav-group">{dict.superAdmin.ecosystemSec}</div>
          <nav aria-label={dict.superAdmin.ecosystemSec}>
            <a
              href="#users"
              className={"p-nav-link " + (activePage === "users" ? "active" : "")}
              onClick={(e) => {
                e.preventDefault();
                setActivePage("users");
                setMobileMenuOpen(false);
              }}
            >
              <Icon name="people" size={18} />
              {dict.superAdmin.usersTab} ({stats?.total_users ?? userTotal})
            </a>

            <a
              href="#audit"
              className={"p-nav-link " + (activePage === "audit" ? "active" : "")}
              onClick={(e) => {
                e.preventDefault();
                setActivePage("audit");
                setMobileMenuOpen(false);
              }}
            >
              <Icon name="shield" size={18} />
              {dict.superAdmin.auditTab}
            </a>

            <a
              href="#health"
              className={"p-nav-link " + (activePage === "health" ? "active" : "")}
              onClick={(e) => {
                e.preventDefault();
                setActivePage("health");
                setMobileMenuOpen(false);
              }}
            >
              <Icon name="clock" size={18} />
              {dict.superAdmin.settingsTab}
            </a>

          </nav>
        </div>

        {/* Sidebar Footer with Operator Info */}
        <div className="p-sidebar-foot" style={{ marginTop: "auto", borderTop: "1px solid #162c42", paddingTop: 18 }}>
          <div
            style={{
              background: "rgba(255,255,255,0.06)",
              borderRadius: 12,
              padding: "12px 14px",
              marginBottom: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: "#e07a5f",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 800,
                  fontSize: 14,
                }}
              >
                {getInitials(user?.name)}
              </div>
              <div style={{ flex: 1, overflow: "hidden" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#ffffff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {user?.name || (isAm ? "ዋና አስተዳዳሪ" : "Super Administrator")}
                </div>
                <div style={{ fontSize: 14, color: "#8da4be", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {user?.email}
                </div>
              </div>
            </div>
          </div>

          <Button
            variant="secondary small"
            icon="home"
            onClick={() => navigateTo("/admin")}
            style={{ width: "100%", marginBottom: 8, justifyContent: "center" }}
          >
            {dict.superAdmin.switchPortal}
          </Button>

          <Button
            variant="ghost small"
            icon="logout"
            className="p-signout-btn"
            onClick={handleLogout}
            style={{ width: "100%", justifyContent: "center" }}
          >
            {dict.superAdmin.signOutConsole}
          </Button>
        </div>
      </aside>

      {/* Main Workspace Body */}
      <main className="p-workspace" style={{ background: "#fbfaf5", minHeight: "100vh" }}>
        {/* Topbar */}
        <header className="p-topbar" style={{ background: "#ffffff", borderBottom: "1px solid #eeece6" }}>
          <button
            className="p-icon-button p-menu-toggle"
            aria-label={isAm ? "ማውጫ ክፈት/ዝጋ" : "Toggle navigation"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <Icon name={mobileMenuOpen ? "close" : "menu"} />
          </button>

          <div className="p-breadcrumb">
            Ankelba Cloud <span>/</span> {dict.superAdmin.platformAdmin} <span>/</span>{" "}
            <strong>
              {activePage === "overview" && dict.superAdmin.overviewTab}
              {activePage === "revenue" && dict.superAdmin.revenueTab}
              {activePage === "daycares" && dict.superAdmin.daycareDirectory}
              {activePage === "applications" && dict.superAdmin.applicationsQueue}
              {activePage === "subscriptions" && dict.superAdmin.billingTab}
              {activePage === "messages" && (isAm ? "የድጋፍ መልዕክቶች" : "Support & Inbox")}
              {activePage === "users" && dict.superAdmin.usersTab}
              {activePage === "audit" && dict.superAdmin.auditTab}
              {activePage === "health" && dict.superAdmin.settingsTab}
            </strong>
          </div>

          <div className="p-top-actions p-operator-actions">
            <LanguageSwitcher variant="web-pill" />

            <span style={{ fontSize: 14, color: "var(--muted)", fontWeight: 600 }}>
              {dict.superAdmin.syncedLabel}: {lastRefreshed.toLocaleTimeString(locale === "am" ? "am-ET" : [], { hour: "2-digit", minute: "2-digit" })}
            </span>

            <Button
              variant="secondary small"
              icon="refresh"
              onClick={loadAllPlatformData}
              disabled={dataLoading}
            >
              {dataLoading ? dict.superAdmin.refreshing : dict.superAdmin.refresh}
            </Button>
          </div>
        </header>

        {/* Content Container */}
        <div style={{ padding: "24px 28px", maxWidth: 1400, margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {approveModal.open && approveModal.daycare ? (
          <div className="pf-page pf-form-shell">
            <div className="pf-topbar">
              <Button variant="secondary" disabled={actionBusyId !== null} onClick={clearSubViews}>← {isAm ? "ተመለስ" : "Back"}</Button>
            </div>
            <section className="pf-header-card">
              <div className="pf-header-main">
                <span className="pf-role-eyebrow">{isAm ? "የማመልከቻ ውሳኔ" : "Application Decision"}</span>
                <div className="pf-header-title-row"><h2>{isAm ? "ዴይኬሩን አጽድቅ" : "Approve Daycare Center"} · {approveModal.daycare.name}</h2></div>
              </div>
            </section>
            <section className="pf-section">
              <div className="journey j-panel" style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, padding: "16px 18px" }}>
                <p style={{ margin: "0 0 8px" }}>{isAm ? <>ለ<strong>{approveModal.daycare.admin_email}</strong> አስተዳዳሪ <strong>{approveModal.daycare.name}</strong>ን አጽድቅ።</> : <>Approve <strong>{approveModal.daycare.name}</strong> for administrator <strong>{approveModal.daycare.admin_email}</strong>.</>}</p>
                <p style={{ margin: "0 0 8px", color: "#64748B", fontSize: 14 }}>{dict.portal.pages.licenseLabel}: <strong>{approveModal.daycare.license_number || (isAm ? "መደበኛ ምዝገባ" : "Standard Registration")}</strong> · {dict.portal.pages.physicalAddressLabel}: <strong>{approveModal.daycare.address || (isAm ? "አዲስ አበባ" : "Addis Ababa")}</strong></p>
                <p style={{ margin: 0, color: "#166534", fontSize: 14, fontWeight: 600 }}>
                  {approveModal.daycare.payment_status === "verification_pending"
                    ? (isAm ? "Plan B ግምገማ፦ ራስ-ሰር የባንክ ማረጋገጫ ስላልተጠናቀቀ ከማጽደቅዎ በፊት ክፍያውንና ተቀባይ ሂሳቡን በግል ያረጋግጡ።" : "Plan B review: Automatic verification did not finish. Independently confirm the payment reference, amount, and receiving account before activating.")
                    : (isAm ? "ማጽደቅ የዴይኬሩን የስራ ቦታ ይከፍታል እንዲሁም የተከፈለበትን ጊዜ ያስጀምራል። የተረጋገጠ ክፍያ ያስፈልጋል።" : "Approval activates the daycare workspace and starts the paid period. A confirmed payment is required.")}
                </p>
              </div>
              {approveModal.daycare.payment_status === "verification_pending" && (
                <div className="journey j-form" style={{ marginTop: 16 }}>
                  <VeritasReceiptDetails verification={approveModal.daycare.payment_verification} status={approveModal.daycare.payment_status} />
                  <p style={{ margin: "4px 0", fontSize: 14 }}>
                    <strong>{isAm ? "የክፍያ ዝርዝር፦" : "Submitted Payment:"}</strong>{" "}
                    {approveModal.daycare.payment_amount ?? approveModal.daycare.subscription_terms?.price}{" "}
                    {approveModal.daycare.payment_currency || approveModal.daycare.subscription_terms?.currency || "ETB"} ·{" "}
                    {approveModal.daycare.payment_provider || "bank"} ·{" "}
                    {isAm ? "ተቀባይ ሂሳብ፦" : "Receiving account:"} {approveModal.daycare.payment_recipient || "—"}
                  </p>
                  <label>
                    {isAm ? "በራስዎ የተረጋገጠ የግብይት መለያ" : "Independently verified transaction reference"}
                    <input minLength={4} maxLength={200} value={approveVerifiedRef} onChange={(e) => setApproveVerifiedRef(e.target.value)} />
                  </label>
                  <label>
                    {isAm ? "የማረጋገጫ ወይም የማስረጃ መለያ" : "Evidence or bank receipt reference"}
                    <input minLength={4} maxLength={200} value={approveEvidenceRef} onChange={(e) => setApproveEvidenceRef(e.target.value)} />
                  </label>
                  <label>
                    {isAm ? "የግምገማ ምክንያት (ቢያንስ 12 ፊደል)" : "Verification details & approval reason (min 12 chars)"}
                    <textarea minLength={12} maxLength={1000} value={approveReason} onChange={(e) => setApproveReason(e.target.value)} />
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input type="checkbox" checked={approvePaymentConfirmed} onChange={(e) => setApprovePaymentConfirmed(e.target.checked)} />
                    <span>
                      {isAm
                        ? "ትክክለኛው መጠን እና ተቀባዩ ሂሳብ ከዚህ ክፍያ ጋር መመሳሰላቸውን በግል አረጋግጫለሁ።"
                        : "I independently confirmed the exact payment amount and receiving account match this application."}
                    </span>
                  </label>
                </div>
              )}
              {actionError && <p role="alert" style={{color:'#9d3028'}}>{actionError}</p>}
              <div className="pf-form-actions">
                <Button variant="secondary" onClick={clearSubViews} disabled={actionBusyId !== null}>{dict.common.cancel}</Button>
                <Button
                  variant="success"
                  onClick={handleApproveConfirm}
                  disabled={
                    actionBusyId !== null ||
                    (approveModal.daycare.payment_status === "verification_pending" &&
                      (approveVerifiedRef.trim().length < 4 ||
                        approveEvidenceRef.trim().length < 4 ||
                        approveReason.trim().length < 12 ||
                        !approvePaymentConfirmed))
                  }
                >
                  {actionBusyId === approveModal.daycare.id ? (isAm ? "በማጽደቅ ላይ…" : "Approving...") : (isAm ? "ክፍያ አረጋግጥና ዴይኬሩን አጽድቅ →" : "Verify Payment & Activate Center →")}
                </Button>
              </div>
            </section>
          </div>
        ) : rejectModal.open && rejectModal.daycare ? (
          <div className="pf-page pf-form-shell">
            <div className="pf-topbar">
              <Button variant="secondary" disabled={actionBusyId !== null} onClick={clearSubViews}>← {isAm ? "ተመለስ" : "Back"}</Button>
            </div>
            <section className="pf-header-card">
              <div className="pf-header-main">
                <span className="pf-role-eyebrow" style={{ color: "#c0392b" }}>{isAm ? "የማመልከቻ ውሳኔ" : "Application Decision"}</span>
                <div className="pf-header-title-row"><h2>{isAm ? "የዴይኬር ማመልከቻን ውድቅ አድርግ" : "Reject Daycare Application"} · {rejectModal.daycare.name}</h2></div>
              </div>
            </section>
            <section className="pf-section">
              <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>
                {isAm
                  ? <><strong>{rejectModal.daycare.name}</strong>ን ውድቅ ማድረግ ማመልከቻውን ይዘጋል። የተረጋገጠ ክፍያ ካለ ለብቻው ይመልከቱት።</>
                  : <>Rejecting <strong>{rejectModal.daycare.name}</strong> will mark the application as rejected. Review and resolve any confirmed payment separately.</>}
              </p>
              <label htmlFor="rejection-reason" className="pf-field wide">
                <span className="pf-field-label">{isAm ? "ውድቅ የተደረገበት ምክንያት (በድርጊት መዝገብ ይቀመጣል)" : "Reason for Rejection (Logged to Audit Trail)"}</span>
                <textarea id="rejection-reason" maxLength={2000} value={rejectModal.reason} onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })} rows={4} placeholder={isAm ? "ማመልከቻው ውድቅ የተደረገበትን ምክንያት ይጻፉ…" : "State the reason for rejecting this application..."} style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1.5px solid #dcd8cc", fontSize: 14, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box" }} />
              </label>
              {actionError && <p role="alert" style={{color:'#9d3028'}}>{actionError}</p>}
              <div className="pf-form-actions">
                <Button variant="secondary" onClick={clearSubViews} disabled={actionBusyId !== null}>{dict.common.cancel}</Button>
                <Button variant="danger-solid" onClick={handleRejectConfirm} disabled={actionBusyId !== null}>
                  {actionBusyId === rejectModal.daycare.id ? (isAm ? "በመሰረዝ ላይ…" : "Rejecting...") : (isAm ? "ውድቅ ማድረጉን አረጋግጥ" : "Confirm Rejection")}
                </Button>
              </div>
            </section>
          </div>
        ) : deleteTarget ? (
          <div className="pf-page pf-form-shell">
            <div className="pf-topbar">
              <Button variant="secondary" disabled={actionBusyId !== null} onClick={clearSubViews}>← {isAm ? "ተመለስ" : "Back"}</Button>
            </div>
            <section className="pf-header-card">
              <div className="pf-header-main">
                <span className="pf-role-eyebrow" style={{ color: "#c0392b" }}>{isAm ? "ከፍተኛ ጥንቃቄ" : "Tenant Removal"}</span>
                <div className="pf-header-title-row"><h2>{isAm ? `${deleteTarget.name}ን ሰርዝ` : `Delete ${deleteTarget.name}`}</h2></div>
              </div>
            </section>
            <section className="pf-section">
              <p style={{ margin: 0 }}>{isAm ? "ይህ ዴይኬሩን ከዝርዝር ያጠፋል እንዲሁም የሰራተኞችንና የወላጆችን መግቢያ ያግዳል። የልጆች መረጃ፣ ሪፖርቶች፣ ክፍያዎች እና የድርጊት ታሪክ ተጠብቀው ይቆያሉ።" : "This removes the daycare from the directory and blocks staff and parent access. Child records, reports, payments and audit history are retained. Finish any active care or pickups before proceeding."}</p>
              <label className="p-field">{isAm ? `የዴይኬሩን ስም ይጻፉ፦ ${deleteTarget.name}` : `Type the daycare name: ${deleteTarget.name}`}
                <input value={deleteName} onChange={e => setDeleteName(e.target.value)} disabled={actionBusyId !== null} />
              </label>
              <label className="p-field">{isAm ? "የሚሰረዝበት ምክንያት (ቢያንስ 12 ፊደል)" : "Reason for deletion (at least 12 characters)"}
                <textarea value={deleteReason} onChange={e => setDeleteReason(e.target.value)} maxLength={2000} rows={3} disabled={actionBusyId !== null} />
              </label>
              {deleteError && <p role="alert" style={{ color: "#9d3028" }}>{deleteError}</p>}
              <div className="pf-form-actions">
                <Button variant="secondary" disabled={actionBusyId !== null} onClick={clearSubViews}>{dict.common.cancel}</Button>
                <Button variant="danger" disabled={actionBusyId !== null || deleteName !== deleteTarget.name || deleteReason.trim().length < 12}
                  onClick={async () => {
                    setActionBusyId(deleteTarget.id); setDeleteError("");
                    try {
                      await portalApi.deleteDaycare(deleteTarget.id, {version:deleteTarget.version,confirmation:deleteName,reason:deleteReason.trim()});
                      setDaycares(items => items.filter(item => item.id !== deleteTarget.id));
                      setDeleteTarget(null); showToast(isAm ? "ዴይኬሩ ተሰርዟል። የቀድሞ መዝገቦች ተጠብቀዋል።" : "Daycare deleted. Historical records retained.");
                      void loadAllPlatformData();
                    } catch (error) { setDeleteError(apiError(error)); }
                    finally { setActionBusyId(null); }
                  }}>{actionBusyId === deleteTarget.id ? (isAm ? "በመሰረዝ ላይ…" : "Deleting…") : (isAm ? "ዴይኬር ሰርዝ" : "Delete daycare")}</Button>
              </div>
            </section>
          </div>
        ) : inspectModal.open && inspectModal.daycare ? (
          <DaycareProfilePage
            daycare={inspectModal.daycare}
            busy={actionBusyId === inspectModal.daycare.id}
            onBack={clearSubViews}
            onApprove={(d) => openApproveFor(d)}
            onReject={(d) => {
              setInspectModal({ open: false, daycare: null });
              setRejectModal({ open: true, daycare: d, reason: "" });
            }}
            onToggleSuspend={(d) => void handleToggleSuspend(d)}
            onDelete={(d) => {
              setInspectModal({ open: false, daycare: null });
              setDeleteTarget(d);
              setDeleteName("");
              setDeleteReason("");
              setDeleteError("");
            }}
            onManageSubscription={(id) => {
              clearSubViews();
              setSubscriptionId(id);
              setActivePage("subscriptions");
            }}
            onOpenSupportMessages={(d) => {
              clearSubViews();
              if (!d.is_application && d.status !== "pending") {
                setMessageDaycareFilter({ id: d.id, name: d.name });
              } else {
                setMessageDaycareFilter(null);
              }
              setActivePage("messages");
            }}
          />
        ) : (
        <PageTransition page={activePage} className="">
          {activePage === "revenue" && (
            <SuperAdminRevenue
              revenue={revenue}
              loading={dataLoading}
              onOpenReview={() => setActivePage("subscriptions")}
              onManageDaycareSubscription={(id) => {
                setSubscriptionId(id);
                setActivePage("subscriptions");
              }}
            />
          )}
          {activePage === "subscriptions" && (
            <OperatorSubscriptions
              daycares={daycares}
              initialId={subscriptionId}
              onChanged={loadAllPlatformData}
              onOpenApplications={() => {
                clearSubViews();
                setApplicationTab("pending");
                setActivePage("applications");
              }}
            />
          )}
          {activePage === "messages" && (
            <SuperAdminMessages
              initialDaycareFilter={messageDaycareFilter}
              refreshTrigger={supportRefreshSeq}
              onClearDaycareFilter={() => setMessageDaycareFilter(null)}
              onInspectDaycareById={(daycareId) => {
                const match = daycares.find((x) => !x.is_application && x.id === daycareId);
                if (match) {
                  setInspectModal({ open: true, daycare: match });
                } else {
                  setInspectModal({
                    open: true,
                    daycare: {
                      id: daycareId,
                      name: `Daycare #${daycareId}`,
                      slug: String(daycareId),
                      contact_email: "",
                      contact_phone: "",
                      address: "",
                      license_number: "",
                      status: "active",
                      subscription_plan: "standard",
                      trial_ends_at: null,
                      max_children: 50,
                      created_at: new Date().toISOString(),
                      version: 1,
                      admin_name: "",
                      admin_email: "",
                      children_count: 0,
                      active_children_count: 0,
                      staff_count: 0,
                    },
                  });
                }
              }}
              onInspectApplicationById={(applicationId) => {
                const match = daycares.find((x) => (x.is_application || x.status === "pending") && (x.application_id === applicationId || x.id === applicationId));
                if (match) {
                  setInspectModal({ open: true, daycare: match });
                } else {
                  setActivePage("applications");
                }
              }}
              onOpenSubscriptions={() => setActivePage("subscriptions")}
              onChanged={() => { void loadAllPlatformData(); }}
            />
          )}
          
          {/* ========================================================================= */}
          {/* PAGE 1: EXECUTIVE OVERVIEW */}
          {/* ========================================================================= */}
          {activePage === "overview" && (
            <div>
              {/* Alert Banner if Pending Approvals Exist */}
              {pendingDaycares.length > 0 && (
                <div
                  style={{
                    background: "linear-gradient(90deg, #fff7ed 0%, #fffbf2 100%)",
                    border: "1.5px solid #f4a261",
                    borderRadius: 16,
                    padding: "16px 24px",
                    marginBottom: 24,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 16,
                    boxShadow: "0 4px 14px rgba(244, 162, 97, 0.15)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <span style={{ color: "#e07a5f", display: "flex", alignItems: "center" }}>
                      <Icon name="bell" size={26} />
                    </span>
                    <div>
                      <strong style={{ fontSize: 16, color: "#9c5700", display: "block" }}>
                        {isAm
                          ? `እርምጃ ያስፈልጋል፦ ${pendingDaycares.length} የዴይኬር ማመልከቻ${pendingDaycares.length > 1 ? "ዎች" : ""} ግምገማ ይጠብቃሉ`
                          : `Action Required: ${pendingDaycares.length} Daycare Application${pendingDaycares.length > 1 ? "s" : ""} Awaiting Review`}
                      </strong>
                      <span style={{ fontSize: 14, color: "#6e4510" }}>
                        {isAm ? "ራስ-ሰር የክፍያ ማረጋገጫ ያልተጠናቀቀላቸው ማመልከቻዎች የእጅ ማረጋገጫ ይጠብቃሉ (Plan B)።" : "Applications whose automatic payment verification did not complete await manual fallback confirmation (Plan B)."}
                      </span>
                    </div>
                  </div>
                  <Button variant="accent" onClick={() => setActivePage("applications")}>
                    {isAm ? "ማመልከቻዎችን እይ →" : "Inspect Applications Queue →"}
                  </Button>
                </div>
              )}

              {/* Alert Banner if Pending Renewal Payment Reviews Exist */}
              {(stats?.pending_renewal_payment_reviews ?? 0) > 0 && (
                <div
                  style={{
                    background: "linear-gradient(90deg, #fffbeb 0%, #fffdf6 100%)",
                    border: "1.5px solid #f59e0b",
                    borderRadius: 16,
                    padding: "16px 24px",
                    marginBottom: 20,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 16,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <span style={{ color: "#b45309", display: "flex", alignItems: "center" }}>
                      <Icon name="file" size={24} />
                    </span>
                    <div>
                      <strong style={{ fontSize: 16, color: "#92400e", display: "block" }}>
                        {isAm
                          ? `${stats?.pending_renewal_payment_reviews} የእድሳት ክፍያ${(stats?.pending_renewal_payment_reviews ?? 0) > 1 ? "ዎች" : ""} (${formatCurrencyETB(stats?.pending_renewal_payment_amount_etb ?? 0, locale)}) ማረጋገጫ ይጠብቃሉ`
                          : `${stats?.pending_renewal_payment_reviews} Renewal Payment${(stats?.pending_renewal_payment_reviews ?? 0) > 1 ? "s" : ""} (${formatCurrencyETB(stats?.pending_renewal_payment_amount_etb ?? 0, locale)}) Awaiting Verification`}
                      </strong>
                      <span style={{ fontSize: 14, color: "#78350f" }}>
                        {isAm ? "የቀረቡ የእድሳት ክፍያ ደረሰኞችን በክፍያ ታሪክ ገጽ ላይ ያረጋግጡ።" : "Inspect submitted renewal proofs in Payment History so verified renewals apply cleanly."}
                      </span>
                    </div>
                  </div>
                  <Button variant="secondary" onClick={() => setActivePage("subscriptions")}>
                    {isAm ? "የክፍያ ታሪክ እይ →" : "Open Payment History →"}
                  </Button>
                </div>
              )}

              {/* Alert Banner if Open Support Inquiries Exist */}
              {(stats?.open_support_messages ?? 0) > 0 && (
                <div
                  style={{
                    background: "linear-gradient(90deg, #fef2f2 0%, #fff8f8 100%)",
                    border: "1.5px solid #ef4444",
                    borderRadius: 16,
                    padding: "16px 24px",
                    marginBottom: 20,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 16,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <span style={{ color: "#dc2626", display: "flex", alignItems: "center" }}>
                      <Icon name="message" size={24} />
                    </span>
                    <div>
                      <strong style={{ fontSize: 16, color: "#991b1b", display: "block" }}>
                        {isAm
                          ? `${stats?.open_support_messages} ክፍት የድጋፍ እና የመገናኛ ጥያቄ${(stats?.open_support_messages ?? 0) > 1 ? "ዎች" : ""} ምላሽ ይጠብቃሉ`
                          : `${stats?.open_support_messages} Open Support & Contact Inquir${(stats?.open_support_messages ?? 0) > 1 ? "ies" : "y"}`}
                      </strong>
                      <span style={{ fontSize: 14, color: "#7f1d1d" }}>
                        {isAm
                          ? "ስለ ያልተሳኩ ክፍያዎች፣ ወደ እጅ ግምገማ የተላኩ ምዝገባዎች ወይም ተመላሽ የተላኩ መልዕክቶችን ይመልከቱ።"
                          : "Messages submitted regarding failed transactions, manual verification reviews, refunds, or onboarding."}
                      </span>
                    </div>
                  </div>
                  <Button variant="danger" onClick={() => { setMessageDaycareFilter(null); setActivePage("messages"); }}>
                    {isAm ? "መልዕክቶችን ክፈት →" : "Open Support Inbox →"}
                  </Button>
                </div>
              )}

              {/* 6-KPI Stat Cards Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                  gap: 18,
                  marginBottom: 28,
                }}
              >
                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #2d7a58",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                    cursor: "pointer",
                  }}
                  onClick={() => setActivePage("revenue")}
                  title={isAm ? "የመድረክ ገቢ ዝርዝር ይክፈቱ" : "Open Platform Revenue Analytics"}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ fontSize: 26, fontWeight: 800, color: "#10263b", lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>
                      {formatCurrencyETB(stats?.confirmed_revenue_etb ?? revenue?.summary.total_confirmed_etb ?? 0, locale)}
                    </div>
                    <span style={{ color: "#2d7a58" }}><Icon name="award" size={22} /></span>
                  </div>
                  <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "የመድረክ የተረጋገጠ ገቢ" : "Confirmed Revenue"}</div>
                  <div style={{ fontSize: 13.5, color: "#2d7a58", marginTop: 4, fontWeight: 600 }}>
                    {isAm ? "በዚህ ወር፦" : "This month:"}{" "}
                    {formatCurrencyETB(stats?.this_month_revenue_etb ?? revenue?.summary.this_month_etb ?? 0, locale)} · MRR{" "}
                    {formatCurrencyETB(stats?.active_mrr_etb ?? revenue?.summary.active_mrr_etb ?? 0, locale)}
                  </div>
                </div>

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #10263b",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: "#10263b", lineHeight: 1 }}>
                      {stats?.total_daycares ?? daycares.length}
                    </div>
                    <span style={{ color: "#10263b", opacity: 0.7 }}><Icon name="building" size={22} /></span>
                  </div>
                  <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "ጠቅላላ ዴይኬሮች" : "Total Centers"}</div>
                  <div style={{ fontSize: 14, color: "#417b61", marginTop: 4 }}>{isAm ? "በሁሉም አካባቢዎች" : "Across all regions"}</div>
                </div>

                <div
                  style={{
                    background: pendingDaycares.length > 0 ? "#fff8f6" : "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #e07a5f",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: "#e07a5f", lineHeight: 1 }}>
                      {stats?.pending_approvals ?? pendingDaycares.length}
                    </div>
                    <span style={{ color: "#e07a5f" }}><Icon name="bell" size={22} /></span>
                  </div>
                  <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "ግምገማ የሚጠብቁ" : "Pending Review"}</div>
                  <div style={{ fontSize: 14, color: "#e07a5f", marginTop: 4 }}>{isAm ? "ማረጋገጫ ያስፈልጋል" : "Needs verification"}</div>
                </div>

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #417b61",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: "#417b61", lineHeight: 1 }}>
                      {stats?.active_daycares ?? daycares.filter((d) => d.status === "active").length}
                    </div>
                    <span style={{ color: "#417b61" }}><Icon name="checkCircle" size={22} /></span>
                  </div>
                  <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "ንቁ ዴይኬሮች" : "Active Centers"}</div>
                  <div style={{ fontSize: 14, color: "#417b61", marginTop: 4 }}>{isAm ? "ሙሉ አገልግሎት ላይ ያሉ" : "Full platform access"}</div>
                </div>

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #2a9d8f",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: "#2a9d8f", lineHeight: 1 }}>
                      {stats?.active_subscriptions ?? daycares.filter((d) => d.subscription_status === "active").length}
                    </div>
                    <span style={{ color: "#2a9d8f" }}><Icon name="award" size={22} /></span>
                  </div>
                  <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "የተከፈለባቸው አባልነቶች" : "Paid Subscriptions"}</div>
                  <div style={{ fontSize: 14, color: stats?.overdue_subscriptions ? "#e07a5f" : "#2a9d8f", marginTop: 4 }}>
                    {stats?.overdue_subscriptions
                      ? (isAm ? `${stats.overdue_subscriptions} ጊዜው ያለፈ እድሳት` : `${stats.overdue_subscriptions} overdue renewal${stats.overdue_subscriptions > 1 ? "s" : ""}`)
                      : (isAm ? "Standard እና Plus" : "Standard & Plus")}
                  </div>
                </div>

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #3b82f6",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: "#3b82f6", lineHeight: 1 }}>
                      {stats?.total_children ?? 0}
                    </div>
                    <span style={{ color: "#3b82f6" }}><Icon name="child" size={22} /></span>
                  </div>
                  <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "የልጆች መረጃ" : "Child Profiles"}</div>
                  <div style={{ fontSize: 14, color: "#3b82f6", marginTop: 4 }}>{isAm ? "ሁሉም የምዝገባ ሁኔታዎች" : "All enrollment statuses"}</div>
                </div>

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #8b5cf6",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: "#8b5cf6", lineHeight: 1 }}>
                      {stats?.total_users ?? users.length}
                    </div>
                    <span style={{ color: "#8b5cf6" }}><Icon name="people" size={22} /></span>
                  </div>
                  <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "የተመዘገቡ አካውንቶች" : "Registered Accounts"}</div>
                  <div style={{ fontSize: 14, color: "#8b5cf6", marginTop: 4 }}>{isAm ? "ሁሉም ሚናዎች" : "All roles, including platform operators"}</div>
                </div>

                <div
                  style={{
                    background: (stats?.open_support_messages ?? 0) > 0 ? "#fef2f2" : "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #dc2626",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                    cursor: "pointer",
                  }}
                  onClick={() => { setMessageDaycareFilter(null); setActivePage("messages"); }}
                  title={isAm ? "የድጋፍ መልዕክቶችን ክፈት" : "Open Support & Contact Inbox"}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: "#dc2626", lineHeight: 1 }}>
                      {stats?.open_support_messages ?? recentSupportMessages.filter((m) => m.status === "open" || m.status === "in_progress").length}
                    </div>
                    <span style={{ color: "#dc2626" }}><Icon name="message" size={22} /></span>
                  </div>
                  <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "የድጋፍ መልዕክቶች" : "Support Inquiries"}</div>
                  <div style={{ fontSize: 13.5, color: "#dc2626", marginTop: 4, fontWeight: 600 }}>
                    {(stats?.unassigned_support_messages ?? 0) > 0
                      ? (isAm ? `${stats?.unassigned_support_messages} አዲስ ክፍት` : `${stats?.unassigned_support_messages} newly open`)
                      : (isAm ? "ሁሉንም በሳጥን ውስጥ እይ →" : "Open inbox →")}
                  </div>
                </div>
              </div>

              {/* Middle Section: Platform Breakdowns */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 24, marginBottom: 28 }}>
                {/* Subscription Plans Card */}
                <Card title={isAm ? "የዴይኬር ፈቃድ እና እውቅና ሁኔታ" : "Center Licensing & Accreditation Status"}>
                  <div style={{ padding: "10px 0" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 14, fontWeight: 700 }}>
                      <span>{isAm ? "የስራ ፈቃድ ያላቸው" : "Verified Regulatory Licenses"}</span>
                      <span>{daycares.filter((d) => d.license_number).length} {isAm ? "ዴይኬሮች" : "Centers"}</span>
                    </div>
                    <div style={{ height: 8, background: "#eeece6", borderRadius: 999, overflow: "hidden", marginBottom: 16 }}>
                      <div
                        style={{
                          height: "100%",
                          background: "#417B61",
                          width: `${(daycares.filter((d) => d.license_number).length / (daycares.length || 1)) * 100}%`,
                        }}
                      />
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 14, fontWeight: 700 }}>
                      <span>{isAm ? "ሙሉ በሙሉ ስራ ላይ ያሉ" : "Fully Operational Centers"}</span>
                      <span>{daycares.filter((d) => d.status === "active").length} {isAm ? "ዴይኬሮች" : "Centers"}</span>
                    </div>
                    <div style={{ height: 8, background: "#eeece6", borderRadius: 999, overflow: "hidden", marginBottom: 16 }}>
                      <div
                        style={{
                          height: "100%",
                          background: "#3b82f6",
                          width: `${(daycares.filter((d) => d.status === "active").length / (daycares.length || 1)) * 100}%`,
                        }}
                      />
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 14, fontWeight: 700 }}>
                      <span>{isAm ? "ግምገማ ላይ ያሉ ማመልከቻዎች" : "Applications Under Review"}</span>
                      <span>{daycares.filter((d) => d.status === "pending").length} {isAm ? "ዴይኬሮች" : "Centers"}</span>
                    </div>
                    <div style={{ height: 8, background: "#eeece6", borderRadius: 999, overflow: "hidden", marginBottom: 10 }}>
                      <div
                        style={{
                          height: "100%",
                          background: "#f4a261",
                          width: `${(daycares.filter((d) => d.status === "pending").length / (daycares.length || 1)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                </Card>

                {/* Tenant Operational Status Card */}
                <Card title={isAm ? "የዴይኬሮች የስራ ሁኔታ" : "Tenant Access & Health Overview"}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "8px 0" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: "#eef6f2", borderRadius: 10 }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, color: "#417B61" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#417B61" }} /> {isAm ? "ንቁ ዴይኬሮች (ስራ ላይ)" : "Active Tenants (Operational)"}
                      </span>
                      <strong style={{ fontSize: 18, color: "#417B61" }}>
                        {daycares.filter((d) => d.status === "active").length}
                      </strong>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: "#fdf3f0", borderRadius: 10 }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, color: "#c0392b" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#c0392b" }} /> {isAm ? "የታገዱ ዴይኬሮች" : "Suspended Tenants (Locked)"}
                      </span>
                      <strong style={{ fontSize: 18, color: "#c0392b" }}>
                        {daycares.filter((d) => d.status === "suspended").length}
                      </strong>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: "#fff5e5", borderRadius: 10 }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, color: "#b76e00" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#b76e00" }} /> {isAm ? "ማረጋገጫ የሚጠብቁ (አዲስ)" : "Pending Review (New Submissions)"}
                      </span>
                      <strong style={{ fontSize: 18, color: "#b76e00" }}>
                        {pendingDaycares.length}
                      </strong>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Recent Support Inquiries on Executive Dashboard */}
              <div style={{ marginBottom: 24 }}>
                <Card
                  title={isAm ? "የቅርብ ጊዜ የድጋፍ እና የመገናኛ መልዕክቶች" : "Recent Support & Contact Inquiries"}
                  action={
                    <Button variant="ghost" onClick={() => { setMessageDaycareFilter(null); setActivePage("messages"); }}>
                      {isAm ? "ሁሉንም መልዕክቶች ክፈት →" : "Open Support Inbox →"}
                    </Button>
                  }
                >
                  <div className="p-table-wrap" style={{ overflowX: "auto", border: "1px solid #eeece6", borderRadius: 12 }}>
                    <table className="p-table" style={{ width: "100%", minWidth: 720, tableLayout: "auto" }}>
                      <thead>
                        <tr>
                          <th>{isAm ? "መለያ" : "Ref"}</th>
                          <th>{isAm ? "ላኪ" : "Sender"}</th>
                          <th>{isAm ? "ጉዳይ እና መልዕክት" : "Topic & Message"}</th>
                          <th>{isAm ? "ሁኔታ" : "Status"}</th>
                          <th>{isAm ? "ቀን" : "Submitted"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentSupportMessages.slice(0, 5).map((msg) => (
                          <tr
                            key={msg.id}
                            style={{ cursor: "pointer" }}
                            onClick={() => { setMessageDaycareFilter(null); setActivePage("messages"); }}
                          >
                            <td style={{ fontWeight: 700, whiteSpace: "nowrap" }}>#SUP-{msg.id}</td>
                            <td>
                              <strong>{msg.sender_name}</strong>
                              <div style={{ fontSize: 13, color: "var(--muted)" }}>{msg.sender_email}</div>
                            </td>
                            <td>
                              <div style={{ fontWeight: 700, color: "#10263b" }}>{msg.subject}</div>
                              <div style={{ fontSize: 13, color: "var(--muted)", maxWidth: 360, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {msg.message}
                              </div>
                            </td>
                            <td>
                              <Badge
                                value={msg.status.replaceAll("_", " ")}
                                tone={msg.status === "open" ? "red" : msg.status === "in_progress" ? "gold" : msg.status === "resolved" ? "green" : "neutral"}
                              />
                            </td>
                            <td style={{ fontSize: 13.5, color: "var(--muted)", whiteSpace: "nowrap" }}>
                              {new Date(msg.created_at).toLocaleDateString(isAm ? "am-ET" : "en")}
                            </td>
                          </tr>
                        ))}
                        {recentSupportMessages.length === 0 && (
                          <tr>
                            <td colSpan={5} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>
                              {isAm ? "ገና ምንም የድጋፍ መልዕክት አልደረሰም።" : "No support or contact inquiries received yet."}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>

              {/* Recent Audit Events Stream */}
              <Card
                title={isAm ? "የቅርብ ጊዜ የመድረክ እንቅስቃሴዎች" : "Recent Platform Security & Management Activity"}
                action={
                  <Button variant="ghost" onClick={() => setActivePage("audit")}>
                    {isAm ? "ሁሉንም የድርጊት መዝገቦች እይ →" : "View All Audit Logs →"}
                  </Button>
                }
              >
                <div className="p-table-wrap" style={{ overflowX: "auto", border: "1px solid #eeece6", borderRadius: 12 }}>
                  <table className="p-table" style={{ width: "100%", minWidth: 720, tableLayout: "auto" }}>
                    <thead>
                      <tr>
                        <th>{dict.portal.pages.timestampCol}</th>
                        <th>{dict.portal.pages.actorCol}</th>
                        <th>{dict.portal.pages.actionCol}</th>
                        <th>{isAm ? "ዴይኬር" : "Target Center"}</th>
                        <th>{dict.overview.statusCol}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.slice(0, 5).map((log) => (
                        <tr key={log.id}>
                          <td style={{ fontSize: 14, color: "var(--muted)" }}>
                            {new Date(log.created_at).toLocaleString(isAm ? "am-ET" : "en")}
                          </td>
                          <td>
                            <strong>{log.actor_name || (isAm ? `ተጠቃሚ #${log.actor_id}` : `User #${log.actor_id}`)}</strong>
                            <div style={{ fontSize: 14, color: "var(--muted)" }}>{log.actor_email}</div>
                          </td>
                          <td>
                            <Badge value={log.action} />
                          </td>
                          <td>{log.daycare_name || (isAm ? "መላው መድረክ" : "Platform-wide")}</td>
                          <td>
                            <Badge value="success" />
                          </td>
                        </tr>
                      ))}
                      {auditLogs.length === 0 && (
                        <tr>
                          <td colSpan={5} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>
                            {isAm ? "ገና ምንም የድርጊት መዝገብ የለም።" : "No audit events logged yet."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PAGE 2: DAYCARE DIRECTORY */}
          {/* ========================================================================= */}
          {activePage === "daycares" && (
            <div>
              {/* Header Controls with High-Contrast Segmented Tabs */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 16,
                  marginBottom: 20,
                }}
              >
                <div className="p-tabs" style={{ marginBottom: 0 }}>
                  <button
                    className={daycareTab === "all" ? "active" : ""}
                    onClick={() => setDaycareTab("all")}
                  >
                    {isAm ? "ሁሉም ዴይኬሮች" : "All Centers"} ({daycares.length})
                  </button>
                  <button
                    className={daycareTab === "active" ? "active" : ""}
                    onClick={() => setDaycareTab("active")}
                  >
                    {dict.common.status.active} ({daycares.filter((d) => d.status === "active").length})
                  </button>
                  <button
                    className={daycareTab === "pending" ? "active" : ""}
                    onClick={() => setDaycareTab("pending")}
                  >
                    {dict.common.status.pending} ({pendingDaycares.length})
                  </button>
                  <button
                    className={daycareTab === "suspended" ? "active" : ""}
                    onClick={() => setDaycareTab("suspended")}
                  >
                    {dict.common.status.suspended} ({daycares.filter((d) => d.status === "suspended").length})
                  </button>
                  <button
                    className={daycareTab === "expiring" ? "active" : ""}
                    onClick={() => setDaycareTab("expiring")}
                  >
                    {isAm ? "እድሳት የሚጠብቁ" : "Expiring / Overdue"} ({expiringDaycares.length})
                  </button>
                </div>

                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <input
                    type="text"
                    value={daycareSearch}
                    onChange={(e) => setDaycareSearch(e.target.value)}
                    placeholder={isAm ? "በስም፣ በኢሜይል፣ በፈቃድ ቁጥር ይፈልጉ…" : "Search by name, email, license, slug..."}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "1.5px solid #dcd8cc",
                      fontSize: 14,
                      minWidth: 260,
                      outline: "none",
                      background: "#fff",
                    }}
                  />
                  {daycareSearch && (
                    <button
                      onClick={() => setDaycareSearch("")}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Data Table */}
              <Card title={`${dict.superAdmin.daycareDirectory} (${filteredDaycares.length})`}>
                <div className="p-table-wrap" style={{ overflowX: "auto", border: "1px solid #eeece6", borderRadius: 12 }}>
                  <table className="p-table" style={{ width: "100%", minWidth: 1060, tableLayout: "auto" }}>
                    <thead>
                      <tr>
                        <th style={{ width: "23%", padding: "14px 16px" }}>{isAm ? "የዴይኬር ስም እና መለያ" : "Center Name & Slug"}</th>
                        <th style={{ width: "16%", padding: "14px 16px" }}>{isAm ? "አስተዳዳሪ" : "Administrator"}</th>
                        <th style={{ width: "16%", padding: "14px 16px" }}>{isAm ? "ፈቃድ እና መገኛ" : "License & Contact"}</th>
                        <th style={{ width: "10%", padding: "14px 16px" }}>{dict.overview.statusCol}</th>
                        <th style={{ width: "15%", padding: "14px 16px" }}>{isAm ? "እቅድ እና ፈቃድ" : "Plan & License"}</th>
                        <th style={{ width: "18%", padding: "14px 16px" }}>{dict.overview.enrolledChildren}</th>
                        <th style={{ minWidth: 150, padding: "14px 16px" }}>{dict.portal.pages.actionsCol}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDaycares.map((d) => {
                        const isSuspended = d.status === "suspended";
                        const isPending = d.status === "pending";

                        return (
                          <tr key={d.id}>
                            <td style={{ verticalAlign: "top", padding: "14px 16px" }}>
                              <button
                                type="button"
                                onClick={() => setInspectModal({ open: true, daycare: d })}
                                style={{
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  textAlign: "left",
                                  cursor: "pointer",
                                  fontWeight: 700,
                                  color: "#10263b",
                                  fontSize: 14.5,
                                  textDecoration: "underline",
                                  textUnderlineOffset: 3,
                                }}
                              >
                                {d.name}
                              </button>
                              {d.business_name && d.business_name !== d.name && (
                                <div style={{ fontSize: 12.5, color: "#475569", marginTop: 2 }}>{d.business_name}</div>
                              )}
                              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>
                                slug: <code style={{ background: "#f2f0e9", padding: "2px 6px", borderRadius: 4 }}>{d.slug}</code>
                              </div>
                              <div style={{ fontSize: 13, color: "#8a94a0", marginTop: 2, whiteSpace: "normal" }}>{d.address || (isAm ? "አድራሻ አልተሞላም" : "No address provided")}</div>
                            </td>
                            <td style={{ verticalAlign: "top", padding: "14px 16px" }}>
                              <div style={{ fontWeight: 600, color: "#10263b", fontSize: 14 }}>{d.admin_name || dict.portal.pages.unassigned}</div>
                              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{d.admin_email}</div>
                              {d.admin_phone && <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2 }}>{d.admin_phone}</div>}
                            </td>
                            <td style={{ verticalAlign: "top", padding: "14px 16px" }}>
                              <div style={{ fontWeight: 600, color: "#10263b", fontSize: 13.5 }}>{d.license_number || dict.portal.pages.pendingVerification}</div>
                              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{d.contact_phone || d.contact_email}</div>
                            </td>
                            <td style={{ verticalAlign: "top", padding: "14px 16px", whiteSpace: "nowrap" }}>
                              <Badge value={d.status} />
                            </td>
                            <td style={{ verticalAlign: "top", padding: "14px 16px" }}>
                              <div style={{ fontWeight: 700, fontSize: 13.5, color: (d.subscription_terms?.code || d.subscription_plan || d.requested_plan) === "premium" ? "#1e3a5f" : "#374151" }}>
                                {(d.subscription_terms?.name || ((d.subscription_terms?.code || d.subscription_plan || d.requested_plan) === "premium" ? "Plus" : "Standard"))}
                                {d.subscription_status ? ` · ${d.subscription_status}` : ""}
                              </div>
                              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>
                                {d.license_number ? `${isAm ? "ፈቃድ፦" : "License:"} ${d.license_number}` : (isAm ? "ፈቃድ በመጠባበቅ ላይ" : "Permit pending")}
                              </div>
                            </td>
                            <td style={{ verticalAlign: "top", padding: "14px 16px" }}>
                              <div style={{ fontWeight: 700, fontSize: 13.5, color: "#10263B" }}>
                                {d.active_children_count || 0}{d.max_children ? ` / ${d.max_children}` : ""} {isAm ? "ንቁ ልጆች" : "active students"}
                              </div>
                              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2, whiteSpace: "normal" }}>
                                {d.children_count || 0} {isAm ? "ልጆች" : "enrolled profiles"} · {d.staff_count || 0} {isAm ? "ሰራተኞች" : "staff accounts"}
                              </div>
                            </td>
                            <td style={{ verticalAlign: "top", padding: "14px 16px" }}>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <Button
                                  variant="secondary small"
                                  onClick={() => setInspectModal({ open: true, daycare: d })}
                                >
                                  {isAm ? "ዝርዝር እይ" : "Inspect"}
                                </Button>
                                {!isPending && <Button variant="danger small" disabled={actionBusyId !== null}
                                  onClick={() => { setDeleteTarget(d); setDeleteName(""); setDeleteReason(""); setDeleteError(""); }}>
                                  {isAm ? "ዴይኬር ሰርዝ" : "Delete daycare"}
                                </Button>}

                                

                                {(d.status === 'active' || isSuspended) && (
                                  <Button
                                    variant={isSuspended ? "success small" : "danger small"}
                                    onClick={() => handleToggleSuspend(d)}
                                    disabled={actionBusyId === d.id}
                                  >
                                    {isSuspended ? (isAm ? "መልሰህ አንቃ" : "Reactivate") : (isAm ? "አግድ" : "Suspend")}
                                  </Button>
                                )}

                                {isPending && (
                                  <Button
                                    variant="primary small"
                                    onClick={() => openApproveFor(d)}
                                  >
                                    {dict.portal.pages.reviewBtn}
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                      {filteredDaycares.length === 0 && (
                        <tr>
                          <td colSpan={7} style={{ textAlign: "center", padding: 36, color: "var(--muted)" }}>
                            {isAm ? "በተመረጠው ማጣሪያ ምንም ዴይኬር አልተገኘም።" : "No daycare centers match the selected filter."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PAGE 3: PENDING APPLICATIONS QUEUE (PLAN B ONBOARDING) */}
          {/* ========================================================================= */}
          {activePage === "applications" && (
            <div>
              <div style={{ marginBottom: 16 }}>
                <h2 style={{ fontSize: 22, fontWeight: 800, color: "#10263B", margin: "0 0 6px" }}>
                  {isAm ? "የዴይኬር ማመልከቻዎች (Plan B ግምገማ)" : "Daycare Applications (Plan B Review)"}
                </h2>
                <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>
                  {isAm
                    ? "ክፍያቸው በራስ-ሰር የተረጋገጠ ዴይኬሮች ወዲያውኑ ይነቃሉ (Plan A)። የክፍያ ማረጋገጫ ችግር የገጠማቸው ምዝገባዎች ሁሉ እዚህ እንደ ማመልከቻ ተቀምጠው ዋና አስተዳዳሪው ዝርዝራቸውን አይቶ ያጸድቃቸዋል።"
                    : "Verified paid registrations activate automatically (Plan A). Registrations with payment verification issues are saved here as applications so you can inspect center details and approve them from this page."}
                </p>
              </div>

              <div className="p-tabs" style={{ marginBottom: 20 }}>
                <button className={applicationTab === "pending" ? "active" : ""} onClick={() => setApplicationTab("pending")}>
                  {isAm ? "በግምገማ ላይ (Plan B)" : "Pending Plan B Review"} ({applicationsList.length ? applicationsList.filter((a) => a.status === "pending").length : pendingDaycares.length})
                </button>
                <button className={applicationTab === "approved" ? "active" : ""} onClick={() => setApplicationTab("approved")}>
                  {isAm ? "የጸደቁ" : "Approved"} ({applicationsList.filter((a) => a.status === "approved").length})
                </button>
                <button className={applicationTab === "rejected" ? "active" : ""} onClick={() => setApplicationTab("rejected")}>
                  {isAm ? "ውድቅ የተደረጉ" : "Rejected"} ({applicationsList.filter((a) => a.status === "rejected").length})
                </button>
                <button className={applicationTab === "all" ? "active" : ""} onClick={() => setApplicationTab("all")}>
                  {isAm ? "ሁሉም" : "All"} ({applicationsList.length || pendingDaycares.length})
                </button>
              </div>

              {displayedApplications.length === 0 ? (
                <Card title={isAm ? "የማመልከቻ ወረፋ ሁኔታ" : "Onboarding Queue Status"}>
                  <div style={{ textAlign: "center", padding: "48px 20px" }}>
                    <div style={{ display: "inline-flex", padding: 14, borderRadius: "50%", background: "#eef6f2", color: "#417B61", marginBottom: 12 }}>
                      <Icon name="checkCircle" size={36} />
                    </div>
                    <h3 style={{ fontSize: 20, marginBottom: 16 }}>
                      {applicationTab === "pending"
                        ? (isAm ? "ለግምገማ የቀረበ Plan B ማመልከቻ የለም" : "No Plan B applications awaiting review")
                        : (isAm ? "በዚህ ማጣሪያ ምንም ማመልከቻ አልተገኘም" : "No applications match this status")}
                    </h3>
                    <Button variant="secondary" onClick={() => setActivePage("daycares")}>
                      {dict.superAdmin.daycareDirectory}
                    </Button>
                  </div>
                </Card>
              ) : (
                <div style={{ display: "grid", gap: 20 }}>
                  {displayedApplications.map((d) => (
                    <Card
                      key={`${d.status}-${d.id}`}
                      title={d.name}
                      action={
                        <Badge
                          value={d.status === "pending" ? (isAm ? "Plan B ግምገማ" : "Pending Plan B Review") : d.status}
                          tone={d.status === "pending" ? "gold" : d.status === "approved" ? "green" : "red"}
                        />
                      }
                    >
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                          gap: 16,
                          marginBottom: 20,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>
                            {isAm ? "የታጨ አስተዳዳሪ" : "Proposed Administrator"}
                          </div>
                          <div style={{ fontSize: 15, fontWeight: 700, color: "#10263B" }}>{d.admin_name}</div>
                          <div style={{ fontSize: 14, color: "var(--muted)" }}>{d.admin_email}</div>
                          {d.admin_phone && <div style={{ fontSize: 13.5, color: "var(--muted)" }}>{d.admin_phone}</div>}
                        </div>

                        <div>
                          <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>
                            {isAm ? "የንግድ ስም፣ TIN እና አድራሻ" : "Business Name, TIN & Center Info"}
                          </div>
                          {d.business_name && <div style={{ fontSize: 14, fontWeight: 700, color: "#10263B" }}>{d.business_name}</div>}
                          <div style={{ fontSize: 14, fontWeight: 600 }}>TIN: {d.tin_number || d.license_number || (isAm ? "አልተሞላም" : "Not provided")}</div>
                          <div style={{ fontSize: 14, color: "var(--muted)" }}>{d.address || (isAm ? "አድራሻ አልተሞላም" : "Address not provided")}</div>
                          {(d.planned_capacity || d.operating_hours) && (
                            <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
                              {d.planned_capacity ? `${isAm ? "አቅም፦" : "Capacity:"} ${d.planned_capacity}` : ""}
                              {d.planned_capacity && d.operating_hours ? " · " : ""}
                              {d.operating_hours || ""}
                            </div>
                          )}
                          {d.license_document_url && (
                            <div style={{ marginTop: 8 }}>
                              <Button
                                variant="secondary small"
                                icon="download"
                                onClick={() => openDataUrlSafe(d.license_document_url!, `${String(d.name || "application").replace(/\s+/g, "_")}_license`)}
                              >
                                {isAm ? "የንግድ ፈቃድ ክፈት" : "View Business License"}
                              </Button>
                            </div>
                          )}
                        </div>

                        <div>
                          <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>
                            {isAm ? "የመገናኛ መረጃ" : "Contact Information"}
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600 }}>{d.contact_phone || (isAm ? "ስልክ የለም" : "No phone")}</div>
                          <div style={{ fontSize: 14, color: "var(--muted)" }}>{d.contact_email}</div>
                        </div>

                        <div>
                          <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>
                            {isAm ? "የተመረጠ የአባልነት እቅድ" : "Requested Subscription Plan"}
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 700, textTransform: "capitalize", color: "#e07a5f" }}>
                            {d.requested_plan || (isAm ? "በቀድሞ ማመልከቻ ላይ አልተመዘገበም" : "Not recorded on this older application")}
                          </div>
                          {d.subscription_terms && <div style={{ fontSize: 14 }}>
                            {d.subscription_terms.price} {d.subscription_terms.currency} · {String(d.subscription_terms.billing_cycle || '').replaceAll('_', ' ')} · {d.subscription_terms.max_children} {isAm ? "ልጆች" : "children"}
                          </div>}
                          {d.payment_status && <div style={{ fontSize: 14 }}>{isAm ? "ክፍያ፦" : "Payment:"} {d.payment_status.replaceAll('_', ' ')}{d.payment_reference ? ` · ${d.payment_reference}` : ''}{typeof d.failed_payment_attempts === 'number' && d.failed_payment_attempts > 0 ? ` (${d.failed_payment_attempts}/3 failed)` : ''}</div>}
                          {d.center_description && (
                            <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{d.center_description}</div>
                          )}
                          <div style={{ fontSize: 14, color: "var(--muted)" }}>
                            {isAm ? "የቀረበበት ቀን፦" : "Submitted:"} {new Date(d.created_at).toLocaleDateString(isAm ? "am-ET" : "en")}
                          </div>
                        </div>
                      </div>
                      {d.payment_verification && (
                        <div style={{ marginBottom: 16 }}>
                          <VeritasReceiptDetails verification={d.payment_verification} status={d.payment_status || undefined} />
                        </div>
                      )}
                      {d.status === "rejected" && d.rejection_reason && (
                        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", color: "#991b1b", fontSize: 13.5, marginBottom: 16 }}>
                          <strong>{isAm ? "ውድቅ የተደረገበት ምክንያት፦" : "Rejection reason:"}</strong> {d.rejection_reason}
                        </div>
                      )}

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                          gap: 12,
                          borderTop: "1px solid #eeece6",
                          paddingTop: 16,
                          flexWrap: "wrap",
                        }}
                      >
                        <Button
                          variant="secondary"
                          onClick={() => setInspectModal({ open: true, daycare: d })}
                          disabled={actionBusyId === d.id}
                        >
                          {isAm ? "ሙሉ መገለጫ እይ" : "View Full Profile"}
                        </Button>

                        {d.status === "pending" && (
                          <>
                            <Button
                              variant="danger"
                              onClick={() => setRejectModal({ open: true, daycare: d, reason: "" })}
                              disabled={actionBusyId === d.id}
                            >
                              {isAm ? "ማመልከቻውን ውድቅ አድርግ" : "Reject Application"}
                            </Button>

                            <Button
                              variant="success"
                              icon="check"
                              onClick={() => openApproveFor(d)}
                              disabled={actionBusyId === d.id}
                            >
                              {d.payment_status === "verification_pending"
                                ? (isAm ? "ክፍያውን ገምግምና አጽድቅ →" : "Verify Payment & Activate →")
                                : (isAm ? "ዴይኬሩን አጽድቅ →" : "Approve Daycare Center Application →")}
                            </Button>
                          </>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* PAGE 4: GLOBAL ACCOUNTS */}
          {/* ========================================================================= */}
          {activePage === "users" && (
            <div>
              {/* Header Controls with High-Contrast Segmented Tabs */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 16,
                  marginBottom: 20,
                }}
              >
                <div className="p-tabs" style={{ marginBottom: 0 }}>
                  <button
                    className={userRoleFilter === "all" ? "active" : ""}
                    onClick={() => setUserRoleFilter("all")}
                  >
                    {isAm ? "ሁሉም አስተዳዳሪዎች" : "All Admin Accounts"} ({stats?.total_users ?? userTotal})
                  </button>
                  <button
                    className={userRoleFilter === "admin" ? "active" : ""}
                    onClick={() => setUserRoleFilter("admin")}
                  >
                    {isAm ? "የዴይኬር ኃላፊዎች" : "Daycare Admins"}
                  </button>
                  <button
                    className={userRoleFilter === "super_admin" ? "active" : ""}
                    onClick={() => setUserRoleFilter("super_admin")}
                  >
                    {isAm ? "የመድረክ አስተዳዳሪዎች" : "Platform Operators"}
                  </button>
                </div>

                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder={isAm ? "በስም፣ በኢሜይል ወይም በዴይኬር ስም ይፈልጉ…" : "Search accounts by name, email, or center..."}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "1.5px solid #dcd8cc",
                      fontSize: 14,
                      minWidth: 260,
                      outline: "none",
                      background: "#fff",
                    }}
                  />
                  {userSearch && (
                    <button
                      onClick={() => setUserSearch("")}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              <Card title={isAm ? `የአስተዳደር አካውንቶች · ${userTotal} ንቁ አካውንቶች` : `Administrative Accounts · ${userTotal} active accounts`}>
                {!!usersError && <p role="alert">{usersError} <button onClick={()=>void loadUserDirectory()}>{dict.common.retry}</button></p>}
                {usersLoading && <p role="status">{isAm ? "አካውንቶችን በመጫን ላይ…" : "Loading accounts…"}</p>}
                <div className="p-table-wrap" style={{ overflowX: "auto", border: "1px solid #eeece6", borderRadius: 12 }}>
                  <table className="p-table" style={{ width: "100%", minWidth: 720, tableLayout: "auto" }}>
                    <thead>
                      <tr>
                        <th>{isAm ? "ስም" : "Account Name"}</th>
                        <th>{dict.auth.emailLabel}</th>
                        <th>{isAm ? "ሚና" : "Platform Role"}</th>
                        <th>{isAm ? "የተመደበ ዴይኬር" : "Assigned Daycare Center"}</th>
                        <th>{dict.overview.statusCol}</th>
                        <th>{isAm ? "የተመዘገበበት ቀን" : "Registered Date"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!usersLoading && !usersError && filteredUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: "50%",
                                  background: "#f1ede3",
                                  color: "#10263b",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontWeight: 700,
                                  fontSize: 14,
                                }}
                              >
                                {getInitials(u.name)}
                              </div>
                              <strong>{u.name}</strong>
                            </div>
                          </td>
                          <td style={{ color: "var(--muted)" }}>{u.email}</td>
                          <td>
                            <Badge value={u.role} />
                          </td>
                          <td>
                            {u.daycare_name ? (
                              <span style={{ fontWeight: 600 }}>{u.daycare_name}</span>
                            ) : (
                              <span style={{ color: "var(--muted)", fontStyle: "italic" }}>{isAm ? "ዋና መድረክ (ሁሉም)" : "Platform Level (Global)"}</span>
                            )}
                          </td>
                          <td>
                            <Badge value={u.status} />
                          </td>
                          <td style={{ fontSize: 14, color: "var(--muted)" }}>
                            {u.created_at ? new Date(u.created_at).toLocaleDateString(isAm ? "am-ET" : "en") : (isAm ? "ነባር" : "Existing")}
                          </td>
                        </tr>
                      ))}
                      {!usersLoading && !usersError && filteredUsers.length === 0 && (
                        <tr>
                          <td colSpan={6} style={{ textAlign: "center", padding: 36, color: "var(--muted)" }}>
                            {isAm ? "በፍለጋዎ ምንም አካውንት አልተገኘም።" : "No user accounts match the search or role filter."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="p-dialog-footer"><Button disabled={usersLoading||userPage===0} onClick={()=>setUserPage(p=>p-1)}>{dict.portal.ui.previous}</Button><span>{isAm ? `ገጽ ${userPage+1} ከ ${Math.max(1,Math.ceil(userTotal/50))} · ጠቅላላ ${userTotal}` : `Page ${userPage+1} of ${Math.max(1,Math.ceil(userTotal/50))} · ${userTotal} total`}</span><Button disabled={usersLoading||(userPage+1)*50>=userTotal} onClick={()=>setUserPage(p=>p+1)}>{dict.portal.ui.next}</Button></div>
              </Card>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PAGE 5: PLATFORM AUDIT TRAIL */}
          {/* ========================================================================= */}
          {activePage === "audit" && (
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 16,
                  marginBottom: 20,
                }}
              >
                <div>
                  <h2 style={{ fontSize: 22, fontWeight: 800, color: "#10263B", margin: "0 0 6px" }}>
                    {dict.superAdmin.auditTab}
                  </h2>
                </div>

                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder={isAm ? "ድርጊት፣ ተፈጻሚ ወይም ዴይኬር ይፈልጉ…" : "Search action, actor, or daycare..."}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "1.5px solid #dcd8cc",
                      fontSize: 14,
                      minWidth: 260,
                      outline: "none",
                      background: "#fff",
                    }}
                  />
                  {auditSearch && (
                    <button
                      onClick={() => setAuditSearch("")}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              <Card title={`${dict.superAdmin.auditTab} (${filteredAuditLogs.length})`}>
                <div className="p-table-wrap" style={{ overflowX: "auto", border: "1px solid #eeece6", borderRadius: 12 }}>
                  <table className="p-table" style={{ width: "100%", minWidth: 720, tableLayout: "auto" }}>
                    <thead>
                      <tr>
                        <th>{dict.portal.pages.timestampCol}</th>
                        <th>{dict.portal.pages.actorCol}</th>
                        <th>{dict.portal.pages.actionCol}</th>
                        <th>{isAm ? "ዴይኬር" : "Daycare Context"}</th>
                        <th>{dict.portal.pages.targetCol}</th>
                        <th>{dict.portal.pages.detailsCol}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAuditLogs.map((log) => (
                        <tr key={log.id}>
                          <td style={{ fontSize: 14, color: "var(--muted)", whiteSpace: "nowrap" }}>
                            {new Date(log.created_at).toLocaleString(isAm ? "am-ET" : "en")}
                          </td>
                          <td>
                            <strong>{log.actor_name || (isAm ? `ተጠቃሚ #${log.actor_id}` : `User #${log.actor_id}`)}</strong>
                            <div style={{ fontSize: 14, color: "var(--muted)" }}>{log.actor_email}</div>
                          </td>
                          <td>
                            <Badge value={log.action} />
                          </td>
                          <td>
                            {log.daycare_name ? (
                              <span style={{ fontWeight: 600 }}>{log.daycare_name}</span>
                            ) : (
                              <span style={{ color: "var(--muted)", fontStyle: "italic" }}>{isAm ? "መላው መድረክ" : "System Global"}</span>
                            )}
                          </td>
                          <td>
                            <span style={{ fontWeight: 500, color: "#2B3642" }}>
                              {formatTargetEntity(log.target_table, log.target_id, locale)}
                            </span>
                          </td>
                          <td style={{ fontSize: 14, color: "#3B4651", lineHeight: 1.4 }}>
                            {formatAuditDetails(log.action, log.metadata, log.target_table, log.target_id, locale)}
                          </td>
                        </tr>
                      ))}
                      {filteredAuditLogs.length === 0 && (
                        <tr>
                          <td colSpan={6} style={{ textAlign: "center", padding: 36, color: "var(--muted)" }}>
                            {isAm ? "በፍለጋዎ ምንም የድርጊት መዝገብ አልተገኘም።" : "No audit log entries match the search query."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PAGE 6: SYSTEM HEALTH & DIAGNOSTICS */}
          {/* ========================================================================= */}
          {activePage === "health" && (
            <div>
              <div style={{ marginBottom: 20 }}>
                <h2 style={{ fontSize: 22, fontWeight: 800, color: "#10263B", margin: "0 0 6px" }}>
                  {dict.superAdmin.settingsTab}
                </h2>
              </div>

              <div style={{ marginBottom: 24 }}>
                <AccountSecurity
                  actor={user}
                  onChangePassword={portalApi.changePassword}
                  onPasswordChanged={(msg) => {
                    setUser(null);
                    setStats(null);
                    setRevenue(null);
                    setDaycares([]);
                    setUsers([]);
                    setAuditLogs([]);
                    setHealth(null);
                    setLoginNotice(msg);
                  }}
                />
              </div>

              {/* Platform-Wide Broadcast Notice */}
              <div style={{ marginBottom: 24 }}>
                <Card title={isAm ? "የመድረክ አጠቃላይ ማስታወቂያ (Broadcast)" : "Platform Broadcast Notice"}>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSaveBroadcast(true);
                    }}
                    style={{ display: "grid", gap: 12 }}
                  >
                    <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "end" }}>
                      <label style={{ display: "grid", gap: 6, fontSize: 13.5, fontWeight: 700, color: "#10263B" }}>
                        {isAm ? "ለሁሉም ዴይኬሮች የሚላክ መልእክት" : "Notice shown inside active daycare portals"}
                        <input
                          type="text"
                          value={broadcastMessage}
                          onChange={(e) => setBroadcastMessage(e.target.value)}
                          placeholder={isAm ? "ምሳሌ፦ ቅዳሜ ሌሊት የሲስተም ማሻሻያ ይኖራል።" : "e.g., Scheduled maintenance tonight at 11:00 PM EAT."}
                          maxLength={300}
                          style={{
                            padding: "10px 12px",
                            borderRadius: 8,
                            border: "1px solid #dcd8cc",
                            fontSize: 14,
                            fontFamily: "inherit",
                          }}
                        />
                      </label>
                      <label style={{ display: "grid", gap: 6, fontSize: 13.5, fontWeight: 700, color: "#10263B" }}>
                        {isAm ? "ደረጃ" : "Severity"}
                        <select
                          value={broadcastLevel}
                          onChange={(e) => setBroadcastLevel(e.target.value as "info" | "warning" | "alert")}
                          style={{
                            padding: "10px 12px",
                            borderRadius: 8,
                            border: "1px solid #dcd8cc",
                            fontSize: 14,
                            fontFamily: "inherit",
                            background: "#fff",
                          }}
                        >
                          <option value="info">{isAm ? "መረጃ (Info)" : "Info"}</option>
                          <option value="warning">{isAm ? "ማሳሰቢያ (Warning)" : "Warning"}</option>
                          <option value="alert">{isAm ? "አስቸኳይ (Alert)" : "Alert"}</option>
                        </select>
                      </label>
                    </div>
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                      <Button type="submit" disabled={broadcastSaving || !broadcastMessage.trim()}>
                        {broadcastSaving
                          ? (isAm ? "በማስቀመጥ ላይ…" : "Publishing…")
                          : (isAm ? "ማስታወቂያ አትም" : "Publish Notice")}
                      </Button>
                      {broadcastActive && (
                        <Button
                          variant="secondary"
                          disabled={broadcastSaving}
                          onClick={() => void handleSaveBroadcast(false)}
                        >
                          {isAm ? "ማስታወቂያ አንሳ" : "Clear Active Notice"}
                        </Button>
                      )}
                      {broadcastActive && (
                        <Badge value={isAm ? "አሁን ንቁ ነው" : "Currently active"} tone="success" />
                      )}
                    </div>
                  </form>
                </Card>
              </div>

              {/* 4 Health Metrics Cards */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 18,
                  marginBottom: 24,
                }}
              >
                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #417B61",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ fontSize: 26, fontWeight: 800, color: "#417B61", lineHeight: 1, marginBottom: 6 }}>
                    {health?.db_connected ? (isAm ? "በጥሩ ሁኔታ" : "Operational") : (isAm ? "ተገናኝቷል" : "Connected")}
                  </div>
                  <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 700 }}>{isAm ? "PostgreSQL ዳታቤዝ" : "PostgreSQL Database"}</div>
                  <div style={{ fontSize: 14, color: "#417B61", marginTop: 4 }}>
                    {isAm ? "ፍጥነት፦" : "Latency:"} {health?.db_latency_ms ?? 1} ms
                  </div>
                </div>

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #10263B",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ fontSize: 26, fontWeight: 800, color: "#10263B", lineHeight: 1, marginBottom: 6 }}>
                    {health ? formatUptime(health.uptime_seconds) : (isAm ? "በመስራት ላይ" : "Running")}
                  </div>
                  <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 700 }}>{isAm ? "የሰርቨር ቆይታ ጊዜ" : "Server Process Uptime"}</div>
                  <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>Node.js {health?.node_version || (isAm ? "ንቁ" : "Active")}</div>
                </div>

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #2A9D8F",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ fontSize: 26, fontWeight: 800, color: "#2A9D8F", lineHeight: 1, marginBottom: 6 }}>
                    {health?.db_size || "14 MB"}
                  </div>
                  <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 700 }}>{isAm ? "የዳታቤዝ መጠን" : "Database Storage Size"}</div>
                  <div style={{ fontSize: 14, color: "#2A9D8F", marginTop: 4 }}>PostgreSQL</div>
                </div>

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: "20px 22px",
                    border: "1px solid #eeece6",
                    borderLeft: "4px solid #e07a5f",
                    boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
                  }}
                >
                  <div style={{ fontSize: 26, fontWeight: 800, color: "#e07a5f", lineHeight: 1, marginBottom: 6 }}>
                    {health?.environment || "development"}
                  </div>
                  <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 700 }}>{isAm ? "የስራ አካባቢ" : "Environment Mode"}</div>
                  <div style={{ fontSize: 14, color: "#e07a5f", marginTop: 4 }}>REST API Port 5000</div>
                </div>
              </div>

              {/* Table Record Counters */}
              <Card title={isAm ? "የዳታቤዝ መዝገቦች ብዛት" : "Database Census & Record Counts"}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 }}>
                  <div style={{ padding: "14px 18px", background: "#fbfaf7", borderRadius: 10, border: "1px solid #eeece6" }}>
                    <div style={{ fontSize: 24, fontWeight: 800, color: "#10263b" }}>
                      {health?.table_counts?.daycares_count || daycares.length}
                    </div>
                    <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "ዴይኬሮች" : "Daycare Tenants"}</div>
                  </div>
                  <div style={{ padding: "14px 18px", background: "#fbfaf7", borderRadius: 10, border: "1px solid #eeece6" }}>
                    <div style={{ fontSize: 24, fontWeight: 800, color: "#10263b" }}>
                      {health?.table_counts?.users_count || users.length}
                    </div>
                    <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "የተጠቃሚ አካውንቶች" : "User Accounts"}</div>
                  </div>
                  <div style={{ padding: "14px 18px", background: "#fbfaf7", borderRadius: 10, border: "1px solid #eeece6" }}>
                    <div style={{ fontSize: 24, fontWeight: 800, color: "#10263b" }}>
                      {health?.table_counts?.children_count || stats?.total_children || 0}
                    </div>
                    <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "የልጆች መረጃ" : "Child Profiles"}</div>
                  </div>
                  <div style={{ padding: "14px 18px", background: "#fbfaf7", borderRadius: 10, border: "1px solid #eeece6" }}>
                    <div style={{ fontSize: 24, fontWeight: 800, color: "#10263b" }}>
                      {health?.table_counts?.audit_count || auditLogs.length}
                    </div>
                    <div style={{ fontSize: 14, color: "#76818b", fontWeight: 700 }}>{isAm ? "የድርጊት መዝገቦች" : "Platform Audit Entries"}</div>
                  </div>
                </div>
              </Card>
            </div>
          )}

        </PageTransition>
        )}
        </div>
      </main>
    </div>
  );
}
