import React, { useState, useEffect } from "react";
import { View, ActivityIndicator, Image } from "react-native";
import { launchImageLibraryAsync } from "expo-image-picker";
import {
  Page,
  Text,
  Card,
  Field,
  Button,
  Notice,
} from "../../components/design/System";
import { apiClient } from "../../api/client";
import { useRemoteResource } from "../../hooks/useRemoteResource";
import { useLanguage } from "../../context/LanguageContext";
import { translateMealType, translateMood, translatePortion } from "../../i18n";
import {
  mealTypes,
  activityTypes,
  portions,
  locations,
  MealDraft,
  ActivityDraft,
  reportToday,
  reportPayload,
} from "./reportDraft";
const label = (s: string) => s.replace(/_/g, " ");
const emptyMeal = (meal_type: MealDraft["meal_type"] = "breakfast"): MealDraft => ({
  meal_type,
  description: "",
  portion: "good",
  photo_url: "",
});
const defaultMeals = (): MealDraft[] => [
  emptyMeal("breakfast"),
  emptyMeal("lunch"),
  emptyMeal("afternoon_snack"),
];
const emptyActivity = (
  activity_type: ActivityDraft["activity_type"] = "learning",
  location: ActivityDraft["location"] = "indoor",
): ActivityDraft => ({
  activity_type,
  description: "",
  location,
  photo_url: "",
});
const defaultActivities = (): ActivityDraft[] => [
  emptyActivity("learning", "indoor"),
  emptyActivity("play", "outdoor"),
];
async function pickReportImage(isAm: boolean): Promise<{ uri?: string; error?: string }> {
  try {
    const result = await launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.7 });
    if (result.canceled || !result.assets?.[0]) return {};
    const asset = result.assets[0];
    if (!asset.base64) return { error: isAm ? "ፎቶውን ማንበብ አልተቻለም፤ ሌላ ይምረጡ።" : "Could not read selected image." };
    const mime = asset.mimeType && /image\/(jpeg|png|webp)/i.test(asset.mimeType) ? asset.mimeType.toLowerCase() : "image/jpeg";
    const dataUri = `data:${mime};base64,${asset.base64}`;
    if (dataUri.length > 2 * 1024 * 1024) {
      return { error: isAm ? "ምስሉ ከ2 MB ያልበለጠ መሆን አለበት።" : "Choose a picture under 2 MB." };
    }
    return { uri: dataUri };
  } catch {
    return { error: isAm ? "የስልክ ፎቶዎችን መክፈት አልተቻለም።" : "Could not open image library." };
  }
}
function OptionalPhotoPicker({
  photoUrl,
  uploadLabel,
  removeLabel,
  disabled,
  isAm,
  onPick,
  onRemove,
  onError,
}: {
  photoUrl?: string;
  uploadLabel: string;
  removeLabel: string;
  disabled: boolean;
  isAm: boolean;
  onPick: (uri: string) => void;
  onRemove: () => void;
  onError: (msg: string) => void;
}) {
  if (photoUrl) {
    return (
      <View style={{ marginVertical: 10 }}>
        <Image
          source={{ uri: photoUrl }}
          style={{ width: "100%", height: 150, borderRadius: 12, marginBottom: 8 }}
          resizeMode="cover"
        />
        <Button
          title={removeLabel}
          variant="outline"
          disabled={disabled}
          onPress={onRemove}
        />
      </View>
    );
  }
  return (
    <Button
      title={uploadLabel}
      variant="secondary"
      disabled={disabled}
      onPress={async () => {
        const picked = await pickReportImage(isAm);
        if (picked.error) { onError(picked.error); return; }
        if (picked.uri) onPick(picked.uri);
      }}
      style={{ marginTop: 8, marginBottom: 6 }}
    />
  );
}
function Choices({
  title,
  values,
  value,
  onChange,
  disabled = false,
}: {
  title: string;
  values: readonly string[];
  value: string;
  onChange: (s: string) => void;
  disabled?: boolean;
}) {
  return (
    <View style={{ gap: 6, marginBottom: 12 }}>
      <Text weight="bold">{title}</Text>
      {values.map((option) => (
        <Button
          key={option}
          title={`${title}: ${label(option)}`}
          variant={value === option ? "primary" : "outline"}
          disabled={disabled}
          onPress={() => onChange(option)}
        />
      ))}
    </View>
  );
}
export function NativeDailyReportScreen({ route, navigation }: any) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const assigned = useRemoteResource<any[]>(
    "report-assigned-children",
    async () =>
      (await apiClient.get("/children", { params: { limit: 100 } })).data
        .data || [],
    [],
  );
  const [child, setChild] = useState<number | undefined>(route.params?.childId);
  const [date, setDate] = useState(reportToday),
    [sleep, setSleep] = useState(""),
    [sleepNotes, setSleepNotes] = useState(""),
    [sleepPhotoUrl, setSleepPhotoUrl] = useState("");
  const [mood, setMood] = useState("happy"),
    [behavior, setBehavior] = useState(""),
    [notes, setNotes] = useState("");
  const [meals, setMeals] = useState<MealDraft[]>(defaultMeals),
    [activities, setActivities] = useState<ActivityDraft[]>(defaultActivities);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [saved, setSaved] = useState<number>(),
    [searchQuery, setSearchQuery] = useState("");
  const selected = assigned.data.find(
    (c) => c.id === child && c.enrollment_status === "active",
  );
  const reset = () => {
    setSleep("");
    setSleepNotes("");
    setSleepPhotoUrl("");
    setMood("happy");
    setBehavior("");
    setNotes("");
    setMeals(defaultMeals());
    setActivities(defaultActivities());
    setSaved(undefined);
    setMessage("");
  };
  const locked = busy || !!saved;
  const save = async () => {
    if (locked) return;
    if (!selected) {
      setMessage(dict.staffMobile.chooseChild);
      return;
    }
    if (
      sleep.trim() &&
      (!/^\d+$/.test(sleep.trim()) || Number(sleep) > 1440 || Number(sleep) < 0)
    ) {
      setMessage(isAm ? "የእንቅልፍ ደቂቃ ከ 0 እስከ 1440 ብቻ መሆን አለበት።" : "Rest must be a whole number from 0 to 1440 minutes.");
      return;
    }
    let payload;
    try {
      payload = reportPayload({
        childId: selected.id,
        date,
        sleep,
        sleepNotes,
        sleepPhotoUrl,
        mood,
        behavior,
        notes,
        meals,
        activities,
      }, locale);
    } catch (error: any) {
      setMessage(error.message);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data } = await apiClient.post("/reports/daily", payload);
      setSaved(data.id);
      setMessage(isAm ? "የዕለት ሪፖርቱ ተቀምጧል። ወላጆች መተግበሪያቸው ላይ ማየት ይችላሉ።" : "Daily report saved. It is available to the linked parents.");
    } catch (error: any) {
      if (error.response?.status === 409) {
        setMessage(
          isAm
            ? `ለ${selected.full_name} በ ${date} የተጻፈ ሪፖርት ቀድሞ አለ። ሌላ ቀን ይምረጡ ወይም ያለውን ይመልከቱ።`
            : `A daily report for ${selected.full_name} on ${date} already exists. You can view the existing report or choose a different date.`
        );
      } else {
        setMessage(
          error.response?.data?.error || dict.errors.serverError
        );
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page title={dict.staffMobile.writeDailyReport} back>
      <Notice>
        {isAm
          ? "ሪፖርት ከመጻፍዎ በፊት ልጅ እና ቀን ይምረጡ። ባዶ የምግብ ወይም የጨዋታ መስመሮች አይመዘገቡም።"
          : "Choose the child and date before recording care. Changing the child starts a blank report. Blank meal or activity rows are omitted."}
      </Notice>
      {assigned.loading ? (
        <ActivityIndicator />
      ) : assigned.error ? (
        <>
          <Notice>{assigned.error}</Notice>
          <Button title={dict.common.retry} onPress={assigned.refresh} />
        </>
      ) : (
        <>
          <Text weight="bold">{dict.staffMobile.chooseChild}</Text>
          <Field
            label={isAm ? "ልጅን በስም ፈልግ" : "Search student by name"}
            placeholder={dict.common.search}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {assigned.data
            .filter(
              (c) =>
                c.enrollment_status === "active" &&
                (!searchQuery.trim() ||
                  c.full_name
                    .toLowerCase()
                    .includes(searchQuery.trim().toLowerCase())),
            )
            .map((c) => (
              <Button
                key={c.id}
                title={c.full_name}
                disabled={busy}
                variant={child === c.id ? "primary" : "outline"}
                onPress={() => {
                  if (child !== c.id) {
                    reset();
                    setChild(c.id);
                  }
                }}
              />
            ))}
          {!assigned.data.some((c) => c.enrollment_status === "active") && (
            <Notice>{dict.staffMobile.noAssignedChildren}</Notice>
          )}
          {selected && (
            <Text weight="bold" style={{ marginVertical: 12 }}>
              {selected.full_name}
            </Text>
          )}
          <Field
            label={isAm ? "የሪፖርቱ ቀን (YYYY-MM-DD)" : "Report date (YYYY-MM-DD)"}
            value={date}
            editable={!locked}
            onChangeText={setDate}
            maxLength={10}
          />
          <Choices
            title={dict.reports.moodSection}
            values={["happy", "calm", "fussy", "tired", "excited"]}
            value={mood}
            disabled={locked}
            onChange={setMood}
          />
          <Card>
            <Text size={18} weight="bold">
              {isAm ? "1. ምግብ እና መክሰስ (ቁርስ፣ ምሳ እና መክሰስ)" : "1. Foods & Meals (Breakfast, Lunch & Snack)"}
            </Text>
            {meals.map((meal, index) => (
              <View key={index} style={{ marginTop: 16 }}>
                <Choices
                  title={isAm ? `ምግብ ${index + 1} አይነት` : `Meal ${index + 1} type`}
                  values={mealTypes}
                  value={meal.meal_type}
                  disabled={locked}
                  onChange={(value) =>
                    setMeals((rows) =>
                      rows.map((r, i) =>
                        i === index
                          ? { ...r, meal_type: value as MealDraft["meal_type"] }
                          : r,
                      ),
                    )
                  }
                />
                <Field
                  label={isAm ? `ምግብ ${index + 1} ዝርዝር` : `Meal ${index + 1} description`}
                  value={meal.description}
                  editable={!locked}
                  maxLength={2000}
                  onChangeText={(value) =>
                    setMeals((rows) =>
                      rows.map((r, i) =>
                        i === index ? { ...r, description: value } : r,
                      ),
                    )
                  }
                />
                <Choices
                  title={isAm ? `ምግብ ${index + 1} መጠን` : `Meal ${index + 1} portion`}
                  values={portions}
                  value={meal.portion}
                  disabled={locked}
                  onChange={(value) =>
                    setMeals((rows) =>
                      rows.map((r, i) =>
                        i === index
                          ? { ...r, portion: value as MealDraft["portion"] }
                          : r,
                      ),
                    )
                  }
                />
                <OptionalPhotoPicker
                  photoUrl={meal.photo_url}
                  uploadLabel={isAm ? `${translateMealType(meal.meal_type, dict) || "የምግብ"} ፎቶ ጨምር (አማራጭ)` : `Upload ${translateMealType(meal.meal_type, dict) || "meal"} photo (optional)`}
                  removeLabel={isAm ? "የምግቡን ፎቶ አስወግድ" : "Remove meal photo"}
                  disabled={locked}
                  isAm={isAm}
                  onError={setMessage}
                  onPick={(uri) =>
                    setMeals((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, photo_url: uri } : r)),
                    )
                  }
                  onRemove={() =>
                    setMeals((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, photo_url: "" } : r)),
                    )
                  }
                />
                {meals.length > 1 && (
                  <Button
                    title={isAm ? `ምግብ ${index + 1} አጥፋ` : `Remove meal ${index + 1}`}
                    variant="danger"
                    disabled={locked}
                    onPress={() =>
                      setMeals((rows) => rows.filter((_, i) => i !== index))
                    }
                  />
                )}
              </View>
            ))}
            <Button
              title={isAm ? "ሌላ ምግብ ወይም መክሰስ ጨምር" : "Add another meal or snack"}
              variant="outline"
              disabled={locked || meals.length >= 10}
              onPress={() => setMeals((rows) => [...rows, emptyMeal("morning_snack")])}
            />
          </Card>
          <Card>
            <Text size={18} weight="bold">
              {dict.reports.sleepSection}
            </Text>
            <Field
              label={isAm ? "የእረፍት / እንቅልፍ ጊዜ (በደቂቃ)" : "Rest (minutes)"}
              keyboardType="numeric"
              value={sleep}
              editable={!locked}
              onChangeText={setSleep}
            />
            <Field
              label={isAm ? "የእንቅልፍ ማስታወሻ" : "Sleep notes"}
              multiline
              value={sleepNotes}
              editable={!locked}
              maxLength={4000}
              onChangeText={setSleepNotes}
            />
            <OptionalPhotoPicker
              photoUrl={sleepPhotoUrl}
              uploadLabel={isAm ? "የእንቅልፍ / እረፍት ፎቶ ጨምር (አማራጭ)" : "Upload sleep photo (optional)"}
              removeLabel={isAm ? "የእንቅልፍ ፎቶ አስወግድ" : "Remove sleep photo"}
              disabled={locked}
              isAm={isAm}
              onError={setMessage}
              onPick={setSleepPhotoUrl}
              onRemove={() => setSleepPhotoUrl("")}
            />
          </Card>
          <Card>
            <Text size={18} weight="bold">
              {isAm ? "2. የትምህርት እና የጨዋታ እንቅስቃሴ" : "2. Learning & Play Activities"}
            </Text>
            {activities.map((activity, index) => (
              <View key={index} style={{ marginTop: 16 }}>
                <Choices
                  title={isAm ? `ጨዋታ/ትምህርት ${index + 1}` : `Activity ${index + 1} type`}
                  values={activityTypes}
                  value={activity.activity_type}
                  disabled={locked}
                  onChange={(value) =>
                    setActivities((rows) =>
                      rows.map((r, i) =>
                        i === index
                          ? {
                              ...r,
                              activity_type:
                                value as ActivityDraft["activity_type"],
                            }
                          : r,
                      ),
                    )
                  }
                />
                <Field
                  label={isAm ? `ዝርዝር ${index + 1}` : `Activity ${index + 1} description`}
                  value={activity.description}
                  editable={!locked}
                  maxLength={2000}
                  onChangeText={(value) =>
                    setActivities((rows) =>
                      rows.map((r, i) =>
                        i === index ? { ...r, description: value } : r,
                      ),
                    )
                  }
                />
                <Choices
                  title={isAm ? `ቦታ ${index + 1}` : `Activity ${index + 1} location`}
                  values={locations}
                  value={activity.location}
                  disabled={locked}
                  onChange={(value) =>
                    setActivities((rows) =>
                      rows.map((r, i) =>
                        i === index
                          ? {
                              ...r,
                              location: value as ActivityDraft["location"],
                            }
                          : r,
                      ),
                    )
                  }
                />
                <OptionalPhotoPicker
                  photoUrl={activity.photo_url}
                  uploadLabel={
                    activity.activity_type === "learning"
                      ? (isAm ? "የትምህርት ፎቶ ጨምር (አማራጭ)" : "Upload learning photo (optional)")
                      : (isAm ? "የጨዋታ ፎቶ ጨምር (አማራጭ)" : "Upload play photo (optional)")
                  }
                  removeLabel={isAm ? "የእንቅስቃሴውን ፎቶ አስወግድ" : "Remove activity photo"}
                  disabled={locked}
                  isAm={isAm}
                  onError={setMessage}
                  onPick={(uri) =>
                    setActivities((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, photo_url: uri } : r)),
                    )
                  }
                  onRemove={() =>
                    setActivities((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, photo_url: "" } : r)),
                    )
                  }
                />
                {activities.length > 1 && (
                  <Button
                    title={isAm ? `ጨዋታ ${index + 1} አጥፋ` : `Remove activity ${index + 1}`}
                    variant="danger"
                    disabled={locked}
                    onPress={() =>
                      setActivities((rows) => rows.filter((_, i) => i !== index))
                    }
                  />
                )}
              </View>
            ))}
            <Button
              title={isAm ? "ሌላ ጨዋታ ወይም ትምህርት ጨምር" : "Add another activity"}
              variant="outline"
              disabled={locked || activities.length >= 20}
              onPress={() =>
                setActivities((rows) => [...rows, emptyActivity()])
              }
            />
          </Card>
          <Card>
            <Text size={18} weight="bold" style={{ marginBottom: 8 }}>
              {isAm ? "3. የእንክብካቤ ማስታወሻዎች" : "3. Care Notes"}
            </Text>
            <Field
              label={dict.staffMobile.behaviorNotes}
              multiline
              value={behavior}
              editable={!locked}
              maxLength={4000}
              onChangeText={setBehavior}
            />
            <Field
              label={dict.staffMobile.generalObservations}
              multiline
              value={notes}
              editable={!locked}
              maxLength={4000}
              onChangeText={setNotes}
            />
          </Card>
          {!!message && <Notice>{message}</Notice>}
          <Button
            title={dict.staffMobile.saveRecord}
            loading={busy}
            disabled={!selected || locked}
            onPress={save}
          />
          {!!saved && (
            <>
              <Button
                title={dict.staffMobile.reportDetails}
                onPress={() =>
                  navigation.navigate("StaffReportDetail", { reportId: saved })
                }
              />
              <Button
                title={dict.staffMobile.writeDailyReport}
                variant="outline"
                onPress={() => {
                  reset();
                  setChild(undefined);
                  setDate(reportToday());
                }}
              />
            </>
          )}
        </>
      )}
    </Page>
  );
}
export function NativeReportHistory({
  childrenList,
  navigation,
}: {
  childrenList: any[];
  navigation: any;
}) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [child, setChild] = useState<number>();
  const history = useRemoteResource<any[]>(
    `staff-report-history:${child || "none"}`,
    async () =>
      child
        ? (await apiClient.get(`/reports/daily/child/${child}`)).data.data || []
        : [],
    [],
  );
  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", history.refresh);
    return unsubscribe;
  }, [navigation, history.refresh]);
  return (
    <View style={{ marginTop: 24 }}>
      <Text size={18} weight="bold">
        {dict.reports.historyTab}
      </Text>
      <Button title={history.refreshing ? dict.common.loading : dict.common.refresh} variant="outline" onPress={history.refresh} disabled={history.refreshing} />
      {childrenList.map((c) => (
        <Button
          key={c.id}
          title={c.full_name}
          variant={child === c.id ? "primary" : "outline"}
          onPress={() => setChild(c.id)}
        />
      ))}
      {history.loading ? (
        <ActivityIndicator />
      ) : history.error ? (
        <>
          <Notice>{history.error}</Notice>
          <Button title={dict.common.retry} onPress={history.refresh} />
        </>
      ) : child && !history.data.length ? (
        <Notice>{dict.reports.emptyTitle}</Notice>
      ) : (
        history.data.map((report) => (
          <Card key={report.id}>
            <Text weight="bold">{String(report.report_date).slice(0, 10)}</Text>
            <Text>
              {dict.reports.moodSection}: {report.mood ? translateMood(report.mood, dict) : dict.common.noData} ·{" "}
              {report.sleep_duration_min ?? "—"} {isAm ? "ደቂቃ" : "minutes"}
            </Text>
            <Button
              title={`Read report for ${String(report.report_date).slice(0, 10)}`}
              onPress={() =>
                navigation.navigate("StaffReportDetail", {
                  reportId: report.id,
                })
              }
            />
          </Card>
        ))
      )}
    </View>
  );
}
export function StaffReportDetailScreen({ route }: any) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const id = route.params?.reportId;
  const report = useRemoteResource<any>(
    `staff-report:${id}`,
    async () => (await apiClient.get(`/reports/daily/${id}`)).data,
    null,
  );
  const row = report.data;
  return (
    <Page title={dict.staffMobile.reportDetails} back refreshing={report.refreshing} onRefresh={report.refresh}>
      {report.loading ? (
        <ActivityIndicator />
      ) : report.error ? (
        <>
          <Notice>{report.error}</Notice>
          <Button title={dict.common.retry} onPress={report.refresh} />
        </>
      ) : row ? (
        <>
          <Card>
            <Text size={22} weight="bold">
              {row.child_name}
            </Text>
            <Text>
              {String(row.report_date).slice(0, 10)} · {row.caregiver_name}
            </Text>
            <Text>{dict.reports.moodSection}: {row.mood ? translateMood(row.mood, dict) : dict.common.noData}</Text>
          </Card>
          <Card>
            <Text size={18} weight="bold">
              {dict.reports.mealsSection}
            </Text>
            {row.meals?.length ? (
              row.meals.map((m: any) => (
                <View key={m.id} style={{ marginTop: 8 }}>
                  <Text weight="bold">
                    {translateMealType(m.meal_type, dict)} ·{" "}
                    {m.portion ? translatePortion(m.portion, dict) : dict.common.noData}
                  </Text>
                  {!!m.description && <Text>{m.description}</Text>}
                  {m.photo_url ? (
                    <Image
                      source={{ uri: m.photo_url }}
                      style={{ width: "100%", height: 160, borderRadius: 12, marginTop: 6 }}
                      resizeMode="cover"
                    />
                  ) : null}
                </View>
              ))
            ) : (
              <Text>{dict.common.noData}</Text>
            )}
          </Card>
          {row.photo_url ? (
            <Card>
              <Text size={18} weight="bold" style={{ marginBottom: 8 }}>
                {dict.reports.photosSection}
              </Text>
              <Image
                source={{ uri: row.photo_url }}
                style={{ width: "100%", height: 190, borderRadius: 12 }}
                resizeMode="cover"
              />
            </Card>
          ) : null}
          <Card>
            <Text size={18} weight="bold">
              {dict.reports.sleepSection}
            </Text>
            <Text>{row.sleep_duration_min ?? "—"} min</Text>
            <Text>{row.sleep_notes || dict.common.noData}</Text>
            {row.sleep_photo_url ? (
              <Image
                source={{ uri: row.sleep_photo_url }}
                style={{ width: "100%", height: 160, borderRadius: 12, marginTop: 8 }}
                resizeMode="cover"
              />
            ) : null}
          </Card>
          <Card>
            <Text size={18} weight="bold">
              {isAm ? "2. የትምህርት እና የጨዋታ እንቅስቃሴ" : "2. Learning & Play Activities"}
            </Text>
            {row.activities?.length ? (
              row.activities.map((a: any) => (
                <View key={a.id} style={{ marginTop: 8 }}>
                  <Text weight="bold">
                    {label(a.activity_type)} · {label(a.location || "n_a")}
                  </Text>
                  {!!a.description && <Text>{a.description}</Text>}
                  {a.photo_url ? (
                    <Image
                      source={{ uri: a.photo_url }}
                      style={{ width: "100%", height: 160, borderRadius: 12, marginTop: 6 }}
                      resizeMode="cover"
                    />
                  ) : null}
                </View>
              ))
            ) : (
              <Text>{dict.common.noData}</Text>
            )}
          </Card>
          <Card>
            <Text weight="bold">{dict.staffMobile.behaviorNotes}</Text>
            <Text>{row.behavior_notes || dict.common.noData}</Text>
            <Text weight="bold">{dict.staffMobile.generalObservations}</Text>
            <Text>
              {row.general_observations || dict.common.noData}
            </Text>
          </Card>
        </>
      ) : (
        <Notice>{dict.errors.notFound}</Notice>
      )}
    </Page>
  );
}
