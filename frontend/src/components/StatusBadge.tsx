import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radii } from '../theme/tokens';
import { useLanguage } from '../context/LanguageContext';
import { Text } from './design/System';

export type StatusType = 'at_daycare' | 'present' | 'absent' | 'ready' | 'checked_out';

export interface StatusBadgeProps {
  status: StatusType;
  customText?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, customText }) => {
  const { dict } = useLanguage();
  const getBadgeStyle = () => {
    switch (status) {
      case 'at_daycare':
      case 'present':
        return {
          bg: colors.statusPresentBg,
          text: colors.statusPresentText,
          label: customText || `● ${dict.common.status.checkedIn}`,
          showDot: true,
        };
      case 'absent':
        return {
          bg: colors.statusAbsentBg,
          text: colors.statusAbsentText,
          label: customText || `● ${dict.common.status.absent}`,
          showDot: true,
        };
      case 'ready':
        return {
          bg: colors.statusReadyBg,
          text: colors.statusReadyText,
          label: customText || `● ${dict.common.status.pending}`,
          showDot: true,
        };
      case 'checked_out':
      default:
        return {
          bg: colors.bgInput,
          text: colors.textSecondary,
          label: customText || dict.common.status.checkedOut,
          showDot: false,
        };
    }
  };

  const badge = getBadgeStyle();

  return (
    <View style={[styles.badgeContainer, { backgroundColor: badge.bg }]}>
      <Text size={11.5} weight="bold" color={badge.text}>{badge.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badgeContainer: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
