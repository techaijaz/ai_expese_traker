import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AuthService from '../../src/services/AuthService';
import Input from '../../src/components/common/Input';
import Button from '../../src/components/common/Button';

export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const onSubmit = async () => {
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await AuthService.resetPassword(token, password);
      if (res.success) setDone(true);
      else setError(res.message || 'Reset failed.');
    } catch (err) {
      setError(err.response?.data?.message || 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1 px-6 py-8">
        <Text className="text-3xl font-black text-text mb-2">Reset Password</Text>
        {done ? (
          <View className="mt-8">
            <Text className="text-text3 mb-4">Password updated successfully.</Text>
            <Button onPress={() => router.replace('/login')}>Go to Sign In</Button>
          </View>
        ) : (
          <>
            {error ? <Text className="text-red mb-3">{error}</Text> : null}
            <Input label="New Password" value={password} onChangeText={setPassword} secureTextEntry />
            <Input label="Confirm Password" value={confirm} onChangeText={setConfirm} secureTextEntry />
            <Button onPress={onSubmit} loading={loading} className="mt-4">Update Password</Button>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
