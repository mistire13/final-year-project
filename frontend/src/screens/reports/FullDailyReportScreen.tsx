import React, { useEffect, useState } from "react";
import { View, ActivityIndicator, Pressable, Image, Modal } from "react-native";
import { SignIn } from "phosphor-react-native/src/icons/SignIn";
import { SignOut } from "phosphor-react-native/src/icons/SignOut";
import { ForkKnife } from "phosphor-react-native/src/icons/ForkKnife";
import { Moon } from "phosphor-react-native/src/icons/Moon";
import { Palette } from "phosphor-react-native/src/icons/Palette";
import { PuzzlePiece } from "phosphor-react-native/src/icons/PuzzlePiece";
import { Tree } from "phosphor-react-native/src/icons/Tree";
import { Smiley } from "phosphor-react-native/src/icons/Smiley";
import { ChatCircle } from "phosphor-react-native/src/icons/ChatCircle";
import { ArrowClockwise } from "phosphor-react-native/src/icons/ArrowClockwise";
import { Heart } from "phosphor-react-native/src/icons/Heart";
import { CheckCircle } from "phosphor-react-native/src/icons/CheckCircle";
import {
  Page,
  Text,
  Card,
  Avatar,
  Badge,
  Section,
  Button,
  s,
  Notice,
} from "../../components/design/System";
import { useRemoteResource } from "../../hooks/useRemoteResource";
import { useChild } from "../../context/ChildContext";
import { useLanguage } from "../../context/LanguageContext";
import {
  formatLocalizedDate,
  translateMealType,
  translateMood,
  translatePortion,
  translateStatus,
} from "../../i18n";
import {
  getDailyReport,
  getChildReports,
  DetailedDailyReport,
} from "../../api/parentApi";

export function FullDailyReportScreen({ navigation, route }: any) {
  const { dict, locale, t } = useLanguage();
  const { selectedChild, childrenList } = useChild();
  const [previewPhoto, setPreviewPhoto] = useState<{ uri: string; label: string } | null>(null);
  const targetReportId = route.params?.reportId;
  const childId = route.params?.childId || selectedChild?.id;

  const {
    data: report,
    loading,
    refreshing,
    error,
    refresh: loadReport,
  } = useRemoteResource<DetailedDailyReport | null>(
    `report:${targetReportId ?? "latest"}:${childId ?? "none"}`,
    async () => {
      if (targetReportId) return getDailyReport(targetReportId);
      if (!childId) return null;
      const summaries = await getChildReports(childId);
      return summaries.length ? getDailyReport(summaries[0].id) : null;
    },
    null,
  );
  const emptyState = !loading && !report && !error;
  const reportChild =
    childrenList.find((c) => c.id === report?.child_id) || selectedChild;
  const childName = reportChild?.full_name || dict.home.selectedChild;
  const groupName = reportChild?.group_name || dict.child.classroom;

  const formatDate = (dateStr?: string) =>
    dateStr ? formatLocalizedDate(dateStr, locale, { includeWeekday: true, includeYear: true }) : "";

  if (!childId && !targetReportId) return <Page title={dict.reports.fullReportTitle} back><Notice>{dict.common.noData}</Notice></Page>;

  if (loading) {
    return (
      <Page title={dict.reports.fullReportTitle} back tabs activeTab="Reports">
        <Card style={{ alignItems: "center", paddingVertical: 40 }}>
          <ActivityIndicator color="#061224" />
          <Text size={14} color="#858A93" style={{ marginTop: 12 }}>
            {dict.common.loading}
          </Text>
        </Card>
      </Page>
    );
  }

  if (emptyState || (!loading && !report && !error)) {
    return (
      <Page title={dict.reports.fullReportTitle} back tabs activeTab="Reports">
        <Card
          style={{
            alignItems: "center",
            paddingVertical: 36,
            paddingHorizontal: 20,
          }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: "#FFF7CF",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <ForkKnife size={30} color="#DD7B13" />
          </View>
          <Text
            size={18}
            weight="semibold"
            style={{ textAlign: "center", marginBottom: 8 }}
          >
            {dict.reports.emptyTitle}
          </Text>
          <Text
            size={14}
            color="#7B818D"
            style={{ textAlign: "center", lineHeight: 20, marginBottom: 20 }}
          >
            {dict.reports.emptyBody}
          </Text>
          <View style={{ width: "100%", gap: 10 }}>
            <Button
              title={dict.reports.historyTab}
              onPress={() => navigation.navigate("ReportsHistory", { childId })}
            />
            <Button
              title={dict.common.refresh}
              icon={ArrowClockwise}
              variant="secondary"
              onPress={loadReport}
            />
          </View>
        </Card>
      </Page>
    );
  }

  if (!report) {
    return (
      <Page title={dict.reports.fullReportTitle} back tabs activeTab="Reports">
        <Card style={{ alignItems: "center", paddingVertical: 32 }}>
          <Notice tone="error">{error || dict.errors.notFound}</Notice>
          <Button
            title={dict.common.retry}
            icon={ArrowClockwise}
            onPress={loadReport}
            style={{ marginTop: 16 }}
          />
        </Card>
      </Page>
    );
  }

  return (
    <Page
      title={locale === "am" ? `የ${childName} ቀን` : `${childName}’s Day`}
      subtitle={formatDate(report.report_date)}
      back
      tabs
      activeTab="Reports"
      refreshing={refreshing}
      onRefresh={loadReport}
    >
      {!!error && <Notice tone="error">{error}</Notice>}
      {/* Child & Caregiver Banner */}
      <Card tint="#F2F0F8">
        <View style={s.row}>
          <Avatar source={reportChild?.photo_url ? { uri: reportChild.photo_url } : undefined} initials={childName.slice(0, 2).toUpperCase()} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <View style={[s.between, { flexWrap: "wrap", gap: 6 }]}>
              <Text size={18} weight="semibold">
                {childName}
              </Text>
              <Badge
                title={report.session === "midday" ? dict.reports.middayUpdate : dict.reports.endOfDaySummary}
                tone={report.session === "midday" ? "neutral" : "green"}
              />
            </View>
            <Text size={13} color="#7B7F89" style={{ marginTop: 2 }}>
              {groupName} · {report.caregiver_name || dict.tabs.Staff}
            </Text>
          </View>
        </View>
      </Card>

      {report.photo_url ? (
        <>
          <Section title={dict.reports.photosSection} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dict.reports.photosSection}
            onPress={() => setPreviewPhoto({ uri: report.photo_url!, label: dict.reports.photosSection })}
          >
            <Card style={{ padding: 0, overflow: "hidden", borderRadius: 16 }}>
              <Image
                source={{ uri: report.photo_url }}
                style={{ width: "100%", height: 230, borderRadius: 16 }}
                resizeMode="cover"
              />
            </Card>
          </Pressable>
        </>
      ) : null}

      {/* Meals & Nutrition Section */}
      <Section title={dict.reports.mealsSection} />
      <Card>
        {report.meals && report.meals.length > 0 ? (
          report.meals.map((m, idx) => (
            <View key={m.id || idx}>
              <View style={[s.row, { paddingVertical: 8 }]}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: "#FFF7CF",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ForkKnife size={18} color="#DD7B13" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text weight="semibold" size={14}>
                    {translateMealType(m.meal_type, dict) || dict.reports.mealsSection}
                  </Text>
                  {!!m.description && (
                    <Text size={13} color="#606B74" style={{ marginTop: 2 }}>
                      {m.description}
                    </Text>
                  )}
                </View>
                {m.portion && (
                  <Badge title={translatePortion(m.portion, dict)} tone="neutral" />
                )}
              </View>
              {m.photo_url ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={translateMealType(m.meal_type, dict) || dict.reports.mealsSection}
                  onPress={() =>
                    setPreviewPhoto({
                      uri: m.photo_url!,
                      label: translateMealType(m.meal_type, dict) || dict.reports.mealsSection,
                    })
                  }
                  style={{ marginBottom: 10, marginLeft: 48 }}
                >
                  <Image
                    source={{ uri: m.photo_url }}
                    style={{ width: "100%", height: 180, borderRadius: 12 }}
                    resizeMode="cover"
                  />
                </Pressable>
              ) : null}
              {idx < report.meals.length - 1 && <View style={s.divider} />}
            </View>
          ))
        ) : (
          <Text color="#7B818D" size={13}>
            {dict.common.noData}
          </Text>
        )}

        {report.meals && report.meals.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dict.home.askAiGuide}
            onPress={() => {
              const mealsSummary = report.meals
                .map((m) => `${translateMealType(m.meal_type, dict)}: ${m.description || ""}`)
                .join(", ");
              const dinnerPrompt =
                locale === "am"
                  ? `ዛሬ ${childName} በዴይኬር (${mealsSummary}) በልቷል። ለማታ እቤት ውስጥ ምን ቀላል እና ተስማሚ እራት ላዘጋጅለት?`
                  : `Today ${childName} had ${mealsSummary} at daycare. Can you suggest a balanced, easy dinner idea for home to complement what they ate?`;
              navigation.navigate("AIGuide", {
                initialPrompt: dinnerPrompt,
              });
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: "#FFF9E6",
              borderColor: "#F4E0A5",
              borderWidth: 1,
              borderRadius: 14,
              padding: 12,
              marginTop: 12,
              gap: 8,
            }}
          >
            <ForkKnife size={18} color="#D78B23" weight="bold" />
            <Text
              size={13}
              weight="semibold"
              color="#A86308"
              style={{ flex: 1 }}
            >
              {locale === "am" ? "በዛሬ ምግብ መሰረት የእራት ሀሳብ ከ AI ጠይቅ →" : "Get dinner ideas based on today’s meals →"}
            </Text>
          </Pressable>
        )}
      </Card>

      {/* Nap & Rest Section */}
      <Section title={dict.reports.sleepSection} />
      <Card>
        <View style={s.row}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: "#F1EDF6",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Moon size={18} color="#6745AF" />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text weight="semibold" size={14}>
              {report.sleep_duration_min
                ? t("common.minutesShort", { count: report.sleep_duration_min })
                : dict.reports.sleepSection}
            </Text>
            <Text size={13} color="#606B74" style={{ marginTop: 2 }}>
              {report.sleep_notes || dict.common.noData}
            </Text>
          </View>
        </View>
        {report.sleep_photo_url ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dict.reports.sleepSection}
            onPress={() =>
              setPreviewPhoto({
                uri: report.sleep_photo_url!,
                label: dict.reports.sleepSection,
              })
            }
            style={{ marginTop: 12 }}
          >
            <Image
              source={{ uri: report.sleep_photo_url }}
              style={{ width: "100%", height: 180, borderRadius: 12 }}
              resizeMode="cover"
            />
          </Pressable>
        ) : null}
      </Card>

      {/* Learning & Activities Section */}
      <Section title={dict.reports.activitiesSection} />
      <Card>
        {report.activities && report.activities.length > 0 ? (
          report.activities.map((a, idx) => (
            <View key={a.id || idx}>
              <View style={[s.row, { paddingVertical: 8 }]}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: "#E8F6F3",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <PuzzlePiece size={18} color="#008794" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text weight="semibold" size={14}>
                    {translateStatus(a.activity_type || "activity", dict)}
                  </Text>
                  {!!a.description && (
                    <Text size={13} color="#606B74" style={{ marginTop: 2 }}>
                      {a.description}
                    </Text>
                  )}
                  {a.location && (
                    <Text size={11} color="#8A909B" style={{ marginTop: 2 }}>
                      {locale === "am" ? `ቦታ፦ ${translateStatus(a.location, dict)}` : `Location: ${a.location}`}
                    </Text>
                  )}
                </View>
              </View>
              {a.photo_url ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={translateStatus(a.activity_type || "activity", dict)}
                  onPress={() =>
                    setPreviewPhoto({
                      uri: a.photo_url!,
                      label: translateStatus(a.activity_type || "activity", dict),
                    })
                  }
                  style={{ marginBottom: 10, marginLeft: 48 }}
                >
                  <Image
                    source={{ uri: a.photo_url }}
                    style={{ width: "100%", height: 180, borderRadius: 12 }}
                    resizeMode="cover"
                  />
                </Pressable>
              ) : null}
              {idx < report.activities.length - 1 && <View style={s.divider} />}
            </View>
          ))
        ) : (
          <Text color="#7B818D" size={13}>
            {locale === "am" ? "ለዚህ ቀን የተመዘገበ የተለየ ተግባር የለም።" : "No specific activity items logged for this day."}
          </Text>
        )}
      </Card>

      {/* Observations & Behavior Summary */}
      <Section title={dict.reports.moodSection} />
      <Card>
        <View style={{ paddingVertical: 6 }}>
          <Text size={12} color="#7B818D">
            {dict.reports.moodSection}
          </Text>
          <Text weight="medium" style={{ marginTop: 3 }}>
            {report.mood
              ? translateMood(report.mood, dict)
              : dict.reports.moodCalm}
          </Text>
        </View>
        {report.behavior_notes ? (
          <>
            <View style={s.divider} />
            <View style={{ paddingVertical: 6 }}>
              <Text size={12} color="#7B818D">
                {dict.reports.caregiverNoteSection}
              </Text>
              <Text weight="medium" style={{ marginTop: 3 }}>
                {report.behavior_notes}
              </Text>
            </View>
          </>
        ) : null}
        {report.general_observations ? (
          <>
            <View style={s.divider} />
            <View style={{ paddingVertical: 6 }}>
              <Text size={12} color="#7B818D">
                {dict.reports.caregiverNoteSection}
              </Text>
              <Text weight="medium" style={{ marginTop: 3 }}>
                {report.general_observations}
              </Text>
            </View>
          </>
        ) : null}
      </Card>

      {/* Caregiver Note Footer Card */}
      <Card tint="#0C263E" style={{ marginTop: 24 }}>
        <View style={s.row}>
          <Avatar source={report.caregiver_photo_url ? { uri: report.caregiver_photo_url } : undefined} initials={report.caregiver_name?.slice(0, 2)} size={38} />
          <View>
            <Text color="#fff" weight="medium">
              {dict.reports.caregiverNoteSection}
            </Text>
            <Text color="#BDC9D7" size={12}>
              {report.caregiver_name?.replace(/\s*\(Director\)/i, "") || dict.tabs.Staff}
            </Text>
          </View>
        </View>
        <Text
          color="#E4EAF1"
          size={14}
          style={{ marginTop: 14, lineHeight: 20 }}
        >
          {report.general_observations ||
            report.behavior_notes ||
            dict.common.noData}
        </Text>
      </Card>

      <Button
        title={dict.messages.startChat}
        icon={ChatCircle}
        onPress={() =>
          navigation.navigate("MainTabs", {
            screen: "Messages",
            params: { tab: "Messages" },
          })
        }
        style={{ marginTop: 24, marginBottom: 20 }}
      />
      <Modal
        visible={!!previewPhoto}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewPhoto(null)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(6,18,36,0.92)", justifyContent: "center", padding: 20 }}>
          {previewPhoto ? (
            <>
              <Text color="#FFFFFF" size={16} weight="bold" style={{ textAlign: "center", marginBottom: 12 }}>
                {previewPhoto.label}
              </Text>
              <Image
                source={{ uri: previewPhoto.uri }}
                style={{ width: "100%", height: "68%", borderRadius: 16 }}
                resizeMode="contain"
              />
              <Button
                title={dict.common.close}
                variant="secondary"
                onPress={() => setPreviewPhoto(null)}
                style={{ marginTop: 18 }}
              />
            </>
          ) : null}
        </View>
      </Modal>
    </Page>
  );
}
