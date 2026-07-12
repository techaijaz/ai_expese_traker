import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

export default function SettingsLayout({ title, description, children }) {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingBottom: 32 }}>
        <TouchableOpacity onPress={() => router.back()} className="flex-row items-center gap-2 mt-4 mb-6">
          <ArrowLeft size={18} color={colors.text3} />
          <Text style={{ color: colors.text3 }} className="font-bold">Back</Text>
        </TouchableOpacity>
        <Text className="text-2xl font-black mb-1" style={{ color: colors.text }}>{title}</Text>
        {description ? <Text className="text-sm mb-6" style={{ color: colors.text3 }}>{description}</Text> : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
