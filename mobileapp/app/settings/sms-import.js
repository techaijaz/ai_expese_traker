import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Switch, Alert, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, MessageSquare } from 'lucide-react-native';
import { useTheme } from '../../src/context/ThemeContext';
import SettingsService from '../../src/services/SettingsService';
import {
  getAutoImportEnabled,
  setAutoImportEnabled,
  notifySmsSettingsChanged,
} from '../../src/hooks/useSmsImport';

export default function SmsImportSettingsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoImport, setAutoImport] = useState(false);
  const [parseMode, setParseMode] = useState('regex');
  const [hasPermission, setHasPermission] = useState(false);
  const [aiWarning, setAiWarning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [enabled, permitted, settingsRes] = await Promise.all([
        getAutoImportEnabled(),
        hasSmsPermissions(),
        SettingsService.getSettings(),
      ]);
      setAutoImport(enabled);
      setHasPermission(permitted);
      const mode = settingsRes?.data?.smsParseMode || 'regex';
      setParseMode(mode);
      setAiWarning(mode === 'ai');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    load();
  }, [load]);

  const saveParseMode = async (mode) => {
    setSaving(true);
    try {
      await SettingsService.updatePreferences({ smsParseMode: mode });
      setParseMode(mode);
      setAiWarning(mode === 'ai');
      notifySmsSettingsChanged();
    } catch {
      Alert.alert(t('common.error', 'Error'), t('sms.save_failed'));
    } finally {
      setSaving(false);
    }
  };

  const toggleAutoImport = async (value) => {
    if (value && !hasPermission) {
      const granted = await requestSmsPermissions();
      setHasPermission(granted);
      if (!granted) {
        Alert.alert(t('sms.permission_required'), t('sms.permission_denied'));
        return;
      }
    }
    await setAutoImportEnabled(value);
    setAutoImport(value);
    notifySmsSettingsChanged();
  };

  const requestPermission = async () => {
    const granted = await requestSmsPermissions();
    setHasPermission(granted);
    if (!granted) {
      Alert.alert(t('sms.permission_required'), t('sms.permission_denied'));
    }
  };

  if (Platform.OS !== 'android') {
    return (
      <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
        <View className="px-4 py-4">
          <TouchableOpacity onPress={() => router.back()} className="flex-row items-center gap-2 mb-4">
            <ChevronLeft size={20} color={colors.text3} />
            <Text style={{ color: colors.text3 }}>{t('common.settings')}</Text>
          </TouchableOpacity>
          <Text className="text-base font-bold" style={{ color: colors.text }}>{t('sms.import_title')}</Text>
          <Text className="text-sm mt-2" style={{ color: colors.text3 }}>{t('sms.android_only')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <TouchableOpacity onPress={() => router.back()} className="flex-row items-center gap-2 mb-4">
          <ChevronLeft size={20} color={colors.text3} />
          <Text style={{ color: colors.text3 }}>{t('common.settings')}</Text>
        </TouchableOpacity>

        <View className="flex-row items-center gap-3 mb-6">
          <View className="p-3 rounded-2xl" style={{ backgroundColor: `${colors.primary}20` }}>
            <MessageSquare size={22} color={colors.primary} />
          </View>
          <View className="flex-1">
            <Text className="text-lg font-black" style={{ color: colors.text }}>{t('sms.import_title')}</Text>
            <Text className="text-xs mt-1" style={{ color: colors.text3 }}>{t('sms.import_desc')}</Text>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <View
              className="rounded-2xl p-4 mb-4"
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-sm font-bold" style={{ color: colors.text }}>{t('sms.auto_import')}</Text>
                  <Text className="text-xs mt-1" style={{ color: colors.text3 }}>{t('sms.auto_import_desc')}</Text>
                </View>
                <Switch
                  value={autoImport}
                  onValueChange={toggleAutoImport}
                  trackColor={{ true: colors.primary }}
                />
              </View>
            </View>

            <View
              className="rounded-2xl p-4 mb-4"
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
            >
              <Text className="text-sm font-bold mb-2" style={{ color: colors.text }}>{t('sms.parse_mode')}</Text>
              <View className="flex-row gap-2">
                {['regex', 'ai'].map((mode) => (
                  <TouchableOpacity
                    key={mode}
                    onPress={() => !saving && saveParseMode(mode)}
                    className="flex-1 py-3 rounded-xl items-center"
                    style={{
                      backgroundColor: parseMode === mode ? colors.primary : `${colors.border}50`,
                      opacity: saving ? 0.6 : 1,
                    }}
                  >
                    <Text
                      className="text-xs font-bold"
                      style={{ color: parseMode === mode ? '#fff' : colors.text3 }}
                    >
                      {mode === 'regex' ? t('sms.regex_parsing') : t('sms.ai_parsing')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text className="text-[10px] mt-2" style={{ color: colors.text3 }}>
                {parseMode === 'regex' ? t('sms.regex_desc') : t('sms.ai_desc')}
              </Text>
              {aiWarning ? (
                <Text className="text-[10px] mt-2" style={{ color: '#F59E0B' }}>{t('sms.ai_warning')}</Text>
              ) : null}
            </View>

            <View
              className="rounded-2xl p-4"
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
            >
              <Text className="text-sm font-bold" style={{ color: colors.text }}>{t('sms.permission_status')}</Text>
              <Text className="text-xs mt-1 mb-3" style={{ color: colors.text3 }}>
                {hasPermission ? t('sms.permission_granted') : t('sms.permission_not_granted')}
              </Text>
              {!hasPermission ? (
                <TouchableOpacity
                  onPress={requestPermission}
                  className="py-3 rounded-xl items-center"
                  style={{ backgroundColor: colors.primary }}
                >
                  <Text className="text-xs font-bold text-white">{t('sms.allow_sms')}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
