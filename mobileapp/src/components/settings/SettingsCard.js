import React from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export default function SettingsCard({
  icon: Icon,
  iconColor = '#6366F1',
  iconBg = 'rgba(99,102,241,0.1)',
  title,
  description,
  children,
  variant = 'default',
  id,
}) {
  const { colors, resolvedMode } = useTheme();
  const isDanger = variant === 'danger';

  const borderColor = isDanger
    ? resolvedMode === 'dark' ? 'rgba(244,63,94,0.3)' : 'rgba(254,205,211,1)'
    : colors.border;
  const headerBg = isDanger
    ? resolvedMode === 'dark' ? 'rgba(127,29,29,0.2)' : 'rgba(255,241,242,0.5)'
    : resolvedMode === 'dark' ? 'rgba(30,41,59,0.5)' : 'rgba(248,250,252,0.5)';
  const cardBg = isDanger
    ? resolvedMode === 'dark' ? 'rgba(76,5,25,0.1)' : 'rgba(255,241,242,0.3)'
    : resolvedMode === 'dark' ? 'rgba(15,23,42,0.5)' : 'rgba(255,255,255,0.5)';

  return (
    <View
      nativeID={id}
      className="rounded-2xl overflow-hidden mb-6"
      style={{ borderWidth: 1, borderColor, backgroundColor: cardBg }}
    >
      <View
        className="px-4 py-4"
        style={{ borderBottomWidth: 1, borderBottomColor: borderColor, backgroundColor: headerBg }}
      >
        <View className="flex-row items-center gap-3">
          <View
            className="w-9 h-9 rounded-lg items-center justify-center"
            style={{ backgroundColor: iconBg }}
          >
            <Icon size={20} color={iconColor} />
          </View>
          <View className="flex-1">
            <Text
              className="text-lg font-bold"
              style={{ color: isDanger ? '#F43F5E' : colors.text }}
            >
              {title}
            </Text>
            {description ? (
              <Text className="text-xs mt-0.5" style={{ color: isDanger ? 'rgba(244,63,94,0.7)' : colors.text3 }}>
                {description}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
      <View className="p-4">{children}</View>
    </View>
  );
}

export function SettingsInnerBox({ children, className = '' }) {
  const { colors } = useTheme();
  return (
    <View
      className={`p-4 rounded-2xl ${className}`}
      style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
    >
      {children}
    </View>
  );
}

export function SettingsSectionLabel({ children }) {
  const { colors } = useTheme();
  return (
    <Text
      className="text-xs font-bold uppercase tracking-widest mb-3"
      style={{ color: colors.text3 }}
    >
      {children}
    </Text>
  );
}

export function SettingsBadge({ icon: Icon, label, color, bg, border }) {
  return (
    <View
      className="flex-row items-center gap-1.5 px-2 py-1 rounded-full mr-2 mb-2"
      style={{ backgroundColor: bg, borderWidth: 1, borderColor: border }}
    >
      {Icon ? <Icon size={10} color={color} /> : null}
      <Text className="text-[9px] font-bold uppercase tracking-widest" style={{ color }}>
        {label}
      </Text>
    </View>
  );
}
