import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, View, Pressable } from "react-native";
import {
  Page,
  Card,
  Text,
  Button,
  Field,
  Notice,
  MenuRow,
} from "../../components/design/System";
import { apiClient } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useRemoteResource } from "../../hooks/useRemoteResource";
import { useRealtime } from "../../hooks/useRealtime";
import { useLanguage } from "../../context/LanguageContext";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { translateApiError, translateStatus } from "../../i18n";
import {
  NativeDailyReportScreen,
  NativeReportHistory,
} from "./NativeDailyReport";
import { ClipboardText } from "phosphor-react-native/src/icons/ClipboardText";
import { Heart } from "phosphor-react-native/src/icons/Heart";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { SignOut } from "phosphor-react-native/src/icons/SignOut";
import { SpeakerHigh } from "phosphor-react-native/src/icons/SpeakerHigh";
import { X } from "phosphor-react-native/src/icons/X";
function useAssigned() {
  const resource = useRemoteResource<any[]>("staff-assigned", async () => {
      const { data } = await apiClient.get("/children", {
        params: { limit: 100 },
      });
      return data.data || [];
  }, []);
  return { kids:resource.data, error:resource.error, loading:resource.loading, refreshing:resource.refreshing, load:resource.refresh };
}
export function StaffHomeScreen({ navigation }: any) {
  const { user } = useAuth();
  const { dict } = useLanguage();
  const { kids, error, loading, load } = useAssigned();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [dismissed, setDismissed] = useState<number[]>([]);
  const dismissedRef = useRef<number[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const lastAnnFetchAt = useRef(0);
  const loadAnnouncements = useCallback(async (force = true) => {
    const now = Date.now();
    if (!force && now - lastAnnFetchAt.current < 1500) return;
    lastAnnFetchAt.current = now;
    try {
      const [annRes, prefsRes] = await Promise.all([
        apiClient.get("/communication/announcements"),
        apiClient.get("/notifications/preferences").catch(() => ({ data: {} })),
      ]);
      const list = annRes.data?.data || [];
      const savedReadIds: number[] = Array.isArray(prefsRes?.data?.read_announcement_ids)
        ? prefsRes.data.read_announcement_ids.map(Number)
        : [];
      const combinedDismissed = Array.from(new Set([...dismissedRef.current, ...savedReadIds]));
      dismissedRef.current = combinedDismissed;
      setAnnouncements(list);
      setDismissed(combinedDismissed);
    } catch {}
  }, []);

  useEffect(() => {
    void loadAnnouncements(true);
    const unsubscribe = navigation.addListener?.("focus", () => { void loadAnnouncements(false); });
    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [navigation, loadAnnouncements]);
  useRealtime(event => {
    if ((event.type === 'ready' && event.reconnected) || (event.type === 'resource.changed' && event.resource === 'announcements')) void loadAnnouncements(true);
  });

  const activeAnn = announcements.find((a) => !dismissed.includes(a.id));

  return (
    <Page
      title={`${dict.staffMobile.hello}, ${user?.name?.split(" ")[0] || ""}`}
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); void Promise.all([load(), loadAnnouncements()]).finally(() => setRefreshing(false)); }}
    >
      {activeAnn && (
        <Card
          tint="#FFFBEA"
          style={{
            borderColor: "#F6E4AC",
            borderWidth: 1.5,
            marginBottom: 16,
            padding: 16,
            borderRadius: 20,
            shadowColor: "#9C6B10",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.1,
            shadowRadius: 10,
          }}
          onPress={() =>
            navigation.navigate("MainTabs", {
              screen: "Messages",
              params: { tab: "Announcements" },
            })
          }
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 6,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <SpeakerHigh size={18} color="#9C6B10" weight="fill" />
              <Text
                size={11}
                color="#855B09"
                weight="bold"
                style={{ letterSpacing: 0.8, marginLeft: 6 }}
              >
                {dict.messages.announcementsTab.toUpperCase()}
              </Text>
              <View
                style={{
                  backgroundColor: "#BD4264",
                  paddingHorizontal: 6,
                  paddingVertical: 1.5,
                  borderRadius: 10,
                  marginLeft: 8,
                }}
              >
                <Text size={9} color="#fff" weight="bold">
                  {dict.common.status.pending ? (dict.tabs.Staff === "ሰራተኞች" ? "አዲስ" : "NEW") : "NEW"}
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss announcement"
              hitSlop={12}
              onPress={(e: any) => {
                e?.stopPropagation?.();
                const nextDismissed = Array.from(new Set([...dismissedRef.current, activeAnn.id]));
                dismissedRef.current = nextDismissed;
                setDismissed(nextDismissed);
                apiClient
                  .patch("/notifications/preferences", {
                    read_announcement_id: activeAnn.id,
                  })
                  .catch(() => {});
              }}
              style={{ padding: 4 }}
            >
              <X size={16} color="#855B09" />
            </Pressable>
          </View>
          <Text size={16} weight="bold" color="#10263D">
            {activeAnn.title}
          </Text>
          <Text
            size={13}
            color="#454D57"
            numberOfLines={2}
            style={{ marginTop: 4, lineHeight: 18 }}
          >
            {activeAnn.body}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 10,
              paddingTop: 8,
              borderTopWidth: 1,
              borderColor: "#EFE0BF",
            }}
          >
            <Text size={11} color="#855B09">
              {activeAnn.author_name || dict.portal.brandSubtitle}
            </Text>
            <Text size={11} color="#855B09" weight="bold">
              {dict.common.viewAll} →
            </Text>
          </View>
        </Card>
      )}
      <Card>
        <Text weight="bold">{dict.staffMobile.todayCare}</Text>
        <Text style={{ marginVertical: 12 }}>
          {dict.staffMobile.chooseChildPrompt}
        </Text>
        <Button
          title={dict.staffMobile.dailyReporting}
          onPress={() => navigation.navigate("MainTabs", { screen: "Reports" })}
        />
        <Button
          title={dict.staffMobile.healthAndIncidents}
          variant="outline"
          onPress={() =>
            navigation.navigate("StaffCompose", { kind: "health" })
          }
          style={{ marginTop: 10 }}
        />
        <Button
          title={dict.calendar.title}
          variant="outline"
          onPress={() => navigation.navigate("CalendarPage")}
          style={{ marginTop: 10 }}
        />
      </Card>
      {loading ? (
        <ActivityIndicator />
      ) : error && !kids.length ? (
        <>
          <Notice>{error}</Notice>
          <Button title={dict.common.retry} onPress={load} />
        </>
      ) : kids.length ? (
        kids.map((c) => (
          <Card key={c.id} style={{ marginTop: 12 }}>
            <Text size={18} weight="bold">
              {c.full_name}
            </Text>
            <Text size={12}>{translateStatus(c.enrollment_status, dict)}</Text>
            <Button
              title={dict.staffMobile.writeReport}
              variant="outline"
              onPress={() =>
                navigation.navigate("StaffCompose", {
                  kind: "report",
                  childId: c.id,
                })
              }
            />
          </Card>
        ))
      ) : (
        <Notice>
          {dict.staffMobile.noAssignedChildren}
        </Notice>
      )}
    </Page>
  );
}
export function StaffReportsScreen({ navigation }: any) {
  const { dict } = useLanguage();
  return (
    <Page title={dict.staffMobile.dailyReporting}>
      <Notice>
        {dict.staffMobile.chooseChildPrompt}
      </Notice>
      <Button
        title={dict.staffMobile.writeDailyReport}
        onPress={() => navigation.navigate("StaffCompose", { kind: "report" })}
      />
      <Button
        title={dict.staffMobile.healthOrIncidentBtn}
        variant="outline"
        onPress={() => navigation.navigate("StaffCompose", { kind: "health" })}
        style={{ marginTop: 12 }}
      />
      <StaffHistory navigation={navigation} />
    </Page>
  );
}
function StaffHistory({ navigation }: any) {
  const { kids, error } = useAssigned();
  return (
    <>
      {error && <Notice>{error}</Notice>}
      <NativeReportHistory childrenList={kids} navigation={navigation} />
    </>
  );
}
export function StaffComposeScreen(props: any) {
  return props.route.params?.kind === "health" ? (
    <StaffHealthComposeScreen {...props} />
  ) : (
    <NativeDailyReportScreen {...props} />
  );
}
function StaffHealthComposeScreen({ route, navigation }: any) {
  const { dict } = useLanguage();
  const { kids, error, loading, load } = useAssigned();
  const [child, setChild] = useState<number | undefined>(route.params?.childId);
  const [text, setText] = useState("");
  const [type, setType] = useState("health");
  const [severity, setSeverity] = useState("low");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [record, setRecord] = useState<number | null>(null);
  return (
    <Page title={dict.staffMobile.healthAndIncidents} back>
      {loading ? (
        <ActivityIndicator />
      ) : error && !kids.length ? (
        <>
          <Notice>{error}</Notice>
          <Button title={dict.common.retry} onPress={load} />
        </>
      ) : (
        <>
          {!!error && <Notice tone="error">{error}</Notice>}
          <Text weight="bold">{dict.staffMobile.chooseChild}</Text>
          <View style={{ gap: 8, marginVertical: 12 }}>
            {kids
              .filter((c) => c.enrollment_status === "active")
              .map((c) => (
                <Button
                  key={c.id}
                  title={c.full_name}
                  variant={child === c.id ? "primary" : "outline"}
                  onPress={() => {
                    setChild(c.id);
                    setRecord(null);
                  }}
                />
              ))}
          </View>
          {!kids.length && <Notice>{dict.staffMobile.noAssignedChildren}</Notice>}
          <Card>
            <>
              <Text weight="bold">{dict.staffMobile.recordType}</Text>
              {["health", "incident"].map((t) => (
                <Button
                  key={t}
                  title={t === "health" ? dict.staffMobile.healthObservation : dict.staffMobile.incident}
                  variant={type === t ? "primary" : "outline"}
                  onPress={() => setType(t)}
                />
              ))}
              <Text weight="bold" style={{ marginTop: 16 }}>
                {dict.staffMobile.severity}
              </Text>
              {["low", "moderate", "high"].map((t) => (
                <Button
                  key={t}
                  title={translateStatus(t, dict)}
                  variant={severity === t ? "primary" : "outline"}
                  onPress={() => setSeverity(t)}
                />
              ))}
            </>

            <Field
              label={dict.staffMobile.whatHappened}
              value={text}
              onChangeText={setText}
              multiline
            />
          </Card>
          {!!message && <Notice>{message}</Notice>}
          <Button
            title={dict.staffMobile.saveRecord}
            loading={busy}
            disabled={!child || !!record}
            onPress={async () => {
              if (!child || busy) return;
              if (!text.trim()) {
                setMessage(dict.staffMobile.whatHappened);
                return;
              }
              setBusy(true);
              try {
                const { data } = await apiClient.post("/health", {
                  child_id: child,
                  record_type: type,
                  severity,
                  description: text.trim(),
                });
                setRecord(data.id || data.record?.id || -1);
                setMessage(dict.staffMobile.recordSaved);
              } catch (e: any) {
                setMessage(translateApiError(e, dict));
              } finally {
                setBusy(false);
              }
            }}
            style={{ marginTop: 16 }}
          />
          {record && record > 0 && (
            <Button
              title={dict.staffMobile.notifyParent}
              onPress={async () => {
                try {
                  await apiClient.patch(`/health/${record}/notify`);
                  setMessage(dict.staffMobile.parentNotified);
                } catch (err) {
                  setMessage(translateApiError(err, dict));
                }
              }}
              style={{ marginTop: 10 }}
            />
          )}
        </>
      )}
    </Page>
  );
}
export function StaffAccountScreen({ navigation }: any) {
  const { user, logout } = useAuth();
  const { dict } = useLanguage();
  return (
    <Page title={dict.tabs.Profile}>
      <Card>
        <Text size={22} weight="bold">
          {user?.name}
        </Text>
        <Text>{user?.email}</Text>
        <Text>
          {user?.role === "admin" ? dict.tabs.Admin : dict.tabs.Staff}
        </Text>
      </Card>
      <Card style={{ marginTop: 14 }}>
        <Text size={13} weight="semibold" style={{ marginBottom: 8 }}>{dict.profile.appLanguage}</Text>
        <LanguageSwitcher variant="full" />
      </Card>
      <Button
        title={dict.profile.security}
        variant="outline"
        onPress={() => navigation.navigate("Security")}
        style={{ marginTop: 16 }}
      />
      <Button
        title={dict.auth.signOut}
        variant="danger"
        onPress={logout}
        style={{ marginTop: 12 }}
      />
    </Page>
  );
}
