import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Mail } from 'lucide-react-native';
import AuthService from '../src/services/AuthService';
import Input from '../src/components/common/Input';
import Button from '../src/components/common/Button';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await AuthService.forgotPassword(email.trim());
      if (res.success) setSent(true);
      else setError(res.message || 'Failed to send reset link.');
    } catch (err) {
      setError(err.response?.data?.message || 'An error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1 px-6 py-8">
        <TouchableOpacity onPress={() => router.back()} className="mb-6 flex-row items-center gap-2">
          <ArrowLeft size={18} color="#6B6B80" />
          <Text className="text-text3 font-bold">Back</Text>
        </TouchableOpacity>
        <Text className="text-3xl font-black text-text mb-2">Recover Access</Text>
        <Text className="text-text3 mb-8">We'll send reset instructions to your email.</Text>

        {sent ? (
          <View className="bg-green/10 border border-green/20 rounded-2xl p-6 items-center">
            <Mail size={32} color="#22C55E" />
            <Text className="text-lg font-black text-text mt-4 mb-2">Check your email</Text>
            <Text className="text-text3 text-center text-sm">Password reset link sent if the email exists.</Text>
          </View>
        ) : (
          <>
            {error ? <Text className="text-red mb-3">{error}</Text> : null}
            <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            <Button onPress={onSubmit} loading={loading} className="mt-4">Send Reset Link</Button>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
