import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, Pressable, ActivityIndicator } from "react-native";
import { MagnifyingGlass } from "phosphor-react-native/src/icons/MagnifyingGlass";
import { SpeakerHigh } from "phosphor-react-native/src/icons/SpeakerHigh";
import { CaretRight } from "phosphor-react-native/src/icons/CaretRight";
import { colors } from "../../theme/tokens";
import {
  Page,
  Text,
  Card,
  Avatar,
  Button,
  Field,
  Notice,
  s,
} from "../../components/design/System";
import { artwork } from "../../theme/assets";
import { useRealtime } from "../../hooks/useRealtime";
import { useLanguage } from "../../context/LanguageContext";
import { formatLocalizedDate, formatLocalizedTime, translateApiError } from "../../i18n";
import {
  getDirectMessages,
  getAnnouncements,
  getCommunicationContacts,
  DirectMessage,
  DaycareAnnouncement,
  CommunicationContact,
} from "../../api/parentApi";

interface ChatThreadSummary {
  id: number;
  recipientId: number;
  name: string;
  role: string;
  message: string;
  time: string;
  unread: number;
  photo?: any;
}

export function MessagesScreen({ navigation, route }: any) {
  const { dict, locale } = useLanguage();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"Messages" | "Announcements" | "Meal Plans">("Messages");
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [announcements, setAnnouncements] = useState<DaycareAnnouncement[]>([]);
  const [contacts, setContacts] = useState<CommunicationContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const requestRevision = useRef(0);
  const lastFetchAt = useRef(0);
  const hasLoaded = useRef(false);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    if (["Messages", "Announcements", "Meal Plans"].includes(route?.params?.tab)) setTab(route.params.tab);
  }, [route?.params?.tab]);

  const loadData = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && hasLoaded.current && now - lastFetchAt.current < 1500) {
      return;
    }
    lastFetchAt.current = now;
    const revision = ++requestRevision.current;
    try {
      if (!hasLoaded.current) setLoading(true);
      setLoadError("");
      const [msgData, annData, contactsData] = await Promise.all([
        getDirectMessages(),
        getAnnouncements(),
        getCommunicationContacts(),
      ]);
      if (revision !== requestRevision.current) return;
      setMessages(msgData);
      setAnnouncements(annData);
      setContacts(contactsData);
      hasLoaded.current = true;
    } catch (err) {
      if (revision !== requestRevision.current) return;
      setLoadError(translateApiError(err, dict));
    } finally {
      if (revision === requestRevision.current) setLoading(false);
    }
  }, [dict]);

  useEffect(() => {
    void loadData(true);
    const unsubscribe = navigation.addListener?.("focus", () => {
      void loadData(false);
    });
    return () => {
      requestRevision.current++;
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [navigation, loadData]);
  useRealtime(event => {
    if ((event.type === 'ready' && event.reconnected) || event.type === 'message.changed' || event.type === 'message.read' ||
      (event.type === 'resource.changed' && event.resource === 'announcements')) void loadData(true);
  });

  const formatTime = (iso?: string) => formatLocalizedTime(iso, locale);

  // Build threads from contacts and database messages (F07 fix: dynamically target real daycare staff)
  const threads: ChatThreadSummary[] = [];

  if (contacts.length > 0) {
    contacts.forEach((contact, idx) => {
      const contactMsgs = messages
        .filter((m) => m.sender_id === contact.id || m.recipient_id === contact.id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      const latest = contactMsgs[0];
      const isCaregiver = contact.role === "caregiver";

      threads.push({
        id: idx + 1,
        recipientId: contact.id,
        name: contact.name,
        role: contact.title || (isCaregiver ? "Caregiver" : "Daycare office"),
        message: latest?.body || "",
        time: latest ? formatTime(latest.created_at) : "",
        unread: contactMsgs.filter((m) => !m.read_at && m.sender_id === contact.id).length,
        photo: isCaregiver ? artwork.caregiver : undefined,
      });
    });
  }

  const query = search.trim().toLowerCase();

  const visibleThreads = threads.filter((t) =>
    (t.name + " " + t.message + " " + t.role).toLowerCase().includes(query)
  );

  const visibleAnnouncements = announcements.filter((a) =>
    (a.title + " " + a.body + " " + (a.author_name || "")).toLowerCase().includes(query)
  );

  const visibleNotices = tab === "Meal Plans"
    ? visibleAnnouncements.filter((item) =>
        item.announcement_type === "meal_plan" || /meal|menu|lunch|snack/i.test(item.title + " " + item.body),
      )
    : visibleAnnouncements;

  return (
    <Page title={dict.messages.title} refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadData().finally(() => setRefreshing(false)); }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
        {([
          ["Messages", dict.messages.chatsTab],
          ["Announcements", dict.messages.announcementsTab],
          ["Meal Plans", dict.messages.mealPlansTab],
        ] as const).map(([key, label]) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: tab === key }}
            onPress={() => setTab(key)}
            style={{
              flexGrow: 1,
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 20,
              backgroundColor: tab === key ? colors.bgNavy : colors.bgMuted,
            }}
          >
            <Text
              size={12.5}
              numberOfLines={1}
              color={tab === key ? colors.textWhite : colors.textSecondary}
              weight="semibold"
              style={{ textAlign: "center" }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Field
        icon={MagnifyingGlass}
        placeholder={dict.common.search}
        value={search}
        onChangeText={setSearch}
      />

      {loading ? (
        <ActivityIndicator accessibilityLabel={dict.common.loading} color={colors.bgNavy} />
      ) : loadError ? (
        <>
          <Notice tone="error">{loadError}</Notice>
          <Button title={dict.common.retry} variant="secondary" onPress={() => void loadData(true)} />
        </>
      ) : tab === "Messages" ? (
        visibleThreads.length ? visibleThreads.map((thread) => (
          <Card
            key={thread.id}
            onPress={() => navigation.navigate("CaregiverChat", {
              threadId: thread.id,
              recipientId: thread.recipientId,
              recipientName: thread.name,
              recipientRole: contacts.find(contact => contact.id === thread.recipientId)?.role,
            })}
            style={{ marginBottom: 10, padding: 14 }}
          >
            <View style={[s.row, { alignItems: "flex-start" }]}>
              <Avatar source={thread.photo} initials={thread.name.slice(0, 2).toUpperCase()} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text size={16} weight="semibold" numberOfLines={2}>{thread.name}</Text>
                <Text size={12} color={colors.textSecondary} numberOfLines={2}>
                  {[thread.role, thread.time].filter(Boolean).join(" · ")}
                </Text>
                {!!thread.message && (
                  <Text size={13} color={colors.textSecondary} numberOfLines={2} style={{ marginTop: 4 }}>
                    {thread.message}
                  </Text>
                )}
              </View>
              {thread.unread > 0 && (
                <View
                  accessibilityLabel={`${thread.unread} unread messages`}
                  style={{
                    backgroundColor: colors.statusReadyBg,
                    paddingHorizontal: 7,
                    paddingVertical: 3,
                    borderRadius: 12,
                  }}
                >
                  <Text size={11} weight="bold">{thread.unread > 99 ? "99+" : thread.unread}</Text>
                </View>
              )}
            </View>
          </Card>
        )) : (
          <Notice>{dict.messages.noChatsBody}</Notice>
        )
      ) : (
        <>
          {tab === "Meal Plans" && (
            <Button
              title={dict.home.askAiGuide}
              variant="secondary"
              onPress={() => navigation.navigate("AIGuide", {
                initialPrompt:
                  locale === "am"
                    ? "በዴይኬሩ የሳምንት የምግብ ዝርዝር መሰረት ማታ እቤት ውስጥ ምን ቀላል እራት ብንሰራ ጥሩ ነው?"
                    : "Based on our daycare's weekly menu, can you suggest easy, balanced dinner ideas to balance what my child eats during the day?",
              })}
              style={{ marginBottom: 12 }}
            />
          )}
          {visibleNotices.length ? visibleNotices.map((item) => {
            const mealPlan = item.announcement_type === "meal_plan";
            return (
              <Card
                key={item.id}
                onPress={() => navigation.navigate("AnnouncementDetail", { announcementId: item.id })}
                tint={mealPlan ? colors.pastelGreen : colors.pastelYellow}
                style={{ marginBottom: 10, padding: 14, borderColor: colors.borderCard }}
              >
                <View style={s.row}>
                  <SpeakerHigh size={20} color={mealPlan ? colors.pastelGreenText : colors.pastelYellowText} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text size={15} weight="semibold" numberOfLines={2}>{item.title}</Text>
                    <Text size={12} color={colors.textSecondary}>
                      {item.announcement_type === "alert" ? `${dict.common.status.urgent} · ` : ""}
                      {formatLocalizedDate(item.created_at, locale)}
                    </Text>
                  </View>
                  <CaretRight size={16} color={colors.textSecondary} />
                </View>
              </Card>
            );
          }) : (
            <Notice>{tab === "Meal Plans" ? dict.messages.noMealPlans : dict.messages.noAnnouncements}</Notice>
          )}
        </>
      )}
      {query && !loading && !loadError && !(tab === "Messages" ? visibleThreads.length : visibleNotices.length) && (
        <Button title={dict.common.cancel} variant="secondary" onPress={() => setSearch("")} />
      )}
    </Page>
  );
}
