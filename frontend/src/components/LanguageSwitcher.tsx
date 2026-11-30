import React from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { SUPPORTED_LOCALES, type Locale } from "../i18n";
import { useLanguage } from "../context/LanguageContext";
import { colors, fonts, radii } from "../theme/tokens";
import { Text } from "./design/System";

interface LanguageSwitcherProps {
  variant?: "compact" | "full" | "web-pill";
  style?: any;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = Platform.OS === "web" ? "web-pill" : "compact",
  style,
}) => {
  const { locale, setLocale } = useLanguage();

  if (variant === "web-pill" && Platform.OS === "web") {
    return (
      <div
        role="group"
        aria-label="Language selector"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 3,
          padding: 3,
          borderRadius: 999,
          border: "1px solid #eae6dc",
          background: "#fbf9f4",
          fontFamily: "'Quicksand', 'Menbere', sans-serif",
          flexShrink: 0,
          whiteSpace: "nowrap",
          ...(style || {}),
        }}
      >
        {SUPPORTED_LOCALES.map((opt) => {
          const active = opt.code === locale;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => void setLocale(opt.code as Locale)}
              title={opt.nativeLabel}
              aria-pressed={active}
              style={{
                border: 0,
                borderRadius: 999,
                padding: "5px 10px",
                minHeight: 30,
                cursor: "pointer",
                fontSize: 12,
                fontWeight: active ? 700 : 600,
                fontFamily: opt.code === "am" ? "'Menbere', sans-serif" : "'Quicksand', 'Menbere', sans-serif",
                background: active ? "#0f2438" : "transparent",
                color: active ? "#ffffff" : "#5a6679",
                transition: "all 0.16s ease",
              }}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <View style={[styles.container, variant === "full" && styles.fullContainer, style]}>
      {SUPPORTED_LOCALES.map((opt) => {
        const active = opt.code === locale;
        const label = variant === "full" ? opt.nativeLabel : opt.shortLabel;
        const activeFont =
          opt.code === "am" ? fonts.menbereBold : fonts.bold;
        const regularFont =
          opt.code === "am" ? fonts.menbereSemibold : fonts.semibold;

        return (
          <Pressable
            key={opt.code}
            onPress={() => void setLocale(opt.code as Locale)}
            accessibilityRole="button"
            accessibilityLabel={opt.nativeLabel}
            accessibilityState={{ selected: active }}
            style={[
              styles.pill,
              variant === "full" && styles.fullPill,
              active && styles.activePill,
            ]}
          >
            <Text
              size={variant === "full" ? 13 : 12}
              style={{
                fontFamily: active ? activeFont : regularFont,
                color: active ? colors.textWhite : colors.textSecondary,
                lineHeight: variant === "full" ? 20 : 18,
              }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bgMuted,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderCard,
    padding: 3,
    gap: 2,
  },
  fullContainer: {
    width: "100%",
    justifyContent: "space-between",
    padding: 4,
    gap: 6,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 34,
  },
  fullPill: {
    flex: 1,
    paddingVertical: 10,
    minHeight: 42,
  },
  activePill: {
    backgroundColor: colors.bgNavy,
  },
});
