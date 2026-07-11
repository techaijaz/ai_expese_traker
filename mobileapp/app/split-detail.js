import React, { useState, useEffect } from 'react';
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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Users, Receipt, Send, Landmark, Plus, Check } from 'lucide-react-native';
import useSplit from '../src/hooks/useSplit';
import AccountService from '../src/services/AccountService';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';
import useAuth from '../src/hooks/useAuth';

export default function SplitDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  const { getEventDetails, inviteMember, addSpend, updateStatus } = useSplit();

  // Screen states
  const [eventData, setEventData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState('expenses'); // expenses, settlements
  const [accounts, setAccounts] = useState([]);

  // Form states
  const [showAddSpend, setShowAddSpend] = useState(false);
  const [showInvite, setShowInvite] = useState(false);

  // Spend form inputs
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');

  // Invite inputs
  const [inviteEmail, setInviteEmail] = useState('');

  const loadDetails = async () => {
    setIsLoading(true);
    const res = await getEventDetails(id);
    if (res.success && res.data) {
      setEventData(res.data);
    } else {
      Alert.alert('Error', res.message || 'Failed to load details');
      router.back();
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadDetails();

    const loadAccounts = async () => {
      const res = await AccountService.getAll();
      if (res.success && res.data?.length > 0) {
        setAccounts(res.data);
        setAccountId(String(res.data[0].id));
      }
    };
    loadAccounts();
  }, [id]);

  const handleAddSpend = async () => {
    if (!description.trim() || !amount.trim() || isNaN(Number(amount)) || !accountId) {
      Alert.alert('Validation', 'Please input valid description, amount and account');
      return;
    }
    const res = await addSpend(id, {
      description: description.trim(),
      amount: Number(amount),
      accountId: Number(accountId),
      date: new Date().toISOString().split('T')[0],
    });
    if (res.success) {
      Alert.alert('Success', 'Expense recorded!');
      setDescription('');
      setAmount('');
      setShowAddSpend(false);
      await loadDetails();
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim()) {
      Alert.alert('Validation', 'Enter a valid email');
      return;
    }
    const res = await inviteMember(id, { email: inviteEmail.trim() });
    if (res.success) {
      Alert.alert('Success', 'Invitation sent successfully!');
      setInviteEmail('');
      setShowInvite(false);
      await loadDetails();
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleCompleteEvent = async () => {
    Alert.alert('Settle & Close Group', 'Are you sure you want to finalize this event and write balances to personal debt list?', [
      { text: 'Cancel' },
      {
        text: 'Close Event',
        style: 'destructive',
        onPress: async () => {
          const res = await updateStatus(id, 'completed');
          if (res.success) {
            Alert.alert('Success', 'Group has been successfully settled and closed!');
            router.back();
          } else {
            Alert.alert('Error', res.message);
          }
        },
      },
    ]);
  };

  const formatAmount = (val) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  };

  if (isLoading || !eventData) {
    return (
      <SafeAreaView className="flex-1 bg-bg items-center justify-center">
        <Text className="text-text3 text-xs">Loading split details...</Text>
      </SafeAreaView>
    );
  }

  const { event, members, transactions, settlementSummary } = eventData;
  const isAdmin = event.admin === user?.publicId;
  const isCompleted = event.status === 'completed';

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
          <Text className="text-sm font-black text-text uppercase tracking-wider">
            {event.name}
          </Text>
          <View className="w-8" />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
          {/* Summary Cards */}
          <View className="bg-surface border border-border rounded-2xl p-5 mb-5 items-center">
            <Text className="text-[9px] uppercase tracking-widest text-text3 font-bold mb-1">
              Total Group Expenditure
            </Text>
            <Text className="text-2xl font-black text-text mb-2">
              {formatAmount(settlementSummary?.totalSpent || 0)}
            </Text>
            <Text className="text-[10px] text-text3 font-bold uppercase">
              Your Share: {formatAmount(settlementSummary?.perMemberShare || 0)}
            </Text>
          </View>

          {/* Quick Actions (only if active) */}
          {!isCompleted && (
            <View className="flex-row gap-3 mb-5">
              <Button
                variant={showAddSpend ? 'primary' : 'outline'}
                size="sm"
                className="flex-1"
                onPress={() => {
                  setShowAddSpend(!showAddSpend);
                  setShowInvite(false);
                }}
                icon={<Plus size={14} color="#FFF" />}
              >
                Add Expense
              </Button>
              {isAdmin && (
                <Button
                  variant={showInvite ? 'primary' : 'outline'}
                  size="sm"
                  className="flex-1"
                  onPress={() => {
                    setShowInvite(!showInvite);
                    setShowAddSpend(false);
                  }}
                  icon={<Send size={14} color="#FFF" />}
                >
                  Invite
                </Button>
              )}
            </View>
          )}

          {/* Add Spend Form */}
          {showAddSpend && (
            <View className="bg-surface border border-border rounded-2xl p-4 mb-5">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Record Expenditure
              </Text>
              <Input
                label="Description"
                placeholder="Taxi, Dinner, Ticket booking..."
                value={description}
                onChangeText={setDescription}
              />
              <Input
                label="Amount Paid"
                placeholder="0"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />

              {/* Account selection */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Account Paid From
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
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

              <Button onPress={handleAddSpend} size="md">
                Record Spend
              </Button>
            </View>
          )}

          {/* Invite Form */}
          {showInvite && (
            <View className="bg-surface border border-border rounded-2xl p-4 mb-5">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Invite Registered Member
              </Text>
              <Input
                label="User Email Address"
                placeholder="friend@email.com"
                autoCapitalize="none"
                value={inviteEmail}
                onChangeText={setInviteEmail}
              />
              <Button onPress={handleInvite} size="md">
                Send Invitation
              </Button>
            </View>
          )}

          {/* Sub Tab Headers */}
          <View className="flex-row gap-2 mb-4 bg-bg3 p-1 rounded-xl">
            <TouchableOpacity
              onPress={() => setActiveSubTab('expenses')}
              className={`flex-1 py-2 items-center rounded-lg ${
                activeSubTab === 'expenses' ? 'bg-surface' : 'bg-transparent'
              }`}
            >
              <Text className={`text-[10px] font-black uppercase tracking-wider ${activeSubTab === 'expenses' ? 'text-accent' : 'text-text3'}`}>
                Group Expenses
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setActiveSubTab('settlements')}
              className={`flex-1 py-2 items-center rounded-lg ${
                activeSubTab === 'settlements' ? 'bg-surface' : 'bg-transparent'
              }`}
            >
              <Text className={`text-[10px] font-black uppercase tracking-wider ${activeSubTab === 'settlements' ? 'text-accent' : 'text-text3'}`}>
                Balances & P2P
              </Text>
            </TouchableOpacity>
          </View>

          {/* Sub Tab 1: EXPENSES */}
          {activeSubTab === 'expenses' && (
            <View>
              {transactions.length === 0 ? (
                <View className="bg-surface border border-border rounded-xl p-8 items-center">
                  <Text className="text-text3 text-xs">No group expenditures logged</Text>
                </View>
              ) : (
                transactions.map((tx) => (
                  <View
                    key={tx.id}
                    className="flex-row items-center bg-surface border border-border rounded-xl px-4 py-3 mb-2"
                  >
                    <View className="w-10 h-10 rounded-xl bg-bg3 items-center justify-center mr-3">
                      <Receipt size={18} color="#6B6B80" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-text mb-0.5">{tx.description || tx.title}</Text>
                      <Text className="text-[8px] text-text3 uppercase font-black">
                        Paid by {tx.paidByName || 'Member'}
                      </Text>
                    </View>
                    <Text className="text-sm font-black text-text">
                      {formatAmount(tx.amount)}
                    </Text>
                  </View>
                ))
              )}
            </View>
          )}

          {/* Sub Tab 2: SETTLEMENTS */}
          {activeSubTab === 'settlements' && (
            <View>
              {/* Member balances */}
              <Text className="text-[10px] font-black text-text3 uppercase tracking-widest mb-3 ml-1">
                Member Ledger Accounts
              </Text>
              <View className="bg-surface border border-border rounded-2xl p-4 mb-5">
                {settlementSummary?.memberBalances?.map((mb, i) => (
                  <View key={i} className="flex-row justify-between items-center mb-3.5 last:mb-0">
                    <Text className="text-xs font-bold text-text">{mb.name}</Text>
                    <View className="items-end">
                      <Text className={`text-xs font-black ${mb.balance >= 0 ? 'text-green' : 'text-red'}`}>
                        {mb.balance >= 0 ? '+' : ''}
                        {formatAmount(mb.balance)}
                      </Text>
                      <Text className="text-[8px] text-text3 mt-0.5">
                        Paid: {formatAmount(mb.paid)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* P2P Directions */}
              <Text className="text-[10px] font-black text-text3 uppercase tracking-widest mb-3 ml-1">
                Settlement Transfers
              </Text>
              {settlementSummary?.settlements?.length === 0 ? (
                <View className="bg-surface border border-border rounded-xl p-6 items-center mb-5">
                  <Text className="text-text3 text-xs">All accounts fully balanced</Text>
                </View>
              ) : (
                <View className="bg-surface border border-border rounded-2xl p-4 mb-5">
                  {settlementSummary?.settlements?.map((s, i) => (
                    <View key={i} className="flex-row items-center justify-between mb-3 last:mb-0">
                      <View className="flex-1 mr-2">
                        <Text className="text-xs text-text font-medium">
                          <Text className="font-black text-red">{s.fromName}</Text> owes{' '}
                          <Text className="font-black text-green">{s.toName}</Text>
                        </Text>
                      </View>
                      <Text className="text-xs font-black text-accent">
                        {formatAmount(Number(s.amount))}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Complete event for Admin */}
              {isAdmin && !isCompleted && (
                <Button
                  onPress={handleCompleteEvent}
                  variant="destructive"
                  icon={<Check size={16} color="#FFFFFF" />}
                >
                  Settle & Close Group
                </Button>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
