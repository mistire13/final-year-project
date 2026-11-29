import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator } from "react-native";
import {
  Page,
  Card,
  Text,
  Notice,
  Button,
} from "../../components/design/System";
import { apiClient } from "../../api/client";
import { DaycareAnnouncement } from "../../api/parentApi";
import { useLanguage } from "../../context/LanguageContext";
import { formatLocalizedDate } from "../../i18n";

export function AnnouncementDetailScreen({ route }: any) {
  const { dict, locale } = useLanguage();
  const id = route.params?.announcementId;
  const [item, setItem] = useState<DaycareAnnouncement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setItem(null);
    try {
      setItem((await apiClient.get(`/communication/announcements/${id}`)).data);
    } catch (e: any) {
      setError(
        e.response?.status === 404
          ? dict.errors.notFound
          : dict.errors.serverError,
      );
    } finally {
      setLoading(false);
    }
  }, [id, dict.errors.notFound, dict.errors.serverError]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <Page title={dict.messages.announcementsTab} back refreshing={loading} onRefresh={load}>
      {loading ? (
        <ActivityIndicator />
      ) : error ? (
        <>
          <Notice>{error}</Notice>
          <Button title={dict.common.retry} onPress={load} />
        </>
      ) : (
        item && (
          <Card>
            <Text size={22} weight="bold" style={{ marginBottom: 8 }}>
              {item.title}
            </Text>
            <Text size={12} color="#657363">
              {item.author_name || dict.tabs.Staff} ·{" "}
              {formatLocalizedDate(item.created_at, locale, { includeYear: true })}
            </Text>
            <Text style={{ marginTop: 16, lineHeight: 24 }}>{item.body}</Text>
            {item.target_group_name && (
              <Text size={12} style={{ marginTop: 20 }}>
                {item.target_group_name}
              </Text>
            )}
          </Card>
        )
      )}
    </Page>
  );
}
