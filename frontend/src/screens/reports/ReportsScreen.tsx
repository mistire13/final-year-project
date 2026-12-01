import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, Pressable, ActivityIndicator } from "react-native";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { Clock } from "phosphor-react-native/src/icons/Clock";
import { Info } from "phosphor-react-native/src/icons/Info";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { Heart } from "phosphor-react-native/src/icons/Heart";
import {
  Page,
  Text,
  Card,
  Avatar,
  Badge,
  Button,
  s,
  Notice,
} from "../../components/design/System";
import { useChild } from "../../context/ChildContext";
import { useRealtime } from "../../hooks/useRealtime";
import { getChildReports, DailyReportSummary } from "../../api/parentApi";
import { useLanguage } from "../../context/LanguageContext";
import { formatLocalizedDate, translateMood } from "../../i18n";

export function ReportsScreen({ navigation }: any) {
  const { dict, locale, t } = useLanguage();
  const { selectedChild } = useChild();
  const childId = selectedChild?.id;
  const childName = selectedChild?.full_name ? selectedChild.full_name.split(" ")[0] : dict.home.selectedChild;
  const groupName = selectedChild?.group_name || dict.child.classroom;

  const [filter, setFilter] = useState("This Month");
  const [reports, setReports] = useState<DailyReportSummary[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const requestRevision = useRef(0);
  const lastFetchAt = useRef(0);
  const loadedChildId = useRef<number | undefined>(undefined);
  const loadReports = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && loadedChildId.current === childId && now - lastFetchAt.current < 1500) {
      return;
    }
    const revision = ++requestRevision.current;
    if (!childId) {
      loadedChildId.current = undefined;
      setReports([]);
      setLoading(false);
      return;
    }
    lastFetchAt.current = now;
    if (loadedChildId.current !== childId) {
      setReports([]);
      setLoading(true);
    }
    try {
      setLoadError("");
      const data = await getChildReports(childId);
      if (revision === requestRevision.current) {
        loadedChildId.current = childId;
        setReports(data);
      }
    } catch {
      if (revision === requestRevision.current) setLoadError("Reports could not be loaded. Please retry.");
    } finally {
      if (revision === requestRevision.current) setLoading(false);
    }
  }, [childId]);

  useEffect(() => {
    void loadReports(true);
    const unsubscribe = navigation.addListener?.("focus", () => {
      void loadReports(false);
    });
    return () => {
      requestRevision.current++;
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [navigation, loadReports]);
  useRealtime(event => {
    if ((event.type === 'ready' && 'reconnected' in event && event.reconnected) || (event.type === 'resource.changed' && event.resource === 'reports')) void loadReports(true);
  });

  // Filter reports
  const todayStr = new Date().toISOString().split("T")[0];
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  const filtered = reports.filter((r) => {
    if (filter === "Today") {
      return r.report_date.slice(0, 10) === todayStr;
    }
    if (filter === "This Week") {
      return new Date(r.report_date) >= oneWeekAgo;
    }
    if (filter === "This Month") {
      return new Date(r.report_date) >= startOfMonth;
    }
    return true; // "All"
  });

  const formatDate = (dateStr: string) =>
    formatLocalizedDate(dateStr, locale, { includeWeekday: true });

  const filterChips = [
    { key: "Today", label: dict.common.today },
    { key: "This Week", label: locale === "am" ? "በዚህ ሳምንት" : "This Week" },
    { key: "This Month", label: locale === "am" ? "በዚህ ወር" : "This Month" },
    { key: "All", label: dict.common.all },
  ];

  return (
    <Page title={dict.tabs.Reports} refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadReports(true).finally(() => setRefreshing(false)); }}>
      {!childId && <Notice>{dict.common.noData}</Notice>}
      {!!loadError && <><Notice>{loadError}</Notice><Button title={dict.common.retry} onPress={() => loadReports(true)} /></>}
      <Card tint="#F1F0F5" style={{ padding: 16 }}>
        <View style={s.row}>
          <Avatar source={selectedChild?.photo_url ? {uri: selectedChild.photo_url} : undefined} initials={selectedChild?.full_name?.slice(0, 2)} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text size={20} weight="semibold" numberOfLines={2}>
              {selectedChild?.full_name || childName}
            </Text>
            <Text size={13} color="#767C86">
              {groupName}
            </Text>
          </View>
        </View>
      </Card>

      {/* Quick Navigation into Related Child Care History Domains */}
      <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate("AttendanceHistory")}
          style={{
            flex: 1,
            backgroundColor: "#FFFFFF",
            borderRadius: 14,
            padding: 12,
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#E6ECF5",
            shadowColor: "#000",
            shadowOpacity: 0.03,
            shadowRadius: 4,
            elevation: 1,
          }}
        >
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "#EBF3FF", alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
            <Clock size={20} color="#1E56A0" />
          </View>
          <Text size={12} weight="bold" color="#1E56A0">{dict.home.attendanceLog}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate("ReportsHistory")}
          style={{
            flex: 1,
            backgroundColor: "#FFFFFF",
            borderRadius: 14,
            padding: 12,
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#E6ECF5",
            shadowColor: "#000",
            shadowOpacity: 0.03,
            shadowRadius: 4,
            elevation: 1,
          }}
        >
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "#FEF7E6", alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
            <CalendarBlank size={20} color="#B45309" />
          </View>
          <Text size={12} weight="bold" color="#B45309">{dict.reports.historyTab}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate("HealthNotices")}
          style={{
            flex: 1,
            backgroundColor: "#FFFFFF",
            borderRadius: 14,
            padding: 12,
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#E6ECF5",
            shadowColor: "#000",
            shadowOpacity: 0.03,
            shadowRadius: 4,
            elevation: 1,
          }}
        >
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "#FEE2E2", alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
            <Heart size={20} color="#B91C1C" />
          </View>
          <Text size={12} weight="bold" color="#B91C1C">{dict.home.healthNotices}</Text>
        </Pressable>
      </View>

      {/* Filter Tabs */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginVertical: 16, gap: 8 }}>
        {filterChips.map((f) => (
          <Pressable
            key={f.key}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === f.key }}
            aria-pressed={filter === f.key}
            onPress={() => setFilter(f.key)}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 12,
              minHeight: 44,
              justifyContent: "center",
              borderRadius: 22,
              backgroundColor: filter === f.key ? "#FFCA32" : "#EFEDF0",
            }}
          >
            <Text size={13} weight="medium">
              {f.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <Card style={{ alignItems: "center", paddingVertical: 40 }}>
          <ActivityIndicator color="#061224" />
        </Card>
      ) : filtered.length > 0 ? (
        filtered.map((r, i) => (
          <Card
            key={r.id}
            style={{
              marginBottom: 16,
              padding: 22,
              borderLeftWidth: 4,
              borderLeftColor: "#2D6A4F",
            }}
          >
            <View style={s.between}>
              <Text size={18} weight="semibold" style={{ flexShrink: 1 }}>{formatDate(r.report_date)}</Text>
            </View>

            <View style={[s.row, { flexWrap: "wrap", marginVertical: 12, gap: 6 }]}>
              {r.mood ? <Badge title={translateMood(r.mood, dict)} tone="neutral" /> : null}
              {r.sleep_duration_min ? (
                <Badge
                  title={t("common.minutesShort", { count: r.sleep_duration_min })}
                  tone="neutral"
                />
              ) : null}
              {(r.has_photos || r.photo_url) ? (
                <Badge title={dict.reports.photosSection} tone="green" />
              ) : null}
            </View>

            <Button
              title={dict.home.openFullReport}
              variant={i === 0 ? "primary" : "secondary"}
              icon={i === 0 ? ArrowRight : undefined}
              onPress={() =>
                navigation.navigate("FullDailyReport", { reportId: r.id })
              }
            />
          </Card>
        ))
      ) : (
        <Card style={{ padding: 24, alignItems: "center" }}>
          <CalendarBlank size={36} color="#8A909B" />
          <Text size={16} weight="semibold" style={{ marginTop: 12 }}>
            {dict.reports.emptyTitle}
          </Text>
        </Card>
      )}
    </Page>
  );
}
