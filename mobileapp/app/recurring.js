import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, PlusCircle, CalendarRange, Clock, ToggleLeft, ToggleRight, History, X } from 'lucide-react-native';
import useRecurring from '../src/hooks/useRecurring';
import AccountService from '../src/services/AccountService';
import CategoryService from '../src/services/CategoryService';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

export default function RecurringScreen() {
  const router = useRouter();
  const {
    tasks,
    isLoading,
    addTask,
    deleteTask,
    toggleTask,
    fetchHistory,
  } = useRecurring();

  // Modal / Form toggle states
  const [showAddForm, setShowAddForm] = useState(false);
  const [historyTask, setHistoryTask] = useState(null);
  const [historyLogs, setHistoryLogs] = useState([]);
  const [isLogsLoading, setIsLogsLoading] = useState(false);

  // Form Inputs
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState('monthly'); // daily, weekly, monthly, yearly
  const [type, setType] = useState('expense'); // expense, income
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    const loadSelectData = async () => {
      const [accRes, catRes] = await Promise.all([
        AccountService.getAll(),
        CategoryService.getAll(),
      ]);
      if (accRes.success && accRes.data?.length > 0) {
        setAccounts(accRes.data);
        setAccountId(String(accRes.data[0].id));
      }
      if (catRes.success && catRes.data?.length > 0) {
        setCategories(catRes.data);
        setCategoryId(String(catRes.data[0].id));
      }
    };
    loadSelectData();
  }, []);

  const handleAddTask = async () => {
    if (!name.trim() || !amount.trim() || isNaN(Number(amount))) {
      Alert.alert('Validation', 'Please fill all inputs correctly');
      return;
    }
    const res = await addTask({
      name: name.trim(),
      amount: Number(amount),
      frequency,
      type,
      categoryId: Number(categoryId),
      accountId: Number(accountId),
    });

    if (res.success) {
      Alert.alert('Success', 'Recurring task set successfully');
      setName('');
      setAmount('');
      setShowAddForm(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleToggle = async (id) => {
    const res = await toggleTask(id);
    if (!res.success) Alert.alert('Error', res.message);
  };

  const handleDelete = (id, taskName) => {
    Alert.alert('Delete Billing', `Are you sure you want to stop recurring: ${taskName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Stop Task',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteTask(id);
          if (!res.success) Alert.alert('Error', res.message);
        },
      },
    ]);
  };

  const handleOpenHistory = async (task) => {
    setHistoryTask(task);
    setIsLogsLoading(true);
    const res = await fetchHistory(task.id);
    if (res.success) {
      setHistoryLogs(res.data);
    } else {
      setHistoryLogs([]);
    }
    setIsLogsLoading(false);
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
            Recurring Bills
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
            Create Subscription
          </Button>

          {/* Form: Add Recurring Task */}
          {showAddForm && (
            <View className="bg-surface border border-border rounded-2xl p-4 mb-5 animate-in fade-in duration-200">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Schedule Billing Cycle
              </Text>
              <Input
                label="Subscription Name"
                placeholder="Netflix, Rent, Water Utilities..."
                value={name}
                onChangeText={setName}
              />
              <Input
                label="Billing Amount"
                placeholder="0"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />

              {/* Type Select */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Type
              </Text>
              <View className="flex-row gap-3 mb-4">
                <Button
                  variant={type === 'expense' ? 'destructive' : 'outline'}
                  size="sm"
                  className="flex-1"
                  onPress={() => setType('expense')}
                >
                  Expense
                </Button>
                <Button
                  variant={type === 'income' ? 'primary' : 'outline'}
                  size="sm"
                  className="flex-1"
                  onPress={() => setType('income')}
                >
                  Income
                </Button>
              </View>

              {/* Frequency Picker */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Billing Cycle
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
                <View className="flex-row gap-2">
                  {['daily', 'weekly', 'monthly', 'yearly'].map((f) => (
                    <Button
                      key={f}
                      variant={frequency === f ? 'primary' : 'outline'}
                      size="sm"
                      onPress={() => setFrequency(f)}
                    >
                      {f}
                    </Button>
                  ))}
                </View>
              </ScrollView>

              {/* Account Picker */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Withdraw From Account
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

              {/* Category Picker */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Category
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5">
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

              <Button onPress={handleAddTask} loading={isLoading} size="md">
                Create Schedule
              </Button>
            </View>
          )}

          {/* Subscriptions List */}
          <Text className="text-xs font-black text-text3 uppercase tracking-widest mb-3 ml-1">
            Active Billing Schedules
          </Text>

          {tasks.length === 0 ? (
            <View className="bg-surface border border-border rounded-xl p-8 items-center">
              <Text className="text-text3 text-xs">No recurring schedules set</Text>
            </View>
          ) : (
            tasks.map((task) => (
              <View
                key={task.id}
                className="bg-surface border border-border rounded-xl p-4 mb-2 flex-row items-center"
              >
                {/* Details */}
                <View className="flex-1 mr-3">
                  <Text className="text-sm font-bold text-text mb-0.5">{task.name}</Text>
                  <View className="flex-row items-center gap-1.5">
                    <Clock size={10} color="#6B6B80" />
                    <Text className="text-[9px] text-text3 uppercase font-black">
                      {task.frequency} • {task.categoryName || 'General'}
                    </Text>
                  </View>
                </View>

                {/* Amount */}
                <View className="items-end mr-4">
                  <Text className={`text-sm font-black ${task.type === 'income' ? 'text-green' : 'text-red'}`}>
                    {task.type === 'income' ? '+' : '-'}
                    {formatAmount(task.amount)}
                  </Text>
                  <Text className="text-[9px] text-text3 uppercase tracking-wider mt-0.5">
                    Next: {task.nextOccurrence ? new Date(task.nextOccurrence).toLocaleDateString() : 'N/A'}
                  </Text>
                </View>

                {/* Actions: Toggle status + History log */}
                <View className="flex-row items-center gap-3">
                  <TouchableOpacity onPress={() => handleOpenHistory(task)} className="p-2 bg-bg3 border border-border rounded-lg">
                    <History size={16} color="#7C5CFC" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleToggle(task.id)}
                    onLongPress={() => handleDelete(task.id, task.name)}
                  >
                    {task.isActive ? (
                      <ToggleRight size={32} color="#22C55E" />
                    ) : (
                      <ToggleLeft size={32} color="#6B6B80" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {/* Modal: History Logs */}
        <Modal
          visible={!!historyTask}
          transparent
          animationType="fade"
          onRequestClose={() => setHistoryTask(null)}
        >
          <View className="flex-1 bg-black/60 items-center justify-center p-6">
            <View className="bg-surface border border-border w-full rounded-2xl max-h-[70%] p-5">
              {/* Modal Header */}
              <View className="flex-row justify-between items-center mb-4 border-b border-border pb-3">
                <View>
                  <Text className="text-sm font-black text-text uppercase tracking-wide">
                    Execution Log
                  </Text>
                  <Text className="text-[10px] text-text3 font-medium">
                    {historyTask?.name}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setHistoryTask(null)} className="p-1">
                  <X size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* Logs List */}
              <ScrollView className="flex-1">
                {isLogsLoading ? (
                  <Text className="text-center text-text3 text-xs py-10">Loading logs...</Text>
                ) : historyLogs.length === 0 ? (
                  <Text className="text-center text-text3 text-xs py-10">No execution logs found.</Text>
                ) : (
                  historyLogs.map((log, i) => (
                    <View key={i} className="flex-row justify-between items-center bg-bg3 p-3 rounded-xl mb-2 border border-border">
                      <View>
                        <Text className="text-xs font-bold text-text">
                          {new Date(log.executedAt).toLocaleString()}
                        </Text>
                        <Text className="text-[9px] text-text3 uppercase tracking-wide mt-0.5">
                          Amount: {formatAmount(log.amount)}
                        </Text>
                      </View>
                      <View className={`px-2 py-0.5 rounded ${log.status === 'success' ? 'bg-green/10' : 'bg-red/10'}`}>
                        <Text className={`text-[9px] font-black uppercase ${log.status === 'success' ? 'text-green' : 'text-red'}`}>
                          {log.status}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
