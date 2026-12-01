import React, { useState, useEffect, useCallback } from "react";
import { View, Pressable, ScrollView, ActivityIndicator } from "react-native";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { Clock } from "phosphor-react-native/src/icons/Clock";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { ForkKnife } from "phosphor-react-native/src/icons/ForkKnife";
import { Moon } from "phosphor-react-native/src/icons/Moon";
import { Smiley } from "phosphor-react-native/src/icons/Smiley";
import { ArrowClockwise } from "phosphor-react-native/src/icons/ArrowClockwise";
import {
  Page,
  Text,
  Card,
  Avatar,
  Badge,
  Button,
  Notice,
  s,
} from "../../components/design/System";
import { useRemoteResource } from "../../hooks/useRemoteResource";
import { useChild } from "../../context/ChildContext";
import { getChildReports, DailyReportSummary } from "../../api/parentApi";
import { useLanguage } from "../../context/LanguageContext";
import { formatLocalizedDate, translateMood } from "../../i18n";

export function ReportsHistoryScreen({ navigation, route }: any) {
  const { dict, locale, t } = useLanguage();
  const { selectedChild:activeChild, childrenList } = useChild();
  const childId = route?.params?.childId || activeChild?.id;
  const selectedChild=childrenList.find(c=>c.id===childId)||(activeChild?.id===childId?activeChild:null);
  const childName = selectedChild?.full_name
    ? selectedChild.full_name.split(" ")[0]
    : dict.home.selectedChild;
  const groupName = selectedChild?.group_name || dict.child.classroom;

  const [filterMonth, setFilterMonth] = useState("All");
  const {
    data: reports,
    loading,
    refreshing,
    loaded,
    error,
    refresh: loadReports,
  } = useRemoteResource<DailyReportSummary[]>(
    `archive:${childId ?? "none"}`,
    () => (childId ? getChildReports(childId) : Promise.resolve([])),
    [],
  );
  useEffect(() => {
    const remove = navigation.addListener?.("focus", loadReports);
    return () => remove?.();
  }, [navigation, loadReports]);
  const formatDate = (dateStr: string) =>
    formatLocalizedDate(dateStr, locale, { includeWeekday: true, includeYear: true });

  // Month filters
  const months = [
    { key: "All", label: dict.common.all },
    { key: "This Month", label: locale === "am" ? "በዚህ ወር" : "This Month" },
    { key: "Last Month", label: locale === "am" ? "ባለፈው ወር" : "Last Month" },
  ];
  const now = new Date();
  const thisMonthIdx = now.getMonth();
  const thisYear = now.getFullYear();

  const filtered = reports.filter((r) => {
    if (filterMonth === "All") return true;
    const rDate = new Date(r.report_date);
    if (filterMonth === "This Month") {
      return (
        rDate.getMonth() === thisMonthIdx && rDate.getFullYear() === thisYear
      );
    }
    if (filterMonth === "Last Month") {
      const prevMonth = thisMonthIdx === 0 ? 11 : thisMonthIdx - 1;
      const prevYear = thisMonthIdx === 0 ? thisYear - 1 : thisYear;
      return rDate.getMonth() === prevMonth && rDate.getFullYear() === prevYear;
    }
    return true;
  });

  return (
    <Page
      title={dict.reports.historyTab}
      subtitle={childName}
      back
      tabs
      activeTab="Reports"
      refreshing={refreshing}
      onRefresh={loadReports}
    >
      {!childId && <Notice>{dict.common.noData}</Notice>}
      {error ? (
        <>
          <Notice tone="error">{error}</Notice>
          <Button title={dict.common.retry} onPress={loadReports} />
        </>
      ) : null}
      {/* Child Summary Card */}
      <Card tint="#F1F0F5" style={{ padding: 16, marginBottom: 16 }}>
        <View style={s.row}>
          <Avatar source={selectedChild?.photo_url ? {uri: selectedChild.photo_url} : undefined} initials={selectedChild?.full_name?.slice(0, 2)} size={54} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text size={19} weight="semibold">
              {selectedChild?.full_name || childName}
            </Text>
            <Text size={12} color="#767C86">
              {groupName}
            </Text>
          </View>
          <Badge title={`${reports.length}`} tone="neutral" />
        </View>
      </Card>

      {/* Filter Tabs */}
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 18 }}>
        {months.map((m) => {
          const isSelected = filterMonth === m.key;
          return (
            <Pressable
              key={m.key}
              onPress={() => setFilterMonth(m.key)}
              style={{
                paddingVertical: 7,
                paddingHorizontal: 14,
                borderRadius: 20,
                backgroundColor: isSelected ? "#061224" : "#EDEAE3",
              }}
            >
              <Text
                size={12}
                weight={isSelected ? "bold" : "medium"}
                color={isSelected ? "#FFFFFF" : "#555E69"}
              >
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error && !loaded ? null : loading ? (
        <Card style={{ alignItems: "center", paddingVertical: 40 }}>
          <ActivityIndicator color="#061224" />
          <Text size={13} color="#858A93" style={{ marginTop: 12 }}>
            {dict.common.loading}
          </Text>
        </Card>
      ) : filtered.length > 0 ? (
        filtered.map((item) => (
          <Card
            key={item.id}
            onPress={() =>
              navigation.navigate("FullDailyReport", {
                reportId: item.id,
                childId: selectedChild?.id,
              })
            }
            style={{ marginBottom: 12, padding: 16 }}
          >
            <View style={[s.between, { marginBottom: 8 }]}>
              <View style={s.row}>
                <CalendarBlank size={16} color="#7E8793" />
                <Text size={15} weight="semibold" style={{ marginLeft: 6 }}>
                  {formatDate(item.report_date)}
                </Text>
              </View>
              <Badge
                title={item.mood ? translateMood(item.mood, dict) : dict.common.status.completed}
                tone="green"
              />
            </View>

            <View style={[s.row, { marginTop: 6, flexWrap: "wrap", gap: 14 }]}>
              {item.sleep_duration_min ? (
                <View style={s.row}>
                  <Moon size={14} color="#6745AF" />
                  <Text size={12} color="#6745AF" style={{ marginLeft: 4 }}>
                    {t("common.minutesShort", { count: item.sleep_duration_min })}
                  </Text>
                </View>
              ) : null}

              {item.caregiver_name ? (
                <Text size={12} color="#7B828F">
                  {item.caregiver_name}
                </Text>
              ) : null}
            </View>

            <View
              style={[
                s.between,
                {
                  marginTop: 12,
                  borderTopWidth: 1,
                  borderTopColor: "#EDEAE4",
                  paddingTop: 8,
                },
              ]}
            >
              <Text size={12} color="#7B828F">
                {dict.home.openFullReport}
              </Text>
              <ArrowRight size={18} color="#061224" />
            </View>
          </Card>
        ))
      ) : (
        <Card
          style={{
            alignItems: "center",
            paddingVertical: 36,
            paddingHorizontal: 20,
          }}
        >
          <CalendarBlank
            size={32}
            color="#8A929E"
            style={{ marginBottom: 12 }}
          />
          <Text
            size={17}
            weight="semibold"
            style={{ textAlign: "center", marginBottom: 6 }}
          >
            {dict.reports.emptyTitle}
          </Text>
          <Text
            size={13}
            color="#7B828F"
            style={{ textAlign: "center", lineHeight: 18 }}
          >
            {dict.reports.emptyBody}
          </Text>
        </Card>
      )}
    </Page>
  );
}
