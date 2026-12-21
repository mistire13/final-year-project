import React, { useState } from "react";
import { Linking, Platform } from "react-native";
import { Page, Card, Text, MenuRow } from "../../components/design/System";
import { SquaresFour } from "phosphor-react-native/src/icons/SquaresFour";
import { useAuth } from "../../context/AuthContext";
import { usePackageFeatures } from "../../context/PackageFeaturesContext";
import { useLanguage } from "../../context/LanguageContext";
import { getWebPortalUrl } from "../../utils/host";

export function WorkspaceScreen({ navigation }: any) {
  const { user } = useAuth();
  const { features } = usePackageFeatures();
  const { dict, locale } = useLanguage();
  const [error, setError] = useState("");
  const admin = user?.role === "admin";
  if (!admin && user?.role !== "caregiver") {
    return <Page title={dict.tabs.Workspace}><Text>{dict.errors.forbidden}</Text></Page>;
  }
  const links = admin
    ? [[dict.portal.nav.overview, "dashboard"], [dict.portal.nav.children, "children"],
       [dict.portal.nav.staff, "caregivers"], [dict.child.classroom, "groups"],
       [dict.desk.frontDeskTitle, "front-desk"], [dict.portal.nav.attendance, "attendance"],
       [dict.portal.nav.reports, "reports"], [dict.portal.nav.health, "health"],
       [dict.portal.nav.pickups, "biometric"], [dict.portal.nav.messages, "communication"],
       [dict.portal.nav.events, "events"], ...(features.shop ? [[dict.portal.nav.store, "store"]] : []),
       [dict.portal.nav.finances, "orders"], [dict.superAdmin.auditTab, "audit"],
       [dict.portal.nav.settings, "settings"]]
    : [[dict.desk.frontDeskTitle, "workspace"]];
  return (
    <Page title={admin ? dict.portal.brandSubtitle : dict.desk.caregiverTitle}>
      {admin && <Text style={{ marginBottom: 16 }}>{dict.landing.navPortal}</Text>}
      {!admin && (
        <Text style={{ marginBottom: 16 }} color="#5A6679">
          {locale === "am"
            ? "የእርስዎን የመግቢያ እና መውጫ ፈረቃ መርሐግብር እና የአሁኑን ምደባ ሁኔታ ይመልከቱ።"
            : "View your front-desk duty schedule and current assignment status."}
        </Text>
      )}
      {!!error && <Text color="#B42318" style={{ marginBottom: 12 }}>{error}</Text>}
      <Card style={{ paddingVertical: 0 }}>
        {links.map(([title, path], index) => (
          <MenuRow key={path} title={title} icon={SquaresFour} last={index === links.length - 1}
            onPress={async () => {
              setError("");
              if (!admin && path === "workspace") {
                navigation.navigate("StaffFrontDesk");
                return;
              }
              const target = `/${admin ? "admin" : "staff"}/${path}`;
              if (Platform.OS === "web") {
                window.location.assign(target);
                return;
              }
              try { await Linking.openURL(getWebPortalUrl(target)); }
              catch { setError(locale === "am" ? "ፖርታሉን መክፈት አልተቻለም፤ እባክዎ ደግመው ይሞክሩ።" : "Could not open the portal. Please try again."); }
            }} />
        ))}
      </Card>
    </Page>
  );
}
