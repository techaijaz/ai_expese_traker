import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { X, ArrowLeftRight } from 'lucide-react-native';
import Button from '../common/Button';
import Input from '../common/Input';
import { useTheme } from '../../context/ThemeContext';
import { getTypeConfig } from '../../utils/accountTypes';

export default function FundTransferModal({
  visible,
  onClose,
  onTransfer,
  accounts = [],
  loading = false,
}) {
  const { colors } = useTheme();
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (!visible) {
      setFromAccountId('');
      setToAccountId('');
      setAmount('');
    }
  }, [visible]);

  const handleTransfer = () => {
    if (!fromAccountId || !toAccountId || !amount.trim()) return;
    onTransfer({
      fromAccountId,
      toAccountId,
      amount: Number(amount),
    });
  };

  const AccountPicker = ({ label, value, onChange, excludeId }) => (
    <View className="mb-4">
      <Text className="text-[10px] font-bold uppercase tracking-widest mb-2 ml-1" style={{ color: colors.text3 }}>
        {label}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2">
          {accounts
            .filter((a) => a.id !== excludeId)
            .map((acc) => {
              const cfg = getTypeConfig(acc.type);
              const selected = value === acc.id;
              return (
                <TouchableOpacity
                  key={acc.id}
                  onPress={() => onChange(acc.id)}
                  className="px-3 py-2.5 rounded-xl border min-w-[100px]"
                  style={{
                    backgroundColor: selected ? `${colors.accent}20` : colors.bg3,
                    borderColor: selected ? colors.accent : colors.border,
                  }}
                >
                  <Text className="text-[10px] mb-0.5">{cfg.emoji}</Text>
                  <Text
                    className="text-xs font-bold"
                    style={{ color: selected ? colors.accent : colors.text }}
                    numberOfLines={1}
                  >
                    {acc.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
        </View>
      </ScrollView>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <View
            className="rounded-t-[32px] px-6 pt-3 pb-8"
            style={{ backgroundColor: colors.bg2, borderTopWidth: 1, borderColor: colors.border }}
          >
            <View className="w-12 h-1.5 rounded-full self-center mb-5" style={{ backgroundColor: colors.bg3 }} />

            <View className="flex-row items-center justify-between mb-5">
              <View className="flex-row items-center gap-3">
                <View
                  className="w-11 h-11 rounded-2xl items-center justify-center"
                  style={{ backgroundColor: `${colors.accent}18` }}
                >
                  <ArrowLeftRight size={20} color={colors.accent} />
                </View>
                <View>
                  <Text className="text-lg font-black" style={{ color: colors.text }}>
                    Fund Transfer
                  </Text>
                  <Text className="text-[10px] font-bold uppercase tracking-widest" style={{ color: colors.text3 }}>
                    Move between accounts
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={onClose} className="p-2 rounded-xl" style={{ backgroundColor: colors.bg3 }}>
                <X size={18} color={colors.text2} />
              </TouchableOpacity>
            </View>

            <AccountPicker
              label="Source Account"
              value={fromAccountId}
              onChange={setFromAccountId}
              excludeId={toAccountId}
            />
            <AccountPicker
              label="Destination Account"
              value={toAccountId}
              onChange={setToAccountId}
              excludeId={fromAccountId}
            />

            <Input
              label="Transfer Amount"
              placeholder="0"
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
            />

            <Button
              onPress={handleTransfer}
              loading={loading}
              size="md"
              className="mt-2"
              disabled={!fromAccountId || !toAccountId || fromAccountId === toAccountId}
            >
              Execute Transfer
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
