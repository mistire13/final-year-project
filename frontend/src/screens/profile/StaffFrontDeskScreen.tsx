import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Platform, View } from "react-native";
import { ShieldCheck } from "phosphor-react-native/src/icons/ShieldCheck";
import { Clock } from "phosphor-react-native/src/icons/Clock";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { ArrowSquareOut } from "phosphor-react-native/src/icons/ArrowSquareOut";
import {
  Badge,
  Button,
  Card,
  Notice,
  Page,
  Text,
  s,
} from "../../components/design/System";
import { apiClient } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { useRealtime } from "../../hooks/useRealtime";
import { translateApiError } from "../../i18n";
import { getWebPortalUrl } from "../../utils/host";

interface FrontDeskDuty {
  id: number;
  staff_id: number;
  group_id: number | null;
  starts_at: string;
  ends_at: string;
  can_attendance: boolean;
  can_pickup: boolean;
  status: string;
}

interface WorkspaceGroup {
  id: number;
  name: string;
}

interface WorkspaceData {
  duties: FrontDeskDuty[];
  groups: WorkspaceGroup[];
}

function formatShiftDateTime(value: string, locale: "en" | "am") {
  const ts = Date.parse(value);
  if (!Number.isFinite(ts)) return value;
  try {
    return new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", {
      timeZone: "Africa/Addis_Ababa",
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

function formatShiftRange(startsAt: string, endsAt: string, locale: "en" | "am") {
  const sTs = Date.parse(startsAt);
  const eTs = Date.parse(endsAt);
  if (!Number.isFinite(sTs) || !Number.isFinite(eTs)) {
    return `${startsAt} – ${endsAt}`;
  }
  const dayKey = (ts: number) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Addis_Ababa",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(ts));
  if (dayKey(sTs) === dayKey(eTs)) {
    const timeFmt = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", {
      timeZone: "Africa/Addis_Ababa",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    const dateFmt = new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", {
      timeZone: "Africa/Addis_Ababa",
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    return `${dateFmt.format(new Date(sTs))} · ${timeFmt.format(new Date(sTs))} – ${timeFmt.format(new Date(eTs))}`;
  }
  return `${formatShiftDateTime(startsAt, locale)} – ${formatShiftDateTime(endsAt, locale)}`;
}

export function StaffFrontDeskScreen({ navigation }: any) {
  const { user } = useAuth();
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [data, setData] = useState<WorkspaceData>({ duties: [], groups: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showPast, setShowPast] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const mountedRef = useRef(true);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/portal/workspace");
      if (!mountedRef.current) return;
      const duties = Array.isArray(res.data?.duties) ? res.data.duties : [];
      const groups = Array.isArray(res.data?.groups) ? res.data.groups : [];
      setData({ duties, groups });
      setNowMs(Date.now());
    } catch (err) {
      if (!mountedRef.current) return;
      setError(translateApiError(err, dict));
    } finally {
      if (!mountedRef.current) return;
      setLoading(false);
      setRefreshing(false);
    }
  }, [dict]);

  useEffect(() => {
    mountedRef.current = true;
    void load(false);
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    const unsub = navigation?.addListener?.("focus", () => {
      void load(true);
    });
    return () => {
      mountedRef.current = false;
      clearInterval(interval);
      if (typeof unsub === "function") unsub();
    };
  }, [load, navigation]);

  useRealtime((event) => {
    if (
      event.type === "ready" ||
      event.type === "resource.changed"
    ) {
      void load(true);
    }
  });

  const groupName = useCallback(
    (groupId: number | null) => {
      if (!groupId) return isAm ? "ሁሉም ክፍሎች" : "All classrooms";
      const found = data.groups.find((g) => Number(g.id) === Number(groupId));
      return found?.name || (isAm ? `ክፍል #${groupId}` : `Classroom #${groupId}`);
    },
    [data.groups, isAm],
  );

  const { activeDuties, upcomingDuties, pastDuties } = useMemo(() => {
    const active: FrontDeskDuty[] = [];
    const upcoming: FrontDeskDuty[] = [];
    const past: FrontDeskDuty[] = [];
    for (const d of data.duties) {
      const start = Date.parse(d.starts_at);
      const end = Date.parse(d.ends_at);
      if (d.status === "active" && Number.isFinite(start) && Number.isFinite(end)) {
        if (start <= nowMs && end > nowMs) active.push(d);
        else if (start > nowMs) upcoming.push(d);
        else past.push(d);
      } else {
        past.push(d);
      }
    }
    upcoming.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    past.sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
    return { activeDuties: active, upcomingDuties: upcoming, pastDuties: past.slice(0, 15) };
  }, [data.duties, nowMs]);

  const openWebFrontDesk = async () => {
    const target = "/staff/workspace";
    if (Platform.OS === "web") {
      window.location.assign(target);
      return;
    }
    try {
      await Linking.openURL(getWebPortalUrl(target));
    } catch {
      setError(
        isAm
          ? "ፖርታሉን መክፈት አልተቻለም። እባክዎ ደግመው ይሞክሩ።"
          : "Could not open the web front desk. Please try again.",
      );
    }
  };

  if (user?.role !== "caregiver" && user?.role !== "admin") {
    return (
      <Page title={dict.desk.frontDeskTitle} back>
        <Notice tone="error">{dict.errors.forbidden}</Notice>
      </Page>
    );
  }

  const renderPermissions = (d: FrontDeskDuty) => (
    <View style={[s.row, { flexWrap: "wrap", gap: 6, marginTop: 8 }]}>
      {d.can_attendance && (
        <Badge
          title={isAm ? "መግቢያ / መገኘት" : "Attendance / Check-in"}
          tone="green"
        />
      )}
      {d.can_pickup && (
        <Badge
          title={isAm ? "ልጅ ማስረከብ (መውጫ)" : "Pickup Verification"}
          tone="gold"
        />
      )}
      {!d.can_attendance && !d.can_pickup && (
        <Badge
          title={isAm ? "መረጃ ብቻ" : "No desk permissions"}
          tone="neutral"
        />
      )}
    </View>
  );

  return (
    <Page
      title={dict.desk.frontDeskTitle}
      subtitle={isAm ? "የእርስዎ የመግቢያ እና መውጫ ስራ ድልድል" : "Your front-desk duty schedule & status"}
      back
      refreshing={refreshing}
      onRefresh={() => void load(true)}
    >
      {!!error && (
        <View style={{ marginBottom: 12, gap: 8 }}>
          <Notice tone="error">{error}</Notice>
          <Button
            title={dict.common.retry}
            variant="secondary"
            onPress={() => void load(true)}
          />
        </View>
      )}

      {loading && !data.duties.length ? (
        <Card style={{ alignItems: "center", paddingVertical: 32 }}>
          <ActivityIndicator color="#10263B" />
          <Text size={13} color="#6B7280" style={{ marginTop: 10 }}>
            {dict.common.loading}
          </Text>
        </Card>
      ) : (
        <>
          {/* Current Status Card */}
          <Card
            tint={activeDuties.length > 0 ? "#EDF7F1" : "#F8F7F2"}
            style={{
              borderWidth: 1.5,
              borderColor: activeDuties.length > 0 ? "#A7D9B9" : "#E5E2D8",
              padding: 18,
              marginBottom: 16,
            }}
          >
            <View style={[s.row, { alignItems: "center", gap: 10, marginBottom: 8 }]}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: activeDuties.length > 0 ? "#D1F0DC" : "#ECEAE2",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {activeDuties.length > 0 ? (
                  <ShieldCheck size={22} color="#17663D" weight="fill" />
                ) : (
                  <Clock size={22} color="#6B7280" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text size={11} color="#6B7280" weight="semibold" style={{ letterSpacing: 0.5 }}>
                  {isAm ? "የአሁኑ ሁኔታ" : "CURRENT STATUS"}
                </Text>
                <Text
                  size={18}
                  weight="bold"
                  color={activeDuties.length > 0 ? "#17663D" : "#10263B"}
                >
                  {activeDuties.length > 0
                    ? isAm
                      ? "አሁን በመግቢያ ስራ ላይ ነዎት"
                      : "Assigned — On Duty Now"
                    : isAm
                      ? "አሁን አልተመደቡም"
                      : "Not Currently Assigned"}
                </Text>
              </View>
            </View>

            {activeDuties.length > 0 ? (
              activeDuties.map((d) => (
                <View
                  key={d.id}
                  style={{
                    marginTop: 10,
                    paddingTop: 10,
                    borderTopWidth: 1,
                    borderTopColor: "#C5E8D1",
                  }}
                >
                  <Text size={14} weight="semibold" color="#10263B">
                    {formatShiftRange(d.starts_at, d.ends_at, locale)}
                  </Text>
                  <Text size={13} color="#375A47" style={{ marginTop: 4 }}>
                    {isAm ? "ክፍል፦ " : "Classroom: "}
                    {groupName(d.group_id)}
                  </Text>
                  {renderPermissions(d)}
                </View>
              ))
            ) : upcomingDuties.length > 0 ? (
              <Text size={13} color="#525B68" style={{ lineHeight: 19, marginTop: 4 }}>
                {isAm
                  ? `ቀጣዩ የተመደቡበት ፈረቃ፦ ${formatShiftRange(upcomingDuties[0].starts_at, upcomingDuties[0].ends_at, locale)} (${groupName(upcomingDuties[0].group_id)})`
                  : `Next scheduled shift: ${formatShiftRange(upcomingDuties[0].starts_at, upcomingDuties[0].ends_at, locale)} (${groupName(upcomingDuties[0].group_id)})`}
              </Text>
            ) : (
              <Text size={13} color="#525B68" style={{ lineHeight: 19, marginTop: 4 }}>
                {isAm
                  ? "በአሁኑ ጊዜ ምንም የተመደበ የመግቢያ ወይም መውጫ ፈረቃ የለዎትም። አስተዳዳሪው ሲመድብዎ እዚህ ይታያል።"
                  : "You have no active or upcoming front-desk shifts assigned yet. When your daycare administrator assigns a shift, it will appear here automatically."}
              </Text>
            )}
          </Card>

          {/* Upcoming Shifts */}
          <View style={[s.row, { gap: 8, marginBottom: 10, marginTop: 4 }]}>
            <CalendarBlank size={18} color="#10263B" />
            <Text size={16} weight="bold" color="#10263B">
              {isAm ? `መጪ ፈረቃዎች (${upcomingDuties.length})` : `Upcoming Shifts (${upcomingDuties.length})`}
            </Text>
          </View>

          {upcomingDuties.length === 0 ? (
            <Card style={{ marginBottom: 16 }}>
              <Text size={13} color="#6B7280">
                {isAm ? "ምንም መጪ የመግቢያ ፈረቃ አልተመዘገበም።" : "No upcoming front-desk shifts scheduled."}
              </Text>
            </Card>
          ) : (
            upcomingDuties.map((d) => (
              <Card key={d.id} style={{ marginBottom: 12, padding: 16 }}>
                <View style={[s.between, { alignItems: "flex-start", gap: 8 }]}>
                  <Text size={14} weight="semibold" color="#10263B" style={{ flex: 1 }}>
                    {formatShiftRange(d.starts_at, d.ends_at, locale)}
                  </Text>
                  <Badge title={isAm ? "የተያዘ" : "Scheduled"} tone="neutral" />
                </View>
                <Text size={13} color="#525B68" style={{ marginTop: 4 }}>
                  {isAm ? "ክፍል፦ " : "Classroom: "}
                  {groupName(d.group_id)}
                </Text>
                {renderPermissions(d)}
              </Card>
            ))
          )}

          {/* Past / Revoked History */}
          {pastDuties.length > 0 && (
            <View style={{ marginTop: 8, marginBottom: 16 }}>
              <Button
                title={
                  showPast
                    ? isAm
                      ? `ያለፉ ፈረቃዎችን ደብቅ (${pastDuties.length})`
                      : `Hide Past Shifts (${pastDuties.length})`
                    : isAm
                      ? `ያለፉ ፈረቃዎችን ይመልከቱ (${pastDuties.length})`
                      : `View Past Shifts (${pastDuties.length})`
                }
                variant="outline"
                onPress={() => setShowPast((v) => !v)}
              />
              {showPast && (
                <View style={{ marginTop: 12 }}>
                  {pastDuties.map((d) => (
                    <Card key={d.id} style={{ marginBottom: 10, padding: 14, opacity: 0.85 }}>
                      <View style={[s.between, { alignItems: "flex-start", gap: 8 }]}>
                        <Text size={13} weight="semibold" color="#374151" style={{ flex: 1 }}>
                          {formatShiftRange(d.starts_at, d.ends_at, locale)}
                        </Text>
                        <Badge
                          title={
                            d.status === "revoked"
                              ? isAm
                                ? "ተሰርዟል"
                                : "Revoked"
                              : isAm
                                ? "ተጠናቋል"
                                : "Ended"
                          }
                          tone={d.status === "revoked" ? "red" : "neutral"}
                        />
                      </View>
                      <Text size={12} color="#6B7280" style={{ marginTop: 4 }}>
                        {isAm ? "ክፍል፦ " : "Classroom: "}
                        {groupName(d.group_id)}
                      </Text>
                      {renderPermissions(d)}
                    </Card>
                  ))}
                </View>
              )}
            </View>
          )}

          <Text size={11} color="#7A828F" style={{ textAlign: "center", marginBottom: 10 }}>
            {isAm
              ? "ሁሉም ሰዓቶች በአዲስ አበባ (EAT) ሰዓት ናቸው።"
              : "All times shown in Addis Ababa time (EAT)."}
          </Text>

          <Button
            title={isAm ? "የድር መግቢያ ዴስክን ክፈት (ለስካነር)" : "Open Web Front Desk (Scanner)"}
            icon={ArrowSquareOut}
            variant="outline"
            onPress={() => void openWebFrontDesk()}
            style={{ marginBottom: 24 }}
          />
        </>
      )}
    </Page>
  );
}

