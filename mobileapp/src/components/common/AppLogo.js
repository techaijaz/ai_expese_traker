import React from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export default function AppLogo({ subtitle, compact = false }) {
  const { colors } = useTheme();
  const boxSize = compact ? 36 : 40;

  return (
    <View className="flex-row items-center gap-3 flex-1">
      <View
        className="rounded-xl items-center justify-center"
        style={{
          width: boxSize,
          height: boxSize,
          backgroundColor: colors.primary,
          shadowColor: colors.primary,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.25,
          shadowRadius: 8,
          elevation: 3,
        }}
      >
        <Text className="text-white font-black uppercase" style={{ fontSize: compact ? 12 : 14 }}>
          cs
        </Text>
      </View>
      <View className="flex-1">
        <Text
          className="font-black tracking-tight"
          style={{ color: colors.text, fontSize: compact ? 15 : 17 }}
          numberOfLines={1}
        >
          capistat
        </Text>
        {subtitle ? (
          <Text
            className="text-[9px] font-bold uppercase tracking-[0.15em] mt-0.5"
            style={{ color: colors.text3 }}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : (
          <Text
            className="text-[9px] font-medium uppercase tracking-[0.12em] mt-0.5"
            style={{ color: colors.text3 }}
            numberOfLines={1}
          >
            Capital Statistic
          </Text>
        )}
      </View>
    </View>
  );
}
