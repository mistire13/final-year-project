import React, { useState, useEffect, useRef } from "react";
import { CaringBloom } from "../../components/design/Motion";
import { View, Pressable, TextInput } from "react-native";
import { ArrowLeft } from "phosphor-react-native/src/icons/ArrowLeft";
import { ArrowsClockwise } from "phosphor-react-native/src/icons/ArrowsClockwise";
import { PaperPlaneRight } from "phosphor-react-native/src/icons/PaperPlaneRight";
import { Info } from "phosphor-react-native/src/icons/Info";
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
  s,
} from "../../components/design/System";
import { artwork } from "../../theme/assets";
import { useAuth } from "../../context/AuthContext";
import { useChild } from "../../context/ChildContext";
import { useLanguage } from "../../context/LanguageContext";
import { apiClient } from "../../api/client";

export function AIGuideScreen({ navigation, route }: any) {
  const { token, user } = useAuth();
  const { selectedChild } = useChild();
  const { dict, locale } = useLanguage();
  const [input, setInput] = useState(route?.params?.initialPrompt || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [providerStatus,setProviderStatus] = useState<'unknown'|'connected'|'prepared'>('unknown');
  const [messages, setMessages] = useState<{ mine: boolean; text: string }[]>(
    [],
  );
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

  const loadHistory = async () => {
    if (!token) return;
    try {
      const res = await apiClient.get<{ history: any[] }>("/ai/history", {
        params: selectedChild?.id ? { child_id: selectedChild.id } : undefined,
      });
      if (res.data?.history && res.data.history.length > 0) {
        const past = res.data.history
          .slice()
          .reverse()
          .flatMap((item: any) => [
            { mine: true, text: item.question },
            { mine: false, text: item.answer },
          ]);
        setMessages(past);
      }
    } catch {
      // Graceful fallback if history is empty or unreachable
    }
  };

  useEffect(() => {
    requestRevision.current++;
    requestBusy.current = false;
    setMessages([]);
    setError("");
    setBusy(false);
    setProviderStatus('unknown');
    void loadHistory();
    return () => { requestRevision.current++; };
  }, [selectedChild?.id, token]);

  useEffect(() => {
    if (route?.params?.initialPrompt) {
      setInput(route.params.initialPrompt);
    }
  }, [route?.params?.initialPrompt]);
  const ask = async (question: string) => {
    if (!question.trim() || requestBusy.current) return;
    requestBusy.current = true;
    const revision = ++requestRevision.current;
    setInput("");
    setError("");
    setMessages((m) => [...m, { mine: true, text: question.trim() }]);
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
          question: question.trim(),
          child_id: selectedChild?.id,
          language: locale,
        });
        if (revision !== requestRevision.current) return;
        if (res.data.provider_connected !== undefined) setProviderStatus(res.data.provider_connected ? 'connected' : 'prepared');
        setMessages((m) => [...m, { mine: false, text: res.data.answer }]);
      }
    } catch {
      if (revision === requestRevision.current) setError(dict.errors.serverError);
    } finally {
      if (revision === requestRevision.current) {
        requestBusy.current = false;
        setBusy(false);
      }
    }
  };
  return (
    <Page
      header={false}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void loadHistory().finally(() => setRefreshing(false));
      }}
      toolbar={
        <View style={[s.row, { paddingVertical: 12, paddingHorizontal: 24, gap: 8 }]}>
          <IconButton
            icon={ArrowLeft}
            label={dict.common.back}
            onPress={() => navigation.goBack()}
            background="#F3F1F5"
          />
          <Text size={21} weight="medium" style={{ flex: 1, minWidth: 0 }}>
            {dict.aiGuide.title}
          </Text>
          <IconButton
            icon={ArrowsClockwise}
            label={dict.common.refresh}
            onPress={() => {
              setRefreshing(true);
              void loadHistory().finally(() => setRefreshing(false));
            }}
            background="#F3F1F5"
          />
          <Info size={23} color="#737A83" />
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
            onSubmitEditing={() => ask(input)}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dict.aiGuide.askButton}
            disabled={!input.trim() || busy}
            onPress={() => ask(input)}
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
      <Text color="#7D818B" size={13} style={{ marginBottom: 24 }}>
        {dict.aiGuide.subtitle}
      </Text>
      <Card tint="#FAF8F9" style={{ padding: 24 }}>
        <View style={s.row}>
          <CaringBloom />
          <Text size={17} style={{ flex: 1 }}>
            {locale === "am"
              ? `ሰላም ${user?.name ? user.name.split(" ")[0] : "ወላጅ"}፣\nዛሬ ምን ልርዳዎት?`
              : `Hi ${user?.name ? user.name.split(" ")[0] : "Parent"},\nHow can I help you today?`}
          </Text>
        </View>
        <Text size={14} color="#6E7580" style={{ marginTop: 22 }}>
          {dict.aiGuide.subtitle}
        </Text>
      </Card>
      <Card style={{ marginTop: 20, padding: 16 }}>
        <View style={s.row}>
          <Avatar source={selectedChild?.photo_url?{uri:selectedChild.photo_url}:undefined} initials={selectedChild?.full_name ? selectedChild.full_name.slice(0, 2).toUpperCase() : "CH"} />
          <View style={{ marginLeft: 10 }}>
            <Text size={10} color="#818690" style={{ letterSpacing: locale === "am" ? 0 : 1 }}>
              {dict.home.selectedChild}
            </Text>
            <Text size={17} weight="medium">
              {selectedChild?.full_name || dict.home.selectedChild}{selectedChild?.group_name ? ` · ${selectedChild.group_name}` : ""}
            </Text>
          </View>
        </View>
      </Card>
      <Text
        size={13}
        color="#727985"
        style={{ marginTop: 28, marginBottom: 14, letterSpacing: locale === "am" ? 0 : 1 }}
      >
        {locale === "am" ? "ምን መጠየቅ ይፈልጋሉ?" : "WHAT CAN I HELP WITH?"}
      </Text>
      <View
        style={{
          flexDirection: "row",
          gap: 9,
          flexWrap: "wrap",
          marginBottom: 24,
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
      {messages.length === 0 ? (
        <>
          <View
            style={{
              alignSelf: "flex-end",
              width: "86%",
              padding: 18,
              borderRadius: 22,
              backgroundColor: "#F8F6F5",
              marginBottom: 16,
            }}
          >
            <Text size={14}>
              {dict.aiGuide.starterPrompts[0]}
            </Text>
          </View>
          <View
            style={{
              alignSelf: "flex-start",
              width: "90%",
              padding: 18,
              borderRadius: 22,
              backgroundColor: "#EDF1F9",
            }}
          >
            <Text size={14} color="#526D89">
              {locale === "am"
                ? "ምሳሌ፦ በቤት ውስጥ በትልልቅ የመጫወቻ እቃዎች ቀለም መለየትን አብረው ይጫወቱ። ልጅዎ ቀለሞቹን እየለየ ስማቸውን እንዲጠራ ይርዱት።"
                : "Example guidance: try a color-sorting game with safe household objects. Let your child group them by color, then name each one. Keep it short and playful."}
            </Text>
          </View>
        </>
      ) : (
        messages.map((m, i) => (
          <View
            key={i}
            style={{
              padding: 18,
              borderRadius: 22,
              backgroundColor: m.mine ? "#F6F3F3" : "#EAF0F8",
              maxWidth: "90%",
              alignSelf: m.mine ? "flex-end" : "flex-start",
              marginBottom: 14,
            }}
          >
            <Text size={14} color="#526478">
              {m.text}
            </Text>
          </View>
        ))
      )}
      {busy && (
        <Text size={13} color="#7C8290">
          {dict.common.loading}
        </Text>
      )}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Notice>
        {dict.aiGuide.disclaimer}
      </Notice>
    </Page>
  );
}
