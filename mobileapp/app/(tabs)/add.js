import React from 'react';
import { View, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import TransactionModal from '../../src/components/transactions/TransactionModal';
import { useTheme } from '../../src/context/ThemeContext';

export default function AddExpenseScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/transactions');
    }
  };

  return (
    <View className="flex-1" style={{ backgroundColor: colors.bg }}>
      <TransactionModal
        visible
        onClose={goBack}
        onSuccess={() => {
          Alert.alert('Success', 'Transaction saved!');
          goBack();
        }}
      />
    </View>
  );
}
