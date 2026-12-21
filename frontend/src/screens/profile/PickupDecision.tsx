import React, { useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { Button, Notice, Text, s } from "../../components/design/System";
import { GuardianRecord, reviewPickup } from "../../api/parentApi";
import { useLanguage } from "../../context/LanguageContext";
import { translateApiError } from "../../i18n";

type Decision = "approved" | "rejected" | "revoked";

export function PickupDecision({ guardian, child, refresh }: {
  guardian: GuardianRecord;
  child?: { id: number; full_name: string } | null;
  refresh: () => Promise<void>;
}) {
  const { dict, locale } = useLanguage();
  const am = locale === "am";
  const [choice, setChoice] = useState<Decision>();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const { pickup_guardian_id: id, version, status } = guardian;
  if (!child || guardian.child_id !== child.id || !id || !version ||
      (status !== "pending" && status !== "approved")) return null;

  const labels = {
    approved: am ? "ፍቀድ" : "Approve",
    rejected: am ? "ውድቅ አድርግ" : "Reject",
    revoked: am ? "ፈቃዱን ሰርዝ" : "Revoke permission",
  };
  const actions: Decision[] = status === "pending" ? ["approved", "rejected"] : ["revoked"];
  const submit = async () => {
    if (!choice || submitting.current || !actions.includes(choice)) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await reviewPickup(child.id, id, version, choice, note.trim());
      setChoice(undefined);
      setNote("");
    } catch (err) {
      setError(translateApiError(err, dict));
    } finally {
      await refresh();
      submitting.current = false;
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 10, marginTop: 16 }}>
      {!!error && <Notice tone="error">{error}</Notice>}
      {choice ? <>
        <Text weight="semibold">{am
          ? `${child.full_name}ን ${guardian.name} እንዲወስድ የቀረበው ጥያቄ። ውሳኔዎን ያረጋግጡ።`
          : `Confirm your decision for ${guardian.name} to collect ${child.full_name}.`}</Text>
        {choice !== "approved" && <TextInput style={[s.input, { flex: 0, borderBottomWidth: 1, borderColor: "#CBD5E1" }]} value={note} editable={!busy}
          maxLength={1000} onChangeText={setNote} placeholder={am ? "ምክንያት (አማራጭ)" : "Reason (optional)"} />}
        <Button title={am ? `አረጋግጥ · ${labels[choice]}` : `Confirm · ${labels[choice]}`}
          loading={busy} disabled={busy} onPress={submit} />
        <Button title={am ? "ተመለስ" : "Cancel"} variant="outline" disabled={busy}
          onPress={() => { setChoice(undefined); setNote(""); setError(""); }} />
      </> : actions.map(action => (
        <Button key={action} title={labels[action]} disabled={busy}
          variant={action === "approved" ? "primary" : "outline"} onPress={() => setChoice(action)} />
      ))}
    </View>
  );
}
