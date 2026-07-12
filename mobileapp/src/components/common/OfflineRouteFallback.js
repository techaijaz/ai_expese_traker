import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext';

export default function OfflineRouteFallback({ onRetry }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }} className="items-center justify-center p-6">
      <Text className="text-xl font-black mb-2" style={{ color: colors.text }}>{t('common.offline')}</Text>
      <Text className="text-center mb-6" style={{ color: colors.text3 }}>{t('common.offline_desc')}</Text>
      <TouchableOpacity onPress={onRetry} className="px-6 py-3 rounded-xl" style={{ backgroundColor: colors.primary }}>
        <Text className="text-white font-bold">{t('common.retry')}</Text>
      </TouchableOpacity>
    </View>
  );
}
