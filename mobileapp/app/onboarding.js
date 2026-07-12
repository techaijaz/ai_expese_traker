import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AuthService from '../src/services/AuthService';
import { useAuthContext } from '../src/context/AuthContext';
import { useTheme } from '../src/context/ThemeContext';
import Input from '../src/components/common/Input';
import Button from '../src/components/common/Button';
import { ACCENT_OPTIONS } from '../src/utils/themeColors';

const STEPS = ['Welcome', 'Preferences', 'Account'];

export default function OnboardingScreen() {
  const router = useRouter();
  const { refreshUser } = useAuthContext();
  const { setTheme, setAccentColor, setLanguage } = useTheme();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    language: 'en',
    currency: 'INR',
    dateFormat: 'DD/MM/YYYY',
    decimalPlaces: 2,
    theme: 'dark',
    accentColor: 'lightblue',
    fiscalYear: 'APR-MAR',
    accountName: '',
    accountBalance: '0',
    accountType: 'BANK',
  });

  const update = (patch) => setData((d) => ({ ...d, ...patch }));

  const complete = async () => {
    setLoading(true);
    try {
      const payload = {
        preferences: {
          language: data.language,
          currency: data.currency,
          dateFormat: data.dateFormat,
          decimalPlaces: data.decimalPlaces,
          theme: data.theme,
          accentColor: data.accentColor,
          fiscalYear: data.fiscalYear,
        },
        account: data.accountName
          ? {
              type: data.accountType,
              name: data.accountName,
              balance: parseFloat(data.accountBalance) || 0,
            }
          : null,
      };
      const res = await AuthService.completeOnboarding(payload);
      if (res.success) {
        await setTheme(data.theme);
        await setAccentColor(data.accentColor);
        await setLanguage(data.language);
        await refreshUser();
        router.replace('/(tabs)/dashboard');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1 px-6 py-8">
        <Text className="text-[10px] uppercase tracking-widest text-text3 font-bold mb-2">Step {step} of 3</Text>
        <Text className="text-3xl font-black text-text mb-6">{STEPS[step - 1]}</Text>

        {step === 1 && (
          <View>
            <Text className="text-text3 mb-6">Welcome to Capistat. Let's set up your financial workspace.</Text>
            <Button onPress={() => setStep(2)}>Continue</Button>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text className="text-text3 mb-4">Choose your preferences</Text>
            <Text className="text-xs font-bold text-text3 mb-2">Language</Text>
            <View className="flex-row gap-2 mb-4">
              {['en', 'hi'].map((l) => (
                <TouchableOpacity key={l} onPress={() => update({ language: l })}
                  className={`px-4 py-2 rounded-xl border ${data.language === l ? 'border-accent bg-accent/20' : 'border-border'}`}>
                  <Text className="font-bold uppercase">{l}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs font-bold text-text3 mb-2">Theme</Text>
            <View className="flex-row gap-2 mb-4">
              {['light', 'dark', 'system'].map((t) => (
                <TouchableOpacity key={t} onPress={() => update({ theme: t })}
                  className={`px-4 py-2 rounded-xl border ${data.theme === t ? 'border-accent bg-accent/20' : 'border-border'}`}>
                  <Text className="font-bold capitalize">{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs font-bold text-text3 mb-2">Accent</Text>
            <ScrollView horizontal className="mb-4">
              {ACCENT_OPTIONS.map((a) => (
                <TouchableOpacity key={a} onPress={() => update({ accentColor: a })}
                  className={`px-3 py-2 mr-2 rounded-xl border ${data.accentColor === a ? 'border-accent bg-accent/20' : 'border-border'}`}>
                  <Text className="font-bold capitalize">{a}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Button onPress={() => setStep(3)}>Continue</Button>
          </View>
        )}

        {step === 3 && (
          <View>
            <Input label="First Account Name" value={data.accountName} onChangeText={(v) => update({ accountName: v })} placeholder="HDFC Savings" />
            <Input label="Opening Balance" value={data.accountBalance} onChangeText={(v) => update({ accountBalance: v })} keyboardType="decimal-pad" />
            <Button onPress={complete} loading={loading} className="mt-4">Complete Setup</Button>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
