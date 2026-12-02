import { apiClient } from "../../api/client";
import { useChild } from "../../context/ChildContext";
/**
 * ChildProfileWizardScreen.tsx
 * 5-step wizard that collects child care profile data from the parent.
 * On completion, marks profile_complete=true and redirects to MainTabs.
 *
 * Steps:
 *  1. Child Info — fulfill child full name, DOB, age, gender, group, relationship
 *  2. Food & Allergies — food allergies and dietary restrictions
 *  3. Medical & Medications — daily medications, medical conditions
 *  4. Emergency Contacts — up to 3 people to call in emergency
 *  5. Care Notes — extra notes for caregiver (routine, comfort, special needs)
 *
 * SRS Refs: FR-CH-02, FR-CH-03, FR-UAM-05
 */
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  ScrollView,
  TextInput,
  Pressable,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Warning } from "phosphor-react-native/src/icons/Warning";
import { Pill } from "phosphor-react-native/src/icons/Pill";
import { Phone } from "phosphor-react-native/src/icons/Phone";
import { FileText } from "phosphor-react-native/src/icons/FileText";
import { CheckCircle } from "phosphor-react-native/src/icons/CheckCircle";
import { Plus } from "phosphor-react-native/src/icons/Plus";
import { Trash } from "phosphor-react-native/src/icons/Trash";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { ArrowLeft } from "phosphor-react-native/src/icons/ArrowLeft";
import { Baby } from "phosphor-react-native/src/icons/Baby";
import { User } from "phosphor-react-native/src/icons/User";
import { ShieldCheck } from "phosphor-react-native/src/icons/ShieldCheck";
import { Info } from "phosphor-react-native/src/icons/Info";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { Check } from "phosphor-react-native/src/icons/Check";
import { Users } from "phosphor-react-native/src/icons/Users";
import { CaretDown } from "phosphor-react-native/src/icons/CaretDown";
import { CaretUp } from "phosphor-react-native/src/icons/CaretUp";
import { MagnifyingGlass } from "phosphor-react-native/src/icons/MagnifyingGlass";
import { X } from "phosphor-react-native/src/icons/X";
import { SignOut } from "phosphor-react-native/src/icons/SignOut";
import { House } from "phosphor-react-native/src/icons/House";
import { ForkKnife } from "phosphor-react-native/src/icons/ForkKnife";
import {
  Text,
  Button,
  Notice,
  s,
  BrandMark,
} from "../../components/design/System";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import {
  getMyChildren,
  updateChildProfile,
  getGroups,
  updateCareInstructions,
  updateEmergencyContacts,
  markProfileComplete,
  CareInstructionInput,
  EmergencyContactInput,
  ChildSummary,
  GroupRecord,
} from "../../api/parentApi";

// ─── Design Tokens (Aligned to Ankelba #FFFBED / #061224 System) ──────────────
const BRAND = "#061224";
const BRAND_LIGHT = "#FEF3D6";
const BRAND_TEXT = "#7C5808";
const ACCENT = "#F4B400";
const DANGER = "#C92A2A";
const SURFACE = "#FFFFFF";
const BG = "#FFFBED";
const TEXT_DARK = "#061224";
const TEXT_MUTED = "#5A6679";
const BORDER_WARM = "#ECE7DD";
const SURFACE_WARM = "#FFFCF3";

// ─── Step config ─────────────────────────────────────────────────────────────
const STEPS = [
  { id: 1, label: "Child & Parent Info", icon: Baby, color: BRAND },
  { id: 2, label: "Allergies", icon: Warning, color: "#E8994C" },
  { id: 3, label: "Medical", icon: Pill, color: "#9B4CE8" },
  { id: 4, label: "Emergency", icon: Phone, color: DANGER },
  { id: 5, label: "Care Notes", icon: FileText, color: BRAND },
];

// ─── Types ───────────────────────────────────────────────────────────────────
interface AllergyEntry {
  id: string;
  text: string;
}
interface MedEntry {
  id: string;
  name: string;
  dosage: string;
  schedule: string;
}
interface ContactEntry {
  id: string;
  name: string;
  relationship: string;
  phone: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const uid = () => Math.random().toString(36).slice(2, 10);

function ageFromDOB(dob?: string, isAm = false) {
  if (!dob) return "";
  const parts = dob.trim().split("-");
  if (parts.length !== 3) return "";
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(month) || isNaN(day)) return "";

  const birth = new Date(year, month, day);
  if (isNaN(birth.getTime())) return "";
  const today = new Date();

  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();
  if (today.getDate() < birth.getDate()) {
    months--;
  }
  if (months < 0) {
    years--;
    months += 12;
  }
  if (years < 0) return isAm ? "የተሳሳተ ቀን (ወደፊት ያለ ቀን)" : "Invalid date (in the future)";
  if (years === 0 && months <= 0) return isAm ? "አራስ (< 1 ወር)" : "Newborn (< 1 month old)";
  if (years === 0) return isAm ? `${months} ወር` : `${months} month${months !== 1 ? "s" : ""} old`;
  if (months === 0) return isAm ? `${years} ዓመት` : `${years} year${years !== 1 ? "s" : ""} old`;
  return isAm ? `${years} ዓመት ከ ${months} ወር` : `${years} yr${years !== 1 ? "s" : ""}, ${months} mo${months !== 1 ? "s" : ""} old`;
}

// ─── Sub-component: Small tag chip ───────────────────────────────────────────
function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: BRAND_LIGHT,
        borderRadius: 20,
        paddingHorizontal: 12,
        paddingVertical: 6,
        marginRight: 8,
        marginBottom: 8,
      }}
    >
      <Text size={13} weight="medium" color={BRAND}>
        {label}
      </Text>
      <Pressable onPress={onRemove} style={{ marginLeft: 8 }}>
        <Trash size={13} color={BRAND} />
      </Pressable>
    </View>
  );
}

// ─── Sub-component: Inline text input row ────────────────────────────────────
function InlineField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  keyboardType = "default",
}: any) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text
        size={13}
        weight="semibold"
        color={TEXT_MUTED}
        style={{ marginBottom: 4 }}
      >
        {label}
      </Text>
      <TextInput
        value={value ?? ""}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A0AEA6"
        multiline={multiline}
        keyboardType={keyboardType}
        style={{
          backgroundColor: "#EEECEF",
          borderWidth: 1,
          borderColor: BORDER_WARM,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: multiline ? 12 : 11,
          fontSize: 15,
          color: TEXT_DARK,
          minHeight: multiline ? 84 : 46,
          textAlignVertical: multiline ? "top" : "center",
        }}
      />
    </View>
  );
}

// ─── Sub-component: Step Indicator ───────────────────────────────────────────
function StepIndicator({ step, total }: { step: number; total: number }) {
  const { dict } = useLanguage();
  const stepNames = [
    dict.staffMobile.wizardSteps.childParent,
    dict.staffMobile.wizardSteps.allergies,
    dict.staffMobile.wizardSteps.medical,
    dict.staffMobile.wizardSteps.emergency,
    dict.staffMobile.wizardSteps.careNotes,
  ];
  const progress = step / total;
  const anim = useRef(new Animated.Value(progress)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: progress,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [step]);

  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          marginBottom: 6,
        }}
      >
        <Text size={12} color={TEXT_MUTED} weight="semibold">
          {step} / {total}
        </Text>
        <Text size={12} color={BRAND} weight="bold" style={{ flexShrink: 1, textAlign: "right" }}>
          {stepNames[step - 1] || STEPS[step - 1].label}
        </Text>
      </View>
      <View
        style={{
          height: 6,
          backgroundColor: "#EFE9D8",
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: BRAND,
            width: anim.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
          }}
        />
      </View>
    </View>
  );
}

// ─── Sub-component: Step Header Card ─────────────────────────────────────────
function StepHeader({ stepIndex }: { stepIndex: number }) {
  const { dict } = useLanguage();
  const stepNames = [
    dict.staffMobile.wizardSteps.childParent,
    dict.staffMobile.wizardSteps.allergies,
    dict.staffMobile.wizardSteps.medical,
    dict.staffMobile.wizardSteps.emergency,
    dict.staffMobile.wizardSteps.careNotes,
  ];
  const s = STEPS[stepIndex];
  const Icon = s.icon as any;
  return (
    <View style={{ alignItems: "center", paddingVertical: 24 }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 20,
          backgroundColor: s.color + "18",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 12,
        }}
      >
        <Icon size={32} color={s.color} weight="duotone" />
      </View>
      <Text
        size={22}
        weight="bold"
        color={TEXT_DARK}
        style={{ textAlign: "center" }}
      >
        {stepNames[stepIndex] || s.label}
      </Text>
    </View>
  );
}

// ─── STEP 1: Child & Parent Information Fulfillment ──────────────────────────
function StepChildInfo({
  user,
  parentName,
  setParentName,
  fullName,
  setFullName,
  dob,
  setDob,
  gender,
  setGender,
  groupId,
  setGroupId,
  groups,
  relationship,
  setRelationship,
  pickupAuthorized,
  setPickupAuthorized,
}: any) {
  const { locale, dict } = useLanguage();
  const isAm = locale === "am";
  const calculatedAge = ageFromDOB(dob, isAm);
  const selectedGroup = groups.find((g: GroupRecord) => g.id === groupId);

  const DOB_PRESETS = [
    { label: isAm ? "ጨቅላ (2026)" : "Infant (2026)", val: "2026-02-15" },
    { label: isAm ? "1 ዓመት (2025)" : "1 yr (2025)", val: "2025-04-10" },
    { label: isAm ? "2 ዓመት (2024)" : "2 yrs (2024)", val: "2024-05-12" },
    { label: isAm ? "3 ዓመት (2023)" : "3 yrs (2023)", val: "2023-03-20" },
    { label: isAm ? "4 ዓመት (2022)" : "4 yrs (2022)", val: "2022-07-15" },
    { label: isAm ? "5 ዓመት (2021)" : "5 yrs (2021)", val: "2021-09-01" },
  ];

  const RELATIONSHIP_LABELS: Record<string, string> = {
    "Mother": isAm ? "እናት" : "Mother",
    "Father": isAm ? "አባት" : "Father",
    "Legal Guardian": isAm ? "ህጋዊ አሳዳጊ" : "Legal Guardian",
    "Grandparent": isAm ? "አያት" : "Grandparent",
    "Aunt / Uncle": isAm ? "አክስት / አጎት" : "Aunt / Uncle",
    "Foster Parent": isAm ? "አሳዳጊ" : "Foster Parent",
  };

  return (
    <View>
      <StepHeader stepIndex={0} />
      <Text
        size={14}
        color={TEXT_MUTED}
        style={{ textAlign: "center", marginBottom: 20, lineHeight: 22 }}
      >
        {isAm
          ? "የልጅዎን መረጃ እና ከልጅዎ ጋር ያለዎትን ዝምድና ያረጋግጡ። የክፍል ምደባውን የዴይኬሩ አስተዳደር ያስተካክላል።"
          : "Review your child’s details and your relationship. Your daycare manages the classroom assignment."}
      </Text>

      {/* ─── PARENT INFORMATION SECTION ─── */}
      <View
        style={{
          backgroundColor: SURFACE,
          borderRadius: 20,
          padding: 16,
          marginBottom: 18,
          borderWidth: 1,
          borderColor: BORDER_WARM,
          shadowColor: "#000",
          shadowOpacity: 0.03,
          shadowRadius: 8,
          elevation: 1,
        }}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1, minWidth: 170 }}>
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: BRAND_LIGHT,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 8,
                flexShrink: 0,
              }}
            >
              <User size={18} color={BRAND} weight="bold" />
            </View>
            <Text size={15} weight="bold" color={TEXT_DARK} style={{ flexShrink: 1 }}>
              {isAm ? "የወላጅ / አሳዳጊ መረጃ" : "Parent / Guardian Information"}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: BRAND_LIGHT,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 8,
              flexShrink: 0,
            }}
          >
            <Text size={11} weight="semibold" color={BRAND_TEXT}>
              {isAm ? "መለያው ተያይዟል" : "Account Linked"}
            </Text>
          </View>
        </View>

        <InlineField
          label={isAm ? "ሙሉ ስምዎ (የተመዘገበ ወላጅ)" : "Your Full Name (Registered Parent)"}
          value={parentName}
          onChangeText={setParentName}
          placeholder={isAm ? "ምሳሌ፦ ሰላም ታደሰ" : "e.g. Jane Doe"}
        />

        <View
          style={{
            backgroundColor: SURFACE_WARM,
            borderRadius: 12,
            padding: 12,
            borderWidth: 1,
            borderColor: BORDER_WARM,
            gap: 6,
          }}
        >
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 }}>
            <Text size={12} color={TEXT_MUTED}>{isAm ? "ኢሜይል (የመግቢያ መለያ)፦" : "Email (Login Account):"}</Text>
            <Text size={12} weight="semibold" color={TEXT_DARK} style={{ flexShrink: 1 }}>
              {user?.email || (isAm ? "የመለያ ኢሜይል" : "Account email")}
            </Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 }}>
            <Text size={12} color={TEXT_MUTED}>{isAm ? "የመለያ ድርሻ፦" : "Account Role:"}</Text>
            <Text size={12} weight="semibold" color={BRAND}>
              {isAm ? "ወላጅ / አሳዳጊ" : "Parent / Guardian"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 }}>
            <Text size={12} color={TEXT_MUTED}>{isAm ? "የመለያ ሁኔታ፦" : "Account Status:"}</Text>
            <Text size={12} weight="semibold" color="#2E7D32">
              {isAm ? "● ንቁ እና የተፈቀደ" : "● Active & Authorized"}
            </Text>
          </View>
        </View>
      </View>

      {/* ─── CHILD INFORMATION SECTION ─── */}
      <View
        style={{
          backgroundColor: SURFACE,
          borderRadius: 20,
          padding: 16,
          marginBottom: 18,
          borderWidth: 1,
          borderColor: BORDER_WARM,
          shadowColor: "#000",
          shadowOpacity: 0.03,
          shadowRadius: 8,
          elevation: 1,
        }}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1, minWidth: 170 }}>
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: "#E8F2FB",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 8,
                flexShrink: 0,
              }}
            >
              <Baby size={18} color="#2563EB" weight="bold" />
            </View>
            <Text size={15} weight="bold" color={TEXT_DARK} style={{ flexShrink: 1 }}>
              {isAm ? "የልጅ መገለጫ እና ማንነት" : "Child Profile & Identity"}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: "#E8F2FB",
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 8,
              flexShrink: 0,
            }}
          >
            <Text size={11} weight="semibold" color="#2563EB">
              {isAm ? "አስፈላጊ" : "Required"}
            </Text>
          </View>
        </View>

        {/* Child Full Name */}
        <InlineField
          label={isAm ? "የልጅዎ ሙሉ ስም *" : "Child's Full Name *"}
          value={fullName}
          onChangeText={setFullName}
          placeholder={isAm ? "ምሳሌ፦ ሊያ ሃና" : "e.g. Liya Hana"}
        />

        {/* Date of Birth & Age */}
        <View style={{ marginBottom: 14 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <Text size={13} weight="semibold" color={TEXT_MUTED} style={{ flexShrink: 1 }}>
              {isAm ? "የትውልድ ቀን (YYYY-MM-DD) *" : "Date of Birth (YYYY-MM-DD) *"}
            </Text>
            {calculatedAge ? (
              <View
                style={{
                  backgroundColor: BRAND_LIGHT,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 6,
                }}
              >
                <Text size={12} weight="bold" color={BRAND_TEXT}>
                  {calculatedAge}
                </Text>
              </View>
            ) : null}
          </View>
          <TextInput
            value={dob}
            onChangeText={setDob}
            placeholder="2023-04-15"
            placeholderTextColor="#9295A1"
            style={{
              backgroundColor: "#EEECEF",
              borderWidth: 1,
              borderColor: BORDER_WARM,
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 11,
              fontSize: 15,
              color: TEXT_DARK,
              minHeight: 46,
            }}
          />

          {/* Quick DOB Presets */}
          <View style={{ marginTop: 8 }}>
            <Text size={11} color={TEXT_MUTED} style={{ marginBottom: 4 }}>
              {isAm ? "ፈጣን የዕድሜ ምርጫ፦" : "Quick age selection:"}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {DOB_PRESETS.map((p) => {
                const isSelected = dob === p.val;
                return (
                  <Pressable
                    key={p.val}
                    onPress={() => setDob(p.val)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: isSelected ? BRAND : BORDER_WARM,
                      backgroundColor: isSelected ? BRAND_LIGHT : SURFACE_WARM,
                    }}
                  >
                    <Text
                      size={11}
                      weight={isSelected ? "bold" : "regular"}
                      color={isSelected ? BRAND : TEXT_DARK}
                    >
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Gender Selection */}
        <Text
          size={13}
          weight="semibold"
          color={TEXT_MUTED}
          style={{ marginBottom: 8 }}
        >
          {isAm ? "ጾታ *" : "Gender *"}
        </Text>
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 16 }}>
          {[
            { val: "female", label: isAm ? "ሴት" : "Female" },
            { val: "male", label: isAm ? "ወንድ" : "Male" },
          ].map((g) => {
            const active = gender?.toLowerCase() === g.val;
            return (
              <Pressable
                key={g.val}
                onPress={() => setGender(g.val)}
                style={{
                  flex: 1,
                  paddingVertical: 11,
                  borderRadius: 14,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? BRAND : BORDER_WARM,
                  backgroundColor: active ? BRAND_LIGHT : SURFACE,
                  alignItems: "center",
                }}
              >
                <Text
                  size={13}
                  weight={active ? "bold" : "medium"}
                  color={active ? BRAND : TEXT_DARK}
                >
                  {g.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Classroom Group Picker */}
        <View style={{ marginBottom: 6 }}>
          <Text
            size={13}
            weight="semibold"
            color={TEXT_MUTED}
            style={{ marginBottom: 8 }}
          >
            {isAm ? "የክፍል ምደባ (በዴይኬሩ የሚተዳደር)" : "Classroom assignment (managed by daycare)"}
          </Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 8,
            }}
          >
            {groups.filter((grp:GroupRecord)=>grp.id===groupId).map((grp: GroupRecord) => {
              const active = groupId === grp.id;
              return (
                <View
                  key={grp.id}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 12,
                    borderWidth: active ? 2 : 1,
                    borderColor: active ? BRAND : BORDER_WARM,
                    backgroundColor: active ? BRAND_LIGHT : SURFACE,
                  }}
                >
                  <Text
                    size={13}
                    weight={active ? "bold" : "medium"}
                    color={active ? BRAND : TEXT_DARK}
                  >
                    {grp.name}
                  </Text>
                  {grp.description ? (
                    <Text size={10} color={active ? BRAND_TEXT : TEXT_MUTED} style={{ marginTop: 2 }}>
                      {grp.description}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
          <Text size={12} color={TEXT_MUTED}>{isAm ? "የክፍል ለውጥ ለመጠየቅ ቢሮውን ያነጋግሩ።" : "Contact the office to request a classroom change."}</Text>
        </View>
      </View>

      {/* ─── GUARDIAN RELATIONSHIP & PICKUP AUTHORIZATION SECTION ─── */}
      <View
        style={{
          backgroundColor: SURFACE,
          borderRadius: 20,
          padding: 16,
          marginBottom: 18,
          borderWidth: 1,
          borderColor: BORDER_WARM,
          shadowColor: "#000",
          shadowOpacity: 0.03,
          shadowRadius: 8,
          elevation: 1,
        }}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1, minWidth: 180 }}>
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: "#F3EEF9",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 8,
                flexShrink: 0,
              }}
            >
              <Users size={18} color="#7E57C2" weight="bold" />
            </View>
            <Text size={15} weight="bold" color={TEXT_DARK} style={{ flexShrink: 1 }}>
              {isAm ? "ዝምድና እና የመውሰድ ፍቃድ" : "Relationship & Pickup Authorization"}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: "#F3EEF9",
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 8,
              flexShrink: 0,
            }}
          >
            <Text size={11} weight="semibold" color="#7E57C2">
              {isAm ? "ደህንነት እና ርክክብ" : "Safety & Release"}
            </Text>
          </View>
        </View>

        {/* Relationship to Child */}
        <Text
          size={13}
          weight="semibold"
          color={TEXT_MUTED}
          style={{ marginBottom: 8 }}
        >
          {isAm ? "ከልጁ ጋር ያለዎት ዝምድና *" : "Your Relationship to Child *"}
        </Text>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 16,
          }}
        >
          {["Mother", "Father", "Legal Guardian", "Grandparent", "Aunt / Uncle", "Foster Parent"].map((rel) => {
            const active = relationship === rel;
            return (
              <Pressable
                key={rel}
                onPress={() => setRelationship(rel)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: 12,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? BRAND : BORDER_WARM,
                  backgroundColor: active ? BRAND_LIGHT : SURFACE,
                }}
              >
                <Text
                  size={13}
                  weight={active ? "bold" : "medium"}
                  color={active ? BRAND : TEXT_DARK}
                >
                  {RELATIONSHIP_LABELS[rel] || rel}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Pickup Authorization Card */}
        <Pressable
          disabled
          accessibilityLabel={isAm ? "የመውሰድ ፍቃድ በዴይኬሩ አስተዳደር ይተዳደራል" : "Pickup approval is managed by daycare administration"}
          style={{
            backgroundColor: pickupAuthorized ? "#E8F8EE" : "#FEF7E6",
            borderRadius: 14,
            padding: 14,
            borderWidth: 1,
            borderColor: pickupAuthorized ? "#A7E3BC" : "#F3D999",
            flexDirection: "row",
            alignItems: "flex-start",
          }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 6,
              borderWidth: 2,
              borderColor: pickupAuthorized ? "#2E7D32" : "#B7791F",
              backgroundColor: pickupAuthorized ? "#2E7D32" : "transparent",
              alignItems: "center",
              justifyContent: "center",
              marginTop: 2,
              marginRight: 10,
              flexShrink: 0,
            }}
          >
            {pickupAuthorized ? <Check size={14} color="#FFFFFF" weight="bold" /> : null}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <Text size={13} weight="bold" color={pickupAuthorized ? "#1E5E24" : "#8A5A12"} style={{ flexShrink: 1 }}>
                {isAm ? "ልጅን ከዴይኬር ለመውሰድ የተፈቀደ" : "Authorized for Daycare Pickup"}
              </Text>
              <View
                style={{
                  backgroundColor: pickupAuthorized ? "#D1F2DC" : "#FCE9B8",
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 6,
                  flexShrink: 0,
                }}
              >
                <Text size={10.5} weight="bold" color={pickupAuthorized ? "#1E5E24" : "#8A5A12"}>
                  {pickupAuthorized ? (isAm ? "የተፈቀደ" : "AUTHORIZED") : (isAm ? "ያልተፈቀደ" : "NOT AUTHORIZED")}
                </Text>
              </View>
            </View>
            <Text size={12} color={pickupAuthorized ? "#23692A" : "#9A6717"} style={{ marginTop: 6, lineHeight: 18 }}>
              {isAm
                ? "ይህ በዴይኬሩ የተመዘገበው የፍቃድ ሁኔታ ነው። ለውጥ ለመጠየቅ አስተዳደሩን ያነጋግሩ፤ ይህ ቅጽ የመውሰድ ፍቃድ አይሰጥም።"
                : "This is the daycare's recorded approval status. Contact administration to request a change; this care form cannot grant pickup permission."}
            </Text>
          </View>
        </Pressable>
      </View>

      {/* ─── LIVE SUMMARY PREVIEW CARD ─── */}
      <View
        style={{
          backgroundColor: SURFACE_WARM,
          borderRadius: 16,
          padding: 14,
          marginBottom: 16,
          borderWidth: 1,
          borderColor: BORDER_WARM,
        }}
      >
        <Text size={12} weight="bold" color={BRAND} style={{ marginBottom: 6 }}>
          {isAm ? "● ቀጥታ የማረጋገጫ ቅድመ እይታ፦" : "● Live Verification Preview:"}
        </Text>
        <Text size={13} weight="semibold" color={TEXT_DARK}>
          {fullName ? fullName : (isAm ? "ልጅ (ስም በመጠባበቅ ላይ)" : "Child (Pending Name)")}
          {calculatedAge ? ` • ${calculatedAge}` : ""}
          {gender ? ` • ${gender === "female" ? (isAm ? "ሴት" : "Female") : gender === "male" ? (isAm ? "ወንድ" : "Male") : gender}` : ""}
        </Text>
        <Text size={12} color={TEXT_MUTED} style={{ marginTop: 2 }}>
          {isAm ? "ክፍል፦ " : "Classroom: "}<Text weight="semibold" color={TEXT_DARK}>{selectedGroup?.name || (isAm ? "አልተመረጠም" : "None Selected")}</Text> •{" "}
          {isAm ? "አሳዳጊ፦ " : "Guardian: "}<Text weight="semibold" color={TEXT_DARK}>{parentName || user?.name || (isAm ? "ወላጅ" : "Parent")} ({RELATIONSHIP_LABELS[relationship] || relationship})</Text> •{" "}
          {isAm ? "መውሰድ፦ " : "Pickup: "}<Text weight="semibold" color={pickupAuthorized ? "#16A34A" : "#D97706"}>{pickupAuthorized ? (isAm ? "የተፈቀደ" : "Authorized") : dict.common.status.pending}</Text>
        </Text>
      </View>
    </View>
  );
}

// ─── STEP 2: Food & Allergies ─────────────────────────────────────────────────
const COMMON_ALLERGENS = [
  { label: "Peanuts (Groundnuts)", labelAm: "ኦቾሎኒ", category: "Nuts & Legumes", categoryAm: "ለውዝ እና ጥራጥሬ" },
  { label: "Tree Nuts (Almonds, Cashews, Walnuts)", labelAm: "የዛፍ ለውዝ (አልሞንድ፣ ካሽው፣ ዎልነት)", category: "Nuts & Legumes", categoryAm: "ለውዝ እና ጥራጥሬ" },
  { label: "Cow's Milk & Dairy (Lactose)", labelAm: "የላም ወተት እና የወተት ተዋጽኦ", category: "Dairy & Eggs", categoryAm: "ወተት እና እንቁላል" },
  { label: "Eggs & Egg Products", labelAm: "እንቁላል እና የእንቁላል ምርቶች", category: "Dairy & Eggs", categoryAm: "ወተት እና እንቁላል" },
  { label: "Wheat & Gluten", labelAm: "ስንዴ እና ግሉተን", category: "Grains & Cereals", categoryAm: "እህል" },
  { label: "Soy & Soybeans", labelAm: "አኩሪ አተር", category: "Nuts & Legumes", categoryAm: "ለውዝ እና ጥራጥሬ" },
  { label: "Fish (Tilapia, Tuna, Salmon)", labelAm: "ዓሳ", category: "Seafood", categoryAm: "የባህር ምግብ" },
  { label: "Shellfish (Shrimp, Crab, Prawns)", labelAm: "ሼልፊሽ (ሽሪምፕ፣ ክራብ)", category: "Seafood", categoryAm: "የባህር ምግብ" },
  { label: "Sesame & Tahini", labelAm: "ሰሊጥ", category: "Seeds & Grains", categoryAm: "ቅባት እህል" },
  { label: "Fava Beans (Bakela / G6PD)", labelAm: "ባቄላ (G6PD)", category: "Legumes", categoryAm: "ጥራጥሬ" },
  { label: "Honey", labelAm: "ማር", category: "Sweeteners", categoryAm: "ጣፋጭ ምግብ" },
  { label: "Strawberries & Berries", labelAm: "እንጆሪ እና ቤሪዎች", category: "Fruits & Veggies", categoryAm: "ፍራፍሬ እና አትክልት" },
  { label: "Citrus (Oranges, Lemons)", labelAm: "ሲትረስ (ብርቱካን፣ ሎሚ)", category: "Fruits & Veggies", categoryAm: "ፍራፍሬ እና አትክልት" },
  { label: "Corn / Maize", labelAm: "በቆሎ", category: "Grains & Cereals", categoryAm: "እህል" },
  { label: "Chocolate / Cocoa", labelAm: "ቸኮሌት / ካካዎ", category: "Sweeteners", categoryAm: "ጣፋጭ ምግብ" },
  { label: "Tomatoes", labelAm: "ቲማቲም", category: "Fruits & Veggies", categoryAm: "ፍራፍሬ እና አትክልት" },
];

function StepAllergies({
  allergies,
  setAllergies,
  dietNotes,
  setDietNotes,
}: any) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [customInput, setCustomInput] = useState("");

  const isSelected = (text: string) => {
    return allergies.some((a: AllergyEntry) => a.text.toLowerCase() === text.toLowerCase());
  };

  const toggleAllergen = (label: string) => {
    if (isSelected(label)) {
      setAllergies((prev: AllergyEntry[]) =>
        prev.filter((a) => a.text.toLowerCase() !== label.toLowerCase())
      );
    } else {
      setAllergies((prev: AllergyEntry[]) => [
        ...prev,
        { id: uid(), text: label },
      ]);
    }
  };

  const addCustomAllergy = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (!isSelected(trimmed)) {
      setAllergies((prev: AllergyEntry[]) => [
        ...prev,
        { id: uid(), text: trimmed },
      ]);
    }
    setCustomInput("");
  };

  const setNoAllergies = () => {
    setAllergies([]);
    setDropdownOpen(false);
  };

  const filteredAllergens = COMMON_ALLERGENS.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.labelAm.includes(searchQuery) ||
    item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.categoryAm.includes(searchQuery)
  );

  const allergenDisplayText = (stored: string) => {
    const found = COMMON_ALLERGENS.find((c) => c.label.toLowerCase() === stored.toLowerCase());
    if (found) return isAm ? found.labelAm : found.label;
    if (stored === "No Known Allergies") return isAm ? "የታወቀ አለርጂ የለም" : "No Known Allergies";
    return stored;
  };

  return (
    <View>
      <StepHeader stepIndex={1} />
      <Text
        size={14}
        color={TEXT_MUTED}
        style={{ textAlign: "center", marginBottom: 20, lineHeight: 22 }}
      >
        {isAm
          ? "የልጅዎን የምግብ አለርጂዎች ከዝርዝሩ ይምረጡ ወይም ሌላ ካለ ይጨምሩ። ይህ መረጃ ለዴይኬር ቡድንዎ ይጋራል። ስለ ምግብ ደህንነት ወይም ለውጦች ቡድኑን በቀጥታ ያነጋግሩ።"
          : "Select your child’s food allergies from the dropdown list or add custom items. These notes are shared with your daycare team. Contact the team directly about meal safety or changes to your child’s allergies."}
      </Text>

      {/* ─── ALLERGEN DROPDOWN SELECTOR ─── */}
      <View style={{ marginBottom: 16 }}>
        <Text
          size={13}
          weight="semibold"
          color={TEXT_MUTED}
          style={{ marginBottom: 6 }}
        >
          {isAm ? "የምግብ አለርጂዎችን ይምረጡ (ዝርዝር)" : "Select Food Allergens (Dropdown List)"}
        </Text>

        {/* Dropdown Header Trigger */}
        <Pressable
          onPress={() => setDropdownOpen(!dropdownOpen)}
          style={{
            backgroundColor: SURFACE,
            borderWidth: 1.5,
            borderColor: dropdownOpen ? BRAND : BORDER_WARM,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            shadowColor: "#000",
            shadowOpacity: dropdownOpen ? 0.05 : 0.02,
            shadowRadius: 4,
            elevation: 1,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                backgroundColor: BRAND_LIGHT,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 10,
              }}
            >
              <Warning size={16} color={BRAND} weight="bold" />
            </View>
            <Text
              size={14}
              color={allergies.length > 0 ? TEXT_DARK : "#A0AEA6"}
              weight={allergies.length > 0 ? "semibold" : "regular"}
            >
              {allergies.length > 0
                ? (isAm
                    ? `${allergies.length} የምግብ አለርጂ ተመርጧል — ለማስተካከል ይንኩ`
                    : `${allergies.length} food allergen${allergies.length !== 1 ? "s" : ""} selected — Tap to edit`)
                : (isAm ? "ከዝርዝሩ የምግብ አለርጂ ይምረጡ…" : "Choose a food from allergen list…")}
            </Text>
          </View>
          {dropdownOpen ? (
            <CaretUp size={18} color={BRAND} weight="bold" />
          ) : (
            <CaretDown size={18} color={TEXT_MUTED} weight="bold" />
          )}
        </Pressable>

        {/* Dropdown Menu Container */}
        {dropdownOpen && (
          <View
            style={{
              backgroundColor: SURFACE,
              borderWidth: 1.5,
              borderColor: BRAND,
              borderRadius: 14,
              marginTop: 6,
              padding: 12,
              shadowColor: "#000",
              shadowOpacity: 0.08,
              shadowRadius: 10,
              elevation: 4,
            }}
          >
            {/* Quick search filter inside dropdown */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: "#F3F7F5",
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 8,
                marginBottom: 10,
              }}
            >
              <MagnifyingGlass size={16} color={TEXT_MUTED} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={isAm ? "ምግብ ይፈልጉ (ምሳሌ፦ ወተት፣ ኦቾሎኒ፣ እንቁላል)…" : "Search food (e.g. Milk, Peanut, Egg, Wheat)…"}
                placeholderTextColor="#A0AEA6"
                style={{
                  flex: 1,
                  marginLeft: 8,
                  fontSize: 13,
                  color: TEXT_DARK,
                  padding: 0,
                }}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery("")}>
                  <X size={15} color={TEXT_MUTED} />
                </Pressable>
              ) : null}
            </View>

            {/* List of allergen options */}
            <ScrollView
              style={{ maxHeight: 220 }}
              nestedScrollEnabled
              showsVerticalScrollIndicator={true}
            >
              {filteredAllergens.map((item) => {
                const checked = isSelected(item.label);
                return (
                  <Pressable
                    key={item.label}
                    onPress={() => toggleAllergen(item.label)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingVertical: 9,
                      paddingHorizontal: 10,
                      borderRadius: 8,
                      backgroundColor: checked ? BRAND_LIGHT : "transparent",
                      marginBottom: 4,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
                      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: checked ? "#D8EBE2" : "#F3F7F5", alignItems: "center", justifyContent: "center", marginRight: 10 }}>
                        <ForkKnife size={13} color={checked ? BRAND : TEXT_MUTED} />
                      </View>
                      <View>
                        <Text
                          size={13}
                          weight={checked ? "bold" : "medium"}
                          color={checked ? BRAND : TEXT_DARK}
                        >
                          {isAm ? item.labelAm : item.label}
                        </Text>
                        <Text size={10} color={TEXT_MUTED}>
                          {isAm ? item.categoryAm : item.category}
                        </Text>
                      </View>
                    </View>
                    <View
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 6,
                        borderWidth: 1.5,
                        borderColor: checked ? BRAND : "#CBD5E1",
                        backgroundColor: checked ? BRAND : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {checked ? <Check size={12} color="#FFFFFF" weight="bold" /> : null}
                    </View>
                  </Pressable>
                );
              })}

              {filteredAllergens.length === 0 && (
                <View style={{ paddingVertical: 12, alignItems: "center" }}>
                  <Text size={13} color={TEXT_MUTED}>
                    {isAm ? "በመደበኛው ዝርዝር ውስጥ የሚዛመድ ምግብ አልተገኘም።" : "No matching food found in standard list."}
                  </Text>
                  {searchQuery.trim() ? (
                    <Button
                      title={isAm ? `+ "${searchQuery.trim()}" ጨምር` : `+ Add "${searchQuery.trim()}"`}
                      variant="secondary"
                      onPress={() => {
                        toggleAllergen(searchQuery.trim());
                        setSearchQuery("");
                      }}
                      style={{ marginTop: 8, minHeight: 36, paddingHorizontal: 14 }}
                    />
                  ) : null}
                </View>
              )}
            </ScrollView>

            {/* Quick Actions Footer inside Dropdown */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                borderTopWidth: 1,
                borderTopColor: "#EEF3F0",
                paddingTop: 10,
                marginTop: 6,
              }}
            >
              <Pressable onPress={setNoAllergies}>
                <Text size={12} color={BRAND} weight="semibold">
                  {isAm ? "ሁሉንም አጽዳ / የለም" : "Clear All / None"}
                </Text>
              </Pressable>
              <Button
                title={isAm ? "ምርጫው አልቋል" : "Done Selecting"}
                variant="primary"
                onPress={() => setDropdownOpen(false)}
                style={{ minHeight: 34, paddingHorizontal: 14 }}
              />
            </View>
          </View>
        )}
      </View>

      {/* ─── CURRENTLY SELECTED ALLERGEN CHIPS ─── */}
      <View style={{ marginBottom: 18 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <Text size={13} weight="semibold" color={TEXT_MUTED}>
            {isAm ? `የተመረጡ የልጅዎ አለርጂዎች (${allergies.length})` : `Active Allergens for Your Child (${allergies.length})`}
          </Text>
          {allergies.length > 0 ? (
            <Pressable onPress={() => setAllergies([])}>
              <Text size={11} color={DANGER} weight="semibold">
                {isAm ? "ሁሉንም አስወግድ" : "Remove All"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {allergies.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {allergies.map((a: AllergyEntry) => (
              <Chip
                key={a.id}
                label={allergenDisplayText(a.text)}
                onRemove={() =>
                  setAllergies((p: AllergyEntry[]) => p.filter((x) => x.id !== a.id))
                }
              />
            ))}
          </View>
        ) : (
          <View
            style={{
              backgroundColor: SURFACE_WARM,
              borderRadius: 12,
              padding: 12,
              borderWidth: 1,
              borderColor: BORDER_WARM,
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <Text size={12} color={TEXT_MUTED} style={{ flexShrink: 1 }}>
              {isAm ? "ምንም የምግብ አለርጂ አልተመረጠም።" : "No food allergies currently selected."}
            </Text>
            <Pressable
              onPress={() =>
                setAllergies([{ id: uid(), text: "No Known Allergies" }])
              }
              style={{
                backgroundColor: BRAND_LIGHT,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 8,
              }}
            >
              <Text size={11} color={BRAND_TEXT} weight="bold">
                {isAm ? "✓ \"የታወቀ አለርጂ የለም\" ምልክት አድርግ" : "✓ Mark \"No Known Allergies\""}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* ─── CUSTOM FOOD ALLERGEN INPUT ─── */}
      <View style={{ marginBottom: 20 }}>
        <Text
          size={12}
          weight="semibold"
          color={TEXT_MUTED}
          style={{ marginBottom: 6 }}
        >
          {isAm ? "ወይም ሌላ የተለየ ምግብ ይጨምሩ፦" : "Or Add Any Other Specific Food:"}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <TextInput
            value={customInput}
            onChangeText={setCustomInput}
            placeholder={isAm ? "ሌላ ምግብ ይጻፉ (ምሳሌ፦ ማንጎ፣ ሰናፍጭ)…" : "Type other food (e.g. Mango, Mustard, Food Dye)…"}
            placeholderTextColor="#9295A1"
            onSubmitEditing={addCustomAllergy}
            returnKeyType="done"
            style={{
              flex: 1,
              backgroundColor: "#EEECEF",
              borderWidth: 1,
              borderColor: BORDER_WARM,
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 10,
              fontSize: 14,
              color: TEXT_DARK,
            }}
          />
          <Button
            title={isAm ? "ምግብ ጨምር" : "Add Food"}
            variant="secondary"
            onPress={addCustomAllergy}
            style={{ minHeight: 44, paddingHorizontal: 16 }}
          />
        </View>
      </View>

      {/* ─── DIETARY PREFERENCES & NOTES ─── */}
      <InlineField
        label={isAm ? "የአመጋገብ ምርጫዎች እና መመሪያዎች" : "Dietary Preferences & Meal Instructions"}
        value={dietNotes}
        onChangeText={setDietNotes}
        placeholder={isAm ? "ምሳሌ፦ የጾም ምግብ፣ ሃላል፣ ፍራፍሬው ተቆርጦ ይሰጥ…" : "e.g. Vegetarian, Halal, Kosher, avoid artificial food coloring, cut grapes in half…"}
        multiline
      />
    </View>
  );
}

// ─── STEP 3: Medical & Medications ────────────────────────────────────────────
function StepMedical({
  medications,
  setMedications,
  conditions,
  setConditions,
}: any) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [schedule, setSchedule] = useState("");

  const addMed = () => {
    if (!name.trim()) return;
    setMedications((prev: MedEntry[]) => [
      ...prev,
      {
        id: uid(),
        name: name.trim(),
        dosage: dosage.trim(),
        schedule: schedule.trim(),
      },
    ]);
    setName("");
    setDosage("");
    setSchedule("");
  };

  return (
    <View>
      <StepHeader stepIndex={2} />
      <Text
        size={14}
        color={TEXT_MUTED}
        style={{ textAlign: "center", marginBottom: 24, lineHeight: 22 }}
      >
        {isAm
          ? "ልጅዎ የሚወስዳቸውን በሐኪም የታዘዙ መድሃኒቶች፣ ቀጣይነት ያላቸው የጤና ሁኔታዎች ወይም የሕክምና ማስታወሻዎች ያስገቡ።"
          : "Provide any prescription medicines to be administered, alongside chronic conditions or medical alerts."}
      </Text>

      <Text
        size={13}
        weight="semibold"
        color={TEXT_MUTED}
        style={{ marginBottom: 8 }}
      >
        {isAm ? "በሐኪም የታዘዙ መድሃኒቶች" : "Prescription Medications"}
      </Text>
      {medications.map((m: MedEntry) => (
        <View
          key={m.id}
          style={{
            backgroundColor: SURFACE,
            borderRadius: 14,
            padding: 14,
            marginBottom: 10,
            borderWidth: 1,
            borderColor: "#E2ECE6",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View style={{ flex: 1 }}>
            <Text size={15} weight="semibold" color={TEXT_DARK}>
              {m.name}
            </Text>
            {m.dosage ? (
              <Text size={12} color={TEXT_MUTED}>
                {isAm ? `መጠን፦ ${m.dosage}` : `Dosage: ${m.dosage}`}
              </Text>
            ) : null}
            {m.schedule ? (
              <Text size={12} color={TEXT_MUTED}>
                {isAm ? `የሚሰጥበት ሰዓት፦ ${m.schedule}` : `When: ${m.schedule}`}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={() =>
              setMedications((p: MedEntry[]) => p.filter((x) => x.id !== m.id))
            }
          >
            <Trash size={16} color={DANGER} />
          </Pressable>
        </View>
      ))}

      <View
        style={{
          backgroundColor: SURFACE,
          borderRadius: 20,
          padding: 16,
          borderWidth: 1,
          borderColor: BORDER_WARM,
          marginBottom: 20,
        }}
      >
        <Text
          size={14}
          weight="semibold"
          color={TEXT_DARK}
          style={{ marginBottom: 12 }}
        >
          {isAm ? "መድሃኒት ጨምር" : "Add Medication"}
        </Text>
        <InlineField
          label={isAm ? "የመድሃኒቱ ስም" : "Medication Name"}
          value={name}
          onChangeText={setName}
          placeholder={isAm ? "ምሳሌ፦ Amoxicillin, Ventolin" : "e.g. Amoxicillin, Ventolin"}
        />
        <InlineField
          label={isAm ? "መጠን" : "Dosage"}
          value={dosage}
          onChangeText={setDosage}
          placeholder={isAm ? "ምሳሌ፦ 5ml፣ 1 puff" : "e.g. 5ml, 1 puff"}
        />
        <InlineField
          label={isAm ? "የሚሰጥበት ሰዓት" : "Schedule / Timing"}
          value={schedule}
          onChangeText={setSchedule}
          placeholder={isAm ? "ምሳሌ፦ ከምሳ በኋላ ከቀኑ 6:30" : "e.g. 12:30 PM after lunch"}
        />
        <Button
          title={isAm ? "መድሃኒት ጨምር" : "Add Medication"}
          variant="secondary"
          onPress={addMed}
          style={{ marginTop: 6 }}
        />
      </View>

      <InlineField
        label={isAm ? "የጤና ሁኔታዎች እና ማስታወሻዎች" : "Medical Conditions & Health Notes"}
        value={conditions}
        onChangeText={setConditions}
        placeholder={isAm ? "ምሳሌ፦ ቀላል አስም (መተንፈሻውን በቦርሳው ውስጥ ያስቀምጡ)…" : "e.g. Mild asthma (keep inhaler in bag), prone to ear infections…"}
        multiline
      />
    </View>
  );
}

// ─── STEP 4: Emergency Contacts ───────────────────────────────────────────────
function StepEmergency({ contacts, setContacts }: any) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const addContact = () => {
    if (contacts.length >= 3) return;
    setContacts((prev: ContactEntry[]) => [
      ...prev,
      { id: uid(), name: "", relationship: "", phone: "" },
    ]);
  };

  const removeContact = (id: string) => {
    setContacts((prev: ContactEntry[]) => prev.filter((c) => c.id !== id));
  };

  const updateContact = (id: string, key: keyof ContactEntry, val: string) => {
    setContacts((prev: ContactEntry[]) =>
      prev.map((c) => (c.id === id ? { ...c, [key]: val } : c))
    );
  };

  return (
    <View>
      <StepHeader stepIndex={3} />
      <Text
        size={14}
        color={TEXT_MUTED}
        style={{ textAlign: "center", marginBottom: 24, lineHeight: 22 }}
      >
        {isAm
          ? "ለዴይኬር ቡድንዎ የአደጋ ጊዜ መገናኛ ሰው መረጃ ይስጡ። እርስዎ ካልተገኙ ሊደወልለት የሚችል ታማኝ ሰው ይጨምሩ።"
          : "Provide emergency contact details for your daycare team. Add another trusted adult who can be reached when you are unavailable."}
      </Text>

      {contacts.map((c: ContactEntry, idx: number) => (
        <View
          key={c.id}
          style={{
            backgroundColor: SURFACE,
            borderRadius: 20,
            padding: 16,
            marginBottom: 16,
            borderWidth: 1,
            borderColor: BORDER_WARM,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Text size={14} weight="bold" color={TEXT_DARK}>
              {isAm ? `የአደጋ ጊዜ ተጠሪ #${idx + 1}` : `Contact #${idx + 1}`}
            </Text>
            {contacts.length > 1 ? (
              <Pressable onPress={() => removeContact(c.id)}>
                <Trash size={16} color={DANGER} />
              </Pressable>
            ) : null}
          </View>
          <InlineField
            label={isAm ? "ሙሉ ስም *" : "Full Name *"}
            value={c.name}
            onChangeText={(v: string) => updateContact(c.id, "name", v)}
            placeholder={isAm ? "ምሳሌ፦ ከበደ አለሙ" : "e.g. Kebede Alemu"}
          />
          <InlineField
            label={isAm ? "ዝምድና *" : "Relationship *"}
            value={c.relationship}
            onChangeText={(v: string) => updateContact(c.id, "relationship", v)}
            placeholder={isAm ? "ምሳሌ፦ አባት፣ አክስት፣ ጎረቤት" : "e.g. Father, Aunt, Neighbor"}
          />
          <InlineField
            label={isAm ? "ስልክ ቁጥር *" : "Phone Number *"}
            value={c.phone}
            onChangeText={(v: string) => updateContact(c.id, "phone", v)}
            placeholder="+251 91 123 4567"
            keyboardType="phone-pad"
          />
        </View>
      ))}

      {contacts.length < 3 ? (
        <Button
          title={isAm ? "ሌላ ተጠሪ ጨምር" : "Add Another Contact"}
          variant="secondary"
          icon={Plus}
          onPress={addContact}
          style={{ marginBottom: 16 }}
        />
      ) : null}
    </View>
  );
}

// ─── STEP 5: Care Notes ───────────────────────────────────────────────────────
function StepCareNotes({
  napRoutine,
  setNapRoutine,
  comfortItems,
  setComfortItems,
  specialNeeds,
  setSpecialNeeds,
  extraNotes,
  setExtraNotes,
}: any) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  return (
    <View>
      <StepHeader stepIndex={4} />
      <Text
        size={14}
        color={TEXT_MUTED}
        style={{ textAlign: "center", marginBottom: 24, lineHeight: 22 }}
      >
        {isAm
          ? "ተንከባካቢዎች ልጅዎን ደስተኛና የተረጋጋ እንዲያደርጉ የዕለት እንቅልፍ ልማዱን፣ የሚወዳቸውን ነገሮች እና ልምዶቹን ያጋሩ።"
          : "Share details about your child’s daily routine, favorite comfort items, and habits to help caregivers keep them happy and calm."}
      </Text>

      <InlineField
        label={isAm ? "የእንቅልፍ እና የእረፍት ልማድ" : "Nap & Sleep Routine"}
        value={napRoutine}
        onChangeText={setNapRoutine}
        placeholder={isAm ? "ምሳሌ፦ ብዙ ጊዜ ከሰዓት 7:00 ለ1.5 ሰዓት ይተኛል…" : "e.g. Usually naps at 1:00 PM for 1.5 hours with soft music…"}
        multiline
      />

      <InlineField
        label={isAm ? "የሚወደው ነገር እና ማረጋጊያ" : "Comfort Items & Soothing"}
        value={comfortItems}
        onChangeText={setComfortItems}
        placeholder={isAm ? "ምሳሌ፦ በቦርሳው ውስጥ ያለ ሰማያዊ ብርድ ልብስ፣ ጀርባውን ሲነኩት ይወዳል…" : "e.g. Blue blanket in backpack, likes back patting…"}
        multiline
      />

      <InlineField
        label={isAm ? "ልዩ ፍላጎቶች ወይም የማረጋጊያ ዘዴዎች" : "Special Needs or Calming Strategies"}
        value={specialNeeds}
        onChangeText={setSpecialNeeds}
        placeholder={isAm ? "ምሳሌ፦ ከፍተኛ ድምጽ አይወድም፣ ጸጥ ያለ ጥግ ይመርጣል…" : "e.g. Sensitive to loud noises, prefers quiet corners when overwhelmed…"}
        multiline
      />

      <InlineField
        label={isAm ? "ለተንከባካቢዎች ሌላ ማስታወሻ" : "Any Other Notes for Caregivers"}
        value={extraNotes}
        onChangeText={setExtraNotes}
        placeholder={isAm ? "የልጅዎ ተንከባካቢዎች እንዲያውቁት የሚፈልጉት ሌላ ማንኛውም ነገር…" : "Anything else you’d like your child’s caregivers to know…"}
        multiline
      />
    </View>
  );
}

// ─── MAIN WIZARD SCREEN ───────────────────────────────────────────────────────
export function ChildProfileWizardScreen({ navigation, route }: any) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const { user, refreshUser, logout } = useAuth();
  const {selectedChild}=useChild();
  const [version,setVersion]=useState("");
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  // Parent data state
  const [parentName, setParentName] = useState(user?.name || "");

  // Child data states (Step 1 fulfillment)
  const [childId, setChildId] = useState<number | null>(null);
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("female");
  const [groupId, setGroupId] = useState<number | null>(null);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [relationship, setRelationship] = useState("Mother");
  const [pickupAuthorized, setPickupAuthorized] = useState(false);

  // Step 2 — Allergies
  const [allergies, setAllergies] = useState<AllergyEntry[]>([]);
  const [dietNotes, setDietNotes] = useState("");

  // Step 3 — Medical
  const [medications, setMedications] = useState<MedEntry[]>([]);
  const [conditions, setConditions] = useState("");

  // Step 4 — Emergency Contacts
  const [contacts, setContacts] = useState<ContactEntry[]>([
    { id: uid(), name: "", relationship: "", phone: "" },
  ]);

  // Step 5 — Care Notes
  const [napRoutine, setNapRoutine] = useState("");
  const [comfortItems, setComfortItems] = useState("");
  const [specialNeeds, setSpecialNeeds] = useState("");
  const [extraNotes, setExtraNotes] = useState("");

  useEffect(() => {
    if (user?.name && !parentName) {
      setParentName(user.name);
    }
  }, [user]);

  // Load linked child and groups on mount
  useEffect(() => {
    (async () => {
      try {
        const [children, groupsList] = await Promise.all([getMyChildren(),getGroups()]);

        if (groupsList.length > 0) {
          setGroups(groupsList);
        }

        if (children.length > 0) {
          const summary=children.find(c=>c.id===(route?.params?.childId||selectedChild?.id))||children[0];
          const {data:snapshot}=await apiClient.get(`/parent/children/${summary.id}/care-profile`);
          setVersion(snapshot.version);
          const c=snapshot.child;
          setAllergies(c.care_instructions.filter((r:any)=>r.category==='allergy').map((r:any)=>({id:uid(),text:r.instruction_text})));
          setDietNotes(c.care_instructions.filter((r:any)=>r.category==='dietary').map((r:any)=>r.instruction_text).join('\n'));
          setConditions(c.care_instructions.filter((r:any)=>r.category==='medical_note').map((r:any)=>r.instruction_text.replace(/^Conditions:\s*/, '')).join('\n'));
          setExtraNotes(c.care_instructions.filter((r:any)=>r.category==='general').map((r:any)=>r.instruction_text).join('\n'));
          setContacts(c.emergency_contacts.length?c.emergency_contacts.map((r:any)=>({...r,id:uid()})):[{id:uid(),name:'',relationship:'',phone:''}]);
          setChildId(c.id);
          setFullName(c.full_name && !c.full_name.includes("'s Child") && c.full_name !== "My Child" ? c.full_name : "");
          if (c.dob) setDob(c.dob.slice(0, 10));
          if (c.gender) setGender(c.gender.toLowerCase());
          if (c.group_id) setGroupId(c.group_id);
          else setGroupId(null);
          if (c.relationship) setRelationship(c.relationship);
          if (c.pickup_authorized !== undefined) setPickupAuthorized(Boolean(c.pickup_authorized));
        }
      } catch (e: any) {
        setError(isAm ? "የልጁን መገለጫ መጫን አልተቻለም። ግንኙነትዎን ያረጋግጡ።" : "Could not load child profile. Please check your connection.");
      }
    })();
  }, []);

  const scrollTop = () =>
    scrollRef.current?.scrollTo({ y: 0, animated: true });

  const validateStep = (): string | null => {
    if (step === 1) {
      if (!fullName.trim()) return isAm ? "እባክዎ የልጅዎን ሙሉ ስም ያስገቡ።" : "Please enter your child's full name.";
      if (!dob.trim() || dob.trim().length < 8)
        return isAm ? "እባክዎ ትክክለኛ የትውልድ ቀን ያስገቡ (ምሳሌ፦ 2022-05-12)።" : "Please enter a valid date of birth (e.g. 2022-05-12).";
      if (!relationship.trim())
        return isAm ? "ከልጁ ጋር ያለዎትን ዝምድና ይምረጡ።" : "Please select your relationship to the child.";
    }
    if (step === 4) {
      const valid = contacts.filter((c) => c.name.trim() && c.phone.trim());
      if (valid.length === 0)
        return isAm ? "ቢያንስ አንድ የአደጋ ጊዜ ተጠሪ ስም እና ስልክ ያስገቡ።" : "Please add at least one valid emergency contact with name and phone.";
      for (const c of contacts) {
        if ((c.name.trim() || c.phone.trim()) && c.phone.trim().length < 7) {
          return isAm ? "እያንዳንዱ ተጠሪ ትክክለኛ ስልክ ቁጥር (ቢያንስ 7 አሃዝ) ሊኖረው ይገባል።" : "Each contact needs a valid phone number (at least 7 digits).";
        }
      }
    }
    return null;
  };

  const handleNext = async () => {
    const err = validateStep();
    if (err) {
      setError(err);
      return;
    }
    setError("");

    setStep((s) => s + 1);
    scrollTop();
  };

  const handleBack = () => {
    setError("");
    setStep((s) => s - 1);
    scrollTop();
  };

  const handleFinish = async () => {
    const err = validateStep();
    if (err) {
      setError(err);
      return;
    }
    if (!childId) {
      setError(isAm ? "ከመለያዎ ጋር የተያያዘ ልጅ የለም። እባክዎ ዴይኬርዎን ያነጋግሩ።" : "No child linked to your account. Please contact your daycare.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      // 2. Build care instructions array
      const careInstructions: CareInstructionInput[] = [];

      allergies.forEach((a) =>
        careInstructions.push({ category: "allergy", instruction_text: a.text })
      );
      if (dietNotes.trim())
        careInstructions.push({
          category: "diet",
          instruction_text: dietNotes.trim(),
        });
      medications.forEach((m) => {
        const text = [
          m.name,
          m.dosage ? `Dosage: ${m.dosage}` : "",
          m.schedule ? `When: ${m.schedule}` : "",
        ]
          .filter(Boolean)
          .join(" | ");
        careInstructions.push({
          category: "medication",
          instruction_text: text,
        });
      });
      if (conditions.trim())
        careInstructions.push({
          category: "medication",
          instruction_text: `Conditions: ${conditions.trim()}`,
        });
      if (napRoutine.trim())
        careInstructions.push({
          category: "routine",
          instruction_text: `Nap: ${napRoutine.trim()}`,
        });
      if (comfortItems.trim())
        careInstructions.push({
          category: "note",
          instruction_text: `Comfort: ${comfortItems.trim()}`,
        });
      if (specialNeeds.trim())
        careInstructions.push({
          category: "note",
          instruction_text: `Special needs: ${specialNeeds.trim()}`,
        });
      if (extraNotes.trim())
        careInstructions.push({
          category: "note",
          instruction_text: extraNotes.trim(),
        });

      if(!version) throw new Error(isAm ? 'ከማስቀመጥዎ በፊት መገለጫውን እንደገና ይጫኑ።' : 'Reload the profile before saving.');
      const result=await apiClient.patch(`/parent/children/${childId}/care-profile`,{
        version,profile:{full_name:fullName.trim(),dob:dob.trim(),gender:gender||'female',relationship:relationship.trim()},
        parent_name:parentName.trim()||undefined,
        care_instructions:careInstructions,
        emergency_contacts:contacts.filter(c=>c.name.trim()&&c.phone.trim()).map(c=>({name:c.name.trim(),relationship:c.relationship.trim(),phone:c.phone.trim()})),
        complete_profile:true,
      });
      setVersion(result.data.version);

      // 5. Refresh user in context
      await refreshUser();

      // 6. Navigate to MainTabs
      navigation.replace("MainTabs");
    } catch (e: any) {
      const msg =
        e?.response?.data?.error ||
        e?.message ||
        (isAm ? "መገለጫውን ማስቀመጥ አልተቻለም። እባክዎ እንደገና ይሞክሩ።" : "Failed to save profile. Please try again.");
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <StepChildInfo
            user={user}
            parentName={parentName}
            setParentName={setParentName}
            fullName={fullName}
            setFullName={setFullName}
            dob={dob}
            setDob={setDob}
            gender={gender}
            setGender={setGender}
            groupId={groupId}
            setGroupId={setGroupId}
            groups={groups}
            relationship={relationship}
            setRelationship={setRelationship}
            pickupAuthorized={pickupAuthorized}
            setPickupAuthorized={setPickupAuthorized}
          />
        );
      case 2:
        return (
          <StepAllergies
            allergies={allergies}
            setAllergies={setAllergies}
            dietNotes={dietNotes}
            setDietNotes={setDietNotes}
          />
        );
      case 3:
        return (
          <StepMedical
            medications={medications}
            setMedications={setMedications}
            conditions={conditions}
            setConditions={setConditions}
          />
        );
      case 4:
        return (
          <StepEmergency contacts={contacts} setContacts={setContacts} />
        );
      case 5:
        return (
          <StepCareNotes
            napRoutine={napRoutine}
            setNapRoutine={setNapRoutine}
            comfortItems={comfortItems}
            setComfortItems={setComfortItems}
            specialNeeds={specialNeeds}
            setSpecialNeeds={setSpecialNeeds}
            extraNotes={extraNotes}
            setExtraNotes={setExtraNotes}
          />
        );
      default:
        return null;
    }
  };

  const wizardBrand = user?.daycare_name?.trim() || dict.common.appName;
  const wizardInitials = wizardBrand
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "DC";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: BG }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header */}
      <SafeAreaView edges={["top"]}
        style={{
          backgroundColor: BG,
          paddingTop: 10,
          paddingBottom: 14,
          paddingHorizontal: 18,
          borderBottomWidth: 1,
          borderBottomColor: BORDER_WARM,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
            {user?.daycare_logo_url ? (
              <Image
                source={{ uri: user.daycare_logo_url }}
                style={{ width: 32, height: 32, borderRadius: 10, borderWidth: 1, borderColor: BORDER_WARM, backgroundColor: SURFACE }}
                resizeMode="cover"
              />
            ) : user?.daycare_name ? (
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  backgroundColor: BRAND,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text size={12} weight="bold" color="#FFFFFF">
                  {wizardInitials}
                </Text>
              </View>
            ) : (
              <BrandMark size={28} />
            )}
            <Text size={17} weight="bold" color={TEXT_DARK} numberOfLines={1} ellipsizeMode="tail" style={{ flexShrink: 1 }}>
              {wizardBrand}
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go to Home Dashboard"
              onPress={() => navigation.navigate("MainTabs")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: SURFACE,
                borderWidth: 1,
                borderColor: BORDER_WARM,
                paddingHorizontal: 11,
                minHeight: 40,
                borderRadius: 20,
              }}
            >
              <House size={14} color={BRAND} weight="bold" style={{ marginRight: 5 }} />
              <Text size={12} weight="semibold" color={BRAND}>
                {dict.tabs.Home}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={dict.auth.signOut}
              onPress={async () => {
                await logout();
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: "#FCE9E3",
                paddingHorizontal: 11,
                minHeight: 40,
                borderRadius: 20,
              }}
            >
              <SignOut size={14} color={DANGER} weight="bold" style={{ marginRight: 5 }} />
              <Text size={12} weight="semibold" color={DANGER}>
                {dict.auth.signOut}
              </Text>
            </Pressable>
          </View>
        </View>
        <StepIndicator step={step} total={STEPS.length} />
      </SafeAreaView>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {error ? (
          <View style={{ marginBottom: 16 }}>
            <Notice tone="error">{error}</Notice>
          </View>
        ) : null}
        {renderStep()}
      </ScrollView>

      {/* Bottom Navigation */}
      <SafeAreaView edges={["bottom"]}
        style={{
          backgroundColor: BG,
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 14,
          borderTopWidth: 1,
          borderTopColor: BORDER_WARM,
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        {step > 1 && (
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={dict.common.back}
            style={{
              flex: 1,
              minWidth: 100,
              minHeight: 52,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 14,
              borderRadius: 26,
              backgroundColor: SURFACE,
              borderWidth: 1,
              borderColor: BORDER_WARM,
              gap: 8,
            }}
          >
            <ArrowLeft size={18} color={TEXT_DARK} />
            <Text size={15} weight="semibold" color={TEXT_DARK}>
              {dict.common.back}
            </Text>
          </Pressable>
        )}
        {step < STEPS.length ? (
          <Pressable
            onPress={handleNext}
            accessibilityRole="button"
            accessibilityLabel={dict.common.continue}
            style={{
              flex: 2,
              minWidth: 140,
              minHeight: 52,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 14,
              borderRadius: 26,
              backgroundColor: BRAND,
              gap: 8,
            }}
          >
            <Text size={15} weight="semibold" color="#FFFFFF">
              {dict.common.continue}
            </Text>
            <ArrowRight size={18} color="#FFFFFF" weight="bold" />
          </Pressable>
        ) : (
          <Pressable
            onPress={handleFinish}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel={dict.common.done}
            style={{
              flex: 2,
              minWidth: 140,
              minHeight: 52,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 14,
              borderRadius: 26,
              backgroundColor: saving ? "#5A6679" : BRAND,
              gap: 8,
            }}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <CheckCircle size={20} color="#FFFFFF" weight="fill" />
                <Text size={15} weight="semibold" color="#FFFFFF">
                  {dict.common.done}
                </Text>
              </>
            )}
          </Pressable>
        )}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
