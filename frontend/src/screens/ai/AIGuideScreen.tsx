import React, { useState, useEffect, useRef, useCallback } from "react";
import { CaringBloom } from "../../components/design/Motion";
import { View, Pressable, TextInput, Modal, ScrollView, ActivityIndicator } from "react-native";
import { ArrowLeft } from "phosphor-react-native/src/icons/ArrowLeft";
import { SidebarSimple } from "phosphor-react-native/src/icons/SidebarSimple";
import { Plus } from "phosphor-react-native/src/icons/Plus";
import { ChatText } from "phosphor-react-native/src/icons/ChatText";
import { Trash } from "phosphor-react-native/src/icons/Trash";
import { X } from "phosphor-react-native/src/icons/X";
import { PaperPlaneRight } from "phosphor-react-native/src/icons/PaperPlaneRight";
import { Lightbulb } from "phosphor-react-native/src/icons/Lightbulb";
import { ForkKnife } from "phosphor-react-native/src/icons/ForkKnife";
import { TShirt } from "phosphor-react-native/src/icons/TShirt";
import { Backpack } from "phosphor-react-native/src/icons/Backpack";
import { Clock } from "phosphor-react-native/src/icons/Clock";
import {
  Page,
  Text,
  Card,
  Avatar,
  IconButton,
  Notice,
  Button,
  s,
} from "../../components/design/System";
import { colors } from "../../theme/tokens";
import { useAuth } from "../../context/AuthContext";
import { useChild } from "../../context/ChildContext";
import { useLanguage } from "../../context/LanguageContext";
import { formatLocalizedDate, translateApiError } from "../../i18n";
import { apiClient } from "../../api/client";

interface ChatMessage {
  mine: boolean;
  text: string;
  source?: string;
}

interface AiChatSession {
  id: number;
  child_id?: number | null;
  title: string;
  message_count?: number;
  last_preview?: string | null;
  created_at?: string;
  updated_at?: string;
}

export function AIGuideScreen({ navigation, route }: any) {
  const { token, user } = useAuth();
  const { selectedChild } = useChild();
  const { dict, locale } = useLanguage();
  const [input, setInput] = useState(route?.params?.initialPrompt || "");
  const [busy, setBusy] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [error, setError] = useState("");
  const [providerStatus, setProviderStatus] = useState<"unknown" | "connected" | "prepared">("unknown");
  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const requestRevision = useRef(0);
  const requestBusy = useRef(false);

  const topics =
    locale === "am"
      ? [
          { title: "የጨዋታ ሀሳቦች", Icon: Lightbulb, color: "#E6EEFC", prompt: dict.aiGuide.starterPrompts[2] },
          { title: "ምግብ እና መክሰስ", Icon: ForkKnife, color: "#FFF0C7", prompt: dict.aiGuide.starterPrompts[0] },
          { title: "አለባበስ", Icon: TShirt, color: "#FBE8D6", prompt: "ለሚቀያየር የአየር ሁኔታ ምን ልብስ ላዘጋጅ?" },
          { title: "የዴይኬር ዝግጅት", Icon: Backpack, color: "#EBEAED", prompt: dict.aiGuide.starterPrompts[1] },
          { title: "የቀን ልምድ", Icon: Clock, color: "#E6ECF8", prompt: dict.aiGuide.starterPrompts[3] },
        ]
      : [
          { title: "Activity Ideas", Icon: Lightbulb, color: "#E6EEFC", prompt: dict.aiGuide.starterPrompts[2] },
          { title: "Meals", Icon: ForkKnife, color: "#FFF0C7", prompt: dict.aiGuide.starterPrompts[0] },
          { title: "Clothing", Icon: TShirt, color: "#FBE8D6", prompt: "What should I pack for changing weather?" },
          { title: "Daycare Prep", Icon: Backpack, color: "#EBEAED", prompt: dict.aiGuide.starterPrompts[1] },
          { title: "Routines", Icon: Clock, color: "#E6ECF8", prompt: dict.aiGuide.starterPrompts[3] },
        ];

  const mapHistoryToMessages = (rows: any[], ascending: boolean): ChatMessage[] => {
    const ordered = ascending ? rows : rows.slice().reverse();
    return ordered.flatMap((item: any) => [
      { mine: true, text: item.question },
      { mine: false, text: item.answer, source: item.source },
    ]);
  };

  const openSession = useCallback(async (sessionId: number) => {
    if (!token) return;
    const revision = ++requestRevision.current;
    try {
      setActiveSessionId(sessionId);
      setDrawerOpen(false);
      setError("");
      const res = await apiClient.get<{ history: any[] }>("/ai/history", {
        params: { session_id: sessionId },
      });
      if (revision !== requestRevision.current) return;
      const rows = Array.isArray(res.data?.history) ? res.data.history : [];
      setMessages(mapHistoryToMessages(rows, true));
      const lastSource = rows.length ? rows[rows.length - 1]?.source : undefined;
      if (lastSource === "nvidia_nim") setProviderStatus("connected");
      else if (lastSource === "prepared_guidance") setProviderStatus("prepared");
      else setProviderStatus("unknown");
    } catch (err) {
      if (revision === requestRevision.current) {
        setError(translateApiError(err, dict));
      }
    }
  }, [token, dict]);

  const loadSessionsAndLatest = useCallback(async (preserveSessionId?: number | null) => {
    if (!token) return;
    const revision = ++requestRevision.current;
    try {
      setLoadingSessions(true);
      const res = await apiClient.get<{ sessions: AiChatSession[] }>("/ai/sessions");
      if (revision !== requestRevision.current) return;
      const list = Array.isArray(res.data?.sessions) ? res.data.sessions : [];
      setSessions(list);

      const targetId =
        preserveSessionId && list.some((sItem) => sItem.id === preserveSessionId)
          ? preserveSessionId
          : list[0]?.id ?? null;

      if (targetId) {
        await openSession(targetId);
      } else {
        const legacyRes = await apiClient.get<{ history: any[] }>("/ai/history", {
          params: selectedChild?.id ? { child_id: selectedChild.id } : undefined,
        });
        if (revision !== requestRevision.current) return;
        const rows = Array.isArray(legacyRes.data?.history) ? legacyRes.data.history : [];
        setActiveSessionId(null);
        setMessages(rows.length ? mapHistoryToMessages(rows, false) : []);
      }
    } catch {
      // Keep existing view if offline/transiently unavailable
    } finally {
      if (revision === requestRevision.current) setLoadingSessions(false);
    }
  }, [token, selectedChild?.id, openSession]);

  useEffect(() => {
    requestRevision.current++;
    requestBusy.current = false;
    setMessages([]);
    setSessions([]);
    setActiveSessionId(null);
    setError("");
    setBusy(false);
    setProviderStatus("unknown");
    void loadSessionsAndLatest();
    return () => {
      requestRevision.current++;
    };
  }, [token]);

  useEffect(() => {
    if (route?.params?.initialPrompt) {
      setInput(route.params.initialPrompt);
    }
  }, [route?.params?.initialPrompt]);

  const startNewChat = () => {
    requestRevision.current++;
    requestBusy.current = false;
    setActiveSessionId(null);
    setMessages([]);
    setError("");
    setBusy(false);
    setProviderStatus("unknown");
    setDrawerOpen(false);
  };

  const handleDeleteSession = async (sessionId: number) => {
    try {
      await apiClient.delete(`/ai/sessions/${sessionId}`);
      setSessions((prev) => prev.filter((item) => item.id !== sessionId));
      if (activeSessionId === sessionId) {
        startNewChat();
      }
    } catch (err) {
      setError(translateApiError(err, dict));
    }
  };

  const ask = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || requestBusy.current) return;
    requestBusy.current = true;
    const revision = ++requestRevision.current;
    setInput("");
    setError("");
    setMessages((m) => [...m, { mine: true, text: trimmed }]);
    setBusy(true);
    try {
      if (!token) {
        setMessages((m) => [
          ...m,
          {
            mine: false,
            text: "This is a design preview. Sign in to ask Ankelba a question.",
          },
        ]);
      } else {
        const res = await apiClient.post("/ai/guide", {
          question: trimmed,
          child_id: selectedChild?.id,
          session_id: activeSessionId,
          language: locale,
        });
        if (revision !== requestRevision.current) return;
        if (res.data.provider_connected !== undefined) {
          setProviderStatus(res.data.provider_connected ? "connected" : "prepared");
        }
        if (res.data.session_id) {
          setActiveSessionId(res.data.session_id);
        }
        if (res.data.session) {
          const saved: AiChatSession = res.data.session;
          setSessions((prev) => {
            const without = prev.filter((item) => item.id !== saved.id);
            const existing = prev.find((item) => item.id === saved.id);
            return [
              {
                ...saved,
                message_count: (existing?.message_count || 0) + 1,
                last_preview: trimmed,
              },
              ...without,
            ];
          });
        }
        setMessages((m) => [
          ...m,
          { mine: false, text: res.data.answer, source: res.data.source },
        ]);
      }
    } catch (err) {
      if (revision === requestRevision.current) {
        setError(translateApiError(err, dict));
      }
    } finally {
      if (revision === requestRevision.current) {
        requestBusy.current = false;
        setBusy(false);
      }
    }
  };

  const activeSession = sessions.find((item) => item.id === activeSessionId);
  const headerTitle = activeSession?.title || dict.aiGuide.title;

  return (
    <>
      <Page
        header={false}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          void loadSessionsAndLatest(activeSessionId).finally(() => setRefreshing(false));
        }}
        toolbar={
          <View style={[s.row, { paddingVertical: 12, paddingHorizontal: 20, gap: 8 }]}>
            <IconButton
              icon={ArrowLeft}
              label={dict.common.back}
              onPress={() => navigation.goBack()}
              background="#F3F1F5"
            />
            <IconButton
              icon={SidebarSimple}
              label={dict.aiGuide.savedChats}
              onPress={() => setDrawerOpen(true)}
              background="#F3F1F5"
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text size={17} weight="semibold" numberOfLines={1}>
                {headerTitle}
              </Text>
              {providerStatus !== "unknown" && (
                <Text
                  size={11}
                  color={providerStatus === "connected" ? "#1E6B47" : "#6E7580"}
                  weight="medium"
                >
                  {providerStatus === "connected" ? dict.aiGuide.aiLiveBadge : dict.aiGuide.aiPreparedBadge}
                </Text>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={dict.aiGuide.newChat}
              onPress={startNewChat}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                backgroundColor: colors.bgNavy,
                paddingHorizontal: 12,
                paddingVertical: 9,
                borderRadius: 20,
              }}
            >
              <Plus size={15} color={colors.textWhite} />
              <Text size={12.5} weight="semibold" color={colors.textWhite} numberOfLines={1}>
                {dict.aiGuide.newChat}
              </Text>
            </Pressable>
          </View>
        }
        scrollToEnd={messages.length > 0}
        contentStyle={{ paddingHorizontal: 24 }}
        footer={
          <View style={s.inputWrap}>
            <TextInput
              accessibilityLabel={dict.aiGuide.title}
              placeholder={dict.aiGuide.inputPlaceholder}
              value={input}
              onChangeText={setInput}
              style={s.input}
              onSubmitEditing={() => void ask(input)}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={dict.aiGuide.askButton}
              disabled={!input.trim() || busy}
              onPress={() => void ask(input)}
              style={{
                backgroundColor: "#061224",
                width: 38,
                height: 38,
                borderRadius: 19,
                alignItems: "center",
                justifyContent: "center",
                opacity: !input.trim() || busy ? 0.4 : 1,
              }}
            >
              <PaperPlaneRight size={21} color="white" />
            </Pressable>
          </View>
        }
      >
        {messages.length === 0 ? (
          <>
            <Text color="#7D818B" size={13} style={{ marginBottom: 16 }}>
              {dict.aiGuide.subtitle}
            </Text>
            <Card tint="#FAF8F9" style={{ padding: 22 }}>
              <View style={s.row}>
                <CaringBloom />
                <Text size={17} style={{ flex: 1 }}>
                  {locale === "am"
                    ? `ሰላም ${user?.name ? user.name.split(" ")[0] : "ወላጅ"}፣\nዛሬ ምን ልርዳዎት?`
                    : `Hi ${user?.name ? user.name.split(" ")[0] : "Parent"},\nHow can I help you today?`}
                </Text>
              </View>
              <Text size={13.5} color="#6E7580" style={{ marginTop: 16 }}>
                {dict.aiGuide.subtitle}
              </Text>
            </Card>
            <Card style={{ marginTop: 16, padding: 14 }}>
              <View style={s.row}>
                <Avatar
                  source={selectedChild?.photo_url ? { uri: selectedChild.photo_url } : undefined}
                  initials={selectedChild?.full_name ? selectedChild.full_name.slice(0, 2).toUpperCase() : "CH"}
                />
                <View style={{ marginLeft: 10 }}>
                  <Text size={10} color="#818690" style={{ letterSpacing: locale === "am" ? 0 : 1 }}>
                    {dict.home.selectedChild}
                  </Text>
                  <Text size={16} weight="medium">
                    {selectedChild?.full_name || dict.home.selectedChild}
                    {selectedChild?.group_name ? ` · ${selectedChild.group_name}` : ""}
                  </Text>
                </View>
              </View>
            </Card>

            {sessions.length > 0 && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setDrawerOpen(true)}
                style={{
                  marginTop: 14,
                  paddingVertical: 11,
                  paddingHorizontal: 14,
                  borderRadius: 14,
                  backgroundColor: "#F2F4F8",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={[s.row, { gap: 8 }]}>
                  <ChatText size={18} color={colors.bgNavy} />
                  <Text size={13.5} weight="semibold" color={colors.bgNavy}>
                    {dict.aiGuide.savedChats} ({sessions.length})
                  </Text>
                </View>
                <Text size={12.5} color="#5B6778">
                  {dict.common.viewAll}
                </Text>
              </Pressable>
            )}

            <Text
              size={12.5}
              color="#727985"
              style={{ marginTop: 22, marginBottom: 12, letterSpacing: locale === "am" ? 0 : 1 }}
            >
              {locale === "am" ? "ምን መጠየቅ ይፈልጋሉ?" : "WHAT CAN I HELP WITH?"}
            </Text>
            <View
              style={{
                flexDirection: "row",
                gap: 9,
                flexWrap: "wrap",
                marginBottom: 20,
              }}
            >
              {topics.map((topic) => (
                <Pressable
                  key={topic.title}
                  accessibilityRole="button"
                  onPress={() => setInput(topic.prompt)}
                  style={[
                    s.row,
                    {
                      paddingVertical: 10,
                      paddingHorizontal: 13,
                      borderRadius: 22,
                      backgroundColor: topic.color,
                      gap: 7,
                    },
                  ]}
                >
                  <topic.Icon size={18} color="#4E6278" />
                  <Text size={13} color="#4E6278">
                    {topic.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <View style={{ paddingTop: 6 }}>
            {messages.map((m, i) => (
              <View
                key={i}
                style={{
                  padding: 16,
                  borderRadius: 20,
                  backgroundColor: m.mine ? "#061224" : "#EAF0F8",
                  maxWidth: "88%",
                  alignSelf: m.mine ? "flex-end" : "flex-start",
                  marginBottom: 12,
                }}
              >
                <Text size={14.5} color={m.mine ? "#FFFFFF" : "#1F2C3D"}>
                  {m.text}
                </Text>
              </View>
            ))}
          </View>
        )}

        {busy && (
          <View style={[s.row, { gap: 8, marginBottom: 10 }]}>
            <ActivityIndicator size="small" color={colors.bgNavy} />
            <Text size={13} color="#7C8290">
              {dict.aiGuide.thinking}
            </Text>
          </View>
        )}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Notice>{dict.aiGuide.disclaimer}</Notice>
      </Page>

      <Modal
        visible={drawerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={{ flex: 1, flexDirection: "row", backgroundColor: "rgba(6, 18, 36, 0.42)" }}>
          <View
            style={{
              width: "84%",
              maxWidth: 360,
              height: "100%",
              backgroundColor: "#FFFFFF",
              paddingTop: 48,
              paddingHorizontal: 18,
              paddingBottom: 24,
            }}
          >
            <View style={[s.row, { justifyContent: "space-between", marginBottom: 14 }]}>
              <Text size={19} weight="semibold" color={colors.bgNavy}>
                {dict.aiGuide.savedChats}
              </Text>
              <IconButton
                icon={X}
                label={dict.common.close}
                onPress={() => setDrawerOpen(false)}
                background="#F3F1F5"
              />
            </View>

            <Button
              title={dict.aiGuide.newChat}
              onPress={startNewChat}
              style={{ marginBottom: 16 }}
            />

            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {loadingSessions ? (
                <ActivityIndicator color={colors.bgNavy} style={{ marginTop: 20 }} />
              ) : sessions.length === 0 ? (
                <Text size={13.5} color="#6E7580" style={{ lineHeight: 20 }}>
                  {dict.aiGuide.noSavedChats}
                </Text>
              ) : (
                sessions.map((session) => {
                  const selected = session.id === activeSessionId;
                  return (
                    <View
                      key={session.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        borderRadius: 14,
                        backgroundColor: selected ? "#EAF0F8" : "#F8F7FA",
                        borderWidth: selected ? 1 : 0,
                        borderColor: selected ? colors.bgNavy : "transparent",
                        marginBottom: 8,
                        paddingLeft: 12,
                        paddingRight: 6,
                      }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void openSession(session.id)}
                        style={{ flex: 1, paddingVertical: 12 }}
                      >
                        <Text
                          size={14}
                          weight={selected ? "semibold" : "medium"}
                          color={colors.bgNavy}
                          numberOfLines={1}
                        >
                          {session.title}
                        </Text>
                        <Text size={11.5} color="#6E7580" style={{ marginTop: 3 }}>
                          {session.updated_at ? formatLocalizedDate(session.updated_at, locale) : dict.common.today}
                          {typeof session.message_count === "number" && session.message_count > 0
                            ? ` · ${dict.aiGuide.messagesCount.replace("{{count}}", String(session.message_count))}`
                            : ""}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={dict.aiGuide.deleteChat}
                        onPress={() => void handleDeleteSession(session.id)}
                        style={{ padding: 10 }}
                      >
                        <Trash size={17} color="#8D4950" />
                      </Pressable>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
          <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>
    </>
  );
}
