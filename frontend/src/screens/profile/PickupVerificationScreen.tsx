import { PickupDecision } from "./PickupDecision";
import React, { useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { ShieldCheck } from "phosphor-react-native/src/icons/ShieldCheck";
import { Clock } from "phosphor-react-native/src/icons/Clock";
import { ChatCircle } from "phosphor-react-native/src/icons/ChatCircle";
import {
  Page,
  Text,
  Card,
  Badge,
  Notice,
  Button,
} from "../../components/design/System";
import { useChild } from "../../context/ChildContext";
import { useLanguage } from "../../context/LanguageContext";
import { formatLocalizedDate, translateRelationship, translateStatus } from "../../i18n";
import {
  getChildAttendance,
  getChildGuardians,
  AttendanceRecord,
  GuardianRecord,
  guardianRecordKey,
} from "../../api/parentApi";
import { useRemoteResource } from "../../hooks/useRemoteResource";

export function PickupVerificationScreen({ route, navigation }: any) {
  const { dict, locale } = useLanguage();
  const { selectedChild } = useChild();
  const childId = selectedChild?.id;
  const [guardianKey, setGuardianKey] = useState<string | null>(
    route?.params?.guardianKey ?? null,
  );
  const { data, loading, loaded, refreshing, error, refresh } = useRemoteResource<{
    attendance: AttendanceRecord[];
    guardians: GuardianRecord[];
  }>(
    `pickup:${childId ?? "none"}`,
    async () => {
      if (!childId) return { attendance: [], guardians: [] };
      const [attendance, guardians] = await Promise.all([
        getChildAttendance(childId),
        getChildGuardians(childId),
      ]);
      return { attendance, guardians };
    },
    { attendance: [], guardians: [] },
  );
  React.useEffect(() => {
    setGuardianKey(route?.params?.guardianKey ?? null);
  }, [childId, route?.params?.guardianKey]);
  const guardian = guardianKey
    ? data.guardians.find(g => guardianRecordKey(g) === guardianKey)
    : data.guardians.find(g => g.status === "pending" && g.pickup_guardian_id) ?? data.guardians[0];
  const latest = [...data.attendance].sort(
    (a, b) => Date.parse(b.event_time) - Date.parse(a.event_time),
  )[0];
  const status =
    latest?.event_type === "checkout"
      ? dict.common.status.checkedOut
      : latest?.event_type === "checkin"
        ? dict.common.status.checkedIn
        : latest?.event_type === "absent"
          ? dict.common.status.absent
          : dict.attendance.emptyTitle;
  return (
    <Page
      title={dict.biometric.verifyPickupTitle}
      keyboardAware
      back
      tabs
      activeTab="Profile"
      refreshing={refreshing}
      onRefresh={refresh}
    >
      {!childId ? (
        <Notice>
          {dict.common.noData}
        </Notice>
      ) : loading ? (
        <Card>
          <ActivityIndicator />
          <Text>{dict.common.loading}</Text>
        </Card>
      ) : error && !loaded ? (
        <>
          <Notice tone="error">{error}</Notice>
          <Button title={dict.common.retry} onPress={refresh} />
        </>
      ) : (
        <>
          {!!error && <Notice tone="error">{error}</Notice>}
          <Card>
            <Text size={22} weight="semibold">
              {selectedChild?.full_name}
            </Text>
            <Badge title={status} tone="neutral" />
            {latest && (
              <Text size={13} style={{ marginTop: 12 }}>
                {formatLocalizedDate(latest.event_time, locale, { includeYear: true, includeTime: true })}
                {latest.recorded_by_name ? ` · ${latest.recorded_by_name}` : ""}
              </Text>
            )}
          </Card>
          <Notice>
            {dict.biometric.subtitle}
          </Notice>
          <Card>
            <Text size={19} weight="semibold">
              {dict.biometric.title}
            </Text>
            {data.guardians.length ? (
              <>
                <View style={{ gap: 8, marginVertical: 16 }}>
                  {data.guardians.map((g) => (
                    <Button
                      key={guardianRecordKey(g)}
                      title={g.status === "pending" ? g.name + " · " + translateStatus(g.status, dict) : g.name}
                      variant={
                        guardian && guardianRecordKey(g) === guardianRecordKey(guardian)
                          ? "primary"
                          : "outline"
                      }
                      onPress={() => setGuardianKey(guardianRecordKey(g))}
                    />
                  ))}
                </View>
                {guardian ? (
                  <>
                    <Text weight="semibold">{guardian.name}</Text>
                    <Text>{translateRelationship(guardian.relationship, dict)}</Text>
                    {!!guardian.phone && <Text>{guardian.phone}</Text>}
                    <Badge
                      title={
                        guardian.pickup_authorized
                          ? dict.common.status.approved
                          : translateStatus(guardian.status || "pending", dict)
                      }
                      tone={guardian.pickup_authorized ? "green" : "gold"}
                    />
                    <PickupDecision key={guardianRecordKey(guardian) + ":" + guardian.version} guardian={guardian} child={selectedChild} refresh={refresh} />
                  </>
                ) : (
                  <Notice>
                    {dict.common.noData}
                  </Notice>
                )}
              </>
            ) : (
              <Text style={{ marginTop: 12 }}>
                {dict.common.noData}
              </Text>
            )}
          </Card>
        </>
      )}
      <View style={{ gap: 12, marginTop: 16 }}>
        <Button
          title={dict.common.refresh}
          icon={ShieldCheck}
          variant="secondary"
          onPress={refresh}
          disabled={loading || !childId}
        />
        <Button
          title={locale === "am" ? "የመገኘት ታሪክ" : "Attendance history"}
          icon={Clock}
          onPress={() => navigation.navigate("AttendanceHistory")}
          disabled={!childId}
        />
        <Button
          title={locale === "am" ? "ለዴይኬር መልእክት ላክ" : "Message daycare"}
          icon={ChatCircle}
          variant="outline"
          onPress={() =>
            navigation.navigate("MainTabs", { screen: "Messages" })
          }
        />
      </View>
    </Page>
  );
}
