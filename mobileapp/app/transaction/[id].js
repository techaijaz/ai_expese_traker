import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Alert, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import ExpenseService from '../../src/services/ExpenseService';
import TransactionModal from '../../src/components/transactions/TransactionModal';
import Button from '../../src/components/common/Button';
import LoadingScreen from '../../src/components/common/LoadingScreen';

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [transaction, setTransaction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await ExpenseService.getAll({ id });
        const tx = res.data?.transactions?.[0] || res.data?.transaction || null;
        setTransaction(tx);
      } finally {
        setLoading(false);
      }
    };
    if (id) load();
  }, [id]);

  const onDelete = () => {
    Alert.alert('Delete Transaction', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await ExpenseService.delete(id);
          router.back();
        },
      },
    ]);
  };

  if (loading) return <LoadingScreen />;
  if (!transaction) {
    return (
      <SafeAreaView className="flex-1 bg-bg items-center justify-center">
        <Text className="text-text3">Transaction not found</Text>
      </SafeAreaView>
    );
  }

  const fmt = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v || 0);

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1 px-4 py-6">
        <TouchableOpacity onPress={() => router.back()} className="mb-4">
          <Text className="text-accent font-bold">← Back</Text>
        </TouchableOpacity>
        <Text className="text-3xl font-black text-text capitalize mb-2">{transaction.type}</Text>
        <Text className="text-4xl font-black text-text mb-4">{fmt(transaction.amount)}</Text>
        <Text className="text-text3 mb-1">{transaction.description || 'No description'}</Text>
        <Text className="text-text3 mb-6">{transaction.date?.split('T')[0]}</Text>
        <Button onPress={() => setEditOpen(true)} className="mb-3">Edit</Button>
        <Button variant="destructive" onPress={onDelete}>Delete</Button>
      </ScrollView>
      <TransactionModal
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        editTransaction={transaction}
        onSuccess={() => router.back()}
      />
    </SafeAreaView>
  );
}
