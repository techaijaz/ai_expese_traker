import React, { useState } from 'react';
import {
  View, Text, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Lock, Mail, ArrowRight, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import useAuth from '../src/hooks/useAuth';
import { useAuthContext } from '../src/context/AuthContext';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

WebBrowser.maybeCompleteAuthSession();

function getGoogleClientConfig() {
  const config = {
    expoClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  };

  const hasValue = (value) => typeof value === 'string' && value.trim().length > 0;

  if (Platform.OS === 'android') {
    return hasValue(config.androidClientId) ? config : null;
  }
  if (Platform.OS === 'ios') {
    return hasValue(config.iosClientId) ? config : null;
  }
  if (Platform.OS === 'web') {
    return hasValue(config.webClientId) ? config : null;
  }
  return hasValue(config.expoClientId) ? config : null;
}

function GoogleSignInButton({ handleGoogleLogin, label }) {
  const router = useRouter();
  const [, , promptAsync] = Google.useAuthRequest(getGoogleClientConfig());

  const onGoogle = async () => {
    try {
      const result = await promptAsync();
      if (result?.type === 'success') {
        const credential = result.authentication?.idToken || result.params?.id_token;
        if (!credential) {
          Alert.alert('Google Sign-In', 'No credential received.');
          return;
        }
        const res = await handleGoogleLogin(credential);
        if (res?.success) router.replace('/(tabs)/dashboard');
      }
    } catch {
      Alert.alert('Google Sign-In', 'Failed to sign in with Google.');
    }
  };

  return (
    <Button onPress={onGoogle} variant="outline" size="lg" className="mt-3">
      {label}
    </Button>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { handleLogin, handleGoogleLogin, isLoading, error, isAuthenticated } = useAuth();
  const { user } = useAuthContext();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const googleClientConfig = getGoogleClientConfig();

  React.useEffect(() => {
    if (!isAuthenticated) return;
    if (user && !user.onboardingDone) router.replace('/onboarding');
    else router.replace('/(tabs)/dashboard');
  }, [isAuthenticated, user]);

  const onSubmit = async () => {
    if (!email.trim() || !password.trim()) return;
    const result = await handleLogin(email.trim(), password);
    if (result?.success) {
      if (!result.data?.user?.onboardingDone && result.data?.user?.onboardingDone !== 1) {
        router.replace('/onboarding');
      } else {
        router.replace('/(tabs)/dashboard');
      }
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-bg">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View className="flex-1 justify-center px-6 py-12">
          <View className="items-center mb-8">
            <View className="flex-row items-center gap-3 mb-2">
              <View className="w-11 h-11 rounded-xl bg-accent/20 items-center justify-center">
                <Wallet size={22} color="#7C5CFC" />
              </View>
              <Text className="text-3xl font-black tracking-tighter text-text">capistat</Text>
            </View>
          </View>

          <View className="bg-bg2 border border-border rounded-2xl p-6">
            <View className="mb-6 items-center">
              <Text className="text-xl font-black text-text uppercase tracking-tight mb-1">{t('auth.welcome_back')}</Text>
            </View>

            {error && (
              <View className="mb-4 p-3 bg-red/10 border border-red/20 rounded-xl flex-row items-center gap-3">
                <Lock size={16} color="#EF4444" />
                <Text className="text-[11px] text-red font-bold flex-1">{error}</Text>
              </View>
            )}

            <Input label="Email Address" placeholder="name@firm.com" value={email} onChangeText={setEmail}
              keyboardType="email-address" autoCapitalize="none" icon={<Mail size={16} color="#6B6B80" />} />
            <Input label="Password" placeholder="••••••••" value={password} onChangeText={setPassword}
              secureTextEntry icon={<Lock size={16} color="#6B6B80" />} />

            <TouchableOpacity onPress={() => router.push('/forgot-password')} className="mb-3 self-end">
              <Text className="text-xs text-accent font-bold">{t('auth.forgot_password')}</Text>
            </TouchableOpacity>

            <Button onPress={onSubmit} loading={isLoading} size="lg" className="mt-2"
              icon={!isLoading ? <ArrowRight size={16} color="#FFFFFF" /> : null}>
              {isLoading ? 'Signing In...' : t('auth.sign_in')}
            </Button>

            {googleClientConfig ? (
              <GoogleSignInButton
                handleGoogleLogin={handleGoogleLogin}
                label={t('auth.continue_google')}
              />
            ) : null}

            <TouchableOpacity onPress={() => router.push('/signup')} className="mt-5 items-center">
              <Text className="text-xs text-text3">
                Don't have an account? <Text className="text-accent font-bold">{t('auth.sign_up')}</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
