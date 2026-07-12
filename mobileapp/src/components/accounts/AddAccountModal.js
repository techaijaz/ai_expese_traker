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
import { X } from 'lucide-react-native';
import Button from '../common/Button';
import Input from '../common/Input';
import { useTheme } from '../../context/ThemeContext';
import { ACCOUNT_TYPE_CONFIG } from '../../utils/accountTypes';

const TYPE_OPTIONS = ['BANK', 'CASH', 'CREDIT_CARD', 'INVESTMENT', 'WALLET'];
const REQUIRES_ACC_NUM = ['BANK', 'CREDIT_CARD'];

export default function AddAccountModal({
  visible,
  onClose,
  onSave,
  editAccount = null,
  loading = false,
  hasCashAccount = false,
}) {
  const { colors } = useTheme();
  const isEdit = !!editAccount;

  const [type, setType] = useState('BANK');
  const [name, setName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [balance, setBalance] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [statementDay, setStatementDay] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [investedAmount, setInvestedAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [creditCardType, setCreditCardType] = useState('VISA');

  useEffect(() => {
    if (!visible) return;
    if (editAccount) {
      setType(editAccount.type || 'BANK');
      setName(editAccount.name || '');
      setAccountNumber(editAccount.accountNumber || '');
      setBalance(String(Math.abs(Number(editAccount.balance || 0))));
      setCreditLimit(String(editAccount.creditLimit || ''));
      setStatementDay(editAccount.statementDay ? String(editAccount.statementDay) : '');
      setDueDay(editAccount.dueDay ? String(editAccount.dueDay) : '');
      setInvestedAmount(String(editAccount.investedAmount || 0));
      setCurrentAmount(String(editAccount.balance || 0));
      setCreditCardType(editAccount.creditCardType || 'VISA');
    } else {
      setType('BANK');
      setName('');
      setAccountNumber('');
      setBalance('');
      setCreditLimit('');
      setStatementDay('');
      setDueDay('');
      setInvestedAmount('');
      setCurrentAmount('');
      setCreditCardType('VISA');
    }
  }, [visible, editAccount]);

  const handleSave = () => {
    if (!name.trim()) return;

    const payload = {
      type,
      name: name.trim(),
      isActive: 1,
      isDefault: 0,
    };

    if (REQUIRES_ACC_NUM.includes(type) && accountNumber.trim()) {
      payload.accountNumber = accountNumber.trim();
    }

    if (type === 'INVESTMENT') {
      payload.investedAmount = Number(investedAmount || 0);
      payload.currentAmount = Number(currentAmount || investedAmount || 0);
      payload.balance = payload.currentAmount;
    } else if (type === 'CREDIT_CARD') {
      payload.balance = Number(balance || 0);
      payload.creditLimit = Number(creditLimit || 0);
      if (statementDay) payload.statementDay = Number(statementDay);
      if (dueDay) payload.dueDay = Number(dueDay);
      payload.creditCardType = creditCardType;
    } else {
      payload.balance = Number(balance || 0);
    }

    onSave(payload, editAccount?.id);
  };

  const cfg = ACCOUNT_TYPE_CONFIG[type] || ACCOUNT_TYPE_CONFIG.BANK;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <View
            className="rounded-t-[32px] px-6 pt-3 pb-8 max-h-[92%]"
            style={{ backgroundColor: colors.bg2, borderTopWidth: 1, borderColor: colors.border }}
          >
            <View className="w-12 h-1.5 rounded-full self-center mb-5" style={{ backgroundColor: colors.bg3 }} />

            <View className="flex-row items-center justify-between mb-5">
              <View className="flex-row items-center gap-3 flex-1">
                <View
                  className="w-11 h-11 rounded-2xl items-center justify-center border"
                  style={{ backgroundColor: cfg.badgeBg, borderColor: cfg.badgeBorder }}
                >
                  <Text className="text-xl">{cfg.emoji}</Text>
                </View>
                <View>
                  <Text className="text-lg font-black" style={{ color: colors.text }}>
                    {isEdit ? 'Edit Account' : 'New Account'}
                  </Text>
                  <Text className="text-[10px] font-bold uppercase tracking-widest" style={{ color: colors.text3 }}>
                    {isEdit ? 'Update details' : 'Initialize account'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={onClose} className="p-2 rounded-xl" style={{ backgroundColor: colors.bg3 }}>
                <X size={18} color={colors.text2} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {!isEdit && (
                <>
                  <Text className="text-[10px] font-bold uppercase tracking-widest mb-2 ml-1" style={{ color: colors.text3 }}>
                    Account Type
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
                    <View className="flex-row gap-2">
                      {TYPE_OPTIONS.map((t) => {
                        const disabled = t === 'CASH' && hasCashAccount;
                        const tCfg = ACCOUNT_TYPE_CONFIG[t];
                        return (
                          <TouchableOpacity
                            key={t}
                            onPress={() => !disabled && setType(t)}
                            disabled={disabled}
                            className="px-3 py-2 rounded-xl border"
                            style={{
                              backgroundColor: type === t ? `${colors.accent}20` : colors.bg3,
                              borderColor: type === t ? colors.accent : colors.border,
                              opacity: disabled ? 0.4 : 1,
                            }}
                          >
                            <Text className="text-xs font-bold" style={{ color: type === t ? colors.accent : colors.text2 }}>
                              {tCfg?.emoji} {tCfg?.label || t}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>
                </>
              )}

              <Input label="Account Name" placeholder="e.g. HDFC Savings" value={name} onChangeText={setName} />

              {REQUIRES_ACC_NUM.includes(type) && (
                <Input
                  label="Account Number (Last 4)"
                  placeholder="1234"
                  value={accountNumber}
                  onChangeText={setAccountNumber}
                  keyboardType="number-pad"
                  maxLength={4}
                />
              )}

              {type === 'INVESTMENT' ? (
                <>
                  <Input
                    label="Invested Amount"
                    placeholder="0"
                    value={investedAmount}
                    onChangeText={setInvestedAmount}
                    keyboardType="numeric"
                  />
                  <Input
                    label="Current Amount"
                    placeholder="0"
                    value={currentAmount}
                    onChangeText={setCurrentAmount}
                    keyboardType="numeric"
                  />
                </>
              ) : (
                <Input
                  label={type === 'CREDIT_CARD' ? 'Initial Debt' : 'Opening Balance'}
                  placeholder="0"
                  value={balance}
                  onChangeText={setBalance}
                  keyboardType="numeric"
                />
              )}

              {type === 'CREDIT_CARD' && (
                <>
                  <Input
                    label="Credit Limit"
                    placeholder="0"
                    value={creditLimit}
                    onChangeText={setCreditLimit}
                    keyboardType="numeric"
                  />
                  <View className="flex-row gap-3">
                    <View className="flex-1">
                      <Input
                        label="Statement Day"
                        placeholder="1-31"
                        value={statementDay}
                        onChangeText={setStatementDay}
                        keyboardType="number-pad"
                      />
                    </View>
                    <View className="flex-1">
                      <Input
                        label="Due Day"
                        placeholder="1-31"
                        value={dueDay}
                        onChangeText={setDueDay}
                        keyboardType="number-pad"
                      />
                    </View>
                  </View>
                  <Text className="text-[10px] font-bold uppercase tracking-widest mb-2 ml-1" style={{ color: colors.text3 }}>
                    Card Network
                  </Text>
                  <View className="flex-row gap-2 mb-4">
                    {['VISA', 'RUPAY', 'MASTERCARD'].map((c) => (
                      <TouchableOpacity
                        key={c}
                        onPress={() => setCreditCardType(c)}
                        className="px-3 py-2 rounded-xl border"
                        style={{
                          backgroundColor: creditCardType === c ? `${colors.accent}20` : colors.bg3,
                          borderColor: creditCardType === c ? colors.accent : colors.border,
                        }}
                      >
                        <Text className="text-xs font-bold" style={{ color: creditCardType === c ? colors.accent : colors.text2 }}>
                          {c}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <Button onPress={handleSave} loading={loading} size="md" className="mt-2">
                {isEdit ? 'Save Changes' : 'Create Account'}
              </Button>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
