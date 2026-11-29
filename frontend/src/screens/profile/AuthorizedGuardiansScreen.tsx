import React, { useState, useEffect, useCallback } from "react";
import { View, ActivityIndicator } from "react-native";
import { ShieldCheck } from "phosphor-react-native/src/icons/ShieldCheck";
import { UserPlus } from "phosphor-react-native/src/icons/UserPlus";
import { Fingerprint } from "phosphor-react-native/src/icons/Fingerprint";
import { Users } from "phosphor-react-native/src/icons/Users";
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
import { artwork } from "../../theme/assets";
import { useChild } from "../../context/ChildContext";
import { useLanguage } from "../../context/LanguageContext";
import { translateRelationship, translateStatus } from "../../i18n";
import { getChildGuardians, guardianRecordKey, GuardianRecord } from "../../api/parentApi";
import {useRemoteResource} from '../../hooks/useRemoteResource';

export function AuthorizedGuardiansScreen({ navigation }: any) {
  const { dict, locale } = useLanguage();
  const { selectedChild } = useChild();
  const {data:guardians,error,loading,refreshing,refresh:loadGuardians}=useRemoteResource<GuardianRecord[]>(
    `guardians:${selectedChild?.id||'none'}`,()=>selectedChild?.id?getChildGuardians(selectedChild.id):Promise.resolve([]),[]);

  useEffect(() => {
    const unsubscribe = navigation.addListener?.("focus", loadGuardians);
    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [navigation, loadGuardians]);

  const childName = selectedChild?.full_name?.split(" ")[0] || dict.home.selectedChild;
  const groupName = selectedChild?.group_name || dict.child.classroom;

  return (
    <Page
      title={dict.biometric.title}
      subtitle={childName}
      back
      tabs
      activeTab="Profile"
      refreshing={refreshing}
      onRefresh={loadGuardians}
    >
      {error ? <><Notice tone="error">{error}</Notice><Button title={dict.common.retry} onPress={loadGuardians}/></> : null}
      {!selectedChild ? <Notice>{dict.common.noData}</Notice> : null}
      <Card style={{ padding: 16 }}>
        <View style={s.row}>
          <Avatar source={selectedChild?.photo_url ? {uri:selectedChild.photo_url} : undefined} initials={childName.slice(0, 2).toUpperCase()} size={48} />
          <View style={{ marginLeft: 12 }}>
            <Text size={18} weight="semibold">
              {selectedChild?.full_name || dict.child.profileTitle}
            </Text>
            <Text size={12} color="#828995">
              {groupName} · {translateStatus(selectedChild?.enrollment_status || "enrolled", dict)}
            </Text>
          </View>
        </View>
      </Card>

      <Notice>
        {dict.biometric.subtitle}
      </Notice>

      {loading ? (
        <View style={{ paddingVertical: 30, alignItems: "center" }}>
          <ActivityIndicator size="small" color="#061224" />
          <Text size={13} color="#8A919B" style={{ marginTop: 10 }}>
            {dict.common.loading}
          </Text>
        </View>
      ) : guardians.length > 0 ? (
        guardians.map((g) => (
          <Card
            key={guardianRecordKey(g)}
            onPress={() =>
              navigation.navigate("GuardianDetails", {
                guardian: g,
                guardianKey: guardianRecordKey(g),
              })
            }
            style={{ marginBottom: 14, padding: 18 }}
          >
            <View style={s.row}>
              <Avatar
                initials={g.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
                size={46}
              />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text size={16} weight="medium">
                  {g.name}
                </Text>
                <Text size={11} color="#8A919B" style={{ letterSpacing: 0.5 }}>
                  {translateRelationship(g.relationship, dict)}
                </Text>
              </View>
              <Badge
                title={g.pickup_authorized ? `● ${dict.common.status.approved}` : translateStatus(g.status || "pending", dict)}
                tone={g.pickup_authorized ? "green" : "gold"}
              />
            </View>

            <View style={[s.between, { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#EDEAE4" }]}>
              <View style={s.row}>
                <Fingerprint
                  size={16}
                  color={g.biometric_enrolled ? "#2B8A3E" : "#B79D52"}
                />
                <Text
                  size={12}
                  color={g.biometric_enrolled ? "#2B8A3E" : "#B79D52"}
                  weight="medium"
                  style={{ marginLeft: 6 }}
                >
                  {g.biometric_enrolled ? dict.biometric.fingerprintEnrolled : dict.biometric.fingerprintNotEnrolled}
                </Text>
              </View>
              <Text size={12} color="#10263D" weight="semibold">
                {dict.common.viewDetails} ›
              </Text>
            </View>
          </Card>
        ))
      ) : (
        <Card style={{ padding: 24, alignItems: "center" }}>
          <Users size={40} color="#9EA3AC" />
          <Text size={16} weight="semibold" style={{ marginTop: 12 }}>
            {dict.common.noData}
          </Text>
        </Card>
      )}

      <Button
        title={dict.biometric.addGuardian}
        icon={UserPlus}
        onPress={() => navigation.navigate("AddGuardian")}
        style={{ marginTop: 8 }}
      />

      <Card tint="#F4F5F7" style={{ marginTop: 24, alignItems: "center", padding: 18 }}>
        <ShieldCheck color="#236B8E" size={28} />
        <Text weight="medium" size={15} style={{ marginTop: 10 }}>
          {locale === "am" ? "ስለ አሳዳጊ ማረጋገጫ" : "About Guardian Verification"}
        </Text>
        <Text
          size={12}
          color="#666F7C"
          style={{ textAlign: "center", marginTop: 8, lineHeight: 18 }}
        >
          {locale === "am"
            ? "ሰራተኞች ልጅን ሲወስዱ የአሳዳጊውን ፍቃድ እና ማንነት ያረጋግጣሉ። የጣት አሻራ መሳሪያው በቀጥታ ከዚህ መተግበሪያ ጋር አልተገናኘም።"
            : "Staff confirm guardian approval and identity at pickup. Biometric device verification is not connected."}
        </Text>
      </Card>
    </Page>
  );
}
