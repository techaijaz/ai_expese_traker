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
import { Lock, Mail, User, ArrowRight, Wallet } from 'lucide-react-native';
import AuthService from '../src/services/AuthService';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

/**
 * SignUpScreen — pure presentation (SRP).
 * Matches web SignUp.jsx layout.
 */
export default function SignUpScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const onSubmit = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      setError('All fields are required.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const response = await AuthService.register(name.trim(), email.trim(), password);
      if (response.success) {
        setSuccess(true);
      } else {
        setError(response.data?.message || 'Registration failed.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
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
              Start your financial journey
            </Text>
          </View>

          {/* Sign Up Card */}
          <View className="bg-bg2 border border-border rounded-2xl p-6">
            <View className="mb-6 items-center">
              <Text className="text-xl font-black text-text uppercase tracking-tight mb-1">
                Create Account
              </Text>
              <Text className="text-[10px] uppercase tracking-widest text-text3 font-bold">
                Build your financial architecture
              </Text>
            </View>

            {success ? (
              <View className="items-center py-6">
                <Text className="text-green font-bold text-base mb-2">
                  Account Created!
                </Text>
                <Text className="text-text3 text-xs text-center mb-4">
                  Please check your email to verify your account.
                </Text>
                <Button onPress={() => router.replace('/login')} variant="primary">
                  Go to Sign In
                </Button>
              </View>
            ) : (
              <>
                {error && (
                  <View className="mb-4 p-3 bg-red/10 border border-red/20 rounded-xl flex-row items-center gap-3">
                    <Lock size={16} color="#EF4444" />
                    <Text className="text-[11px] text-red font-bold flex-1">
                      {error}
                    </Text>
                  </View>
                )}

                <Input
                  label="Full Name"
                  placeholder="John Doe"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  icon={<User size={16} color="#6B6B80" />}
                />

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
                  {isLoading ? 'Creating Account...' : 'Sign Up'}
                </Button>
              </>
            )}

            <TouchableOpacity
              onPress={() => router.push('/login')}
              className="mt-5 items-center"
            >
              <Text className="text-xs text-text3">
                Already have an account?{' '}
                <Text className="text-accent font-bold">Sign in</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
