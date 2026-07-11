import React, { useState } from 'react';
import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Lock, Mail, ArrowRight, Wallet } from 'lucide-react-native';
import useAuth from '../src/hooks/useAuth';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

/**
 * LoginScreen — pure presentation (SRP).
 * All business logic is delegated to the useAuth hook.
 * Matches the web SignIn.jsx layout and aesthetic.
 */
export default function LoginScreen() {
  const router = useRouter();
  const { handleLogin, isLoading, error, isAuthenticated } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Redirect if already authenticated
  React.useEffect(() => {
    if (isAuthenticated) {
      router.replace('/(tabs)/dashboard');
    }
  }, [isAuthenticated]);

  const onSubmit = async () => {
    if (!email.trim() || !password.trim()) return;
    const result = await handleLogin(email.trim(), password);
    if (result?.success) {
      router.replace('/(tabs)/dashboard');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-bg"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-1 justify-center px-6 py-12">
          {/* Brand Header */}
          <View className="items-center mb-8">
            <View className="flex-row items-center gap-3 mb-2">
              <View className="w-11 h-11 rounded-xl bg-accent/20 items-center justify-center">
                <Wallet size={22} color="#7C5CFC" />
              </View>
              <Text className="text-3xl font-black tracking-tighter text-text">
                capistat
              </Text>
            </View>
            <Text className="text-[10px] uppercase tracking-widest text-text3 font-bold">
              Design your financial future with precision
            </Text>
          </View>

          {/* Sign In Card */}
          <View className="bg-bg2 border border-border rounded-2xl p-6">
            <View className="mb-6 items-center">
              <Text className="text-xl font-black text-text uppercase tracking-tight mb-1">
                Welcome Back
              </Text>
              <Text className="text-[10px] uppercase tracking-widest text-text3 font-bold">
                Access your financial architecture
              </Text>
            </View>

            {/* Error Display */}
            {error && (
              <View className="mb-4 p-3 bg-red/10 border border-red/20 rounded-xl flex-row items-center gap-3">
                <Lock size={16} color="#EF4444" />
                <Text className="text-[11px] text-red font-bold flex-1">
                  {error}
                </Text>
              </View>
            )}

            {/* Form */}
            <Input
              label="Email Address"
              placeholder="name@firm.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              icon={<Mail size={16} color="#6B6B80" />}
            />

            <Input
              label="Password"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              icon={<Lock size={16} color="#6B6B80" />}
            />

            <Button
              onPress={onSubmit}
              loading={isLoading}
              size="lg"
              className="mt-2"
              icon={!isLoading ? <ArrowRight size={16} color="#FFFFFF" /> : null}
            >
              {isLoading ? 'Signing In...' : 'Sign In'}
            </Button>

            {/* Footer */}
            <TouchableOpacity
              onPress={() => router.push('/signup')}
              className="mt-5 items-center"
            >
              <Text className="text-xs text-text3">
                Don't have an account?{' '}
                <Text className="text-accent font-bold">Sign up</Text>
              </Text>
            </TouchableOpacity>
          </View>

          {/* Secure badge */}
          <View className="mt-6 flex-row items-center justify-center gap-2 opacity-40">
            <Lock size={12} color="#6B6B80" />
            <Text className="text-[8px] uppercase tracking-widest font-black text-text3">
              Secure Vault Access
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
