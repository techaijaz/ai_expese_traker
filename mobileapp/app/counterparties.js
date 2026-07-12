import React from 'react';
import { ScrollView, TouchableOpacity, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../src/context/ThemeContext';
import CounterpartiesSection from '../src/components/settings/sections/CounterpartiesSection';

export default function CounterpartiesScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <TouchableOpacity
        onPress={() => router.back()}
        className="flex-row items-center gap-2 px-4 mt-4 mb-2"
      >
        <ArrowLeft size={18} color={colors.text3} />
        <Text className="font-bold" style={{ color: colors.text3 }}>Back</Text>
      </TouchableOpacity>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="text-2xl font-black mb-4" style={{ color: colors.text }}>
          {t('settings.counterparties')}
        </Text>
        <CounterpartiesSection />
      </ScrollView>
    </SafeAreaView>
  );
}
