import React, { useEffect, useState, useCallback, useRef } from "react";
import { View, Pressable, ActivityIndicator, TextInput, useWindowDimensions } from "react-native";
import { ChatCircle } from "phosphor-react-native/src/icons/ChatCircle";
import { FileText } from "phosphor-react-native/src/icons/FileText";
import { Robot } from "phosphor-react-native/src/icons/Robot";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { ForkKnife } from "phosphor-react-native/src/icons/ForkKnife";
import { Moon } from "phosphor-react-native/src/icons/Moon";
import { PuzzlePiece } from "phosphor-react-native/src/icons/PuzzlePiece";
import { Car } from "phosphor-react-native/src/icons/Car";
import { Smiley } from "phosphor-react-native/src/icons/Smiley";
import { Eye } from "phosphor-react-native/src/icons/Eye";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { Clock } from "phosphor-react-native/src/icons/Clock";
import { Heart } from "phosphor-react-native/src/icons/Heart";
import { SpeakerHigh } from "phosphor-react-native/src/icons/SpeakerHigh";
import { X } from "phosphor-react-native/src/icons/X";
import { CreditCard } from "phosphor-react-native/src/icons/CreditCard";
import { FirstAid } from "phosphor-react-native/src/icons/FirstAid";
import { Warning } from "phosphor-react-native/src/icons/Warning";
import { MotionPressable } from "../../components/design/Motion";
import { colors, radii } from "../../theme/tokens";
import {
  Page,
  Text,
  Card,
  CardGlow,
  Avatar,
  Badge,
  Section,
  Button,
  s,
  Notice,
  IconButton,
} from "../../components/design/System";
import { useAuth } from "../../context/AuthContext";
import { useChild } from "../../context/ChildContext";
import { useDesign } from "../../context/DesignContext";
import { useRealtime } from "../../hooks/useRealtime";
import { useLanguage } from "../../context/LanguageContext";
import {
  formatLocalizedDate,
  formatLocalizedTime,
  translateMealType,
  translateMood,
  translatePortion,
  translateStatus,
} from "../../i18n";
import {
  getChildAttendance,
  getChildReports,
  getDailyReport,
  getDaycareEvents,
  getDirectMessages,
  getAnnouncements,
  AttendanceRecord,
  DailyReportSummary,
  DetailedDailyReport,
  CalendarEvent,
  DirectMessage,
  DaycareAnnouncement,
  getChildHealth,
  HealthRecord,
} from "../../api/parentApi";

export function HomeScreen({ navigation }: any) {
  const { user } = useAuth();
  const { dict, locale, t } = useLanguage();
  const { selectedChild, childrenList, setSelectedChild } = useChild();
  const { readAnnouncementIds, preferencesLoaded, markAnnouncementRead } = useDesign();
  const { width, fontScale } = useWindowDimensions();
  const compactShortcuts = width < 460 || fontScale > 1.2;

  const childId = selectedChild?.id;
  const childFirstName = selectedChild?.full_name ? selectedChild.full_name.split(" ")[0] : dict.home.selectedChild;
  const groupName = selectedChild?.group_name;

  // Calculate age string
  const formatAge = (dob?: string) => {
    if (!dob) return "";
    const birth = new Date(dob);
    const today = new Date();
    let years = today.getFullYear() - birth.getFullYear();
    if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) years--;
    return years > 0
      ? t("common.yearsOld", { count: years })
      : locale === "am"
        ? "ጨቅላ ሕፃን"
        : "Infant";
  };

  // State from real database queries
  const [loadError,setLoadError]=useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [latestAttendance, setLatestAttendance] = useState<AttendanceRecord | null>(null);
  const [todayReport, setTodayReport] = useState<DetailedDailyReport | null>(null);
  const [upcomingEvent, setUpcomingEvent] = useState<CalendarEvent | null>(null);
  const [latestMessage, setLatestMessage] = useState<DirectMessage | null>(null);
  const [announcementsList, setAnnouncementsList] = useState<DaycareAnnouncement[]>([]);
  const [latestHealthNotice, setLatestHealthNotice] = useState<HealthRecord | null>(null);
  const [dismissedHealthNotices, setDismissedHealthNotices] = useState<number[]>([]);
  const dismissedHealthNoticesRef = useRef<number[]>([]);
  const healthRecordsListRef = useRef<HealthRecord[]>([]);
  const dismissedAnnouncements = readAnnouncementIds;
  const latestAnnouncement = preferencesLoaded
    ? announcementsList.find((a) => !dismissedAnnouncements.includes(a.id)) || null
    : null;

  const formatEventTime = (isoString?: string) => formatLocalizedTime(isoString, locale);

  const requestRevision = useRef(0);
  const lastFetchAt = useRef(0);
  const loadedChildId = useRef<number | undefined>(undefined);
  const loadDashboardData = useCallback(async (forceOrEvent: boolean | unknown = true) => {
    const force = forceOrEvent !== false;
    const now = Date.now();
    if (!force && loadedChildId.current === childId && now - lastFetchAt.current < 1500) {
      return;
    }
    lastFetchAt.current = now;
    const revision = ++requestRevision.current;
    setLoadError("");
    try {
      const localDay = (value: string | Date) => new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Addis_Ababa',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
      const todayKey = localDay(new Date());
      const detailedReportPromise: Promise<DetailedDailyReport | null> = childId
        ? getChildReports(childId).then((reports) => {
            const currentReport = reports.find((report) => localDay(report.report_date) === todayKey);
            return currentReport ? getDailyReport(currentReport.id).catch(() => null) : null;
          })
        : Promise.resolve(null);
      const promises: [
        Promise<AttendanceRecord[]>,
        Promise<DetailedDailyReport | null>,
        Promise<CalendarEvent[]>,
        Promise<DirectMessage[]>,
        Promise<DaycareAnnouncement[]>,
        Promise<{ data: HealthRecord[] }>
      ] = [
        childId ? getChildAttendance(childId) : Promise.resolve([]),
        detailedReportPromise,
        getDaycareEvents(false).catch(() => []),
        getDirectMessages().catch(() => []),
        getAnnouncements().catch(() => []),
        childId ? getChildHealth(childId).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      ];
      const [attendance, detailed, events, messages, announcements, healthRes] = await Promise.all(promises);
      if (revision !== requestRevision.current) return;
      loadedChildId.current = childId;
      setLatestAttendance(attendance.find(record => localDay(record.event_time) === todayKey) || null);
      setTodayReport(detailed);
      setUpcomingEvent(events[0] || null);
      const incomingStaffMessage = messages.find((m) => m.sender_id !== user?.id) || null;
      setLatestMessage(incomingStaffMessage);
      setAnnouncementsList(announcements);

      const healthList: HealthRecord[] = Array.isArray(healthRes?.data) ? healthRes.data : [];
      healthRecordsListRef.current = healthList;
      const activeHealth = healthList.find((h) => !dismissedHealthNoticesRef.current.includes(h.id)) || null;
      setLatestHealthNotice(activeHealth);
    } catch {
      if (revision === requestRevision.current) setLoadError("Could not load updates.");
    } finally {
      if (revision === requestRevision.current) setLoading(false);
    }
  }, [childId, user?.id]);

  const dismissAnnouncement = useCallback((id: number) => {
    markAnnouncementRead(id);
  }, [markAnnouncementRead]);

  const dismissHealthNotice = useCallback((id: number) => {
    const nextDismissed = Array.from(new Set([...dismissedHealthNoticesRef.current, id]));
    dismissedHealthNoticesRef.current = nextDismissed;
    setDismissedHealthNotices(nextDismissed);
    const nextHealth = healthRecordsListRef.current.find((h) => !nextDismissed.includes(h.id)) || null;
    setLatestHealthNotice(nextHealth);
  }, []);

  useEffect(() => {
    if (loadedChildId.current !== childId) {
      setLoading(true);
      setLatestAttendance(null);
      setTodayReport(null);
      setUpcomingEvent(null);
      setLatestMessage(null);
      setAnnouncementsList([]);
      setLatestHealthNotice(null);
    }
    void loadDashboardData(true);
    const unsubscribe = navigation.addListener?.("focus", () => {
      void loadDashboardData(false);
    });
    return () => {
      requestRevision.current++;
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [navigation, loadDashboardData, childId]);

  useRealtime(event => {
    if ((event.type === 'ready' && event.reconnected) || event.type === 'message.changed' || event.type === 'message.read' || event.type === 'pickup.recorded' ||
      (event.type === 'resource.changed' && ['attendance', 'reports', 'events', 'announcements', 'health', 'alerts'].includes(event.resource))) void loadDashboardData(true);
  });

  if (!childId) return (
    <Page
      title={locale === "am" ? `እንኳን ደህና መጡ፣ ${user?.name?.split(" ")[0] || "ወላጅ"}` : `Welcome, ${user?.name?.split(" ")[0] || "parent"}`}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void loadDashboardData().finally(() => setRefreshing(false));
      }}
    >
      <Notice>{locale === "am" ? "ከዚህ አካውንት ጋር የተያያዘ ልጅ ገና የለም። እባክዎ የዴይኬሩን አስተዳዳሪ ያነጋግሩ።" : "No child is linked to this account yet. Contact your daycare administrator to complete enrollment."}</Notice>
      <Button title={dict.messages.startChat} onPress={()=>navigation.navigate("MainTabs",{screen:"Messages"})}/>
      <Button title={dict.calendar.title} variant="outline" onPress={()=>navigation.navigate("CalendarPage")} style={{marginTop:12}}/>
    </Page>
  );

  const report = () =>
    navigation.navigate("FullDailyReport", {
      reportId: todayReport?.id,
      childId: selectedChild?.id,
    });

  const actions = [
    {
      label: dict.tabs.Messages,
      Icon: ChatCircle,
      bg: "#F0F4F3",
      run: () => navigation.navigate("MainTabs", { screen: "Messages" }),
    },
    { label: dict.home.dailyReport, Icon: FileText, bg: "#FFF0C7", run: report },
    {
      label: dict.home.healthNotices,
      Icon: Heart,
      bg: "#FFEAEA",
      run: () => navigation.navigate("HealthNotices"),
    },
    {
      label: dict.home.askAiGuide,
      Icon: Robot,
      bg: "#EBE8F6",
      run: () => navigation.navigate("AIGuide"),
    },
    {
      label: dict.calendar.title,
      Icon: CalendarBlank,
      bg: "#FDEBD5",
      run: () => navigation.navigate("CalendarPage"),
    },
    {
      label: dict.home.billsSummary,
      Icon: CreditCard,
      bg: "#E8F0FE",
      run: () => navigation.navigate("ChildCareFees"),
    },
  ];

  // Dynamic Highlights built from database records
  const highlights = [];
  if (todayReport) {
    if (todayReport.meals && todayReport.meals.length > 0) {
      const m = todayReport.meals[0];
      highlights.push({
        title: `${translateMealType(m.meal_type, dict) || dict.reports.lunch}: ${translatePortion(m.portion, dict) || dict.common.status.completed}`,
        label: dict.reports.mealsSection,
        Icon: ForkKnife,
        bg: "#FFF7CF",
        ink: "#DD7B13",
      });
    }
    if (todayReport.sleep_duration_min) {
      const h = Math.floor(todayReport.sleep_duration_min / 60);
      const min = todayReport.sleep_duration_min % 60;
      highlights.push({
        title: h > 0 ? t("common.hoursMinutes", { h, m: min }) : t("common.minutesShort", { count: min }),
        label: dict.reports.sleepSection,
        Icon: Moon,
        bg: "#F1EDF6",
        ink: "#6745AF",
      });
    }
    if (todayReport.activities && todayReport.activities.length > 0) {
      const a = todayReport.activities[0];
      highlights.push({
        title: a.description || dict.reports.activitiesSection,
        label: dict.reports.activitiesSection,
        Icon: PuzzlePiece,
        bg: "#E8F6F3",
        ink: "#008794",
      });
    }
    if (todayReport.activities && todayReport.activities.length > 1) {
      const a2 = todayReport.activities[1];
      highlights.push({
        title: a2.description || dict.reports.activitiesSection,
        label: dict.reports.activitiesSection,
        Icon: Car,
        bg: "#F0F6E8",
        ink: "#3B813C",
      });
    }
    if (todayReport.mood) {
      highlights.push({
        title: translateMood(todayReport.mood, dict),
        label: dict.reports.moodSection,
        Icon: Smiley,
        bg: "#FFF0E9",
        ink: "#CC423E",
      });
    }
    if (todayReport.general_observations) {
      highlights.push({
        title: todayReport.general_observations,
        label: dict.reports.caregiverNoteSection,
        Icon: Eye,
        bg: "#FDEDED",
        ink: "#BD4264",
      });
    }
  }

  // Attendance badge determination
  let attendanceBadgeText = dict.home.waitingArrival;
  let attendanceSubText = "";
  let attendanceTone: "green" | "gold" | "red" | "neutral" = "neutral";
  if (latestAttendance) {
    if (latestAttendance.event_type === "checkin") {
      attendanceBadgeText = dict.common.status.checkedIn;
      attendanceTone = "green";
      attendanceSubText = t("home.checkedInAt", { time: formatEventTime(latestAttendance.event_time) });
    } else if (latestAttendance.event_type === "checkout") {
      attendanceBadgeText = dict.common.status.checkedOut;
      attendanceSubText = t("home.checkedOutAt", { time: formatEventTime(latestAttendance.event_time) });
    } else if (latestAttendance.event_type === "absent") {
      attendanceBadgeText = dict.common.status.absent;
      attendanceTone = "red";
    }
  }
  if (loading) {
    attendanceBadgeText = dict.common.loading;
  } else if (loadError) {
    attendanceBadgeText = dict.errors.network;
  }

  return (
    <Page refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadDashboardData().finally(() => setRefreshing(false)); }}>
      <Text size={28} weight="bold" style={{ marginBottom: user?.daycare_name ? 6 : 16 }}>
        {locale === "am" ? `ሰላም፣ ${user?.name?.split(" ")[0] || "ወላጅ"}` : `Hello, ${user?.name?.split(" ")[0] || "Parent"}`}
      </Text>
      <HomeDaycareSwitcher />

      {/* Health & Incident Alert Card */}
      {latestHealthNotice && !dismissedHealthNotices.includes(latestHealthNotice.id) && (
        <Card
          tint={
            latestHealthNotice.severity === "high" ||
            latestHealthNotice.record_type === "incident"
              ? "#FFF1F2"
              : "#F0FDF4"
          }
          style={{
            borderWidth: 1,
            borderColor:
              latestHealthNotice.severity === "high" ||
              latestHealthNotice.record_type === "incident"
                ? "#FCA5A5"
                : "#86EFAC",
            marginBottom: 16,
            padding: 6,
            borderRadius: radii.card,
            shadowOpacity: 0.03,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 3 },
            elevation: 1,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel={`Open health notice: ${latestHealthNotice.record_type}`}
              accessibilityHint="Opens the health and incident notices screen"
              onPress={() => navigation.navigate("HealthNotices", { childId })}
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 56,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                padding: 8,
                borderRadius: radii.subcard,
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor:
                    latestHealthNotice.severity === "high" ||
                    latestHealthNotice.record_type === "incident"
                      ? "#FEE2E2"
                      : "#DCFCE7",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {latestHealthNotice.severity === "high" ||
                latestHealthNotice.record_type === "incident" ? (
                  <Warning size={20} color="#DC2626" weight="fill" />
                ) : (
                  <FirstAid size={20} color="#16A34A" weight="fill" />
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    marginBottom: 3,
                    flexWrap: "wrap",
                  }}
                >
                  <Text
                    size={11}
                    weight="bold"
                    color={
                      latestHealthNotice.severity === "high" ||
                      latestHealthNotice.record_type === "incident"
                        ? "#B91C1C"
                        : "#15803D"
                    }
                  >
                    {latestHealthNotice.record_type === "incident"
                      ? dict.health.severityMedium
                      : dict.health.title}
                  </Text>
                  {latestHealthNotice.severity && (
                    <View
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 1,
                        borderRadius: 4,
                        backgroundColor:
                          latestHealthNotice.severity === "high"
                            ? "#EF4444"
                            : latestHealthNotice.severity === "moderate"
                              ? "#F59E0B"
                              : "#10B981",
                      }}
                    >
                      <Text size={10} weight="bold" color="#FFFFFF">
                        {translateStatus(latestHealthNotice.severity, dict)}
                      </Text>
                    </View>
                  )}
                  {latestHealthNotice.recorded_at && (
                    <Text size={11} color={colors.textSecondary}>
                      ·{" "}
                      {formatLocalizedDate(latestHealthNotice.recorded_at, locale)}
                    </Text>
                  )}
                </View>
                <Text
                  size={13}
                  weight="semibold"
                  color={colors.textPrimary}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                  style={{ lineHeight: 18 }}
                >
                  {latestHealthNotice.description}
                </Text>
              </View>
            </MotionPressable>
            <IconButton
              icon={X}
              size={16}
              color={colors.textSecondary}
              label={locale === "am" ? "የጤና ማሳወቂያን ዝጋ" : "Dismiss health notice"}
              onPress={() => dismissHealthNotice(latestHealthNotice.id)}
            />
          </View>
        </Card>
      )}

      {/* Latest Center Announcement Notification Card */}
      {latestAnnouncement && !dismissedAnnouncements.includes(latestAnnouncement.id) && (
        <Card
          tint={colors.pastelYellow}
          style={{
            borderWidth: 1,
            borderColor: `${colors.pastelYellowText}66`,
            marginBottom: 16,
            padding: 6,
            borderRadius: radii.card,
            shadowOpacity: 0.025,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 3 },
            elevation: 1,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel={`${dict.messages.announcementsTab}: ${latestAnnouncement.title}`}
              accessibilityHint={locale === "am" ? "ሙሉውን ማስታወቂያ ይከፍታል" : "Opens the full announcement"}
              onPress={() => navigation.navigate("AnnouncementDetail", { announcementId: latestAnnouncement.id })}
              style={{ flex: 1, minWidth: 0, minHeight: 56, flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderRadius: radii.subcard }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bgSurface, alignItems: "center", justifyContent: "center" }}>
                <SpeakerHigh size={18} color={colors.textPrimary} weight="regular" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text size={11} weight="medium" color={colors.textSecondary} style={{ marginBottom: 3 }}>
                  {latestAnnouncement.announcement_type === "alert"
                    ? dict.common.status.urgent
                    : latestAnnouncement.announcement_type === "meal_plan"
                      ? dict.messages.mealPlansTab
                      : dict.messages.announcementsTab}
                </Text>
                <Text size={14} weight="semibold" color={colors.textPrimary} numberOfLines={2} ellipsizeMode="tail" style={{ lineHeight: 20 }}>
                  {latestAnnouncement.title}
                </Text>
              </View>
            </MotionPressable>
            <IconButton icon={X} size={16} color={colors.textSecondary} label={locale === "am" ? "ማስታወቂያውን ዝጋ" : "Dismiss announcement"} onPress={() => dismissAnnouncement(latestAnnouncement.id)} />
          </View>
        </Card>
      )}

      {/* Multi-Child Switcher for families with multiple enrolled children */}
      {childrenList && childrenList.length > 1 && (
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          {childrenList.map((c) => {
            const isSelected = c.id === selectedChild?.id;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={`Select ${c.full_name}`}
                accessibilityState={{selected:isSelected}}
                onPress={() => setSelectedChild(c)}
                style={{
                  paddingVertical: 7,
                  paddingHorizontal: 14,
                  maxWidth: "100%",
                  borderRadius: 20,
                  backgroundColor: isSelected ? "#061224" : "#EDEAE3",
                  borderWidth: 1,
                  borderColor: isSelected ? "#061224" : "#DCD7CC",
                }}
              >
                <Text
                  size={12}
                  weight={isSelected ? "bold" : "medium"}
                  color={isSelected ? "#FFFFFF" : "#444B54"}
                >
                  {c.full_name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Child Status Hero Card */}
      <Card
        style={{ padding: 18, overflow: "hidden" }}
      >
        <CardGlow />
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={`View child profile: ${selectedChild?.full_name || childFirstName}`}
          onPress={() => navigation.navigate("ChildProfile", { childId })}
          style={[s.row, { minHeight: 48 }]}
        >
          <Avatar source={selectedChild?.photo_url ? {uri:selectedChild.photo_url} : undefined} initials={(selectedChild?.full_name||'Child').split(' ').map(n=>n[0]).join('').slice(0,2)} size={48} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text size={18} weight="semibold" numberOfLines={2}>
              {selectedChild?.full_name || childFirstName}
            </Text>
            <Text size={13} color={colors.textSecondary} numberOfLines={2}>
              {[formatAge(selectedChild?.dob), groupName].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <ArrowRight size={18} color={colors.textSecondary} />
        </MotionPressable>
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={[attendanceBadgeText, attendanceSubText, "View attendance history"].filter(Boolean).join(". ")}
          onPress={() => navigation.navigate("AttendanceHistory")}
          style={[s.row, { flexWrap: "wrap", minHeight: 44, marginTop: 8, rowGap: 4 }]}
        >
          <Badge title={attendanceBadgeText} tone={attendanceTone} />
          {!!attendanceSubText && <Text size={13} color={colors.textSecondary}>{attendanceSubText}</Text>}
        </MotionPressable>
      </Card>

      {!!loadError && (
        <>
          <Notice tone="error">{loadError}</Notice>
          <Button title={dict.common.retry} variant="outline" onPress={loadDashboardData} />
        </>
      )}

      {/* Quick Actions */}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          rowGap: 12,
          marginTop: 16,
        }}
      >
        {actions.map((a) => (
          <Pressable
            key={a.label}
            accessibilityRole="button"
            onPress={a.run}
            style={{ alignItems: "center", gap: 4, width: compactShortcuts ? "32%" : "16%", minWidth: 0 }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 15,
                backgroundColor: a.bg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <a.Icon size={22} color="#132739" weight="fill" />
            </View>
            <Text size={12} color={colors.textSecondary} style={{ textAlign: "center" }}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Highlights Section */}
      <Section title={dict.home.todaysSnapshot} action={dict.common.viewAll} onPress={report} />

      {loading ? (
        <Card style={{ alignItems: "center", paddingVertical: 32 }}>
          <ActivityIndicator color="#061224" />
        </Card>
      ) : highlights.length > 0 ? (
        <View style={s.grid}>
          {highlights.map((h, idx) => (
            <Pressable
              key={idx}
              accessibilityRole="button"
              accessibilityLabel={h.label + ": " + h.title}
              onPress={report}
              style={{
                width: "48%",
                minHeight: 132,
                padding: 16,
                borderRadius: 23,
                backgroundColor: h.bg,
                overflow: "hidden",
                marginBottom: 12,
              }}
            >
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  right: -16,
                  bottom: -12,
                  opacity: 0.06,
                }}
              >
                <h.Icon size={83} color={h.ink} weight="fill" />
              </View>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: h.bg,
                  marginBottom: 8,
                  justifyContent: "center",
                }}
              >
                <h.Icon size={25} color={h.ink} weight="fill" />
              </View>
              <Text size={10} color={h.ink} numberOfLines={2} style={{ marginBottom: 5 }}>
                {h.label}
              </Text>
              <Text size={14} weight="medium" color={h.ink} numberOfLines={3}>
                {h.title}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Card style={{ padding: 18, marginBottom: 12 }}>
          <View style={s.row}>
            <Clock size={20} color="#858990" />
            <Text size={14} weight="medium" style={{ flexShrink: 1 }}>
              {dict.home.noReportYetTitle}
            </Text>
          </View>
        </Card>
      )}

      {latestMessage && (
        <Card
          style={{ marginTop: 16, padding: 16 }}
          onPress={() => {
            const chatWithId = latestMessage.sender_id === user?.id ? latestMessage.recipient_id : latestMessage.sender_id;
            const chatWithName = latestMessage.sender_id === user?.id ? (latestMessage.recipient_name || "Daycare staff") : (latestMessage.sender_name || "Daycare staff");
            const chatWithRole = latestMessage.sender_id === user?.id ? latestMessage.recipient_role : latestMessage.sender_role;
            navigation.navigate("CaregiverChat", {
              recipientId: chatWithId,
              recipientName: chatWithName,
              recipientRole: chatWithRole,
            });
          }}
        >
          <View style={s.row}>
            <ChatCircle size={22} color={colors.textSecondary} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text weight="semibold" numberOfLines={2}>
                {(latestMessage.sender_id === user?.id ? `To ${latestMessage.recipient_name || "staff"}` : latestMessage.sender_name) || "Daycare message"}
              </Text>
              <Text size={13} color={colors.textSecondary} numberOfLines={2}>
                {latestMessage.body}
              </Text>
            </View>
            <ArrowRight size={18} color={colors.textSecondary} />
          </View>
        </Card>
      )}

      {/* Upcoming Event Card from Database */}
      {upcomingEvent && (
        <Card
          style={{ marginTop: 24, borderColor: "#E3E5F5" }}
          onPress={() => navigation.navigate("EventDetail", { eventId: upcomingEvent.id })}
        >
          <View style={s.row}>
            <View
              style={{
                padding: 12,
                borderRadius: 14,
                backgroundColor: "#EDEBF7",
                alignItems: "center",
                minWidth: 54,
              }}
            >
              <Text size={10} color="#6566A0" weight="bold">
                {formatLocalizedDate(upcomingEvent.event_date, locale).split(" ")[0].slice(0, 4)}
              </Text>
              <Text size={20} color="#6566A0" weight="bold">
                {new Date(upcomingEvent.event_date).getDate()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text size={16} weight="medium">
                {upcomingEvent.title}
              </Text>
              <Text size={13} color="#747984">
                {upcomingEvent.event_time ? upcomingEvent.event_time : dict.common.today}
              </Text>
            </View>
            <ArrowRight size={24} color="#6566A0" />
          </View>
        </Card>
      )}

      {/* Monthly Tuition & Care Fees Card */}
      <Card
        tint="#F7F9FC"
        style={{
          marginTop: 20,
          padding: 16,
          borderColor: colors.borderCard,
        }}
      >
        <View style={[s.between, { flexWrap: "wrap", gap: 12, alignItems: "center" }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 140 }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: "#E8F0FE",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CreditCard size={22} color="#1E56A0" weight="fill" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text size={16} weight="bold" color={colors.textPrimary}>
                {dict.finances.title}
              </Text>
              <Text size={13} color={colors.textSecondary} style={{ marginTop: 2 }}>
                {dict.finances.subtitle}
              </Text>
            </View>
          </View>
          <Button
            title={dict.finances.downloadReceipt}
            variant="outline"
            onPress={() => navigation.navigate("ChildCareFees")}
            style={{ minHeight: 44, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: colors.bgSurface }}
          />
        </View>
      </Card>
    </Page>
  );
}

function HomeDaycareSwitcher() {
  const { user, workspaces, switchDaycare } = useAuth();
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const [busyId, setBusyId] = useState<number | null>(null);
  const [promptDaycareId, setPromptDaycareId] = useState<number | null>(null);
  const [passwordInput, setPasswordInput] = useState("");
  const [switchError, setSwitchError] = useState("");

  if (workspaces.length <= 1) {
    return user?.daycare_name ? (
      <Text size={13} color={colors.textSecondary} style={{ marginBottom: 16 }}>
        {user.daycare_name}
      </Text>
    ) : null;
  }

  const handleSelect = async (daycareId: number, withPassword?: string) => {
    if (busyId !== null || (daycareId === user?.daycare_id && !withPassword)) return;
    setBusyId(daycareId);
    setSwitchError("");
    try {
      const res = await switchDaycare(daycareId, withPassword);
      if (res.success) {
        setPromptDaycareId(null);
        setPasswordInput("");
      } else if (res.passwordRequired) {
        setPromptDaycareId(daycareId);
        setSwitchError("");
      } else {
        setSwitchError(res.error || (isAm ? "ዴይኬር መቀየር አልተቻለም" : "Could not switch daycare"));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={{ marginBottom: 16 }}>
      <Text size={11} weight="semibold" color={colors.textSecondary} style={{ marginBottom: 6 }}>
        {isAm ? "ንቁ ዴይኬር (ለመቀየር ይንኩ)" : "ACTIVE DAYCARE · TAP TO SWITCH"}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {workspaces.map((ws) => {
          const active = ws.current || ws.daycare_id === user?.daycare_id;
          return (
            <Pressable
              key={ws.daycare_id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              disabled={busyId !== null}
              onPress={() => void handleSelect(ws.daycare_id)}
              style={{
                paddingVertical: 6,
                paddingHorizontal: 12,
                borderRadius: 16,
                backgroundColor: active ? "#10263D" : "#F3EFE4",
                borderWidth: 1,
                borderColor: active ? "#10263D" : "#DCD7CC",
              }}
            >
              <Text size={12} weight={active ? "bold" : "medium"} color={active ? "#FFFFFF" : "#374151"}>
                {busyId === ws.daycare_id ? "..." : ws.daycare_name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {!!switchError && (
        <View style={{ marginTop: 8 }}>
          <Notice tone="error">{switchError}</Notice>
        </View>
      )}
      {promptDaycareId !== null && (
        <Card style={{ marginTop: 10, padding: 12 }}>
          <Text size={12} weight="semibold" style={{ marginBottom: 6 }}>
            {isAm ? "ወደዚህ ዴይኬር ለመግባት የይለፍ ቃልዎን ያረጋግጡ፦" : "Confirm your password for this daycare:"}
          </Text>
          <TextInput
            secureTextEntry
            value={passwordInput}
            onChangeText={setPasswordInput}
            placeholder="••••••••"
            style={{
              borderWidth: 1,
              borderColor: "#DCD7CC",
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 8,
              backgroundColor: "#FFFFFF",
              marginBottom: 8,
            }}
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button
              title={isAm ? "ቀይር" : "Switch"}
              disabled={busyId !== null || !passwordInput}
              onPress={() => void handleSelect(promptDaycareId, passwordInput)}
              style={{ flex: 1, minHeight: 38 }}
            />
            <Button
              title={isAm ? "ተው" : "Cancel"}
              variant="secondary"
              disabled={busyId !== null}
              onPress={() => { setPromptDaycareId(null); setPasswordInput(""); setSwitchError(""); }}
              style={{ minHeight: 38 }}
            />
          </View>
        </Card>
      )}
    </View>
  );
}
