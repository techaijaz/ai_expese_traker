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
import { ArrowLeft, PlusCircle, FolderHeart } from 'lucide-react-native';
import useCategories from '../src/hooks/useCategories';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

const COLORS = [
  '#3B82F6', // Blue
  '#10B981', // Green
  '#EF4444', // Red
  '#F59E0B', // Orange
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#8B5CF6', // Purple
  '#6B7280', // Gray
];

export default function CategoriesScreen() {
  const router = useRouter();
  const { categories, isLoading, addCategory, deleteCategory } = useCategories();

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [type, setType] = useState('expense'); // expense, income

  const handleAddCategory = async () => {
    if (!name.trim()) {
      Alert.alert('Validation', 'Please enter a category name');
      return;
    }
    const res = await addCategory({
      name: name.trim(),
      color,
      type,
    });
    if (res.success) {
      Alert.alert('Success', 'Category added!');
      setName('');
      setShowAddForm(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleDelete = (id, catName) => {
    Alert.alert('Delete Category', `Are you sure you want to delete ${catName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteCategory(id);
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
            Categories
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
            Add New Category
          </Button>

          {/* Form: Add Category */}
          {showAddForm && (
            <View className="bg-surface border border-border rounded-2xl p-4 mb-5 animate-in fade-in duration-200">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                New Category Details
              </Text>
              <Input
                label="Category Name"
                placeholder="Groceries, Fuel, Dividends..."
                value={name}
                onChangeText={setName}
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

              {/* Color Select */}
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-3 ml-1">
                Pick theme color
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5">
                <View className="flex-row gap-3">
                  {COLORS.map((c) => (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setColor(c)}
                      style={{
                        backgroundColor: c,
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        borderWidth: color === c ? 3 : 0,
                        borderColor: '#FFFFFF',
                      }}
                    />
                  ))}
                </View>
              </ScrollView>

              <Button onPress={handleAddCategory} loading={isLoading} size="md">
                Create Category
              </Button>
            </View>
          )}

          {/* Categories List */}
          <Text className="text-xs font-black text-text3 uppercase tracking-widest mb-3 ml-1">
            Category Manager
          </Text>
          {categories.length === 0 ? (
            <View className="bg-surface border border-border rounded-xl p-8 items-center">
              <Text className="text-text3 text-xs">No categories found</Text>
            </View>
          ) : (
            categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                onLongPress={() => handleDelete(cat.id, cat.name)}
                activeOpacity={0.8}
                className="flex-row items-center bg-surface border border-border rounded-xl px-4 py-3 mb-2"
              >
                <View
                  style={{ backgroundColor: `${cat.color || '#7C5CFC'}15` }}
                  className="w-10 h-10 rounded-xl items-center justify-center mr-3"
                >
                  <FolderHeart size={18} color={cat.color || '#7C5CFC'} />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-text">{cat.name}</Text>
                  <Text className="text-[9px] text-text3 uppercase mt-0.5">
                    {cat.type || 'expense'}
                  </Text>
                </View>
                <View
                  style={{ backgroundColor: cat.color || '#7C5CFC' }}
                  className="w-3.5 h-3.5 rounded-full"
                />
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
