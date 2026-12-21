import { PickupDecision } from "./PickupDecision";
import React, { useEffect } from "react";
import { View } from "react-native";
import { Fingerprint } from "phosphor-react-native/src/icons/Fingerprint";
import { Check } from "phosphor-react-native/src/icons/Check";
import { ShieldCheck } from "phosphor-react-native/src/icons/ShieldCheck";
import { EnvelopeSimple } from "phosphor-react-native/src/icons/EnvelopeSimple";
import {
  Page,
  Text,
  Card,
  Avatar,
  Badge,
  Notice,
  Button,
  s,
} from "../../components/design/System";
import { useChild } from "../../context/ChildContext";
import { useLanguage } from "../../context/LanguageContext";
import { translateRelationship, translateStatus } from "../../i18n";
import { GuardianRecord, guardianRecordKey, getChildGuardians } from "../../api/parentApi";
import { useRemoteResource } from "../../hooks/useRemoteResource";

export function GuardianDetailsScreen({ navigation, route }: any) {
  const { dict } = useLanguage();
  const { selectedChild } = useChild();
  const initial: GuardianRecord | undefined = route.params?.guardian;
  const key = initial ? guardianRecordKey(initial) : "none";
  const { data: guardian, loading, refreshing, error, refresh } = useRemoteResource<GuardianRecord | undefined>(
    `guardian:${selectedChild?.id}:${key}`,
    async () => selectedChild ? (await getChildGuardians(selectedChild.id)).find(g => guardianRecordKey(g) === key) : undefined,
    undefined,
  );
  useEffect(() => navigation.addListener?.("focus", refresh), [navigation, refresh]);

  if (loading || (error && !guardian)) return <Page title={dict.biometric.title} back refreshing={refreshing} onRefresh={refresh}><Notice tone={error ? "error" : "neutral"}>{error || dict.common.loading}</Notice>{error ? <Button title={dict.common.retry} onPress={refresh} /> : null}</Page>;

  if (!guardian) {
    return (
      <Page title={dict.biometric.title} back refreshing={refreshing} onRefresh={refresh}>
        <Notice tone="error">{dict.errors.notFound}</Notice>
        <Button
          title={dict.common.back}
          variant="secondary"
          onPress={() => navigation.goBack()}
          style={{ marginTop: 16 }}
        />
      </Page>
    );
  }

  const childName = selectedChild?.full_name || dict.home.selectedChild;
  const groupName = selectedChild?.group_name || dict.child.classroom;

  return (
    <Page title={dict.biometric.title} keyboardAware back tabs activeTab="Profile" refreshing={refreshing} onRefresh={refresh}>
      {!!error && <Notice tone="error">{error}</Notice>}
      <Card tint="#F4F5F8" style={{ alignItems: "center", paddingVertical: 24 }}>
        <Avatar
          initials={guardian.name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()}
          size={84}
        />
        <Text size={22} weight="semibold" style={{ marginTop: 14 }}>
          {guardian.name}
        </Text>
        <Text color="#6E7682" size={14} style={{ marginTop: 2 }}>
          {translateRelationship(guardian.relationship, dict)}
        </Text>
        <View
          style={[
            s.row,
            { marginTop: 14, flexWrap: "wrap", justifyContent: "center", gap: 8 },
          ]}
        >
          <Badge
            title={guardian.pickup_authorized ? dict.common.status.approved : translateStatus(guardian.status || "pending", dict)}
            tone={guardian.pickup_authorized ? "green" : "gold"}
          />
          <Badge
            title={guardian.biometric_enrolled ? dict.biometric.fingerprintEnrolled : dict.biometric.fingerprintNotEnrolled}
            tone={guardian.biometric_enrolled ? "neutral" : "gold"}
          />
        </View>
      </Card>

      <Card style={{ marginTop: 18, padding: 16 }}>
        <View style={s.row}>
          <Avatar source={selectedChild?.photo_url ? { uri: selectedChild.photo_url } : undefined} initials={childName.slice(0, 2).toUpperCase()} size={44} />
          <View style={{ marginLeft: 12 }}>
            <Text size={10} color="#8A919B" style={{ letterSpacing: 0.5 }}>
              {dict.home.selectedChild}
            </Text>
            <Text size={16} weight="medium">
              {childName} · {groupName}
            </Text>
          </View>
        </View>
      </Card>

      <Card style={{ marginTop: 18, padding: 18 }}>
        <Text size={16} weight="semibold" style={{ marginBottom: 14 }}>
          {guardian.pickup_guardian_id ? dict.biometric.title : dict.profile.parentInfo}
        </Text>
        <View style={[s.row, { marginBottom: 12 }]}>
          <EnvelopeSimple size={18} color="#6C7380" />
          <View style={{ marginLeft: 10 }}>
            <Text size={11} color="#8A919B">{dict.auth.emailLabel}</Text>
            <Text size={14} weight="medium">{guardian.email || dict.common.none}</Text>
          </View>
        </View>
        {guardian.phone ? <Text size={14}>{dict.biometric.phone}: {guardian.phone}</Text> : null}
        <PickupDecision key={guardianRecordKey(guardian) + ":" + guardian.version} guardian={guardian} child={selectedChild} refresh={refresh} />
        {guardian.review_note ? <Text size={13} style={{ marginTop: 12 }}>{guardian.review_note}</Text> : null}
      </Card>

      <Button
        title={dict.biometric.verifyPickupTitle}
        variant="outline"
        onPress={() =>
          navigation.navigate("PickupVerification", { guardianKey: guardianRecordKey(guardian) })
        }
        style={{ marginTop: 16 }}
      />
    </Page>
  );
}
