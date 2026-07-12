import React, { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AuthService from '../src/services/AuthService';
import Input from '../src/components/common/Input';
import Button from '../src/components/common/Button';

export default function EmailVerificationScreen() {
  const { token } = useLocalSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (token) verify(token);
  }, [token]);

  const verify = async (t) => {
    setLoading(true);
    try {
      const res = await AuthService.verifyEmail(t);
      setMessage(res.message || (res.success ? 'Email verified!' : 'Verification failed.'));
    } catch (err) {
      setMessage(err.response?.data?.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setLoading(true);
    try {
      const res = await AuthService.resendVerification(email.trim());
      setMessage(res.message || 'Verification email sent.');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to resend.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1 px-6 py-8">
        <Text className="text-3xl font-black text-text mb-2">Verify Email</Text>
        {message ? <Text className="text-text3 mb-6">{message}</Text> : null}
        {!token && (
          <>
            <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            <Button onPress={resend} loading={loading} className="mt-4">Resend Verification</Button>
          </>
        )}
        <Button variant="outline" onPress={() => router.replace('/login')} className="mt-4">Back to Sign In</Button>
      </ScrollView>
    </SafeAreaView>
  );
}
