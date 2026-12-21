import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNotificationCounts } from "../../context/NotificationCounts";
import { AppState, View, TextInput, Pressable, Image, ActivityIndicator } from "react-native";
import { ArrowLeft } from "phosphor-react-native/src/icons/ArrowLeft";
import { ArrowsClockwise } from "phosphor-react-native/src/icons/ArrowsClockwise";
import { PaperPlaneRight } from "phosphor-react-native/src/icons/PaperPlaneRight";
import { Lock } from "phosphor-react-native/src/icons/Lock";
import { ChatCircle } from "phosphor-react-native/src/icons/ChatCircle";
import { WarningCircle } from "phosphor-react-native/src/icons/WarningCircle";
import {
  Page,
  Text,
  Avatar,
  IconButton,
  Notice,
  s,
} from "../../components/design/System";
import {
  getDirectMessages,
  sendDirectMessage,
  markMessageAsRead,
  DirectMessage,
  getCommunicationContacts,
} from "../../api/parentApi";
import { useAuth } from "../../context/AuthContext";
import { useRealtime } from "../../hooks/useRealtime";
import { sendTyping } from "../../services/realtime";
import { useLanguage } from "../../context/LanguageContext";
import { formatLocalizedTime } from "../../i18n";

export function CaregiverChatScreen({ navigation, route }: any) {
  const { dict, locale } = useLanguage();
  const { user, token } = useAuth();
  const { refresh: refreshCounts } = useNotificationCounts();
  const recipientId = Number(route.params?.recipientId);
  const validRecipient = Number.isSafeInteger(recipientId) && recipientId > 0;
  const [recipientRole,setRecipientRole]=useState<string | undefined>(route.params?.recipientRole);
  const [recipientPhoto, setRecipientPhoto] = useState<string | null>(null);
  const isOffice = recipientRole === "admin";
  const recipientName: string = route.params?.recipientName || dict.tabs.Staff;

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [typing, setTyping] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const requestRevision=useRef(0);
  // Loading the conversation can overlap a send; only a change of conversation
  // or session should invalidate the send result, not an ordinary refresh.
  const conversationRevision=useRef(0);
  const typingExpiry=useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTyping=useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTyping=useRef(0);
  useEffect(()=>{
    let active=true;
    setRecipientPhoto(null);
    setRecipientRole(route.params?.recipientRole);
    getCommunicationContacts().then(contacts=>{if(active){const contact=contacts.find(c=>c.id===recipientId);setRecipientRole(contact?.role);setRecipientPhoto(contact?.photo_url || null);}}).catch(()=>{});
    return()=>{active=false;};
  },[recipientId,route.params?.recipientRole]);

  const loadMessages = useCallback(async () => {
    const revision=++requestRevision.current;
    if (!validRecipient) {
      setErrorMessage("Choose a staff contact from Messages to start a conversation.");
      setLoading(false);
      return;
    }
    try {
      setErrorMessage("");
      const list = await getDirectMessages(recipientId);
      if(revision!==requestRevision.current)return;
      // Backend returns ordered created_at DESC; sort ASC for chat chronological view
      const sorted = [...list].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      setMessages(sorted);

      // F13 fix: Mark unread incoming messages as read so badges clear immediately
      const unreadIncoming = list.filter((m) => m.recipient_id === user?.id && !m.read_at);
      if (unreadIncoming.length > 0 && navigation.isFocused() && AppState.currentState === "active") {
        await Promise.all(unreadIncoming.map((m) => markMessageAsRead(m.id)));
        refreshCounts();
      }
    } catch (err: any) {
      if(revision===requestRevision.current)setErrorMessage("Could not load messages. Please check your connection.");
    } finally {
      if(revision===requestRevision.current)setLoading(false);
    }
  }, [recipientId, validRecipient, user?.id, navigation, refreshCounts]);

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", loadMessages);
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active" && navigation.isFocused()) void loadMessages();
    });
    return () => { unsubscribe(); subscription.remove(); };
  }, [navigation, loadMessages]);


  useEffect(() => {
    conversationRevision.current++;
    setInput('');
    setMessages([]);
    setLoading(true);
    setSending(false);
    loadMessages();
    return()=>{
      conversationRevision.current++;
      requestRevision.current++;
      if (typingExpiry.current) clearTimeout(typingExpiry.current);
      if (stopTyping.current) clearTimeout(stopTyping.current);
      sendTyping(token, recipientId, false);
    };
  }, [loadMessages, recipientId, token]);

  useRealtime(event => {
    if (event.type === 'typing' && event.userId === recipientId) {
      setTyping(event.active);
      if (typingExpiry.current) clearTimeout(typingExpiry.current);
      if (event.active) typingExpiry.current = setTimeout(() => setTyping(false), 5000);
    } else if (event.type === 'disconnected') {
      setTyping(false);
    } else if (event.type === 'ready' ||
      ((event.type === 'message.changed' || event.type === 'message.read') &&
        (event.senderId === recipientId || event.recipientId === recipientId))) {
      void loadMessages();
    }
  });

  const changeInput = (value: string) => {
    setInput(value);
    if (!validRecipient) return;
    const active = value.trim().length > 0;
    const now = Date.now();
    if (!active || now - lastTyping.current > 1500) {
      sendTyping(token, recipientId, active);
      lastTyping.current = now;
    }
    if (stopTyping.current) clearTimeout(stopTyping.current);
    if (active) stopTyping.current = setTimeout(() => sendTyping(token, recipientId, false), 3000);
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending || !validRecipient) return;

    setSending(true);
    setErrorMessage("");

    const revision=conversationRevision.current;
    const submittedInput=input;
    try {
      const sent = await sendDirectMessage(recipientId, text, isOffice ? "Office Inquiry" : "Daycare Inquiry");
      if(revision!==conversationRevision.current)return;
      // A load started before this send must not replace the confirmed message
      // with an older snapshot. Fetch a fresh snapshot after updating the UI.
      requestRevision.current++;
      setMessages((prev) => prev.some(item => item.id === sent.id) ? prev : [...prev, sent]);
      // Keep text entered while the request was in flight.
      setInput(current => current === submittedInput ? "" : current);
      sendTyping(token, recipientId, false);
      void loadMessages();
    } catch (err: any) {
      if(revision===conversationRevision.current)setErrorMessage("Failed to send message. Please retry.");
    } finally {
      if(revision===conversationRevision.current)setSending(false);
    }
  };

  const formatMessageTime = (isoString?: string) => formatLocalizedTime(isoString, locale);

  return (
    <Page
      header={false}
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); void loadMessages().finally(() => setRefreshing(false)); }}
      toolbar={
        <View style={[s.row, { paddingVertical: 14, paddingHorizontal: 16, gap: 10 }]}>
          <IconButton
            icon={ArrowLeft}
            label={dict.common.back}
            onPress={() => navigation.goBack()}
          />
          <Avatar
            source={recipientPhoto ? {uri:recipientPhoto} : undefined}
            initials={recipientRole === 'caregiver' ? undefined : recipientName.slice(0, 2).toUpperCase()}
            size={42}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text size={18} weight="semibold" numberOfLines={1} ellipsizeMode="tail">
              {recipientName}
            </Text>
            <Text size={12} color="#7D838C" numberOfLines={1} ellipsizeMode="tail">
              {typing
                ? (locale === "am" ? "እየጻፈ ነው..." : "Typing…")
                : isOffice
                  ? dict.tabs.Admin
                  : recipientRole === "caregiver"
                    ? dict.tabs.Staff
                    : recipientRole === "parent"
                      ? dict.common.relationships.parent
                      : dict.tabs.Staff}
            </Text>
          </View>
          <IconButton
            icon={ArrowsClockwise}
            label={dict.common.retry}
            onPress={() => {
              setRefreshing(true);
              void loadMessages().finally(() => setRefreshing(false));
            }}
          />
        </View>
      }
      scrollToEnd={messages.length > 0}
      contentStyle={{ paddingTop: 8, paddingHorizontal: 16 }}
      footer={
        <View style={{ paddingBottom: 6 }}>
          {errorMessage ? (
            <View
              style={[
                s.row,
                {
                  backgroundColor: "#FFF3F3",
                  padding: 8,
                  borderRadius: 10,
                  marginBottom: 8,
                },
              ]}
            >
              <WarningCircle size={16} color="#C92A2A" />
              <Text size={12} color="#C92A2A" style={{ marginLeft: 6, flex: 1 }}>
                {errorMessage}
              </Text>
            </View>
          ) : null}

          <View style={s.inputWrap}>
            <TextInput
              accessibilityLabel={dict.messages.typeMessage}
              placeholder={dict.messages.typeMessage}
              placeholderTextColor="#6B7280"
              style={[s.input, { flex: 1, color: "#111827" }]}
              value={input}
              onChangeText={changeInput}
              onSubmitEditing={handleSend}
              editable={!sending}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={locale === "am" ? "መልእክት ላክ" : "Send message"}
              disabled={!input.trim() || sending}
              onPress={handleSend}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "#061224",
                alignItems: "center",
                justifyContent: "center",
                opacity: input.trim() && !sending ? 0.99 : 0.4,
              }}
            >
              {sending ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <PaperPlaneRight color="white" size={18} weight="fill" />
              )}
            </Pressable>
          </View>
        </View>
      }
    >
      <View
        style={[
          s.row,
          {
            justifyContent: "center",
            backgroundColor: "#F2F3F5",
            borderRadius: 20,
            paddingVertical: 6,
            paddingHorizontal: 14,
            marginBottom: 20,
            alignSelf: "center",
            maxWidth: "100%",
          },
        ]}
      >
        <Lock size={13} color="#7D838C" style={{ marginRight: 6 }} />
        <Text size={11} color="#7D838C" style={{ flexShrink: 1 }}>
          {locale === "am" ? "የዴይኬር መልእክቶች በዴይኬርዎ አስተዳዳሪ ሊታዩ ይችላሉ።" : "Daycare messages can be reviewed by your daycare administrator."}
        </Text>
      </View>

      {loading ? (
        <View style={{ paddingVertical: 40, alignItems: "center" }}>
          <ActivityIndicator size="small" color="#061224" />
          <Text size={13} color="#8A919B" style={{ marginTop: 10 }}>
            {dict.common.loading}
          </Text>
        </View>
      ) : messages.length === 0 ? (
        <View style={{ alignItems: "center", paddingVertical: 40 }}>
          <ChatCircle size={44} color="#C5CAD3" />
          <Text size={16} weight="medium" style={{ marginTop: 12 }}>
            {dict.messages.noChats}
          </Text>
          <Text size={13} color="#8A919B" style={{ marginTop: 6, textAlign: "center", maxWidth: 280 }}>
            {dict.messages.noChatsBody}
          </Text>
        </View>
      ) : (
        messages.map((m) => {
          const isMine = m.sender_id === user?.id;
          return (
            <View
              key={m.id}
              style={{
                maxWidth: "85%",
                alignSelf: isMine ? "flex-end" : "flex-start",
                marginBottom: 16,
              }}
            >
              <View
                style={{
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  borderRadius: 18,
                  borderBottomRightRadius: isMine ? 4 : 18,
                  borderBottomLeftRadius: isMine ? 18 : 4,
                  backgroundColor: isMine ? "#10263D" : "#FFFFFF",
                  borderWidth: isMine ? 0 : 1,
                  borderColor: "#E8E7E2",
                  shadowColor: "#000",
                  shadowOpacity: 0.03,
                  shadowOffset: { width: 0, height: 1 },
                  shadowRadius: 2,
                }}
              >
                <Text size={14} color={isMine ? "#FFFFFF" : "#111827"} style={{ lineHeight: 20, flexShrink: 1 }}>
                  {m.body}
                </Text>
              </View>
              <Text
                size={10}
                color="#8B919B"
                style={{ marginTop: 4, textAlign: isMine ? "right" : "left", marginHorizontal: 4 }}
              >
                {formatMessageTime(m.created_at)}
                {isMine ? (m.read_at ? ` ✓✓ ${dict.messages.read}` : ` ✓ ${dict.messages.delivered}`) : ""}
              </Text>
            </View>
          );
        })
      )}
    </Page>
  );
}
