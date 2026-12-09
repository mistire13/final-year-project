import React, { useState, useCallback, useEffect } from "react";
import { View, Switch, Linking, Platform, Pressable, TextInput } from "react-native";
import { PencilSimple } from "phosphor-react-native/src/icons/PencilSimple";
import { UsersThree } from "phosphor-react-native/src/icons/UsersThree";
import { Receipt } from "phosphor-react-native/src/icons/Receipt";
import { Smiley } from "phosphor-react-native/src/icons/Smiley";
import { ChatCircle } from "phosphor-react-native/src/icons/ChatCircle";
import { SpeakerHigh } from "phosphor-react-native/src/icons/SpeakerHigh";
import { User } from "phosphor-react-native/src/icons/User";
import { LockKey } from "phosphor-react-native/src/icons/LockKey";
import { Question } from "phosphor-react-native/src/icons/Question";
import { SignOut } from "phosphor-react-native/src/icons/SignOut";
import { CaretRight } from "phosphor-react-native/src/icons/CaretRight";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { CreditCard } from "phosphor-react-native/src/icons/CreditCard";
import {
  Page,
  Text,
  Card,
  Avatar,
  Button,
  MenuRow,
  Notice,
  Section,
  IconButton,
  s,
} from "../../components/design/System";
import { useAuth } from "../../context/AuthContext";
import { useDesign } from "../../context/DesignContext";
import { useChild } from "../../context/ChildContext";
import { useLanguage } from "../../context/LanguageContext";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { getWebPortalUrl } from "../../utils/host";
import {
  getNotificationStatus,
  requestNotificationPermissionsOnLaunch,
  setupNotifications,
  NotificationStatus,
} from "../../notifications/notificationService";

export function ProfileScreen({ navigation }: any) {
  const { user, workspaces, switchDaycare, logout, refreshUser } = useAuth();
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const { preferences, preferencesSaving, togglePreference, persistenceError } = useDesign();
  const { selectedChild } = useChild();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [pushStatus, setPushStatus] = useState<NotificationStatus | null>(null);
  const [enablingPush, setEnablingPush] = useState(false);
  const [switchBusyId, setSwitchBusyId] = useState<number | null>(null);
  const [promptDaycareId, setPromptDaycareId] = useState<number | null>(null);
  const [switchPassword, setSwitchPassword] = useState("");
  const [switchError, setSwitchError] = useState("");

  const loadPushStatus = useCallback(async () => {
    if (Platform.OS === "web") return;
    const st = await getNotificationStatus();
    setPushStatus(st);
  }, []);

  useEffect(() => {
    void loadPushStatus();
    const unsub = navigation.addListener?.("focus", () => {
      void loadPushStatus();
    });
    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, [navigation, loadPushStatus]);

  const handleEnablePush = async () => {
    if (enablingPush) return;
    setEnablingPush(true);
    try {
      const granted = await requestNotificationPermissionsOnLaunch();
      if (granted && user?.id) {
        await setupNotifications(true, `${user.id}:${user.daycare_id ?? ""}`);
      } else if (!granted && pushStatus && !pushStatus.canAskAgain) {
        await Linking.openSettings();
      }
      await loadPushStatus();
    } finally {
      setEnablingPush(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshError("");
    try {
      await refreshUser();
    } catch {
      setRefreshError(dict.errors.network);
    } finally {
      setRefreshing(false);
    }
  }, [refreshUser, dict.errors.network]);

  const childrenList = user?.linked_children?.length
    ? user.linked_children
    : selectedChild
    ? [selectedChild]
    : [];

  return (
    <Page refreshing={refreshing} onRefresh={onRefresh}>
      {!!refreshError && <Notice tone="error">{refreshError}</Notice>}
      {!!persistenceError && <Notice>{persistenceError}</Notice>}
      <Card>
        <View style={[s.row, { alignItems: "flex-start" }]}>
          <Avatar
            source={user?.photo_url ? {uri: user.photo_url} : undefined}
            initials={user?.name ? user.name.slice(0, 2).toUpperCase() : "PA"}
            size={50}
          />
          <View style={{ flex: 1, marginLeft: 8 }}>
            <Text size={22} weight="semibold">
              {user?.name || dict.common.relationships.parent}
            </Text>
            <Text size={12} color="#767F8C" style={{ marginTop: 2 }}>
              {user?.email}
            </Text>
          </View>
          <IconButton
            icon={PencilSimple}
            label={dict.common.edit}
            onPress={() => navigation.navigate("ParentProfile")}
          />
        </View>
      </Card>
      {(user?.role === "caregiver" || user?.role === "admin") && (
        <Card style={{ marginTop: 14, backgroundColor: "#E8F6F3", borderColor: "#B2E2D8", borderWidth: 1 }}>
          <View style={s.between}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text weight="bold" color="#006C75">
                {user.role === "admin" ? dict.portal.brandSubtitle : dict.desk.caregiverTitle}
              </Text>
            </View>
            <Button
              title={dict.landing.navPortal}
              variant="secondary"
              onPress={() => Linking.openURL(getWebPortalUrl(user.role === "admin" ? "/admin" : "/staff"))}
              style={{ minHeight: 36, paddingVertical: 6, paddingHorizontal: 12 }}
            />
          </View>
        </Card>
      )}

      {workspaces.length > 1 && (
        <>
          <Section title={isAm ? "ዴይኬር ቀይር" : "Switch Daycare"} />
          <Card>
            <Text size={13} color="#747B87" style={{ marginBottom: 10 }}>
              {isAm
                ? "እያንዳንዱ ዴይኬር የተለየ እና የተጠበቀ መረጃ አለው። ከታች በመንካት መቀየር ይችላሉ።"
                : "Each daycare stays completely isolated. Tap a daycare below to view its children, messages, and store."}
            </Text>
            <View style={{ gap: 8 }}>
              {workspaces.map((ws) => {
                const active = ws.current || ws.daycare_id === user?.daycare_id;
                return (
                  <Pressable
                    key={ws.daycare_id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    disabled={switchBusyId !== null}
                    onPress={async () => {
                      if (active || switchBusyId !== null) return;
                      setSwitchBusyId(ws.daycare_id);
                      setSwitchError("");
                      try {
                        const res = await switchDaycare(ws.daycare_id);
                        if (res.passwordRequired) {
                          setPromptDaycareId(ws.daycare_id);
                        } else if (!res.success && res.error) {
                          setSwitchError(res.error);
                        }
                      } finally {
                        setSwitchBusyId(null);
                      }
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: active ? "#10263D" : "#E5E0D5",
                      backgroundColor: active ? "#10263D" : "#FAF8F3",
                    }}
                  >
                    <Text size={14} weight="semibold" color={active ? "#FFFFFF" : "#10263D"}>
                      {ws.daycare_name}
                    </Text>
                    <Text size={12} weight="bold" color={active ? "#FDE68A" : "#6B7280"}>
                      {switchBusyId === ws.daycare_id
                        ? "..."
                        : active
                          ? (isAm ? "ንቁ" : "Active")
                          : (isAm ? "ክፈት →" : "Open →")}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {!!switchError && (
              <View style={{ marginTop: 10 }}>
                <Notice tone="error">{switchError}</Notice>
              </View>
            )}
            {promptDaycareId !== null && (
              <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#EFECE6" }}>
                <Text size={12} weight="semibold" style={{ marginBottom: 6 }}>
                  {isAm ? "ለዚህ ዴይኬር የይለፍ ቃልዎን ያስገቡ፦" : "Enter your password for this daycare:"}
                </Text>
                <TextInput
                  secureTextEntry
                  value={switchPassword}
                  onChangeText={setSwitchPassword}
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
                    title={isAm ? "አረጋግጥና ቀይር" : "Confirm & Switch"}
                    disabled={switchBusyId !== null || !switchPassword}
                    onPress={async () => {
                      setSwitchBusyId(promptDaycareId);
                      setSwitchError("");
                      try {
                        const res = await switchDaycare(promptDaycareId, switchPassword);
                        if (res.success) {
                          setPromptDaycareId(null);
                          setSwitchPassword("");
                        } else {
                          setSwitchError(res.error || (isAm ? "መቀየር አልተቻለም" : "Could not switch daycare"));
                        }
                      } finally {
                        setSwitchBusyId(null);
                      }
                    }}
                    style={{ flex: 1, minHeight: 38 }}
                  />
                  <Button
                    title={isAm ? "ተው" : "Cancel"}
                    variant="secondary"
                    onPress={() => { setPromptDaycareId(null); setSwitchPassword(""); setSwitchError(""); }}
                    style={{ minHeight: 38 }}
                  />
                </View>
              </View>
            )}
          </Card>
        </>
      )}

      <Section title={dict.profile.appLanguage} />
      <Card>
        <Text size={13} color="#747B87" style={{ marginBottom: 10 }}>
          {dict.common.languageHint}
        </Text>
        <LanguageSwitcher variant="full" />
      </Card>

      <Section title={dict.profile.childInfo} />
      {childrenList.length ? childrenList.map((child) => (
        <Card key={child.id} style={{ marginBottom: 8, padding: 14 }} onPress={() => navigation.navigate("ChildProfile", { childId: child.id })}>
          <View style={s.row}>
            <Avatar
              source={child.photo_url ? { uri: child.photo_url } : undefined}
              initials={child.full_name?.slice(0, 2).toUpperCase()}
              size={40}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text size={16} weight="semibold" numberOfLines={2}>{child.full_name}</Text>
              {!!child.group_name && <Text size={12} color="#767F8C" numberOfLines={2}>{child.group_name}</Text>}
            </View>
            <CaretRight size={16} />
          </View>
        </Card>
      )) : <Notice>{dict.common.noData}</Notice>}

      <Text
        size={13}
        color="#747B87"
        style={{ letterSpacing: locale === "am" ? 0 : 0.8, marginTop: 28, marginBottom: 12 }}
      >
        {dict.profile.notifications}
      </Text>
      <Card style={{ paddingVertical: 0 }}>
        {[
          { key: "activity", name: dict.home.dailyReport, Icon: Smiley },
          { key: "messages", name: dict.tabs.Messages, Icon: ChatCircle },
          { key: "announcements", name: dict.messages.announcementsTab, Icon: SpeakerHigh },
          { key: "billing", name: dict.finances.title, Icon: CreditCard },
        ].map((item, i) => (
          <MenuRow
            key={item.key}
            title={item.name}
            icon={item.Icon}
            last={i === 3}
          >
            <Switch
              accessibilityLabel={item.name}
              value={item.key === "billing" ? (preferences.billing ?? preferences.messages) : preferences[item.key]}
              disabled={preferencesSaving}
              onValueChange={() => togglePreference(item.key)}
              trackColor={{ false: "#E3E2E5", true: "#061224" }}
              thumbColor="white"
            />
          </MenuRow>
        ))}
      </Card>
      {Platform.OS !== "web" && pushStatus && (!pushStatus.granted || !pushStatus.remoteRegistered) && (
        <Card style={{ marginTop: 10 }}>
          <Text size={14} weight="semibold">
            {!pushStatus.granted
              ? (isAm ? "የስልክ ማሳወቂያዎች ታግደዋል" : "Device notifications are disabled")
              : (isAm ? "የጀርባ የግፊት ማሳወቂያ መመዝገብ አልተቻለም" : "Background push registration incomplete")}
          </Text>
          <Text size={12} color="#5A6679" style={{ marginTop: 4, lineHeight: 18 }}>
            {!pushStatus.granted
              ? (isAm
                  ? "ሪፖርቶች፣ መልዕክቶች እና የክፍያ ማሳሰቢያዎች በስልክዎ ላይ እንዲደርሱ የማሳወቂያ ፍቃድ ይስጡ።"
                  : "Allow notifications so reports, chat messages, and payment alerts reach your phone.")
              : (pushStatus.lastError || (isAm
                  ? "የFirebase ወይም የEAS ውቅር በዚህ መተግበሪያ ውስጥ ገና አልተጠናቀቀም።"
                  : "Push token could not register with Expo/FCM in this build."))}
          </Text>
          {!pushStatus.granted ? (
            <Button
              title={
                enablingPush
                  ? dict.common.loading
                  : pushStatus.canAskAgain
                    ? (isAm ? "ማሳወቂያዎችን ፍቀድ" : "Allow Notifications")
                    : (isAm ? "የስልክ ቅንብሮችን ክፈት" : "Open Device Settings")
              }
              variant="secondary"
              disabled={enablingPush}
              onPress={() => void handleEnablePush()}
              style={{ marginTop: 12, minHeight: 42, paddingVertical: 8 }}
            />
          ) : null}
        </Card>
      )}
      <Text
        size={13}
        color="#747B87"
        style={{ letterSpacing: locale === "am" ? 0 : 0.8, marginTop: 28, marginBottom: 12 }}
      >
        {dict.profile.title}
      </Text>
      <Card style={{ paddingVertical: 0 }}>
        <MenuRow
          title={dict.profile.parentInfo}
          icon={User}
          onPress={() => navigation.navigate("ParentProfile")}
        />
        <MenuRow
          title={dict.profile.security}
          icon={LockKey}
          onPress={() => navigation.navigate("Security")}
          last
        />
      </Card>
      <Section title={dict.finances.title} />
      <Card style={{ paddingVertical: 0 }}>
        <MenuRow title={dict.profile.authorizedGuardians} icon={UsersThree} onPress={() => navigation.navigate("AuthorizedGuardians")} />
        <MenuRow title={dict.profile.billsAndFees} icon={CreditCard} onPress={() => navigation.navigate("ChildCareFees")} />
        <MenuRow title={dict.profile.orders} icon={Receipt} onPress={() => navigation.navigate("Orders")} last />
      </Card>

      <Text
        size={13}
        color="#747B87"
        style={{ letterSpacing: locale === "am" ? 0 : 0.8, marginTop: 28, marginBottom: 12 }}
      >
        {dict.profile.helpSupport}
      </Text>
      <Card style={{ paddingVertical: 0 }}>
        <MenuRow
          title={dict.calendar.title}
          icon={CalendarBlank}
          onPress={() => navigation.navigate("CalendarPage")}
        />
        <MenuRow
          title={dict.profile.notifications}
          icon={SpeakerHigh}
          onPress={() => navigation.navigate("Notifications")}
        />
        <MenuRow
          title={dict.profile.helpSupport}
          icon={Question}
          onPress={() => navigation.navigate("HelpSupport")}
          last
        />
      </Card>
      <Button
        title={dict.auth.signOut}
        icon={SignOut}
        variant="danger"
        onPress={async () => {
          await logout();
        }}
        style={{ alignSelf: "center", minHeight: 46, marginTop: 32 }}
      />
    </Page>
  );
}
