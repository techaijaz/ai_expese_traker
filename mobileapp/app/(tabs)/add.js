import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { PlusCircle, ArrowUpRight, ArrowDownLeft } from 'lucide-react-native';
import useExpenses from '../../src/hooks/useExpenses';
import AccountService from '../../src/services/AccountService';
import CategoryService from '../../src/services/CategoryService';
import Button from '../../src/components/common/Button';
import Input from '../../src/components/common/Input';

/**
 * AddExpenseScreen — pure presentation (SRP).
 * Matches the web TransactionPopup.jsx layout for adding transactions.
 * All data mutation via useExpenses hook.
 */
export default function AddExpenseScreen() {
  const router = useRouter();
  const { addTransaction } = useExpenses();

  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const [accRes, catRes] = await Promise.all([
          AccountService.getAll(),
          CategoryService.getAll(),
        ]);
        if (accRes.success) setAccounts(accRes.data || []);
        if (catRes.success) setCategories(catRes.data || []);

        // Auto-select first
        if (accRes.data?.length) setAccountId(String(accRes.data[0].id));
        if (catRes.data?.length) setCategoryId(String(catRes.data[0].id));
      } catch {
        // silent — user can still submit with IDs
      }
    };
    loadMetadata();
  }, []);

  const onSubmit = async () => {
    if (!amount.trim() || isNaN(Number(amount))) {
      Alert.alert('Validation', 'Please enter a valid amount.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await addTransaction({
        type,
        amount: Number(amount),
        description: description.trim(),
        accountId: Number(accountId) || undefined,
        categoryId: Number(categoryId) || undefined,
        date: new Date().toISOString(),
      });

      if (response.success) {
        Alert.alert('Success', 'Transaction added!', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } else {
        Alert.alert('Error', response.message || 'Failed to add transaction.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View className="flex-row items-center gap-3 mb-6">
            <View className="w-12 h-12 rounded-2xl bg-accent/20 items-center justify-center">
              <PlusCircle size={22} color="#7C5CFC" />
            </View>
            <View>
              <Text className="text-2xl font-black text-text tracking-tight">
                Add Transaction
              </Text>
              <Text className="text-[10px] uppercase tracking-widest text-text3 font-bold mt-0.5">
                Record a new movement
              </Text>
            </View>
          </View>

          {/* Type Selector */}
          <View className="flex-row gap-3 mb-6">
            <Button
              variant={type === 'expense' ? 'destructive' : 'outline'}
              size="md"
              className="flex-1"
              onPress={() => setType('expense')}
              icon={<ArrowUpRight size={14} color={type === 'expense' ? '#FFF' : '#EF4444'} />}
            >
              Expense
            </Button>
            <Button
              variant={type === 'income' ? 'primary' : 'outline'}
              size="md"
              className="flex-1"
              onPress={() => setType('income')}
              icon={<ArrowDownLeft size={14} color={type === 'income' ? '#FFF' : '#22C55E'} />}
            >
              Income
            </Button>
          </View>

          {/* Form */}
          <Input
            label="Amount"
            placeholder="0"
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
          />

          <Input
            label="Description"
            placeholder="What was this for?"
            value={description}
            onChangeText={setDescription}
          />

          {/* Account Selector (text-based for now) */}
          {accounts.length > 0 && (
            <View className="mb-4">
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Account
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {accounts.map((acc) => (
                    <Button
                      key={acc.id}
                      variant={String(acc.id) === accountId ? 'primary' : 'outline'}
                      size="sm"
                      onPress={() => setAccountId(String(acc.id))}
                    >
                      {acc.name}
                    </Button>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}

          {/* Category Selector */}
          {categories.length > 0 && (
            <View className="mb-6">
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Category
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {categories.map((cat) => (
                    <Button
                      key={cat.id}
                      variant={String(cat.id) === categoryId ? 'primary' : 'outline'}
                      size="sm"
                      onPress={() => setCategoryId(String(cat.id))}
                    >
                      {cat.name}
                    </Button>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}

          {/* Submit */}
          <Button
            onPress={onSubmit}
            loading={isLoading}
            size="lg"
            className="mt-2"
          >
            {isLoading ? 'Adding...' : 'Add Transaction'}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
