import { DeskPage } from "./DeskPages.web";
import { AccountSecurity } from './AccountSecurity.web';
import PlusAnalytics from './PlusAnalytics.web';
import PlusBillingAutomation from './PlusBillingAutomation.web';
import PlusStaffScheduling from './PlusStaffScheduling.web';
import FrontDeskWorkspace from './FrontDeskWorkspace.web';
import SurfaceRecovery from './SurfaceRecovery.web';
import {workspaceRouteFailure} from './workspaceRoutes';
import SetupChecklist from './SetupChecklist.web';
import { DaycareSubscription, SubscriptionNotice } from './SubscriptionViews.web';
import { adminNavigationForFeatures, plusNavigationFeatures, shouldEmbedStaffScheduling, subscriptionDisplayState } from './subscriptions';
import OrderHistory from './OrderHistory.web';
import { PasswordInput } from './ui.web';

import { CaregiverPage } from "./CaregiverPages.web";
import { DaycareFinances } from "./DaycareFinances.web";
import DaycarePaymentManagement from "./DaycarePaymentManagement.web";
import DashboardAttention from "./DashboardAttention.web";
import ProfileDetailPage from "./ProfileDetailPage.web";
import PortalFormPage, { calcAgeDetailed } from "./PortalFormPage.web";
import { PageTransition } from "./WebMotion.web";
import React, { useEffect, useMemo, useRef, useState } from "react";
import "./portal.css";
import {
  Dataset,
  Row,
  allowedAttendance,
  allowedPickup,
  attendanceStatus,
  dayOf,
  dutyError,
  metrics,
  money,
  label,
  initials,
  localDay,
  makePreview,
  emptyDataset,
  today,
} from "./model";
import { portalApi, portalClient, portalTokenStorage, apiError } from "./api";
import { subscribeRealtime } from "../services/realtime";
import { hydrateLocaleIfUnset, useLanguage } from "../context/LanguageContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { getActiveLocale, Locale } from "../i18n";
import { BiometricStatusBadge } from "./BiometricModals.web";
import { isPortalPreviewPath } from "./previewPolicy";
import {
  Analytics,
  Attendance,
  Caregivers,
  Children,
  Groups,
  Monitoring,
  Overview,
  PageContext,
  Registry,
  Reports,
  childName,
  groupName,
  userName,
} from "./pages.web";
import {
  Button,
  Card,
  Icon,
  Person,
  downloadRecords,
} from "./ui.web";
const logo = require("../../design/figma-exports/ankelba-symbol.png");
const nav = [
  {
    group: "Daily operations",
    items: [
      ["arrivals", "Arrivals", "check"],
      ["pickups", "Pickups", "shield"],
      ["attendance", "Attendance history", "clock"],
      ["biometric", "Guardian verification", "shield"],
      ["front-desk", "Front-desk duties", "desk"],
      ["reports", "Daily reports", "file"],
      ["health", "Health & incidents", "heart"],
    ],
  },
  {
    group: "People & classrooms",
    items: [
      ["children", "Children & families", "child"],
      ["caregivers", "Caregivers & staff", "people"],
      ["groups", "Groups & classrooms", "leaf"],
    ],
  },
  {
    group: "Communications",
    items: [
      ["communication", "Messages & announcements", "message"],
      ["events", "Events & calendar", "calendar"],
    ],
  },
  {
    group: "Finance",
    items: [
      ["finances", "Care fees & invoices", "file"],
      ["bank-receipts", "Bank receipts", "file"],
      ["billing-automation", "Billing automation · Plus", "clock"],
    ],
  },
  {
    group: "Shop",
    items: [
      ["store", "Shop & stock · Plus", "store"],
      ["orders", "Orders & payments", "file"],
    ],
  },
  {
    group: "Analytics & reports",
    items: [
      ["analytics", "Care analytics", "chart"],
      ["business", "Business reports · Plus", "chart"],
    ],
  },
  {
    group: "Settings",
    items: [
      ["settings", "Center profile", "leaf"],
      ["subscription", "Platform subscription", "file"],
      ["audit", "Audit history", "audit"],
    ],
  },
];
const num = (value: any) => (value ? Number(value) : null);
const options = (rows: Row[], key = "name") =>
  rows.map((r) => ({ value: String(r.id), label: r[key] }));
function Brand({ daycareName, daycareLogo, planName }: { daycareName?: string; daycareLogo?: string | null; planName?: string }) {
  const brandLabel = daycareName?.trim() || "Ankelba";
  const brandInitials = brandLabel
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "DC";
  return (
    <div className="p-brand p-workspace-brand">
      <div className="p-workspace-wordmark">
        {daycareLogo ? (
          <img className="p-workspace-logo" src={daycareLogo} alt={`${brandLabel} logo`} />
        ) : daycareName ? (
          <span className="p-workspace-monogram" aria-hidden="true">{brandInitials}</span>
        ) : (
          <img src={typeof logo === "string" ? logo : logo.uri} alt="" />
        )}
        <span className="p-workspace-title">{brandLabel}</span>
      </div>
      {planName && (
        <div className="p-workspace-center">
          <Icon name="building" size={16} /> <span>{planName}</span>
        </div>
      )}
    </div>
  );
}
export default function Portal() {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const path = window.location.pathname;
  const preview = __DEV__ && isPortalPreviewPath(path);
  const startStaff = path.startsWith("/staff");
  const [actor, setActor] = useState<Row | null>(
    preview
      ? {
          id: startStaff ? 11 : 1,
          name: startStaff ? "Meron Alemu" : "Aster Alemayehu",
          role: startStaff ? "caregiver" : "admin",
          daycare_id: 1, status: "active",
        }
      : null,
  );
  const [checking, setChecking] = useState(!preview);
  const [loginError, setLoginError] = useState("");
  const [defaultEmail] = useState(() => {
    try { return new URLSearchParams(window.location.search).get("email") || ""; } catch { return ""; }
  });
  const [loginNotice, setLoginNotice] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("registered") === "1") {
        return isAm
          ? "የዴይኬር ምዝገባዎ በራስ-ሰር ተረጋግጦ ነቅቷል! የስራ ቦታዎን ለማዘጋጀት ከታች ይግቡ።"
          : "Your daycare workspace is verified and active! Sign in below to complete setup.";
      }
    } catch {}
    return "";
  });
  const [loginBusy, setLoginBusy] = useState(false);
  const [location, setLocation] = useState(() => ({
    page: path.split("/").filter(Boolean).at(-1) || "dashboard",
    fragment: window.location.hash?.slice(1) || "",
  }));
  const { page, fragment } = location;
  const [date, setDate] = useState(today());
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>();
  const workspace = useRef<HTMLElement>(null);
  const [data, setData] = useState<Dataset>(() => preview ? makePreview() : emptyDataset());
  const [loading, setLoading] = useState(!preview);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState<{ kind: string; row: Row } | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [subscription, setSubscription] = useState<any>(null);
  const [broadcast, setBroadcast] = useState<{ message?: string; level?: string; active?: boolean } | null>(null);
  const [broadcastDismissed, setBroadcastDismissed] = useState("");
  const loadingRequest = useRef(0);
  const staff = actor?.role === "caregiver";
  const refreshSubscription = async () => {
    if (!actor || actor.role !== 'admin' || preview) { setSubscription(null); return; }
    try {
      setSubscription(await portalApi.subscription());
    } catch {
      setSubscription(null);
    }
  };
  useEffect(() => {
    let live = true;
    if (!actor || actor.role !== 'admin' || preview) { setSubscription(null); return; }
    portalApi.subscription().then(value => { if (live) setSubscription(value); }).catch(() => { if (live) setSubscription(null); });
    return () => { live = false; };
  }, [actor?.id, actor?.role, preview, page]);
  useEffect(() => {
    let live = true;
    if (!actor || preview) { setBroadcast(null); return; }
    portalApi.getBroadcast().then(value => { if (live) setBroadcast(value); }).catch(() => { if (live) setBroadcast(null); });
    return () => { live = false; };
  }, [actor?.id, preview, page]);
  const base = `/${staff ? "staff" : "admin"}${preview ? "/preview" : ""}`;
  const portalFeatures = data.daycare?.features || {};
  const adminNav = adminNavigationForFeatures(nav, portalFeatures, preview, data.daycare?.has_shop_orders===true);
  const navigation = staff
    ? [
        {
          group: "Your shift",
          items: [
            ["arrivals", "Arrivals", "check"],
            ["pickups", "Pickups", "shield"],
            ["reports", "Daily reports", "file"],
            ["health", "Health & incidents", "heart"],
            ["communication", "Messages & announcements", "message"],
            ["events", "Calendar", "calendar"],
            ...((preview || portalFeatures.staff_scheduling)
              ? [["staff-scheduling", preview ? "My front-desk shifts · Plus" : "My front-desk shifts", "clock"]]
              : []),
          ],
        },
      ]
    : adminNav;
  // Keep legacy Plus bookmarks valid while presenting one consolidated duties page.
  // Hiding navigation must not hide retained order and payment history.
  const available = ['account-settings', 'email-settings', 'profile', ...navigation.flatMap((g) => g.items).map((i) => i[0]), ...(staff ? [] : ["dashboard", "users", ...Object.keys(plusNavigationFeatures)])];
  const normalizedPage = page === "users"
    ? "caregivers"
    : page === "workspace"
      ? "arrivals"
      : !staff && page === "staff-scheduling"
        ? "front-desk"
        : page;
  const selected = available.includes(normalizedPage)
    ? normalizedPage
    : staff
      ? "arrivals"
      : "dashboard";
  const localizedNavLabels: Record<string, string> = {
    arrivals: dict.portal.navItems.arrivals,
    pickups: dict.portal.navItems.pickups,
    attendance: dict.portal.navItems.attendance,
    biometric: dict.portal.navItems.biometric,
    "front-desk": dict.portal.navItems.frontDesk,
    reports: dict.portal.navItems.reports,
    health: dict.portal.navItems.health,
    children: dict.portal.navItems.children,
    caregivers: dict.portal.navItems.caregivers,
    groups: dict.portal.navItems.groups,
    communication: dict.portal.navItems.communication,
    events: dict.portal.navItems.events,
    finances: dict.portal.navItems.finances,
    "bank-receipts": dict.portal.navItems.bankReceipts,
    "billing-automation": dict.portal.navItems.billingAutomation,
    store: dict.portal.navItems.store,
    orders: !preview && !portalFeatures.shop ? (isAm ? "የትዕዛዝ ታሪክ" : "Order history") : dict.portal.navItems.orders,
    analytics: dict.portal.navItems.analytics,
    business: dict.portal.navItems.business,
    settings: dict.portal.navItems.settings,
    subscription: dict.portal.navItems.subscription,
    audit: dict.portal.navItems.audit,
    "staff-scheduling": dict.portal.navItems.staffScheduling,
    profile: isAm ? "ዝርዝር መገለጫ" : "Profile Details",
  };
  const title = (selected === 'email-settings' || selected === 'account-settings')
    ? dict.portal.navItems.accountSettings
    : localizedNavLabels[selected] || navigation.flatMap((g) => g.items).find((i) => i[0] === selected)?.[1] || dict.portal.nav.overview;
  const deskPage = ["arrivals", "pickups"].includes(selected);
  const effectiveDate = deskPage ? today() : date;
  const usesDate = ["dashboard", "analytics", "groups", "front-desk", "attendance", "reports", "workspace"].includes(selected);
  const usesPageSearch = ["children", "caregivers", "groups", "front-desk", "attendance", "reports", "health", "biometric", "events", "store", "orders", "audit", "workspace"].includes(selected);
  const activeGroup = navigation.find(group => group.items.some(([key]) => key === selected))?.group;
  const expandedGroup = openGroup === undefined ? activeGroup : openGroup;
  const go = (next: string, anchor = "") => {
    setModal(null);
    setFormError("");
    window.history.pushState({}, "", base + "/" + next + (anchor ? "#" + anchor : ""));
    setLocation({ page: next, fragment: anchor });
    setOpenGroup(undefined);
    setQuery("");
    setMenu(false);
    workspace.current?.closest(".web-surface")?.scrollTo({ top: 0 });
  };
  useEffect(() => {
    const change = () => {
      setLocation({
        page: window.location.pathname.split("/").filter(Boolean).at(-1) || "dashboard",
        fragment: window.location.hash?.slice(1) || "",
      });
      setOpenGroup(undefined);
      setQuery("");
      setMenu(false);
    };
    window.addEventListener("popstate", change);
    return () => window.removeEventListener("popstate", change);
  }, []);
  useEffect(() => {
    if (!staff && page === "staff-scheduling") {
      window.history.replaceState({}, "", base + "/front-desk");
      setLocation(current => ({ ...current, page: "front-desk" }));
    }
  }, [base, page, staff]);
  useEffect(() => {
    const brandName = data.daycare?.name || actor?.daycare_name || dict.common.appName;
    document.title = actor ? title + " · " + brandName : (isAm ? "የሰራተኞች መግቢያ · አንቀልባ" : "Staff sign in · Ankelba");
  }, [actor, title, isAm, dict.common.appName, data.daycare?.name]);
  useEffect(() => {
    if (preview) return;
    let active = true;
    (async () => {
      try {
        let user = await portalApi.session();
        if (user && user.role === "parent") {
          user = null;
        }
        if (user && user.role === "super_admin") {
          window.location.assign("/super-admin");
          return;
        }
        if (active && user) {
          void hydrateLocaleIfUnset(user.preferred_language);
          setActor(user);
        }
      } catch (err) {
        if (active) setLoginError(isAm ? "መግቢያዎን ማረጋገጥ አልተቻለም። ኢንተርኔትዎን አረጋግጠው ገጹን ያድሱ።" : "Your session could not be checked. Check your connection and reload to retry.");
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [preview]);
  const refresh = async (background: boolean | unknown = false) => {
    if (preview || !actor) return;
    const request = ++loadingRequest.current;
    if (background !== true) setLoading(true);
    setLoadError("");
    try {
      const snapshot = await portalApi.snapshot(staff ? today() : effectiveDate, staff);
      if (request === loadingRequest.current) setData(snapshot);
    } catch (error: any) {
      if (request !== loadingRequest.current) return;
      if (error.response?.status === 401) {
        if (!preview) {
          setActor(null);
          setLoginError(dict.errors.unauthorized);
        }
      } else setLoadError(apiError(error));
    } finally {
      if (request === loadingRequest.current) setLoading(false);
    }
  };
  useEffect(() => {
    if (actor && ["admin", "caregiver"].includes(actor.role)) {
      if (["/login", "/signin", "/admin/login"].includes(window.location.pathname.replace(/\/$/, ""))) go(staff ? "workspace" : "dashboard");
      void refresh();
    }
    return () => {
      loadingRequest.current++;
    };
  }, [actor?.id, effectiveDate]);
  const selectedPageRef = useRef(selected);
  selectedPageRef.current = selected;

  useEffect(() => {
    if (preview || !actor) return;
    const token = portalTokenStorage.getToken();
    if (!token) return;
    const unsubscribe = subscribeRealtime(
      token,
      (event) => {
        if (event.type === "message.changed") {
          void refresh(true);
          if (
            Number(event.recipientId) === Number(actor.id) &&
            Number(event.senderId) !== Number(actor.id) &&
            selectedPageRef.current !== "communication"
          ) {
            setToast(isAm ? "አዲስ መልእክት ደርሶዎታል።" : "New message received.");
          }
        } else if (
          event.type === "ready" ||
          event.type === "message.read" ||
          event.type === "resource.changed"
        ) {
          void refresh(true);
          if (
            event.type === "resource.changed" &&
            event.resource === "orders" &&
            !staff &&
            selectedPageRef.current !== "orders"
          ) {
            setToast(isAm ? "አዲስ የሱቅ ትዕዛዝ ወይም ክፍያ ደርሷል።" : "Shop order payment or status updated.");
          }
        }
      },
      actor.id,
    );
    return () => unsubscribe();
  }, [actor?.id, preview, effectiveDate, isAm]);
  useEffect(() => {
    if (preview || !actor) return;
    // Keep unread message counts and desk shifts synchronized when returning or idle.
    const syncPortal = () => { if (document.visibilityState === "visible") void refresh(true); };
    const timer = window.setInterval(syncPortal, 30000);
    window.addEventListener("focus", syncPortal);
    document.addEventListener("visibilitychange", syncPortal);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", syncPortal);
      document.removeEventListener("visibilitychange", syncPortal);
    };
  }, [actor?.id, preview, effectiveDate]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  const submitLogin = async (email: string, pass: string) => {
    if (preview) return;
    setLoginBusy(true);
    setLoginError("");
    setLoginNotice("");
    try {
      const user = await portalApi.login(email.trim(), pass);
      if (user.role === "parent") {
        setLoginError(dict.portal.pages.parentAppLoginError);
        return;
      }
      if (user.role === "super_admin") {
        window.location.assign("/super-admin");
        return;
      }
      void hydrateLocaleIfUnset(user.preferred_language);
      setActor(user);
      let resumeRenewal = false;
      try { resumeRenewal = user.role === 'admin' && !!window.sessionStorage.getItem('ankelba_renewal_resume'); } catch {}
      const destination = user.role === 'caregiver' ? 'workspace' : resumeRenewal ? 'subscription' : 'dashboard';
      setLocation({ page: destination, fragment: "" });
      window.history.replaceState(
        {},
        "",
        `/${user.role === "caregiver" ? "staff" : "admin"}/${destination}`,
      );
    } catch (error) {
      setLoginError(apiError(error));
    } finally {
      setLoginBusy(false);
    }
  };
  const login = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    await submitLogin(
      String(values.get("email")),
      String(values.get("password")),
    );
  };
  const signOut = async () => {
    if (preview) {
      window.location.assign("/admin/login");
      return;
    }
    await portalApi.logout().catch(() => {});
    setActor(null);
    setData(emptyDataset());
    setLoading(true);
    window.history.replaceState({}, "", "/admin/login");
  };
  const open = (kind: string, row: Row = { id: 0 }) => {
    setFormError("");
    if (kind === "child-profile" && row?.id) {
      go("profile", `child-${row.id}`);
      return;
    }
    if (kind === "caregiver-profile" && row?.id) {
      go("profile", `caregiver-${row.id}`);
      return;
    }
    if (kind === "parent-profile" && row?.id) {
      go("profile", `parent-${row.id}`);
      return;
    }
    setModal({ kind, row: ["guardian-request-create","announcement","refund-order"].includes(kind) ? {...row,request_key:`${Date.now()}-${Math.random().toString(36).slice(2)}`} : row });
    workspace.current?.closest(".web-surface")?.scrollTo({ top: 0 });
  };
  const close = () => {
    if (!saving) setModal(null);
  };
  const mutate = async (
    path: string,
    body: any,
    apply: (d: Dataset) => Dataset,
    method: "post" | "patch" | "delete" = "post",
  ) => {
    if (preview) {
      setData((old) => {
        const next = apply(old);
        return {
          ...next,
          audit: [
            {
              id: Date.now(),
              actor_id: actor!.id,
              action: path.replace(/^\//, "").replaceAll("/", "_").toUpperCase(),
              target_table: path.split("/")[1],
              target_id: body.id || null,
              created_at: new Date().toISOString(),
            },
            ...next.audit,
          ],
        };
      });
      setToast(dict.portal.pages.savedInPreview);
      return;
    }
    await portalApi.save(path, body, method);
    await refresh(true);
    setToast(dict.portal.pages.savedSuccessfully);
  };
  const upsert = (key: Exclude<keyof Dataset, "daycare">, row: Row) => (d: Dataset) => ({
    ...d,
    [key]:
      row.id && ((d[key] as Row[]) || []).some((r: Row) => r.id === row.id)
        ? ((d[key] as Row[]) || []).map((r: Row) => (r.id === row.id ? { ...r, ...row } : r))
        : [{ ...row, id: row.id || Date.now() }, ...(((d[key] as Row[]) || []))],
  });
  const savePending = useRef(false);
  const save = async (values: Record<string, any>, target?: { kind: string; row: Row }) => {
    const operation = target || modal;
    if (!operation) return;
    if (savePending.current) throw Error(isAm ? "እባክዎ የአሁኑ ስራ እስኪጠናቀቅ ይጠብቁ።" : "Please wait for the current action to finish.");
    savePending.current = true;
    setSaving(true);
    setFormError("");
    const { kind, row } = operation;
    try {
      if (kind === "caregiver" || (kind === "user" && row.role === "caregiver")) {
        if (!values.name?.trim() || !values.email?.trim())
          throw Error(isAm ? "ስም እና ኢሜይል መሞላት አለባቸው።" : "Name and email are required.");
        if (
          data.users.some(
            (u) =>
              u.id !== row.id &&
              u.email.toLowerCase() === values.email.trim().toLowerCase(),
          )
        )
          throw Error(isAm ? "ይህ ኢሜይል ቀድሞ ተመዝግቧል።" : "This email is already registered.");
        if (!preview && !row.id && String(values.password || "").length < 8)
          throw Error(isAm ? "ቢያንስ 8 ፊደል ወይም ቁጥር ያለው ጊዜያዊ የይለፍ ቃል ይጠቀሙ።" : "Use a temporary password of at least 8 characters.");
        const body: any = {
          name: values.name.trim(),
          email: values.email.trim().toLowerCase(),
          phone: values.phone?.trim() || null,
          photo_url: values.photo_url || null,
          title: values.title?.trim() || null,
          qualifications: values.qualifications?.trim() || null,
          emergency_contact: values.emergency_contact?.trim() || null,
        };
        if (!row.id) {
          body.role = "caregiver";
          body.password = values.password;
        }
        await mutate(
          "/users" + (row.id ? "/" + row.id : ""),
          body,
          upsert("users", {
            id: row.id,
            name: body.name,
            email: body.email,
            phone: body.phone,
            photo_url: body.photo_url,
            title: body.title,
            qualifications: body.qualifications,
            emergency_contact: body.emergency_contact,
            role: "caregiver",
            status: row.status || "active",
          }),
          row.id ? "patch" : "post",
        );
      } else if (kind === "user") {
        const body: any = {
          name: values.name?.trim(), email: values.email?.trim().toLowerCase(),
          phone: values.phone?.trim() || null, photo_url: values.photo_url || null,
        };
        if (!row.id) Object.assign(body, { role: 'parent', password: values.password });
        await mutate('/users' + (row.id ? '/' + row.id : ''), body,
          upsert('users', { ...row, ...body, role: 'parent', status: row.status || 'active', password: undefined }), row.id ? 'patch' : 'post');
      } else if (kind === "family") {
        const existingParentId = num(values.parent_user_id);
        const existingParent = existingParentId
          ? data.users.find((u) => Number(u.id) === existingParentId && u.role === "parent")
          : null;
        if (!existingParentId && (!values.parent_name?.trim() || !values.parent_email?.trim()))
          throw Error(isAm ? "የወላጅ ሙሉ ስም እና ኢሜይል ያስፈልጋል።" : "Parent full name and email are required.");
        if (!values.child_full_name?.trim() || !values.child_dob)
          throw Error(isAm ? "የልጁ ስም እና የተወለደበት ቀን ያስፈልጋል።" : "Child name and birth date are required.");
        if (values.child_dob > today())
          throw Error(dict.portal.pages.dobInFutureError);
        if (!existingParentId && !preview && String(values.parent_password || "").length < 8)
          throw Error(isAm ? "ቢያንስ 8 ፊደል ወይም ቁጥር ያለው የወላጅ መተግበሪያ የይለፍ ቃል ያዘጋጁ።" : "Set a parent app password of at least 8 characters.");

        let assignedGroupId = num(values.child_group_id);
        if (values.new_group_name?.trim()) {
          if (preview) {
            const newGId = Date.now();
            setData((d) => ({
              ...d,
              groups: [{ id: newGId, name: values.new_group_name.trim(), description: "Classroom group" }, ...d.groups],
            }));
            assignedGroupId = newGId;
          }
        }

        const parentPayload = existingParentId
          ? {
              id: existingParentId,
              relationship: values.parent_relationship || "Mother",
            }
          : {
              name: values.parent_name.trim(),
              email: values.parent_email.trim().toLowerCase(),
              phone: values.parent_phone?.trim() || null,
              photo_url: values.parent_photo_url || null,
              password: values.parent_password || "Password123!",
              relationship: values.parent_relationship || "Mother",
            };

        const payload = {
          registration_details: {
            preferred_name: values.preferred_name || '', address: values.address || '', marital_status: values.marital_status || '',
            second_parent: existingParentId ? { name: '', relationship: '', phone: '', email: '', photo_url: null } : {name: values.second_parent_name || '', relationship: values.second_parent_relationship || '', phone: values.second_parent_phone || '', email: values.second_parent_email || '', photo_url: values.second_parent_photo_url || null},
            pickup_contacts: [1, 2].filter(i => values[`pickup_${i}_name`] && values[`pickup_${i}_phone`]).map(i => ({name: values[`pickup_${i}_name`], phone: values[`pickup_${i}_phone`]})),
            registration_date: values.registration_date || null, start_date: values.start_date || null, office_note: values.office_note || '',
          },
          parent: parentPayload,
          child: {
            full_name: values.child_full_name.trim(),
            dob: values.child_dob,
            gender: values.child_gender || null,
            group_id: assignedGroupId,
            ...(!preview && values.new_group_name?.trim() ? {new_group_name: values.new_group_name.trim()} : {}),
            caregiver_id: num(values.child_caregiver_id),
            enrollment_status: "active",
            monthly_care_fee: values.monthly_care_fee ? parseFloat(values.monthly_care_fee) : 3500.00,
            photo_url: values.child_photo_url || null,
            birth_certificate_url: values.child_birth_certificate_url || null,
            agreement_signed: !!values.agreement_signed,
            terms_accepted: !!values.terms_accepted,
          },
          emergency_contacts: values.sec_contact_name?.trim() ? [
            {
              name: values.sec_contact_name.trim(),
              relationship: values.sec_contact_relationship?.trim() || "Emergency Contact",
              phone: values.sec_contact_phone?.trim() || "",
            }
          ] : [],
          care_instructions: [
            ...(values.allergy_note?.trim() ? [{ category: "allergy", instruction_text: values.allergy_note.trim() }] : []),
            ...(values.care_note?.trim() ? [{ category: "general", instruction_text: values.care_note.trim() }] : []),
          ],
        };

        if (preview) {
          const parentId = existingParentId || Date.now();
          const childId = Date.now() + 1;
          const pName = existingParent?.name || parentPayload.name || "";
          const pEmail = existingParent?.email || parentPayload.email || "";
          const pPhone = existingParent?.phone || parentPayload.phone || null;
          const parentAlreadyEnrolled = Boolean(
            existingParentId && data.guardians.some((g) => Number(g.user_id) === parentId && g.enrolled),
          );
          const newChild = {
            id: childId,
            full_name: payload.child.full_name,
            dob: payload.child.dob,
            gender: payload.child.gender,
            group_id: payload.child.group_id,
            caregiver_id: payload.child.caregiver_id,
            enrollment_status: "active",
            photo_url: payload.child.photo_url,
            birth_certificate_url: payload.child.birth_certificate_url,
            agreement_signed: payload.child.agreement_signed,
            terms_accepted: payload.child.terms_accepted,
            monthly_care_fee: payload.child.monthly_care_fee,
            registration_details: payload.registration_details,
            parent_name: pName,
            parent_email: pEmail,
            parent_phone: pPhone,
            parent_relationship: payload.parent.relationship,
            emergency_contacts: [
              ...(pPhone ? [{ id: Date.now() + 2, child_id: childId, name: pName, relationship: payload.parent.relationship, phone: pPhone }] : []),
              ...payload.emergency_contacts.map((c, i) => ({ id: Date.now() + 3 + i, child_id: childId, ...c })),
            ],
            care_instructions: payload.care_instructions.map((ci, i) => ({ id: Date.now() + 10 + i, child_id: childId, ...ci })),
          };
          const newGuardian = {
            id: Date.now() + 20,
            child_id: childId,
            user_id: parentId,
            relationship: payload.parent.relationship,
            pickup_authorized: true,
            enrolled: parentAlreadyEnrolled,
          };
          setData((d) => ({
            ...d,
            users: existingParentId ? d.users : [{
              id: parentId,
              name: pName,
              email: pEmail,
              phone: pPhone,
              photo_url: parentPayload.photo_url,
              role: "parent",
              status: "active",
            }, ...d.users],
            children: [newChild, ...d.children],
            guardians: [newGuardian, ...d.guardians],
          }));
          setToast(dict.portal.pages.enrolledFamilyPreview);
          setModal(null);
          return;
        }

        const enrolled = await portalApi.enrollFamily(payload);
        const alreadyHasFingerprint = Boolean(
          enrolled.guardian_link?.biometric_enrolled ||
          data.guardians.some((g) => Number(g.user_id) === Number(enrolled.parent.id) && g.enrolled),
        );
        if (alreadyHasFingerprint || values.skip_fingerprint) {
          await refresh();
          setModal(null);
          setToast(alreadyHasFingerprint
            ? (isAm
                ? `${enrolled.child.full_name} ተመዝግቦ ከ${enrolled.parent.name} ጋር ተገናኝቷል (የቀድሞው የጣት አሻራ በራስ-ሰር ይጋራል)።`
                : `${enrolled.child.full_name} registered and linked to ${enrolled.parent.name} (existing fingerprint applies automatically).`)
            : (isAm
                ? `${enrolled.child.full_name} ተመዝግቧል። ${enrolled.parent.name} የጣት አሻራ እስኪመዘገብ ድረስ በእጅ መታወቂያ ፍተሻ ልጅ መውሰድ ይችላሉ።`
                : `${enrolled.child.full_name} registered. Manual ID pickup works until ${enrolled.parent.name} enrolls a fingerprint.`));
          return;
        }
        // Continue with the saved IDs, so a scanner retry never re-registers the family.
        setModal({ kind: 'enroll-biometric', row: {
          id: enrolled.guardian_link.id,
          guardian_link_id: enrolled.guardian_link.id,
          child_id: enrolled.child.id,
          user_id: enrolled.parent.id,
          guardian_name: enrolled.parent.name,
          child_name: enrolled.child.full_name,
          registration: true,
        } });
        await refresh();
        setToast(isAm ? `ቤተሰቡ ተመዝግቧል። በመቀጠል የ${enrolled.parent.name}ን አሻራ ይመዝግቡ።` : `Family saved. Register ${enrolled.parent.name}’s fingerprint next.`);
        return;
      } else if (kind === "assign-caregiver") {
        const childIds = values.child_ids as number[];
        if (preview) {
          setData((d) => ({
            ...d,
            children: d.children.map((c) =>
              childIds.includes(c.id)
                ? { ...c, caregiver_id: row.id }
                : c.caregiver_id === row.id
                ? { ...c, caregiver_id: null }
                : c
            ),
          }));
          setToast(isAm ? `${childIds.length} ልጆች ለ${row.name} ተመድበዋል (ሙከራ)።` : `Assigned ${childIds.length} students to ${row.name} (preview).`);
          setModal(null);
          return;
        }
        await portalClient.post("/children/assign-caregiver", {
          caregiver_id: row.id,
          child_ids: childIds,
          group_id: values.group_id || null,
          group_version: data.groups.find(g=>g.id===Number(values.group_id))?.version,
          child_versions: data.children.filter(c=>c.enrollment_status==='active' && (childIds.includes(c.id) || c.caregiver_id===row.id)).map(c=>({id:c.id,version:c.version})),
        });
        await refresh();
        setToast(isAm ? `ለ${row.name} የተመደቡ ልጆች በተሳካ ሁኔታ ተቀምጠዋል።` : `Updated student assignments for ${row.name} successfully.`);
        setModal(null);
        return;
      } else if (kind === "assign-child-caregiver") {
        if (preview) {
          setData((d) => ({
            ...d,
            children: d.children.map((c) =>
              c.id === row.id ? { ...c, caregiver_id: values.caregiver_id, group_id: values.group_id } : c
            ),
          }));
          setToast(isAm ? `የ${row.full_name} ምደባ ታድሷል (ሙከራ)።` : `Updated assignment for ${row.full_name} (preview).`);
          setModal(null);
          return;
        }
        await portalClient.patch(`/children/${row.id}`, {
          version: row.version,
          caregiver_id: values.caregiver_id,
          group_id: values.group_id,
        });
        await refresh();
        setToast(isAm ? `የ${row.full_name} ምደባ ታድሷል።` : `Updated assignment for ${row.full_name}.`);
        setModal(null);
        return;
      } else if (kind === "assign-group-caregiver") {
        if (preview) {
          setData((d) => ({
            ...d,
            groups: d.groups.map((g) => (g.id === row.id ? { ...g, lead_caregiver_id: values.lead_caregiver_id } : g)),
            children: values.assign_children && values.lead_caregiver_id
              ? d.children.map((c) => (c.group_id === row.id ? { ...c, caregiver_id: values.lead_caregiver_id } : c))
              : d.children,
          }));
          setToast(isAm ? `ለ${row.name} ክፍል አስተማሪ ተመድቧል (ሙከራ)።` : `Assigned caregiver to group ${row.name} (preview).`);
          setModal(null);
          return;
        }
        await portalClient.patch(`/groups/${row.id}`, {
          version: row.version,
          child_versions: data.children.filter(c=>c.group_id===row.id && c.enrollment_status==='active').map(c=>({id:c.id,version:c.version})),
          lead_caregiver_id: values.lead_caregiver_id,
          assign_children: values.assign_children,
        });
        await refresh();
        setToast(isAm ? `ለ${row.name} ክፍል አስተማሪ ተመድቧል።` : `Assigned caregiver to group ${row.name}.`);
        setModal(null);
        return;
      } else if (kind === "user-status") {
        const status = row.status === "active" ? "inactive" : "active";
        await mutate(
          "/users/" + row.id + "/status",
          { status },
          upsert("users", { ...row, status }),
          "patch",
        );
      } else if (kind === "child") {
        if (values.dob > today())
          throw Error(dict.portal.pages.dobInFutureError);
        const parentUserId = !row.id ? num(values.parent_user_id) : null;
        const body: Record<string, any> = {
          ...(row.id ? {version:row.version} : {}),
          full_name: values.full_name.trim(),
          dob: values.dob,
          gender: values.gender,
          group_id: num(values.group_id),
          caregiver_id: num(values.caregiver_id),
          enrollment_status: values.enrollment_status,
          agreement_signed: !!values.agreement_signed,
          terms_accepted: !!values.terms_accepted,
          ...(values.photo_url ? { photo_url: values.photo_url } : {}),
          ...(values.birth_certificate_url ? { birth_certificate_url: values.birth_certificate_url } : {}),
          ...(parentUserId ? {
            parent_user_id: parentUserId,
            parent_relationship: values.parent_relationship || "Parent",
            parent_pickup_authorized: values.parent_pickup_authorized !== false,
          } : {}),
        };
        await mutate(
          "/children" + (row.id ? "/" + row.id : ""),
          body,
          upsert("children", { id: row.id, ...body }),
          row.id ? "patch" : "post",
        );
        if (preview && parentUserId) {
          const boundParent = data.users.find((u) => Number(u.id) === parentUserId);
          const alreadyEnrolled = data.guardians.some((g) => Number(g.user_id) === parentUserId && g.enrolled);
          setData((d) => {
            const createdChild = d.children[0];
            if (!createdChild) return d;
            return {
              ...d,
              children: d.children.map((c, idx) => idx === 0 && boundParent ? {
                ...c,
                parent_name: boundParent.name,
                parent_email: boundParent.email,
                parent_phone: boundParent.phone,
                parent_relationship: body.parent_relationship,
              } : c),
              guardians: [{
                id: Date.now() + 1,
                child_id: createdChild.id,
                user_id: parentUserId,
                relationship: body.parent_relationship,
                pickup_authorized: body.parent_pickup_authorized,
                enrolled: alreadyEnrolled,
              }, ...d.guardians],
            };
          });
        }
      } else if (kind === "contact" || kind === "instruction") {
        const contact=kind==="contact";
        const child=data.children.find(c=>c.id===row.child_id)!;
        const body=contact ? {child_version:child.version,name:values.name.trim(),relationship:values.relationship.trim(),phone:values.phone.trim()} : {child_version:child.version,category:values.category,instruction_text:values.instruction_text.trim()};
        if(contact&&!/^[+0-9() -]{7,30}$/.test(values.phone.trim()))throw Error(isAm ? "ትክክለኛ የመገናኛ ስልክ ቁጥር ያስገቡ።" : "Enter a valid contact phone number.");
        const list=contact?"emergency_contacts":"care_instructions";
        const rows=child[list]||[];
        const saved={id:row.id||Date.now(),...body};
        const updated=row.id?rows.map((r:Row)=>r.id===row.id?saved:r):[...rows,saved];
        await mutate("/children/"+(row.id?(contact?"contacts/":"instructions/")+row.id:row.child_id+(contact?"/contacts":"/instructions")),body,upsert("children",{...child,[list]:updated}),row.id?"patch":"post");
      } else if (kind === "guardian-request-review") {
        await mutate(`/children/${row.child_id}/pickup-guardians/${row.id}`, {
          decision: values.decision, version: row.version, review_note: values.review_note?.trim(),
        }, upsert("guardianRequests", {...row,status:values.decision}), "patch");
      } else if (kind === "guardian-request-create") {
        await mutate(`/children/${values.child_id}/pickup-guardians`, {
          name:values.name?.trim(),relationship:values.relationship?.trim(),phone:values.phone?.trim(),email:values.email?.trim(),
          request_key:`admin-guardian-${row.request_key}`,
        }, upsert("guardianRequests",{id:0,...values,status:"pending"}));
      } else if (kind === "guardian") {
        if (
          data.guardians.some(
            (g) => g.child_id === row.id && g.user_id === num(values.user_id),
          )
        )
          throw Error(isAm ? "ይህ ወላጅ/ተቀባይ ቀድሞ ከዚህ ልጅ ጋር ተገናኝቷል።" : "This guardian is already linked to this child.");
        const body = {
          user_id: num(values.user_id),
          relationship: values.relationship,
          pickup_authorized: !!values.pickup_authorized,
        };
        await mutate(
          "/children/" + row.id + "/guardians",
          body,
          upsert("guardians", { id: 0, child_id: row.id, ...body }),
        );
      } else if (kind === "group") {
        if (!values.lead_caregiver_id)
          throw Error(isAm ? "ክፍሉን ከመፍጠርዎ በፊት ንቁ ዋና አስተማሪ ይምረጡ።" : "Choose an active lead caregiver before creating the classroom.");
        const body: any = {
          ...(row.id ? {version:row.version} : {}),
          child_versions: data.children.filter(c=>c.group_id===row.id && c.enrollment_status==='active').map(c=>({id:c.id,version:c.version})),
          name: values.name.trim(),
          description: values.description || "",
          lead_caregiver_id: num(values.lead_caregiver_id),
          assign_children: !!values.assign_children,
        };
        await mutate(
          "/groups" + (row.id ? "/" + row.id : ""),
          body,
          upsert("groups", { id: row.id, ...body }),
          row.id ? "patch" : "post",
        );
        if (body.assign_children && body.lead_caregiver_id) {
          setData((prev) => ({
            ...prev,
            children: prev.children.map((c) =>
              c.group_id === row.id ? { ...c, caregiver_id: body.lead_caregiver_id } : c,
            ),
          }));
        }
      } else if (kind === "duty") {
        const body = {
          staff_id: Number(values.staff_id),
          group_id: num(values.group_id),
          starts_at: values.date + "T" + values.start + ":00+03:00",
          ends_at: values.date + "T" + values.end + ":00+03:00",
          can_attendance: !!values.can_attendance,
          can_pickup: !!values.can_pickup,
        };
        const error = dutyError(
          data.users.find((u) => u.id === body.staff_id),
          body.starts_at,
          body.ends_at,
          data.duties,
        );
        if (error) throw Error(error);
        if (!body.can_attendance && !body.can_pickup)
          throw Error(isAm ? "ቢያንስ አንድ ኃላፊነት ይምረጡ።" : "Choose at least one responsibility.");
        await mutate(
          "/portal/assignments",
          body,
          upsert("duties", { id: 0, ...body, status: "active" }),
        );
      } else if (kind === "revoke-duty") {
        await mutate(
          "/portal/assignments/" + row.id + "/revoke",
          {},
          upsert("duties", { ...row, status: "revoked" }),
          "patch",
        );
      } else if (kind === "checkin" || kind === "absent") {
        if (attendanceStatus(data, row.id, today()))
          throw Error(
            isAm ? "የልጁ መገኘት ሁኔታ ቀድሞ ተለውጧል። ገጹን አድሰው ይመልከቱ።" : "Attendance has already changed. Refresh and review this child.",
          );
        if (
          !allowedAttendance(data.duties, actor!, row)
        )
          throw Error(
            isAm ? "መገኘት ለመመዝገብ ለዚህ ልጅ መመደብ ወይም ንቁ የበር ፈረቃ ሊኖርዎት ይገባል።" : "Attendance requires assignment to this child or an active attendance shift.",
          );
        const body = {
          child_id: row.id,
          event_type: kind,
          notes: values.notes || "",
        };
        await mutate(
          "/portal/attendance",
          body,
          upsert("attendance", {
            id: 0,
            ...body,
            event_time: new Date().toISOString(),
            recorded_by: actor!.id,
          }),
        );
      } else if (kind === "pickup") {
        const isBiometric = values.method === "biometric";
        if (!isBiometric) {
          if (
            !values.identity_confirmed ||
            !values.reason ||
            values.reason.trim().length < 12
          )
            throw Error(
              isAm ? "ማንነቱ መረጋገጡን ምልክት ያድርጉ እና እንዴት እንዳረጋገጡ (ቢያንስ 12 ፊደል) ይግለጹ።" : "Confirm the identity check and describe how identity was verified (at least 12 characters).",
            );
        }
        const [adultType, adultId] = String(values.guardian_key || "").split(":");
        const userId = adultType === "user" ? Number(adultId) : null;
        const pickupId = adultType === "pickup" ? Number(adultId) : null;
        if (!(pickupId ? (data.guardianRequests || []).some(g=>g.id===pickupId && g.child_id===row.id && g.status==='approved') :
          data.guardians.some(
            (g) =>
              g.child_id === row.id &&
              g.user_id === userId &&
              g.pickup_authorized,
          )))
          throw Error(isAm ? "የተፈቀደለት ተቀባይ ይምረጡ።" : "Choose an approved pickup guardian.");
        if (attendanceStatus(data, row.id, today())?.event_type !== "checkin")
          throw Error(isAm ? "ይህ ልጅ ቀድሞ ወጥቷል ወይም ገና አልገባም።" : "This child is no longer checked in.");
        if (
          !allowedPickup(data.duties, actor!, row)
        )
          throw Error(
            isAm ? "የአሁኑ ፈረቃዎ ይህን ልጅ የመሸኘት ፈቃድ አይሰጥም።" : "Your current shift does not permit pickup for this child.",
          );
        const body = {
          child_id: row.id,
          ...(pickupId ? { pickup_guardian_id: pickupId } : { guardian_user_id: userId }),
          method: isBiometric ? "biometric" : "manual",
          identity_confirmed: values.identity_confirmed === true,
          ...(isBiometric ? {slot_id: values.slot_id, photo_confirmed: values.photo_confirmed, photo_revision: values.photo_revision} : {id_confirmed: values.id_confirmed, reason: values.reason.trim()}),
        };
        await mutate("/portal/checkout", body, (d) => ({
          ...d,
          attendance: [
            {
              id: Date.now(),
              child_id: row.id,
              event_type: "checkout",
              event_time: new Date().toISOString(),
              recorded_by: actor!.id,
            },
            ...d.attendance,
          ],
          verifications: [
            {
              id: Date.now(),
              ...body,
              result: isBiometric ? "success" : "manual_fallback",
              verified_by: actor!.id,
              verified_at: new Date().toISOString(),
            },
            ...d.verifications,
          ],
        }));
      } else if (kind === "event") {
        const body = {
          ...(row.id ? { version: row.version } : {}),
          title: values.title.trim(),
          event_date: values.event_date,
          event_time: values.event_time || null,
          event_type: values.event_type,
          description: values.description || "",
        };
        await mutate(
          "/events" + (row.id ? "/" + row.id : ""),
          body,
          upsert("events", {
            ...row,
            ...body,
            cancelled: row.cancelled || false,
          }),
          row.id ? "patch" : "post",
        );
      } else if (kind === "cancel-event") {
        await mutate("/events/"+row.id,{version:row.version},upsert("events",{...row,cancelled:true}),"delete");
      } else if (kind === "announcement") {
        const body = {
          title: values.title.trim(),
          body: values.body,
          announcement_type: values.announcement_type || "general",
          request_key: row.request_key,
          audience: values.target_group_id ? "group" : "all",
          target_group_id: num(values.target_group_id),
        };
        await mutate(
          "/announcements",
          body,
          upsert("announcements", {
            id: 0,
            ...body,
            created_at: new Date().toISOString(),
          }),
        );
      } else if (kind === "message") {
        const body = {
          recipient_id: Number(values.recipient_id),
          subject: values.subject || "",
          body: values.body,
        };
        await mutate(
          "/messages",
          body,
          upsert("messages", {
            id: 0,
            ...body,
            sender_id: actor!.id,
            created_at: new Date().toISOString(),
          }),
        );
      } else if (kind === "product") {
        const body = {
          ...(row.id ? { version: row.version } : {}),
          name: values.name.trim(),
          price: Number(values.price),
          stock_qty: Number(values.stock_qty),
          available: !!values.available,
          description: values.description || "",
          image_url: values.image_url ? values.image_url.trim() : null,
        };
        if (
          !Number.isInteger(body.stock_qty) ||
          body.stock_qty < 0 ||
          !Number.isFinite(body.price) ||
          body.price < 0
        )
          throw Error(isAm ? "ትክክለኛ ዋጋ እና ሙሉ ቁጥር ያለው የክምችት ብዛት ያስገቡ።" : "Enter a valid price and whole-number stock quantity.");
        await mutate(
          "/store/products" + (row.id ? "/" + row.id : ""),
          body,
          upsert("products", { id: row.id, ...body }),
          row.id ? "patch" : "post",
        );
      } else if (kind === "refund-order") {
        const returnedAt=String(values.refunded_at||'');
        if(!returnedAt||values.refund_confirmed!==true)throw Error(isAm ? 'ጥሬ ገንዘቡ ቀድሞ መመለሱን ያረጋግጡና የተመለሰበትን ሰዓት ያስገቡ።' : 'Confirm that the cash was already returned and enter its return time.');
        const body={version:row.version,amount:Number(values.amount),original_payment_reference:String(values.original_payment_reference||'').trim(),refund_reference:String(values.refund_reference||'').trim(),refunded_at:new Date(returnedAt+(returnedAt.length===16?':00':'')+'+03:00').toISOString(),stock_disposition:values.stock_disposition,reason:String(values.reason||'').trim(),refund_confirmed:true,request_key:row.request_key};
        if(preview)throw Error(isAm ? 'የተመላሽ ማስረጃ ለመመዝገብ በእውነተኛው የአስተዳዳሪ አካውንት መግባት እና የጥሬ ገንዘብ ደረሰኝ ያስፈልጋል።' : 'Refund evidence requires a signed-in administrator and an actual cash receipt.');
        await portalClient.post(`/store/orders/${row.id}/refund`,body);
        await refresh();setToast(isAm ? 'የተመለሰው ጥሬ ገንዘብ ተመዝግቧል። በአንቀልባ በኩል ገንዘብ አልተላለፈም።' : 'Cash return recorded. No money was transferred by Ankelba.');
      } else if (kind === "order") {
        const body: any = { version: row.version, order_status: values.order_status };
        if (values.payment_status) body.payment_status = values.payment_status;
        if(values.payment_status==='paid'&&row.payment_status!=='paid')Object.assign(body,{amount_received:Number(values.amount_received),payment_confirmed:values.payment_confirmed===true,payment_reason:values.payment_reason});
        await mutate(
          "/store/orders/" + row.id + "/status",
          body,
          upsert("orders", { ...row, ...body }),
          "patch",
        );
      } else if (kind === "create-daily-report") {
        await mutate(
          "/reports/daily",
          values,
          upsert("reports", {
            id: Date.now(),
            ...values,
            caregiver_id: actor?.id,
            submitted_at: new Date().toISOString(),
          }),
          "post",
        );
      } else if (kind === "edit-settings") {
        const body = {
          version: row.version,
          name: values.name?.trim(),
          license_number: values.license_number?.trim(),
          contact_email: values.contact_email?.trim(),
          contact_phone: values.contact_phone?.trim(),
          address: values.address?.trim(),
          ...(values.logo_url !== undefined ? { logo_url: values.logo_url ? String(values.logo_url).trim() : null } : {}),
        };
        const updated = await portalApi.updateDaycareSettings(body);
        setData((old) => ({ ...old, daycare: updated }));
        setActor((prev) => prev ? { ...prev, daycare_name: updated.name, daycare_logo_url: updated.logo_url ?? null } : prev);
        setToast(isAm ? "የዴይኬር ቅንብሮች በተሳካ ሁኔታ ታድሰዋል።" : "Daycare settings updated successfully.");

      }
      if (kind !== "pickup") setModal(null);
    } catch (error: any) {
      setFormError(
        error.response ? apiError(error) : error.message || (isAm ? "ማስቀመጥ አልተቻለም።" : "Unable to save."),
      );
      throw error;
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  };
  const visibleData = useMemo(() => {
    if (!staff || !preview) return data;
    const hasActiveDuties = data.duties.some(
      (d) => d.staff_id === actor!.id && d.status === "active",
    );
    const children = data.children.filter(
      (c) =>
        c.caregiver_id === actor!.id ||
        data.duties.some(
          (d) =>
            d.staff_id === actor!.id &&
            d.status === "active" &&
            (!d.group_id || d.group_id === c.group_id),
        ) ||
        !hasActiveDuties,
    );
    const ids = new Set(children.map((c) => c.id));
    return {
      ...data,
      children,
      guardians: data.guardians.filter((g) => ids.has(g.child_id)),
      attendance: data.attendance.filter((a) => ids.has(a.child_id)),
      duties: data.duties.filter((d) => d.staff_id === actor!.id),
    };
  }, [data, actor, staff, preview]);
  const unreadMessagesCount = useMemo(() => {
    const targetId = Number(actor?.id || 0);
    if (!targetId) return 0;
    if (typeof visibleData.unread_messages_count === "number") {
      return Math.max(0, visibleData.unread_messages_count);
    }
    return Array.isArray(visibleData.messages)
      ? visibleData.messages.filter((m) => Number(m.recipient_id) === targetId && !m.read_at).length
      : 0;
  }, [actor?.id, visibleData.unread_messages_count, visibleData.messages]);
  const unreadBadgeText = unreadMessagesCount > 99 ? "99+" : String(unreadMessagesCount);
  const shopAttentionCount = useMemo(() => {
    if (staff) return 0;
    if (typeof visibleData.shop_attention_count === "number") {
      return Math.max(0, visibleData.shop_attention_count);
    }
    return Array.isArray(visibleData.orders)
      ? visibleData.orders.filter((o) => ["placed", "confirmed", "ready_for_pickup"].includes(String(o.order_status || ""))).length
      : 0;
  }, [staff, visibleData.shop_attention_count, visibleData.orders]);
  const shopBadgeText = shopAttentionCount > 99 ? "99+" : String(shopAttentionCount);
  const bankReceiptsReviewCount = useMemo(() => {
    if (staff) return 0;
    return Math.max(0, Number(visibleData.bank_receipts_review_count || 0));
  }, [staff, visibleData.bank_receipts_review_count]);
  const bankReceiptsBadgeText = bankReceiptsReviewCount > 99 ? "99+" : String(bankReceiptsReviewCount);
  const ctx: PageContext = {
    data: visibleData,
    date,
    query,
    staff,
    actor: actor || { id: 0 },
    preview,
    go,
    open,
    onMessagesSync: (nextMessages) => {
      const targetId = Number(actor?.id || 0);
      const nextUnread = targetId
        ? nextMessages.filter((m) => Number(m.recipient_id) === targetId && !m.read_at).length
        : 0;
      setData((prev) => ({
        ...prev,
        messages: nextMessages,
        unread_messages_count: nextUnread,
      }));
    },
    advanceOrderStatus: async (row, targetStatus) => {
      if (savePending.current) return;
      savePending.current = true;
      setSaving(true);
      try {
        if (preview) {
          setData((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => (o.id === row.id ? { ...o, order_status: targetStatus } : o)),
          }));
        } else {
          let currentVersion = Number(row.version || 1);
          if (row.order_status === "confirmed" && targetStatus === "collected") {
            const readyRes = await portalClient.patch("/store/orders/" + row.id + "/status", {
              version: currentVersion,
              order_status: "ready_for_pickup",
            });
            currentVersion = Number(readyRes.data?.version || currentVersion + 1);
          }
          await portalClient.patch("/store/orders/" + row.id + "/status", {
            version: currentVersion,
            order_status: targetStatus,
          });
          await refresh(true);
        }
        setToast(
          targetStatus === "collected"
            ? (isAm ? "ትዕዛዙ ተረክቧል / ተሰጥቷል።" : "Order marked as picked up / delivered.")
            : targetStatus === "ready_for_pickup"
              ? (isAm ? "ትዕዛዙ ለመውሰድ ዝግጁ ሆኗል።" : "Order marked ready for pickup.")
              : (isAm ? "ትዕዛዙ ተረጋግጧል።" : "Order confirmed."),
        );
      } catch (err) {
        setToast(apiError(err));
      } finally {
        savePending.current = false;
        setSaving(false);
      }
    },
  };
  const download = () => { const m=metrics(visibleData,date); downloadRecords([{id:1,date,enrolled:m.total,present:m.present,collected:m.collected,absent:m.absent,not_marked:m.pending,reports_submitted:m.submitted,reports_missing:m.missing}], 'ankelba-summary-'+date+(preview?'-preview':'')); };
  if (checking)
    return (
      <div
        className="ankelba-portal p-login-card"
        style={{ minHeight: "100vh" }}
      >
        <p>{dict.portal.topbar.openingWorkspace}</p>
      </div>
    );
  if (!actor || !["admin", "caregiver"].includes(actor.role))
    return (
      <div className="ankelba-portal p-login">
        <div className="p-login-story">
          <Brand />
          <h1>{dict.portal.brandSubtitle}</h1>
          <p>{dict.landing.heroSubtitle}</p>
        </div>
        <div className="p-login-card">
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <h1 style={{ margin: 0 }}>{dict.landing.navPortal}</h1>
              <LanguageSwitcher variant="web-pill" />
            </div>
            <form onSubmit={login}>
              <label>
                {dict.auth.emailLabel}
                <input
                  name="email"
                  type="email"
                  defaultValue={defaultEmail}
                  autoComplete="username"
                  placeholder={dict.auth.emailPlaceholder}
                  required
                />
              </label>
              <label>
                {dict.auth.passwordLabel}
                <PasswordInput
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={dict.auth.passwordPlaceholder}
                  required
                />
              </label>
              {loginNotice && (
                <div role="status" className="p-notice" style={{ background: "#eef7f2", color: "#215c3f", border: "1px solid #b7dfc8", borderRadius: 10, padding: "10px 12px", fontSize: 13.5, fontWeight: 600 }}>
                  {loginNotice}
                </div>
              )}
              {loginError && (
                <div role="alert" className="p-error">
                  {loginError}
                </div>
              )}
              <Button type="submit" disabled={loginBusy}>
                {loginBusy ? dict.auth.signingIn : dict.auth.signIn}
                <Icon name="arrow" size={16} />
              </Button>
            </form>
            <footer>
              <a href="/reset-password">{dict.auth.forgotPassword}</a>
              <a href="/">{dict.common.appName}</a>
              <a href="/app">{dict.landing.navDownload}</a>
              <a href="/application-status">{dict.landing.navStatus}</a>

            </footer>
          </div>
        </div>
      </div>
    );
  const plusPageFeature = plusNavigationFeatures;
  const plusFeatureMeta: Record<string, { name: string; detail: string }> = {
    business_analytics: {
      name: isAm ? 'የስራ ሪፖርቶች እና CSV/PDF ማውረጃ' : 'Business reports & CSV/PDF exports',
      detail: isAm ? 'የተለያዩ ወቅቶችን የመገኘት፣ የክፍያ እና የክፍል አጠቃቀም ንጽጽሮችን ይከታተሉ።' : 'Track multi-period attendance comparisons, care-fee collections, capacity utilization and occupancy trends.',
    },
    billing_automation: {
      name: isAm ? 'ራስ-ሰር ወርሃዊ ክፍያ' : 'Scheduled billing automation',
      detail: isAm ? 'ወርሃዊ ደረሰኞችን በራሱ ያዘጋጁ እና የክፍያ ቀን ሲደርስ ለወላጆች ማሳሰቢያ ይላኩ።' : 'Automatically generate monthly care-fee invoices and notify parents with upcoming and overdue reminders.',
    },
    staff_scheduling: {
      name: isAm ? 'የበር ፈረቃ መርሐግብር' : 'Front-desk shift scheduling',
      detail: isAm ? 'ተደጋጋሚ የመግቢያና መውጫ ፈረቃዎችን፣ የሰራተኛ ፈቃድ እና ምትክ ምደባን ያስተዳድሩ።' : 'Manage recurring attendance and pickup shift templates, staff availability, leave reviews and substitute assignments.',
    },
    shop: {
      name: isAm ? 'የዴይኬር ሱቅ እና ክምችት' : 'Daycare shop & stock control',
      detail: isAm ? 'ለልጆች አስፈላጊ እቃዎችን ያቅርቡ፣ ክምችትን ይከታተሉ እና የወላጆችን ትዕዛዝ ይቀበሉ።' : 'Publish essential supplies, track stock movements, receive family orders and record cash returns.',
    },
  };
  const knownWorkspacePages = [
    ...nav.flatMap((group) => group.items.map((item) => item[0])),
    ...navigation.flatMap((group) => group.items.map((item) => item[0])),
    ...Object.keys(plusNavigationFeatures),
    'dashboard',
    'workspace',
    'users',
    'email-settings',
    'account-settings',
    'profile',
  ];
  const routeFailure = workspaceRouteFailure(window.location.pathname, String(actor.role), knownWorkspacePages, available);
  const plusFeature=plusPageFeature[selected];
  const displayState = subscriptionDisplayState(visibleData.daycare);
  const isTrial = displayState === 'trial' || displayState === 'expired_trial';
  const isExpiredPlus = visibleData.daycare?.package_code === 'premium' && displayState === 'expired';
  const lockedMeta = plusFeature ? plusFeatureMeta[plusFeature] : null;
  const pageComponent = plusFeature&&(preview||!visibleData.daycare?.features?.[plusFeature]) ? (
    <Card title={isExpiredPlus ? (isAm ? 'የPlus አባልነት ጊዜው አብቅቷል' : 'Plus subscription expired') : (lockedMeta?.name || (isAm ? 'በAnkelba Plus የሚካተት' : 'Included with Ankelba Plus'))}>
      {preview ? (
        <p>{isAm ? `ይህን አገልግሎት (${lockedMeta?.name || 'Plus'}) ለመጠቀም እውነተኛውን የPlus ዴይኬር ይክፈቱ።` : `Open a live Plus daycare to manage ${lockedMeta?.name?.toLowerCase() || 'these tools'}.`}</p>
      ) : isExpiredPlus ? (
        <p>{isAm ? 'የPlus አባልነት ጊዜዎ አብቅቷል። የPlus አገልግሎቶች እድሳት እስኪጠናቀቅ ቢቆዩም፣ የልጆች መግቢያ/መውጫ፣ ወሳጅ ማረጋገጫ፣ የጤና ማስታወቂያ እና ነባር ደረሰኞች አሁንም ይሰራሉ።' : 'Your Plus subscription period has ended. Essential child attendance, authorized pickup, health alerts, and existing invoice/order settlements stay available while Plus tools wait for renewal.'}</p>
      ) : isTrial ? (
        <p>{isAm ? 'ይህ አገልግሎት አሁን ባለዎት የነጻ ሙከራ ውስጥ አልተካተተም። ያሉትን እቅዶች ለማየት የአባልነት ገጽዎን ይመልከቱ።' : 'This tool is not included in your current access. Review your subscription details for the available plans.'}</p>
      ) : visibleData.daycare?.package_code === 'premium' ? (
        <p>{isAm ? 'ይህ አገልግሎት አሁን ለዴይኬርዎ አይገኝም። የአባልነት ዝርዝርዎን ይመልከቱ ወይም የድጋፍ ቡድኑን ያነጋግሩ።' : 'This tool is not currently available to your center. Review your subscription details or contact platform support.'}</p>
      ) : (
        <>
          <p>{lockedMeta?.detail || (isAm ? 'አሁን ያለዎት እቅድ ይህን መሳሪያ አያካትትም።' : 'Your current plan does not include this tool.')}</p>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            {isAm
              ? <>ዴይኬርዎ በ<strong>{visibleData.daycare?.package_name || 'Standard'}</strong> እቅድ (እስከ {visibleData.daycare?.max_children ?? 50} ንቁ ልጆች) ላይ ነው። እስከ 150 ልጆች እንዲሁም ሱቅ፣ የስራ ሪፖርቶች፣ ራስ-ሰር ክፍያ እና የፈረቃ መርሐግብር ለማግኘት ወደ <strong>Ankelba Plus</strong> ያሳድጉ።</>
              : <>Your center is on the <strong>{visibleData.daycare?.package_name || 'Standard'}</strong> plan (up to {visibleData.daycare?.max_children ?? 50} active children). Upgrade to <strong>Ankelba Plus</strong> for up to 150 active children alongside Daycare Shop, Business Reports, Billing Automation and Shift Scheduling.</>}
          </p>
        </>
      )}
      {!staff&&!preview&&<Button onClick={()=>go('subscription')}>{isExpiredPlus ? (isAm ? 'አባልነት አድስ' : 'Renew subscription') : (isAm ? 'አባልነት እና እቅዶችን እይ' : 'Review subscription & plans')}</Button>}
    </Card>
  ) : (selected === 'email-settings' || selected === 'account-settings') ? (
    preview ? (
      <Card title={dict.portal.navItems.accountSettings}>
        <p>{isAm ? 'የአካውንት ቅንብሮችን ለማስተካከል በአካውንትዎ ይግቡ።' : 'Sign in to manage your account, language, and password.'}</p>
      </Card>
    ) : (
      <AccountSecurity
        actor={actor}
        includeEmailSettings
        onChangePassword={portalApi.changePassword}
        onPasswordChanged={(msg) => {
          setActor(null);
          setData(emptyDataset());
          setLoginNotice(msg);
        }}
      />
    )
  ) : selected==='business' ? <PlusAnalytics/> : selected==='billing-automation' ? <PlusBillingAutomation/> : selected==='staff-scheduling' ? <PlusStaffScheduling/> :
    staff && ["reports","health","communication","events"].includes(selected) ? <CaregiverPage ctx={ctx} page={selected}/> : selected === "dashboard" ? (
      <>
        <DashboardAttention data={visibleData} date={date} preview={preview} go={go} />
        {!preview && <SetupChecklist data={visibleData} />}
        <Overview {...ctx} />
      </>
    ) : selected === "analytics" ? (
      <Analytics {...ctx} />
    ) : selected === "finances" ? (
      <DaycareFinances ctx={ctx} />
    ) : selected === "orders" && !preview && !portalFeatures.shop ? (
      <OrderHistory daycareId={data.daycare?.id} refreshKey={data} query={query} />
    ) : selected === "bank-receipts" ? (
      preview ? <Card title={dict.portal.navItems.bankReceipts}><p>{isAm ? 'የዴይኬርዎን የባንክ ደረሰኞች ለማየት በአካውንትዎ ይግቡ።' : 'Sign in to review your daycare’s bank receipts.'}</p></Card> :
        <DaycarePaymentManagement
          key={fragment}
          initialStatus={fragment}
          shopEnabled={preview || portalFeatures.shop === true}
          hasShopOrders={visibleData.daycare?.has_shop_orders === true}
        />
    ) : selected === "subscription" ? (
      <DaycareSubscription onUpdated={() => { void refresh(true); void refreshSubscription(); }} />
    ) : ["caregivers", "users"].includes(selected) ? (
      <Caregivers {...ctx} />
    ) : selected === "children" ? (
      <Children key={fragment} {...ctx} initialGroup={/^classroom-(\d+)$/.exec(fragment)?.[1]} />
    ) : selected === "groups" ? (
      <Groups {...ctx} />
    ) : selected === "front-desk" ? (
      <FrontDeskWorkspace
        ctx={ctx}
        plus={shouldEmbedStaffScheduling(visibleData.daycare, preview)}
        onDataChanged={() => { void refresh(true); }}
      />
    ) : ["arrivals", "pickups"].includes(selected) ? (
      <DeskPage key={selected} {...ctx} mode={selected as "arrivals" | "pickups"} onAction={(kind, row, values) => save(values, { kind, row })} />
    ) : ["attendance", "workspace"].includes(selected) ? (
      <Attendance {...ctx} />
    ) : selected === "reports" ? (
      <Reports {...ctx} />
    ) : selected === "profile" ? (
      <ProfileDetailPage ctx={ctx} fragment={fragment} calcAgeDetailed={calcAgeDetailed} />
    ) : (
      <Monitoring {...ctx} page={selected} />
    );
  return (
    <div className="ankelba-portal">
      {menu && <button type="button" className="p-nav-scrim" aria-label={isAm ? "ማውጫውን ዝጋ" : "Close navigation"} onClick={() => setMenu(false)} />}
      <aside
        className={"p-sidebar " + (menu ? "open" : "")}
        aria-label={isAm ? "የስራ ቦታ ማውጫ" : "Workspace navigation"}
        onKeyDown={event => { if (event.key === "Escape") setMenu(false); }}
      >
        <button type="button" className="p-icon-button p-sidebar-close" aria-label={isAm ? "የስራ ቦታ ማውጫውን ዝጋ" : "Close workspace navigation"} onClick={() => setMenu(false)}>
          <Icon name="close" />
        </button>
        <Brand
          daycareName={visibleData.daycare?.name || actor?.daycare_name}
          daycareLogo={visibleData.daycare?.logo_url ?? actor?.daycare_logo_url}
          planName={preview ? (isAm ? 'ሙከራ' : 'Preview') : (visibleData.daycare?.package_name || (visibleData.daycare?.subscription_plan === 'premium' ? 'Plus' : visibleData.daycare?.subscription_plan === 'standard' ? dict.portal.pages.standardPlan : undefined))}
        />
        {!staff && (
          <a href={base + "/dashboard"} className={"p-nav-link p-nav-overview " + (selected === "dashboard" ? "active" : "")}
            aria-current={selected === "dashboard" ? "page" : undefined}
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              go("dashboard");
            }}>
            <Icon name="home" size={18} /> {dict.portal.nav.overview}
          </a>
        )}
        {(() => {
          const groupLabels: Record<string, string> = {
            "Daily operations": dict.portal.navGroups.dailyOps,
            "People & classrooms": dict.portal.navGroups.peopleRooms,
            "Communications": dict.portal.navGroups.communications,
            "Finance": dict.portal.navGroups.finance,
            "Shop": dict.portal.navGroups.shop,
            "Analytics & reports": dict.portal.navGroups.analytics,
            "Settings": dict.portal.navGroups.settings,
            "Your shift": dict.portal.navGroups.yourShift,
          };
          const itemLabels: Record<string, string> = {
            arrivals: dict.portal.navItems.arrivals,
            pickups: dict.portal.navItems.pickups,
            attendance: dict.portal.navItems.attendance,
            biometric: dict.portal.navItems.biometric,
            "front-desk": dict.portal.navItems.frontDesk,
            reports: dict.portal.navItems.reports,
            health: dict.portal.navItems.health,
            children: dict.portal.navItems.children,
            caregivers: dict.portal.navItems.caregivers,
            groups: dict.portal.navItems.groups,
            communication: dict.portal.navItems.communication,
            events: dict.portal.navItems.events,
            finances: dict.portal.navItems.finances,
            "bank-receipts": dict.portal.navItems.bankReceipts,
            "billing-automation": dict.portal.navItems.billingAutomation,
            store: dict.portal.navItems.store,
            orders: !preview && !portalFeatures.shop ? (isAm ? "የትዕዛዝ ታሪክ" : "Order history") : dict.portal.navItems.orders,
            analytics: dict.portal.navItems.analytics,
            business: dict.portal.navItems.business,
            settings: dict.portal.navItems.settings,
            subscription: dict.portal.navItems.subscription,
            audit: dict.portal.navItems.audit,
            "staff-scheduling": dict.portal.navItems.staffScheduling,
          };
          return navigation.map((group, index) => {
            const expanded = staff || expandedGroup === group.group;
            const groupId = "workspace-nav-" + index;
            const groupLabel = groupLabels[group.group] || group.group;
            return (
            <div className="p-nav-section" key={group.group}>
              {staff ? <div className="p-nav-group">{groupLabel}</div> :
                <button type="button" className="p-nav-section-toggle" aria-expanded={expanded}
                  aria-controls={groupId} onClick={() => setOpenGroup(expanded ? null : group.group)}>
                  <span className="p-nav-section-label">
                    <span>{groupLabel}</span>
                    {group.group === "Communications" && unreadMessagesCount > 0 && (
                      <span className="p-nav-badge">{unreadBadgeText}</span>
                    )}
                    {group.group === "Shop" && shopAttentionCount > 0 && (
                      <span className="p-nav-badge">{shopBadgeText}</span>
                    )}
                    {group.group === "Finance" && bankReceiptsReviewCount > 0 && (
                      <span className="p-nav-badge">{bankReceiptsBadgeText}</span>
                    )}
                  </span>
                  <span className="p-nav-chevron" aria-hidden="true" />
                </button>}
              <nav id={groupId} aria-label={groupLabel} hidden={!expanded}>
                {group.items.map(([key, name, icon]) => (
                  <a
                    href={base + "/" + key}
                    key={key}
                    className={"p-nav-link " + (selected === key ? "active" : "")}
                    aria-current={selected === key ? "page" : undefined}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      go(key);
                    }}
                  >
                    <Icon name={icon} size={18} />
                    <span className="p-nav-link-text">{itemLabels[key] || name}</span>
                    {key === "communication" && unreadMessagesCount > 0 && (
                      <span
                        className="p-nav-badge"
                        aria-label={isAm ? `${unreadMessagesCount} ያልተነበቡ መልእክቶች` : `${unreadMessagesCount} unread messages`}
                      >
                        {unreadBadgeText}
                      </span>
                    )}
                    {key === "orders" && shopAttentionCount > 0 && (
                      <span
                        className="p-nav-badge"
                        aria-label={isAm ? `${shopAttentionCount} ክትትል የሚፈልጉ ትዕዛዞች` : `${shopAttentionCount} active shop orders`}
                      >
                        {shopBadgeText}
                      </span>
                    )}
                    {key === "bank-receipts" && bankReceiptsReviewCount > 0 && (
                      <span
                        className="p-nav-badge"
                        aria-label={isAm ? `${bankReceiptsReviewCount} ግምገማ የሚፈልጉ ደረሰኞች` : `${bankReceiptsReviewCount} receipts needing review`}
                      >
                        {bankReceiptsBadgeText}
                      </span>
                    )}
                    {key === "subscription" && subscription?.subscription_alert && (
                      <span
                        className="p-nav-badge"
                        aria-label={
                          subscription.subscription_alert.state === "overdue"
                            ? (isAm ? "የአባልነት ጊዜው አብቅቷል" : "Subscription past due")
                            : (isAm ? `አባልነቱ በ${subscription.subscription_alert.days_remaining} ቀን ውስጥ ያበቃል` : `Subscription ends in ${subscription.subscription_alert.days_remaining} day(s)`)
                        }
                      >
                        {subscription.subscription_alert.state === "overdue" ? "!" : `${subscription.subscription_alert.days_remaining}d`}
                      </span>
                    )}
                  </a>
                ))}
              </nav>
            </div>
            );
          });
        })()}
        <div className="p-sidebar-foot">
          {!preview && (
            <a
              className={"p-nav-link " + ((selected === "account-settings" || selected === "email-settings") ? "active" : "")}
              href={base + '/account-settings'}
              aria-current={(selected === "account-settings" || selected === "email-settings") ? "page" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                go('account-settings');
              }}
            >
              <Icon name="lock" size={17} /> {dict.portal.navItems.accountSettings}
            </a>
          )}
          <button
            className="p-nav-link"
            style={{ border: 0, width: "100%", background: "transparent", color: "#991b1b" }}
            onClick={signOut}
          >
            <Icon name="logout" size={17} />
            {preview ? dict.portal.topbar.leavePreview : dict.portal.topbar.signOut}
          </button>
        </div>
      </aside>
      <main className="p-workspace" ref={workspace}>
        <header className="p-topbar">
          <button
            className="p-icon-button p-menu-toggle"
            aria-label={isAm ? "ማውጫ ክፈት/ዝጋ" : "Toggle navigation"}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Icon name={menu ? "close" : "menu"} />
          </button>
          <div className="p-breadcrumb">
            {visibleData.daycare?.name || actor?.daycare_name || dict.common.appName} <span>/</span>{" "}
            <strong>{staff ? dict.portal.topbar.staffWorkspace : dict.portal.topbar.administration}</strong>
          </div>
          <div className="p-top-actions">
            <LanguageSwitcher variant="web-pill" />
            {!deskPage && <BiometricStatusBadge />}
            {usesPageSearch && <label className="p-search">
              <Icon name="search" size={17} />
              <input
                aria-label={dict.portal.topbar.searchPlaceholder}
                placeholder={dict.portal.topbar.searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>}
            <button
              type="button"
              className={"p-icon-button p-topbar-msg-btn" + (unreadMessagesCount > 0 ? " has-unread" : "")}
              aria-label={unreadMessagesCount > 0
                ? (isAm ? `መልእክቶች (${unreadMessagesCount} ያልተነበቡ)` : `Messages (${unreadMessagesCount} unread)`)
                : dict.portal.navItems.communication}
              title={dict.portal.navItems.communication}
              onClick={() => go("communication")}
            >
              <Icon name="message" size={17} />
              {unreadMessagesCount > 0 && <span className="p-nav-badge">{unreadBadgeText}</span>}
            </button>
            <button
              className="p-icon-button"
              aria-label={dict.portal.topbar.refreshData}
              onClick={() =>
                preview ? setToast("Preview is up to date.") : refresh()
              }
            >
              <Icon name="refresh" size={17} />
            </button>
            <div className="p-admin-person">
              <Person
                name={actor.name}
                sub={staff ? dict.portal.topbar.caregiverRole : dict.portal.topbar.adminRole}
              />
            </div>
          </div>
        </header>
        <div className="p-content" key={selected}>
          {preview && (
            <div className="p-preview">
              <span>
                <strong>{isAm ? "የሙከራ እይታ" : "Sample preview"}</strong> · {isAm ? "ለውጦች የሚቆዩት በዚህ ሙከራ ውስጥ ብቻ ነው፤ ሲወጡ ይመለሳሉ።" : "Changes stay in this preview and reset when you leave."}
              </span>
              <a
                href={
                  staff
                    ? "/staff/workspace"
                    : "/admin/dashboard"
                }
              >
                {staff ? dict.portal.topbar.staffWorkspace : (isAm ? "ወደ ዋናው ገጽ" : "Production route")} ↗
              </a>
            </div>
          )}
          {staff && data.announcements && data.announcements.length > 0 && (
            <div
              style={{
                background: "#FFFBEB",
                border: "1.5px solid #FCD34D",
                borderRadius: 14,
                padding: "14px 18px",
                marginBottom: 20,
                boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
                display: "flex",
                alignItems: "center",
                gap: 14,
              }}
            >
              <span style={{ fontSize: 24 }}>📢</span>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
                  <strong style={{ fontSize: 14, textTransform: "uppercase", letterSpacing: 0.6, color: "#92400E" }}>
                    {isAm ? "የዴይኬር ማስታወቂያ እና መመሪያ" : "Daycare Bulletin & Directive"}
                  </strong>
                  <span style={{ background: "#BD4264", color: "#fff", fontSize: 14, fontWeight: 700, padding: "1px 6px", borderRadius: 8 }}>
                    {isAm ? "አዲስ" : "NEW"}
                  </span>
                </div>
                <strong style={{ display: "block", fontSize: 14, color: "#1E293B", marginBottom: 2 }}>
                  {data.announcements[0].title}
                </strong>
                <span style={{ fontSize: 14, color: "#475569" }}>{data.announcements[0].body}</span>
              </div>
              <button
                onClick={() => go("communication")}
                style={{
                  padding: "6px 14px",
                  fontSize: 14,
                  fontWeight: 700,
                  color: "#92400E",
                  background: "#FEF3C7",
                  border: "1px solid #F59E0B",
                  borderRadius: 8,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {isAm ? "ሁሉንም ማስታወቂያዎች እይ →" : "All Announcements →"}
              </button>
            </div>
          )}
          <div className="p-page-head">
            <div>
              <h1>{title}</h1>
            </div>
            <div className="p-head-actions">
              {usesDate && <input
                aria-label={isAm ? "የተመረጠ ቀን" : "Selected date"}
                type="date"
                value={date}
                disabled={staff}
                onInput={(e) => { if(e.currentTarget.value) setDate(e.currentTarget.value); }}
                onChange={(e) => {
                  if (e.target.value) setDate(e.target.value);
                }}
              />}
              {selected === "dashboard" && (
                <Button variant="secondary" icon="download" onClick={download}>
                  {isAm ? "ማጠቃለያ አውርድ" : "Export summary"}
                </Button>
              )}
              {selected === "dashboard" && (
                <Button icon="plus" onClick={() => open("family")}>
                  {dict.portal.pages.enrollFamilyBtn}
                </Button>
              )}
            </div>
          </div>
          {broadcast?.active && broadcast.message && broadcastDismissed !== broadcast.message && (
            <div
              role="status"
              style={{
                background: broadcast.level === "alert" ? "#fef2f2" : broadcast.level === "warning" ? "#fffbeb" : "#eff6ff",
                border: `1.5px solid ${broadcast.level === "alert" ? "#f87171" : broadcast.level === "warning" ? "#f59e0b" : "#93c5fd"}`,
                borderRadius: 12,
                padding: "12px 16px",
                marginBottom: 16,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                color: broadcast.level === "alert" ? "#991b1b" : broadcast.level === "warning" ? "#92400e" : "#1e3a8a",
              }}
            >
              <div>
                <strong style={{ display: "block", fontSize: 13 }}>{isAm ? "የመድረክ ማስታወቂያ" : "Platform Announcement"}</strong>
                <span style={{ fontSize: 14 }}>{broadcast.message}</span>
              </div>
              <Button variant="ghost small" onClick={() => setBroadcastDismissed(broadcast.message || "")}>
                {dict.common.close}
              </Button>
            </div>
          )}
          {!staff && selected !== 'subscription' && subscription && <SubscriptionNotice value={subscription} onOpen={() => go('subscription')} />}
          {loadError ? (
            <Card>
              <div role="alert" className="p-error">
                {loadError}
              </div>
              <Button onClick={refresh}>{dict.common.retry}</Button>
            </Card>
          ) : loading ? (
            <Card>
              <p role="status">{isAm ? "የዴይኬር መረጃዎችን በመጫን ላይ…" : "Loading your daycare records…"}</p>
            </Card>
          ) : modal ? (
            <PortalFormPage
              modal={modal}
              ctx={ctx}
              busy={saving}
              error={formError}
              save={save}
              close={() => {
                if (modal.kind === 'enroll-biometric') void refresh(true);
                close();
              }}
            />
          ) : (
            <PageTransition page={routeFailure||selected}>{routeFailure?<SurfaceRecovery kind={routeFailure} embedded workspaceHref={staff?'/staff/workspace':'/admin/dashboard'}/>:pageComponent}</PageTransition>
          )}
          <p className="p-kpi-note">
            <span style={{ float: "right" }}>{isAm ? "ሰዓታት በአዲስ አበባ (Africa/Addis_Ababa) ናቸው" : "Times in Africa/Addis_Ababa"}</span>
          </p>
        </div>
      </main>
      {toast && (
        <div role="status" className="p-toast">
          {toast}
        </div>
      )}
    </div>
  );
}
