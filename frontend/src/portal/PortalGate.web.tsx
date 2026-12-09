import React, { Suspense, ReactNode, useEffect, useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { isPortalPreviewPath } from "./previewPolicy";
import LandingPage from "../landing/LandingPage.web";
import PricingJourney from "../landing/PricingJourney.web";
import ApplicationStatus from "../landing/ApplicationStatus.web";
import ContactAdminPage from "../landing/ContactAdminPage.web";
import SuperAdmin from "../super-admin/SuperAdmin.web";
import DaycareAdmin from "../admin/DaycareAdmin.web";
import CaregiverTerminal from "../caregiver/CaregiverTerminal.web";
import { WebMotionProvider } from "./WebMotion.web";
import { SurfaceBoundary } from "./SurfaceBoundary.web";
import SurfaceRecovery, {RecoveryKind} from './SurfaceRecovery.web';
import "./surface.css";
import EmailAccess from './EmailAccess.web';
import DownloadPage from "../landing/DownloadPage.web";
import ClearSlotsPage from "./ClearSlotsPage.web";
import { initFrontendBackendWakeup } from "../utils/backendWakeup";

function GateContent({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(window.location.pathname);
  const currentUrl = useRef(window.location.pathname + (window.location.search || '') + (window.location.hash || ''));

  useEffect(() => {
    const change = () => {
      const nextUrl = window.location.pathname + (window.location.search || '') + (window.location.hash || '');
      if (nextUrl !== currentUrl.current && !window.dispatchEvent(new Event('ankelba:before-route-change', { cancelable: true }))) {
        window.history.pushState({}, '', currentUrl.current);
        return;
      }
      currentUrl.current = nextUrl;
      setPath(window.location.pathname);
    };
    window.addEventListener("popstate", change);
    // A child can navigate during its mount effect before this listener exists.
    // Synchronize once after subscribing so a recovery link opens the right portal.
    change();
    return () => window.removeEventListener("popstate", change);
  }, []);

  const normalizedPath=path.length>1?path.replace(/\/+$/,''):path;
  if (normalizedPath === '/clearslots') {
    return (
      <div className="web-surface">
        <ClearSlotsPage />
      </div>
    );
  }
  if (normalizedPath === '/reset-password' || normalizedPath === '/verify-email') return <EmailAccess key={normalizedPath} purpose={normalizedPath === '/reset-password' ? 'reset' : 'verify'} />;
  if (normalizedPath === '/application-status') return <ApplicationStatus />;
  if (normalizedPath === '/contact') return <ContactAdminPage />;
  if (/^\/pricing\/?$/.test(path) || new URLSearchParams(window.location.search).has('subscription_resume')) return <PricingJourney />;
  const recoveryRoutes:Record<string,RecoveryKind>={'/404':'not-found','/not-found':'not-found','/403':'forbidden','/forbidden':'forbidden','/session-expired':'session-expired','/subscription-ended':'subscription-ended','/payment-unavailable':'payment-unavailable'};
  if(recoveryRoutes[normalizedPath])return <SurfaceRecovery kind={recoveryRoutes[normalizedPath]}/>;
  if (/^\/(platform|super-admin)(\/|$)/.test(path)) {
    if(!/^\/(platform|super-admin)(\/(login|signin))?$/.test(normalizedPath))return <SurfaceRecovery kind="not-found"/>;
    return (
      <div className="web-surface">
        <SuperAdmin />
      </div>
    );
  }

  if (/^\/(caregiver|front-desk)(\/|$)/.test(path)) {
    if(!/^\/(caregiver|front-desk)(\/(login|workspace))?$/.test(normalizedPath))return <SurfaceRecovery kind="not-found"/>;
    return (
      <div className="web-surface">
        <CaregiverTerminal />
      </div>
    );
  }

  if (/^\/(admin|staff|login|signin)(\/|$)/.test(path)) {
    if (isPortalPreviewPath(path) && !__DEV__) {
      return <GateForbiddenPreview />;
    }
    return (
      <div className="web-surface">
        <DaycareAdmin />
      </div>
    );
  }

  if (/^\/(download|app|parent)(\/|$)/.test(path)) {
    return <DownloadPage />;
  }

  if(path==='/')return <LandingPage />;
  return <SurfaceRecovery kind="not-found"/>;
}
function GateForbiddenPreview() {
  const { dict } = useLanguage();
  return <SurfaceRecovery kind="forbidden" message={dict.recovery.previewDevOnly} workspaceHref="/admin/login"/>;
}
let webFontsRegistered = false;

function registerWebFonts() {
  if (webFontsRegistered || typeof window === "undefined" || typeof FontFace === "undefined" || !document?.fonts) return;
  webFontsRegistered = true;
  // Register Menbere and Quicksand through Metro asset imports so CSS font-family rules
  // load from bundled .ttf files instead of broken relative CSS urls in @fontsource.
  const faces: Array<[string, string, unknown]> = [
    ["Menbere", "400", require("../../assets/fonts/Menbere-Regular.ttf")],
    ["Menbere", "500", require("../../assets/fonts/Menbere-Medium.ttf")],
    ["Menbere", "600", require("../../assets/fonts/Menbere-SemiBold.ttf")],
    ["Menbere", "700", require("../../assets/fonts/Menbere-Bold.ttf")],
    ["Quicksand", "400", require("@expo-google-fonts/quicksand/400Regular/Quicksand_400Regular.ttf")],
    ["Quicksand", "500", require("@expo-google-fonts/quicksand/500Medium/Quicksand_500Medium.ttf")],
    ["Quicksand", "600", require("@expo-google-fonts/quicksand/600SemiBold/Quicksand_600SemiBold.ttf")],
    ["Quicksand", "700", require("@expo-google-fonts/quicksand/700Bold/Quicksand_700Bold.ttf")],
  ];
  for (const [family, weight, asset] of faces) {
    const src = typeof asset === "string" ? asset : (asset as { uri?: string })?.uri;
    if (!src) continue;
    const face = new FontFace(family, `url(${JSON.stringify(src)})`, {
      weight,
      style: "normal",
      display: "swap",
    });
    document.fonts.add(face);
    void face.load().catch(() => {});
  }
}

export default function PortalGate({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  useEffect(() => {
    registerWebFonts();
    const teardownWakeup = initFrontendBackendWakeup();

    const synchronizeAccount = (event: StorageEvent) => {
      const pathname = window.location.pathname;
      const isOperator = /^\/(platform|super-admin)(\/|$)/.test(pathname);
      const isStaff = /^\/(admin|staff|caregiver|front-desk|clearslots)(\/|$)/.test(pathname);
      const isParentApp = /^\/(app|parent)(\/|$)/.test(pathname);

      let targetKey: string | null = null;
      if (isOperator) targetKey = "ankelba_operator_token";
      else if (isStaff) targetKey = "ankelba_portal_token";
      else if (isParentApp) targetKey = "ankelba_auth_token";

      if (
        targetKey &&
        event.key === targetKey &&
        event.oldValue !== event.newValue &&
        !isPortalPreviewPath(pathname)
      ) {
        window.location.reload();
      }
    };
    window.addEventListener("storage", synchronizeAccount);
    return () => {
      teardownWakeup();
      window.removeEventListener("storage", synchronizeAccount);
    };
  }, []);
  return (
    <WebMotionProvider key={isPortalPreviewPath(typeof window !== "undefined" ? window.location.pathname : "") ? "preview" : "live"}>
      <SurfaceBoundary>
        <Suspense
          fallback={
            <main className="web-surface" style={{ padding: 32 }} role="status">
              {t("common.openingWorkspace")}
            </main>
          }
        >
          <GateContent>{children}</GateContent>
        </Suspense>
      </SurfaceBoundary>
    </WebMotionProvider>
  );
}
