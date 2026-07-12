import React, { useEffect } from 'react';
import { Redirect } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useAuthContext } from '../src/context/AuthContext';

export default function Index() {
  const { isAuthenticated, isLoading, user } = useAuthContext();

  if (isLoading) {
    return (
      <View className="flex-1 bg-bg items-center justify-center">
        <ActivityIndicator size="large" color="#7C5CFC" />
      </View>
    );
  }

  if (!isAuthenticated) return <Redirect href="/login" />;
  if (user && !user.onboardingDone) return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)/dashboard" />;
}
