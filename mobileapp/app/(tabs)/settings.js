import React, { useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldCheck, LogOut } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import useAuth from '../../src/hooks/useAuth';
import { useTheme } from '../../src/context/ThemeContext';
import Button from '../../src/components/common/Button';
import Chatbot from '../../src/components/common/Chatbot';
import UserIdentitySection from '../../src/components/settings/sections/UserIdentitySection';
import AppearanceSection from '../../src/components/settings/sections/AppearanceSection';
import RegionalSpecsSection from '../../src/components/settings/sections/RegionalSpecsSection';
import DataExportSection from '../../src/components/settings/sections/DataExportSection';
import SystemMetricsSection from '../../src/components/settings/sections/SystemMetricsSection';
import ProtocolOverrideSection from '../../src/components/settings/sections/ProtocolOverrideSection';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { user, handleLogout, isLoading } = useAuth();
  const { colors } = useTheme();
  const scrollRef = useRef(null);

  const isGoogle = user?.loginMethod === 'google' || !!user?.googleId;
  const needsPassword = isGoogle && !user?.hasPassword;

  const onLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: handleLogout },
    ]);
  };

  const scrollToIdentity = () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {needsPassword ? (
          <View
            className="rounded-3xl p-5 mb-6"
            style={{
              backgroundColor: `${colors.primary}18`,
              borderWidth: 1,
              borderColor: `${colors.primary}33`,
            }}
          >
            <View className="flex-row items-start gap-4">
              <View className="p-3 rounded-2xl" style={{ backgroundColor: `${colors.primary}33` }}>
                <ShieldCheck size={22} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-black uppercase tracking-wider" style={{ color: colors.text }}>
                  Security Action Required
                </Text>
                <Text className="text-xs font-medium mt-1" style={{ color: colors.text3 }}>
                  Your account needs a local password for advanced administrative protocols.
                </Text>
                <Button onPress={scrollToIdentity} className="mt-4" size="sm" textClassName="normal-case">
                  Setup Now
                </Button>
              </View>
            </View>
          </View>
        ) : null}

        <UserIdentitySection />
        <AppearanceSection />
        <RegionalSpecsSection />
        <DataExportSection />
        <ProtocolOverrideSection />
        <SystemMetricsSection />

        <TouchableOpacity
          onPress={onLogout}
          disabled={isLoading}
          className="flex-row items-center justify-center py-3.5 rounded-xl gap-2 mt-2"
          style={{ backgroundColor: 'rgba(239,68,68,0.1)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)' }}
        >
          <LogOut size={16} color="#EF4444" />
          <Text className="text-xs font-black text-red-500 uppercase tracking-wider">{t('common.logout')}</Text>
        </TouchableOpacity>
      </ScrollView>
      <Chatbot />
    </SafeAreaView>
  );
}
