import React, { useState, useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { MapPin } from "phosphor-react-native/src/icons/MapPin";
import { UsersThree } from "phosphor-react-native/src/icons/UsersThree";
import { Bell } from "phosphor-react-native/src/icons/Bell";
import { ChatCircle } from "phosphor-react-native/src/icons/ChatCircle";
import { CheckCircle } from "phosphor-react-native/src/icons/CheckCircle";
import {
  Page,
  Text,
  Card,
  Avatar,
  Badge,
  Section,
  Button,
  Notice,
  s,
} from "../../components/design/System";
import { useRemoteResource } from "../../hooks/useRemoteResource";
import { artwork } from "../../theme/assets";
import { useDesign } from "../../context/DesignContext";
import { useLanguage } from "../../context/LanguageContext";
import { formatLocalizedDate } from "../../i18n";
import { getDaycareEvents, CalendarEvent } from "../../api/parentApi";

export function EventDetailScreen({ navigation, route }: any) {
  const { dict, locale } = useLanguage();
  const eventId = route.params?.eventId ?? route.params?.eventData?.id;
  const {
    data: event,
    loading,
    refreshing,
    error,
    refresh,
  } = useRemoteResource<CalendarEvent | null>(
    `event:${eventId ?? "none"}`,
    async () => {
      if (!eventId) return null;
      const events = await getDaycareEvents(true);
      return events.find((item) => item.id === eventId) || null;
    },
    null,
  );

  const { reminders, toggleReminder, persistenceError } = useDesign();

  if (loading) {
    return (
      <Page title={dict.calendar.eventDetailTitle} back tabs activeTab="Calendar" refreshing={refreshing} onRefresh={refresh}>
        <Card style={{ alignItems: "center", paddingVertical: 40 }}>
          <ActivityIndicator color="#061224" />
          <Text size={13} color="#7E828A" style={{ marginTop: 10 }}>
            {dict.common.loading}
          </Text>
        </Card>
      </Page>
    );
  }

  if (!event) {
    return (
      <Page title={dict.calendar.eventDetailTitle} back tabs activeTab="Calendar" refreshing={refreshing} onRefresh={refresh}>
        <Card style={{ padding: 24, alignItems: "center" }}>
          <Text size={15} weight="medium">
            {error || dict.errors.notFound}
          </Text>
          {error ? <Button title={dict.common.retry} onPress={refresh} /> : null}
        </Card>
      </Page>
    );
  }

  const reminded = reminders.includes(event.id);
  const formattedDate = formatLocalizedDate(event.event_date, locale, { includeWeekday: true, includeYear: true });

  return (
    <Page title={dict.calendar.eventDetailTitle} back tabs activeTab="Calendar" refreshing={refreshing} onRefresh={refresh}>
      {!!error && <Notice tone="error">{error}</Notice>}
      {!!persistenceError && <Notice>{persistenceError}</Notice>}
      <Card>
        <View style={s.between}>
          <Text size={21} weight="semibold" style={{ flex: 1 }}>
            {event.title}
          </Text>
          <Badge title={event.event_type.replace("_", " ")} tone="neutral" />
        </View>
        <View style={[s.row, { marginTop: 16 }]}>
          <CalendarBlank size={18} color="#858A93" />
          <Text size={14} color="#555E69" style={{ marginLeft: 8 }}>
            {formattedDate}
          </Text>
        </View>
        {event.event_time ? (
          <View style={[s.row, { marginTop: 8 }]}>
            <Text size={14} color="#555E69" style={{ marginLeft: 26 }}>
              {dict.calendar.whenLabel}: {event.event_time}
            </Text>
          </View>
        ) : null}
      </Card>

      <Section title={dict.calendar.notesLabel} />
      <Card>
        <Text size={14} color="#2D3748" style={{ lineHeight: 22 }}>
          {event.description || dict.common.noData}
        </Text>
      </Card>

      <Section title={dict.finances.reminderSettings} />
      <Card>
        <View style={{ gap: 12 }}>
          <View style={[s.row, { minWidth: 0 }]}>
            <Bell size={20} color={reminded ? "#2D6A4F" : "#8A909B"} />
            <Text size={14} weight="medium" style={{ marginLeft: 10, flex: 1 }}>
              {reminded
                ? (locale === "am" ? "በማስታወሻዎ ውስጥ ተቀምጧል" : "Saved in your event reminders")
                : (locale === "am" ? "ይህን ዝግጅት ለማስታወስ ያስቀምጡ" : "Save this event to your reminders")}
            </Text>
          </View>
          <Button
            title={reminded ? (locale === "am" ? "አጥፋ" : "Turn Off") : dict.common.save}
            variant={reminded ? "outline" : "primary"}
            onPress={() => toggleReminder(event.id)}
            style={{ minHeight: 44, paddingHorizontal: 14, alignSelf: "stretch", maxWidth: "100%" }}
          />
        </View>
      </Card>

      <Button
        title={dict.messages.startChat}
        icon={ChatCircle}
        variant="secondary"
        onPress={() =>
          navigation.navigate("MainTabs", {
            screen: "Messages",
            params: { tab: "Messages" },
          })
        }
        style={{ marginTop: 24, marginBottom: 20 }}
      />
    </Page>
  );
}
