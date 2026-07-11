import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, PlusCircle, ArrowLeftRight, Landmark, CreditCard, Wallet, Coins } from 'lucide-react-native';
import useAccounts from '../src/hooks/useAccounts';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

export default function AccountsScreen() {
  const router = useRouter();
  const {
    accounts,
    totalBalance,
    isLoading,
    addAccount,
    deleteAccount,
    transferFunds,
  } = useAccounts();

  // Forms Toggle State
  const [showAddForm, setShowAddForm] = useState(false);
  const [showTransferForm, setShowTransferForm] = useState(false);

  // Add Account form inputs
  const [name, setName] = useState('');
  const [type, setType] = useState('bank'); // bank, cash, credit-card, investment
  const [balance, setBalance] = useState('');

  // Transfer form inputs
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');

  const formatAmount = (val) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  };

  const getAccountIcon = (accType) => {
    switch (accType) {
      case 'credit-card':
        return <CreditCard size={18} color="#EF4444" />;
      case 'cash':
        return <Coins size={18} color="#22C55E" />;
      case 'investment':
        return <Wallet size={18} color="#F59E0B" />;
      default:
        return <Landmark size={18} color="#7C5CFC" />;
    }
  };

  const handleAddAccount = async () => {
    if (!name.trim() || !balance.trim()) {
      Alert.alert('Validation', 'Please fill all fields');
      return;
    }
    const res = await addAccount({
      name: name.trim(),
      type,
      balance: Number(balance),
    });
    if (res.success) {
      Alert.alert('Success', 'Account created!');
      setName('');
      setBalance('');
      setShowAddForm(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleTransfer = async () => {
    if (!fromAccountId || !toAccountId || !transferAmount.trim()) {
      Alert.alert('Validation', 'Please fill all fields');
      return;
    }
    if (fromAccountId === toAccountId) {
      Alert.alert('Validation', 'Source and destination accounts must be different');
      return;
    }
    const res = await transferFunds({
      fromAccountId: Number(fromAccountId),
      toAccountId: Number(toAccountId),
      amount: Number(transferAmount),
    });
    if (res.success) {
      Alert.alert('Success', 'Transfer complete!');
      setTransferAmount('');
      setFromAccountId('');
      setToAccountId('');
      setShowTransferForm(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleDelete = (id, accName) => {
    Alert.alert('Delete Account', `Are you sure you want to delete ${accName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteAccount(id);
          if (!res.success) Alert.alert('Error', res.message);
        },
      },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        {/* Header */}
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
          <TouchableOpacity onPress={() => router.back()} className="p-1">
            <ArrowLeft size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text className="text-lg font-black text-text uppercase tracking-wider">
            Accounts
          </Text>
          <View className="w-8" />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
          {/* Net Balance */}
          <View className="bg-surface border border-border rounded-2xl p-5 mb-5 items-center">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-1">
              Net Capital Balance
            </Text>
            <Text className="text-3xl font-black text-text">
              {formatAmount(totalBalance)}
            </Text>
          </View>

          {/* Quick Actions */}
          <View className="flex-row gap-3 mb-5">
            <Button
              variant={showAddForm ? 'primary' : 'outline'}
              size="sm"
              className="flex-1"
              onPress={() => {
                setShowAddForm(!showAddForm);
                setShowTransferForm(false);
              }}
              icon={<PlusCircle size={14} color="#FFF" />}
            >
              Add Account
            </Button>
            <Button
              variant={showTransferForm ? 'primary' : 'outline'}
              size="sm"
              className="flex-1"
              onPress={() => {
                setShowTransferForm(!showTransferForm);
                setShowAddForm(false);
              }}
              icon={<ArrowLeftRight size={14} color="#FFF" />}
            >
              Transfer
            </Button>
          </View>

          {/* Form: Add Account */}
          {showAddForm && (
            <View className="bg-surface border border-border rounded-2xl p-4 mb-5 animate-in fade-in duration-200">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                New Account Details
              </Text>
              <Input
                label="Account Name"
                placeholder="HDFC Bank, Petty Cash etc."
                value={name}
                onChangeText={setName}
              />
              <Input
                label="Initial Balance"
                placeholder="0"
                keyboardType="numeric"
                value={balance}
                onChangeText={setBalance}
              />

              {/* Type Picker Buttons */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Account Type
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
                <View className="flex-row gap-2">
                  {['bank', 'cash', 'credit-card', 'investment'].map((t) => (
                    <Button
                      key={t}
                      variant={type === t ? 'primary' : 'outline'}
                      size="sm"
                      onPress={() => setType(t)}
                    >
                      {t.replace('-', ' ')}
                    </Button>
                  ))}
                </View>
              </ScrollView>

              <Button onPress={handleAddAccount} loading={isLoading} size="md">
                Create Account
              </Button>
            </View>
          )}

          {/* Form: Transfer Funds */}
          {showTransferForm && (
            <View className="bg-surface border border-border rounded-2xl p-4 mb-5 animate-in fade-in duration-200">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Fund Transfer Details
              </Text>

              {/* From Account Picker */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Source Account
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                <View className="flex-row gap-2">
                  {accounts.map((acc) => (
                    <Button
                      key={`from-${acc.id}`}
                      variant={String(acc.id) === fromAccountId ? 'primary' : 'outline'}
                      size="sm"
                      onPress={() => setFromAccountId(String(acc.id))}
                    >
                      {acc.name}
                    </Button>
                  ))}
                </View>
              </ScrollView>

              {/* To Account Picker */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Destination Account
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
                <View className="flex-row gap-2">
                  {accounts.map((acc) => (
                    <Button
                      key={`to-${acc.id}`}
                      variant={String(acc.id) === toAccountId ? 'primary' : 'outline'}
                      size="sm"
                      onPress={() => setToAccountId(String(acc.id))}
                    >
                      {acc.name}
                    </Button>
                  ))}
                </View>
              </ScrollView>

              <Input
                label="Transfer Amount"
                placeholder="0"
                keyboardType="numeric"
                value={transferAmount}
                onChangeText={setTransferAmount}
              />

              <Button onPress={handleTransfer} loading={isLoading} size="md">
                Execute Transfer
              </Button>
            </View>
          )}

          {/* Account Lists */}
          <Text className="text-xs font-black text-text3 uppercase tracking-widest mb-3 ml-1">
            Account Ledger
          </Text>
          {accounts.length === 0 ? (
            <View className="bg-surface border border-border rounded-xl p-8 items-center">
              <Text className="text-text3 text-xs">No accounts found</Text>
            </View>
          ) : (
            accounts.map((acc) => (
              <TouchableOpacity
                key={acc.id}
                onLongPress={() => handleDelete(acc.id, acc.name)}
                activeOpacity={0.8}
                className="flex-row items-center bg-surface border border-border rounded-xl px-4 py-3 mb-2"
              >
                <View className="w-10 h-10 rounded-xl bg-bg3 items-center justify-center mr-3">
                  {getAccountIcon(acc.type)}
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-text">{acc.name}</Text>
                  <Text className="text-[9px] text-text3 uppercase mt-0.5">
                    {acc.type.replace('-', ' ')}
                  </Text>
                </View>
                <Text className="text-sm font-black text-text">
                  {formatAmount(acc.balance)}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
