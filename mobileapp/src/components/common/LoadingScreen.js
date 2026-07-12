import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export default function LoadingScreen() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }} className="items-center justify-center">
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}
