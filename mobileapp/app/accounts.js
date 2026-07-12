import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Plus, ArrowLeftRight } from 'lucide-react-native';
import useAccounts from '../src/hooks/useAccounts';
import AccountCard from '../src/components/accounts/AccountCard';
import AddAccountModal from '../src/components/accounts/AddAccountModal';
import FundTransferModal from '../src/components/accounts/FundTransferModal';
import Button from '../src/components/common/Button';
import { useTheme } from '../src/context/ThemeContext';
import { ACCOUNT_TYPE_CONFIG, ACCOUNT_TYPE_ORDER } from '../src/utils/accountTypes';

function SkeletonCard({ colors }) {
  return (
    <View
      className="rounded-2xl p-5 mb-3 border"
      style={{ backgroundColor: colors.bg2, borderColor: colors.border }}
    >
      <View className="h-5 w-16 rounded-lg mb-3" style={{ backgroundColor: colors.bg3 }} />
      <View className="h-4 w-32 rounded-lg mb-2" style={{ backgroundColor: colors.bg3 }} />
      <View className="h-3 w-24 rounded-lg mb-4" style={{ backgroundColor: colors.bg3 }} />
      <View className="h-8 w-28 rounded-lg" style={{ backgroundColor: colors.bg3 }} />
    </View>
  );
}

function DeleteDialog({ visible, account, onClose, onConfirm, colors }) {
  const [input, setInput] = useState('');

  const handleClose = () => {
    setInput('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <Pressable
        className="flex-1 justify-center px-6"
        style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
        onPress={handleClose}
      >
        <Pressable
          className="rounded-2xl p-6"
          style={{ backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.border }}
          onPress={(e) => e.stopPropagation()}
        >
          <Text className="text-lg font-black mb-2" style={{ color: colors.text }}>
            Delete Account
          </Text>
          <Text className="text-sm mb-4 leading-5" style={{ color: colors.text2 }}>
            This will remove "{account?.name}" from your account lists. Related transactions will{' '}
            <Text style={{ color: colors.accent, fontWeight: '700' }}>NOT</Text> be deleted.
          </Text>

          <View
            className="p-4 rounded-xl mb-4 border"
            style={{ backgroundColor: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.2)' }}
          >
            <Text className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: '#EF4444' }}>
              Confirm Deletion
            </Text>
            <Text className="text-xs mb-3" style={{ color: colors.text2 }}>
              Type <Text style={{ fontWeight: '700' }}>DELETE</Text> to confirm.
            </Text>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Type DELETE here..."
              placeholderTextColor={colors.text3}
              className="px-4 py-3 rounded-xl border text-sm"
              style={{
                backgroundColor: colors.bg3,
                borderColor: 'rgba(239,68,68,0.3)',
                color: colors.text,
              }}
              autoCapitalize="characters"
            />
          </View>

          <View className="flex-row gap-3">
            <Button variant="outline" className="flex-1" onPress={handleClose}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onPress={() => {
                if (input.toUpperCase() !== 'DELETE') return;
                onConfirm();
                setInput('');
              }}
              disabled={input.toUpperCase() !== 'DELETE'}
            >
              Confirm
            </Button>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function AccountsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const {
    accounts,
    netLiquidity,
    allocation,
    isLoading,
    error,
    refresh,
    addAccount,
    updateAccount,
    deleteAccount,
    transferFunds,
  } = useAccounts();

  const [showAddModal, setShowAddModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [deletingAccount, setDeletingAccount] = useState(null);

  const formatAmount = (val) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val || 0);

  const hasCashAccount = accounts.some((a) => a.type === 'CASH');

  const handleSaveAccount = async (payload, id) => {
    const res = id
      ? await updateAccount(id, payload)
      : await addAccount(payload);

    if (res.success) {
      Alert.alert('Success', id ? 'Account updated!' : 'Account created!');
      setShowAddModal(false);
      setEditingAccount(null);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleSetDefault = async (account) => {
    if (account.type === 'CREDIT_CARD' && account.creditCardType !== 'RUPAY') {
      Alert.alert('Error', 'Only Rupay credit cards can be set as default');
      return;
    }
    const res = await updateAccount(account.id, { isDefault: 1 });
    if (res.success) {
      Alert.alert('Success', `"${account.name}" is now your default account`);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleToggleActive = async (account) => {
    if (account.type === 'CASH' && Number(account.isActive) === 1) {
      Alert.alert('Error', 'Cash account cannot be set to inactive');
      return;
    }
    const newActive = Number(account.isActive) === 1 ? 0 : 1;
    const res = await updateAccount(account.id, { isActive: newActive });
    if (res.success) {
      Alert.alert('Success', `"${account.name}" is now ${newActive === 1 ? 'Active' : 'Inactive'}`);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleDelete = async () => {
    if (!deletingAccount) return;
    const res = await deleteAccount(deletingAccount.id);
    if (res.success) {
      Alert.alert('Success', `"${deletingAccount.name}" has been deleted.`);
      setDeletingAccount(null);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleTransfer = async (data) => {
    if (data.fromAccountId === data.toAccountId) {
      Alert.alert('Validation', 'Source and destination must be different');
      return;
    }
    const res = await transferFunds(data);
    if (res.success) {
      Alert.alert('Success', 'Transfer complete!');
      setShowTransferModal(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const allocationRows = [
    { label: 'Total Banking', value: allocation.banking, color: colors.accent },
    { label: 'Investments', value: allocation.investments, color: '#A78BFA' },
    { label: 'Liquid Cash', value: allocation.cash, color: colors.green },
    { label: 'Other', value: allocation.other, color: colors.amber },
  ];

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
        <TouchableOpacity onPress={() => router.back()} className="p-1">
          <ArrowLeft size={22} color={colors.text} />
        </TouchableOpacity>
        <Text className="text-lg font-black uppercase tracking-wider" style={{ color: colors.text }}>
          Accounts
        </Text>
        <TouchableOpacity
          onPress={() => setShowTransferModal(true)}
          className="p-1"
          disabled={accounts.length < 2}
        >
          <ArrowLeftRight size={20} color={accounts.length < 2 ? colors.text3 : colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
        {error && (
          <TouchableOpacity
            onPress={refresh}
            className="mb-4 p-4 rounded-xl border"
            style={{ backgroundColor: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.2)' }}
          >
            <Text className="text-sm font-semibold" style={{ color: '#EF4444' }}>
              {error}
            </Text>
            <Text className="text-xs mt-1" style={{ color: colors.text3 }}>
              Tap to retry
            </Text>
          </TouchableOpacity>
        )}

        {isLoading && accounts.length === 0 ? (
          <>
            <SkeletonCard colors={colors} />
            <SkeletonCard colors={colors} />
            <SkeletonCard colors={colors} />
          </>
        ) : accounts.length > 0 ? (
          <>
            <View
              className="rounded-2xl p-5 mb-6 border"
              style={{ backgroundColor: colors.bg2, borderColor: colors.border }}
            >
              <Text className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: colors.text3 }}>
                Net Liquidity
              </Text>
              <Text
                className="text-3xl font-black mb-1"
                style={{ color: netLiquidity >= 0 ? colors.accent : colors.red }}
              >
                {formatAmount(netLiquidity)}
              </Text>
              <Text className="text-xs font-semibold mb-4" style={{ color: colors.green }}>
                ↑ Active Portfolio
              </Text>

              <Text className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: colors.text3 }}>
                Allocation Breakdown
              </Text>
              {allocationRows.map(({ label, value, color }) => {
                const pct = ((value / allocation.total) * 100).toFixed(1);
                return (
                  <View key={label} className="flex-row items-center gap-3 mb-2">
                    <Text className="w-24 text-[10px] font-medium" style={{ color: colors.text2 }} numberOfLines={1}>
                      {label}
                    </Text>
                    <View className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: colors.bg3 }}>
                      <View className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
                    </View>
                    <Text className="w-10 text-right text-[10px] font-bold" style={{ color: colors.text }}>
                      {pct}%
                    </Text>
                  </View>
                );
              })}
            </View>

            {ACCOUNT_TYPE_ORDER.map((type) => {
              const config = ACCOUNT_TYPE_CONFIG[type];
              const typeAccounts = accounts.filter((acc) => acc.type === type);
              if (typeAccounts.length === 0 && type !== 'BANK' && type !== 'CASH') return null;

              return (
                <View key={type} className="mb-6">
                  <View
                    className="flex-row items-center justify-between mb-3 pb-2 border-b"
                    style={{ borderColor: colors.border }}
                  >
                    <Text className="text-sm font-bold uppercase tracking-wider" style={{ color: colors.text2 }}>
                      {config.emoji} {config.label}s
                    </Text>
                    <View className="px-2 py-0.5 rounded-full" style={{ backgroundColor: colors.bg3 }}>
                      <Text className="text-[9px] font-bold" style={{ color: colors.text3 }}>
                        {typeAccounts.length} Account{typeAccounts.length !== 1 ? 's' : ''}
                      </Text>
                    </View>
                  </View>

                  {typeAccounts.length === 0 ? (
                    <Text className="text-xs py-2" style={{ color: colors.text3 }}>
                      No {config.label.toLowerCase()} accounts yet
                    </Text>
                  ) : (
                    typeAccounts.map((account) => (
                      <AccountCard
                        key={account.id}
                        account={account}
                        formatAmount={formatAmount}
                        onSetDefault={() => handleSetDefault(account)}
                        onToggleActive={() => handleToggleActive(account)}
                        onEdit={() => setEditingAccount(account)}
                        onDelete={() => setDeletingAccount(account)}
                      />
                    ))
                  )}
                </View>
              );
            })}
          </>
        ) : (
          <View
            className="items-center justify-center py-16 px-6 rounded-2xl border-2 border-dashed"
            style={{ borderColor: colors.border }}
          >
            <Text className="text-5xl mb-4">🏦</Text>
            <Text className="text-base font-bold mb-2" style={{ color: colors.text2 }}>
              No accounts in your ecosystem
            </Text>
            <Text className="text-sm text-center mb-5 leading-5" style={{ color: colors.text3 }}>
              Initialize your first account to begin tracking your liquidity and cash flow.
            </Text>
            <Button onPress={() => setShowAddModal(true)}>+ Initialize First Account</Button>
          </View>
        )}
      </ScrollView>

      {accounts.length > 0 && (
        <TouchableOpacity
          onPress={() => setShowAddModal(true)}
          className="absolute bottom-8 right-6 w-14 h-14 rounded-full items-center justify-center shadow-lg"
          style={{ backgroundColor: colors.accent, borderWidth: 4, borderColor: colors.bg }}
          activeOpacity={0.85}
        >
          <Plus size={28} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>
      )}

      <AddAccountModal
        visible={showAddModal || !!editingAccount}
        onClose={() => {
          setShowAddModal(false);
          setEditingAccount(null);
        }}
        onSave={handleSaveAccount}
        editAccount={editingAccount}
        loading={isLoading}
        hasCashAccount={hasCashAccount}
      />

      <FundTransferModal
        visible={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        onTransfer={handleTransfer}
        accounts={accounts}
        loading={isLoading}
      />

      <DeleteDialog
        visible={!!deletingAccount}
        account={deletingAccount}
        onClose={() => setDeletingAccount(null)}
        onConfirm={handleDelete}
        colors={colors}
      />

      {isLoading && accounts.length > 0 && (
        <View
          className="absolute top-20 right-4 px-3 py-1.5 rounded-full flex-row items-center gap-2"
          style={{ backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.border }}
        >
          <ActivityIndicator size="small" color={colors.accent} />
          <Text className="text-[10px] font-bold" style={{ color: colors.text3 }}>
            Syncing...
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}
