import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Palette, Moon, Sun, Monitor, Check } from 'lucide-react-native';
import SettingsCard, { SettingsInnerBox, SettingsSectionLabel } from '../SettingsCard';
import SettingsSelectModal, { SettingsSelectTrigger } from '../SettingsSelectModal';
import { useTheme } from '../../../context/ThemeContext';
import SettingsService from '../../../services/SettingsService';
import { ACCENT_SWATCHES } from '../../../utils/settingsConstants';

const THEMES = [
  { key: 'dark', icon: Moon, label: 'Dark' },
  { key: 'light', icon: Sun, label: 'Light' },
  { key: 'system', icon: Monitor, label: 'System' },
];

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English (US)' },
  { value: 'hi', label: 'हिंदी (India)' },
];

export default function AppearanceSection() {
  const { theme, setTheme, accentColor, setAccentColor, language, setLanguage, colors } = useTheme();
  const [langModal, setLangModal] = React.useState(false);

  const persist = async (patch) => {
    try {
      await SettingsService.updatePreferences(patch);
    } catch {
      // local theme still applies
    }
  };

  return (
    <SettingsCard
      icon={Palette}
      iconColor="#6366F1"
      iconBg="rgba(99,102,241,0.1)"
      title="Appearance"
      description="Customize how the application looks and feels"
    >
      <SettingsInnerBox>
        <SettingsSectionLabel>Interface Theme</SettingsSectionLabel>
        <View className="flex-row gap-2 mb-6">
          {THEMES.map(({ key, icon: Icon, label }) => {
            const active = theme === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => { setTheme(key); persist({ theme: key }); }}
                className="flex-1 flex-row items-center justify-center gap-1.5 py-3 rounded-xl border"
                style={{
                  borderColor: active ? '#6366F1' : colors.border,
                  backgroundColor: active ? 'rgba(99,102,241,0.1)' : colors.bg3,
                }}
              >
                <Icon size={14} color={active ? '#6366F1' : colors.text3} />
                <Text className="text-xs font-medium" style={{ color: active ? '#6366F1' : colors.text2 }}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <SettingsSectionLabel>Accent Color</SettingsSectionLabel>
        <View className="flex-row flex-wrap gap-3">
          {ACCENT_SWATCHES.map(({ key, color }) => {
            const active = accentColor === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => { setAccentColor(key); persist({ accentColor: key }); }}
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{
                  backgroundColor: color,
                  borderWidth: active ? 2 : 0,
                  borderColor: '#6366F1',
                }}
              >
                {active ? <Check size={18} color="#FFF" /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </SettingsInnerBox>

      <View
        className="flex-row items-center justify-between p-4 rounded-xl mt-4"
        style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: `${colors.bg3}80` }}
      >
        <View className="flex-1 mr-3">
          <Text className="text-sm font-semibold" style={{ color: colors.text }}>System Language</Text>
          <Text className="text-[11px] mt-0.5" style={{ color: colors.text3 }}>Select display language</Text>
        </View>
        <View style={{ width: 140 }}>
          <SettingsSelectTrigger
            value={LANGUAGE_OPTIONS.find((l) => l.value === language)?.label}
            onPress={() => setLangModal(true)}
          />
        </View>
      </View>

      <SettingsSelectModal
        visible={langModal}
        onClose={() => setLangModal(false)}
        title="System Language"
        options={LANGUAGE_OPTIONS}
        selectedValue={language}
        onSelect={(val) => { setLanguage(val); persist({ language: val }); }}
      />
    </SettingsCard>
  );
}
