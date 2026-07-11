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
import { useRouter } from 'expo-router';
import { ArrowLeft, PlusCircle, AlertCircle, Trash2 } from 'lucide-react-native';
import useBudgets from '../src/hooks/useBudgets';
import CategoryService from '../src/services/CategoryService';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

export default function BudgetScreen() {
  const router = useRouter();
  const { budgets, isLoading, addBudget, deleteBudget } = useBudgets();

  const [showAddForm, setShowAddForm] = useState(false);
  const [limit, setLimit] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    const loadCategories = async () => {
      const res = await CategoryService.getAll();
      if (res.success && res.data?.length > 0) {
        setCategories(res.data);
        setCategoryId(String(res.data[0].id));
      }
    };
    loadCategories();
  }, []);

  const handleAddBudget = async () => {
    if (!limit.trim() || isNaN(Number(limit)) || !categoryId) {
      Alert.alert('Validation', 'Please enter a valid limit amount');
      return;
    }
    const res = await addBudget({
      categoryId: Number(categoryId),
      budgetAmount: Number(limit),
      period: 'monthly',
    });
    if (res.success) {
      Alert.alert('Success', 'Budget set successfully');
      setLimit('');
      setShowAddForm(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleDelete = (id, catName) => {
    Alert.alert('Delete Budget', `Are you sure you want to remove budget for ${catName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteBudget(id);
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
    }).format(val);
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
            Budgets
          </Text>
          <View className="w-8" />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
          {/* Quick Actions */}
          <Button
            variant={showAddForm ? 'primary' : 'outline'}
            size="sm"
            className="mb-5"
            onPress={() => setShowAddForm(!showAddForm)}
            icon={<PlusCircle size={14} color="#FFF" />}
          >
            Set New Budget
          </Button>

          {/* Form: Add Budget */}
          {showAddForm && (
            <View className="bg-surface border border-border rounded-2xl p-4 mb-5 animate-in fade-in duration-200">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Configure Budget Goal
              </Text>

              {/* Category Selector */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Category
              </Text>
              {categories.length === 0 ? (
                <Text className="text-xs text-text3 mb-3 ml-1">
                  Create categories first before setting a budget.
                </Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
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
              )}

              <Input
                label="Monthly Limit Amount"
                placeholder="5000"
                keyboardType="numeric"
                value={limit}
                onChangeText={setLimit}
              />

              <Button
                onPress={handleAddBudget}
                loading={isLoading}
                disabled={categories.length === 0}
                size="md"
              >
                Set Budget
              </Button>
            </View>
          )}

          {/* Budget Targets List */}
          <Text className="text-xs font-black text-text3 uppercase tracking-widest mb-3 ml-1">
            Budget Targets
          </Text>

          {budgets.length === 0 ? (
            <View className="bg-surface border border-border rounded-xl p-8 items-center">
              <Text className="text-text3 text-xs">No active budgets set</Text>
            </View>
          ) : (
            budgets.map((b) => {
              const spent = b.spentAmount || 0;
              const limitAmt = b.budgetAmount || 1;
              const pct = Math.min((spent / limitAmt) * 100, 100);
              const isOver = pct >= 90;

              return (
                <View
                  key={b.id}
                  className="bg-surface border border-border rounded-xl p-4 mb-3"
                >
                  <View className="flex-row justify-between items-center mb-2">
                    <View>
                      <Text className="text-sm font-bold text-text">
                        {b.categoryName || 'Category'}
                      </Text>
                      {isOver && (
                        <View className="flex-row items-center gap-1 mt-1">
                          <AlertCircle size={10} color="#EF4444" />
                          <Text className="text-[9px] font-bold text-red uppercase tracking-wider">
                            Budget Alert
                          </Text>
                        </View>
                      )}
                    </View>
                    <TouchableOpacity
                      onPress={() => handleDelete(b.id, b.categoryName)}
                      className="p-1.5 bg-bg3 rounded-lg border border-border"
                    >
                      <Trash2 size={12} color="#EF4444" />
                    </TouchableOpacity>
                  </View>

                  {/* Limit numbers */}
                  <View className="flex-row justify-between items-end mb-2.5">
                    <Text className="text-[10px] text-text3 uppercase tracking-wider font-bold">
                      Spent: {formatAmount(spent)}
                    </Text>
                    <Text className="text-xs font-black text-text">
                      Limit: {formatAmount(limitAmt)}
                    </Text>
                  </View>

                  {/* Progress Bar */}
                  <View className="h-2 bg-bg3 rounded-full overflow-hidden">
                    <View
                      className={`h-full rounded-full ${isOver ? 'bg-red' : 'bg-accent'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </View>

                  {/* Remaining text */}
                  <View className="flex-row justify-between mt-2">
                    <Text className="text-[9px] text-text3">
                      {pct.toFixed(0)}% Utilized
                    </Text>
                    <Text className={`text-[9px] font-bold ${isOver ? 'text-red' : 'text-green'}`}>
                      {spent > limitAmt
                        ? `Over budget by ${formatAmount(spent - limitAmt)}`
                        : `Remaining: ${formatAmount(limitAmt - spent)}`}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
