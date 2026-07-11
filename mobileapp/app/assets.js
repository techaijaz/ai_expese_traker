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
import { ArrowLeft, PlusCircle, TrendingUp, ShieldCheck, ShieldAlert, Coins, Trash2 } from 'lucide-react-native';
import useAssets from '../src/hooks/useAssets';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

export default function AssetsScreen() {
  const router = useRouter();
  const { assets, netWorthData, isLoading, addAsset, deleteAsset } = useAssets();

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('gold'); // gold, real_estate, equity, crypto, cash, other
  const [value, setValue] = useState('');

  const handleAddAsset = async () => {
    if (!name.trim() || !value.trim() || isNaN(Number(value))) {
      Alert.alert('Validation', 'Please fill all inputs correctly');
      return;
    }

    const res = await addAsset({
      name: name.trim(),
      type: category,
      currentValue: Number(value),
      purchaseValue: Number(value), // Default matching current
    });

    if (res.success) {
      Alert.alert('Success', 'Asset registered successfully!');
      setName('');
      setValue('');
      setShowAddForm(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleDelete = (id, assetName) => {
    Alert.alert('Remove Asset', `Delete ${assetName} from portfolio?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteAsset(id);
          if (!res.success) Alert.alert('Error', res.message);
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
    }).format(val || 0);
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
            Asset Tracker
          </Text>
          <View className="w-8" />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
          {/* Net Worth Summary */}
          {netWorthData && (
            <View className="bg-surface border border-border rounded-2xl p-5 mb-5">
              <View className="items-center mb-4">
                <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-1">
                  Consolidated Net Worth
                </Text>
                <Text className="text-3xl font-black text-text">
                  {formatAmount(netWorthData.netWorth)}
                </Text>
              </View>

              {/* Assets vs Liabilities bar */}
              <View className="flex-row gap-3 border-t border-border pt-4">
                <View className="flex-1 items-center">
                  <Text className="text-[8px] uppercase tracking-widest text-green font-black mb-0.5">
                    Assets
                  </Text>
                  <Text className="text-sm font-bold text-green">
                    {formatAmount(netWorthData.totalAssets)}
                  </Text>
                </View>
                <View className="flex-1 items-center border-l border-border">
                  <Text className="text-[8px] uppercase tracking-widest text-red font-black mb-0.5">
                    Liabilities
                  </Text>
                  <Text className="text-sm font-bold text-red">
                    {formatAmount(netWorthData.totalLiabilities)}
                  </Text>
                </View>
              </View>

              {/* Breakdown */}
              {netWorthData.breakdown && (
                <View className="mt-4 pt-3.5 border-t border-border/40">
                  <Text className="text-[8px] uppercase tracking-widest text-text3 font-black mb-2">
                    Liabilities Breakdown
                  </Text>
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-[10px] text-text3">Bank Loans:</Text>
                    <Text className="text-[10px] text-text font-bold">
                      {formatAmount(netWorthData.breakdown.formalLoans)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-[10px] text-text3">Credit Cards:</Text>
                    <Text className="text-[10px] text-text font-bold">
                      {formatAmount(netWorthData.breakdown.creditCardDebt)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-[10px] text-text3">Informal Owed:</Text>
                    <Text className="text-[10px] text-text font-bold">
                      {formatAmount(netWorthData.breakdown.informalDebt)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Quick Actions */}
          <Button
            variant={showAddForm ? 'primary' : 'outline'}
            size="sm"
            className="mb-5"
            onPress={() => setShowAddForm(!showAddForm)}
            icon={<PlusCircle size={14} color="#FFF" />}
          >
            Add Asset
          </Button>

          {/* Form: Add Asset */}
          {showAddForm && (
            <View className="bg-surface border border-border rounded-2xl p-4 mb-5">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Record Asset Item
              </Text>
              <Input
                label="Asset Description"
                placeholder="Gold Bar, House, Mutual Funds..."
                value={name}
                onChangeText={setName}
              />
              <Input
                label="Current Evaluation Value"
                placeholder="0"
                keyboardType="numeric"
                value={value}
                onChangeText={setValue}
              />

              {/* Category picker */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Asset Classification
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5">
                <View className="flex-row gap-2">
                  {['gold', 'real_estate', 'equity', 'crypto', 'cash', 'other'].map((cat) => (
                    <Button
                      key={cat}
                      variant={category === cat ? 'primary' : 'outline'}
                      size="sm"
                      onPress={() => setCategory(cat)}
                    >
                      {cat.replace('_', ' ')}
                    </Button>
                  ))}
                </View>
              </ScrollView>

              <Button onPress={handleAddAsset} loading={isLoading} size="md">
                Register Asset
              </Button>
            </View>
          )}

          {/* Assets list */}
          <Text className="text-xs font-black text-text3 uppercase tracking-widest mb-3 ml-1">
            Asset Portfolio
          </Text>

          {assets.length === 0 ? (
            <View className="bg-surface border border-border rounded-xl p-8 items-center">
              <Text className="text-text3 text-xs">No asset records registered</Text>
            </View>
          ) : (
            assets.map((asset) => (
              <TouchableOpacity
                key={asset.id}
                onLongPress={() => handleDelete(asset.id, asset.name)}
                activeOpacity={0.8}
                className="flex-row items-center bg-surface border border-border rounded-xl px-4 py-3 mb-2"
              >
                <View className="w-10 h-10 rounded-xl bg-green/10 items-center justify-center mr-3">
                  <Coins size={18} color="#22C55E" />
                </View>
                <View className="flex-1 mr-2">
                  <Text className="text-sm font-bold text-text mb-0.5">{asset.name}</Text>
                  <Text className="text-[9px] text-text3 uppercase font-black">
                    {asset.type?.replace('_', ' ')}
                  </Text>
                </View>
                <Text className="text-sm font-black text-green">
                  {formatAmount(asset.currentValue)}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
