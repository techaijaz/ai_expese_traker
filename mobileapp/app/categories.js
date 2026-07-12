import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Plus,
  TrendingUp,
  ShoppingCart,
  ArrowLeftRight,
  Pencil,
  Trash2,
} from 'lucide-react-native';
import useCategories from '../src/hooks/useCategories';
import AddCategoryModal from '../src/components/categories/AddCategoryModal';
import Button from '../src/components/common/Button';
import { useTheme } from '../src/context/ThemeContext';

const TYPE_CONFIG = {
  INCOME: {
    label: 'Income Sources',
    Icon: TrendingUp,
    color: '#10B981',
    bg: 'rgba(16,185,129,0.1)',
    border: 'rgba(16,185,129,0.2)',
  },
  EXPENSE: {
    label: 'Expense Channels',
    Icon: ShoppingCart,
    color: '#EF4444',
    bg: 'rgba(239,68,68,0.1)',
    border: 'rgba(239,68,68,0.2)',
  },
  TRANSFER: {
    label: 'Transfer Routes',
    Icon: ArrowLeftRight,
    color: '#6366F1',
    bg: 'rgba(99,102,241,0.1)',
    border: 'rgba(99,102,241,0.2)',
  },
};

function CategoryCard({ cat, onEdit, onDelete, colors }) {
  const config = TYPE_CONFIG[cat.type] || TYPE_CONFIG.EXPENSE;

  return (
    <View
      className="rounded-2xl p-4 mb-3 border"
      style={{ backgroundColor: colors.bg2, borderColor: colors.border }}
    >
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-3 flex-1 min-w-0">
          <View
            className="w-12 h-12 rounded-xl items-center justify-center border"
            style={{ backgroundColor: config.bg, borderColor: 'rgba(255,255,255,0.05)' }}
          >
            <Text className="text-2xl">{cat.icon || '🏷️'}</Text>
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-[15px] font-bold" style={{ color: colors.text }} numberOfLines={1}>
              {cat.name}
            </Text>
            <Text
              className="text-[10px] font-bold uppercase tracking-widest mt-1"
              style={{ color: config.color }}
            >
              {cat.type}
            </Text>
          </View>
        </View>
        <View className="flex-row items-center gap-1">
          <TouchableOpacity
            onPress={() => onEdit(cat)}
            className="w-8 h-8 rounded-lg items-center justify-center"
            style={{ backgroundColor: colors.bg3 }}
          >
            <Pencil size={16} color={colors.text3} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onDelete(cat)}
            className="w-8 h-8 rounded-lg items-center justify-center"
            style={{ backgroundColor: 'rgba(239,68,68,0.1)' }}
          >
            <Trash2 size={16} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

function LoadingSkeleton({ colors }) {
  return (
    <View className="gap-8">
      {[1, 2, 3].map((i) => (
        <View key={i} className="gap-4">
          <View className="h-5 w-32 rounded-md" style={{ backgroundColor: colors.bg4 }} />
          {[1, 2].map((j) => (
            <View key={j} className="h-[88px] rounded-2xl" style={{ backgroundColor: colors.bg4 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

export default function CategoriesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const {
    grouped,
    isLoading,
    addCategory,
    updateCategory,
    deleteCategory,
  } = useCategories();

  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async (payload) => {
    setSaving(true);
    const res = editingCategory
      ? await updateCategory(editingCategory.id, payload)
      : await addCategory(payload);

    setSaving(false);
    if (res.success) {
      setShowModal(false);
      setEditingCategory(null);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleDelete = async () => {
    if (!deletingCategory) return;
    setSaving(true);
    const res = await deleteCategory(deletingCategory.id);
    setSaving(false);
    if (res.success) {
      setDeletingCategory(null);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const openAdd = () => {
    setEditingCategory(null);
    setShowModal(true);
  };

  const openEdit = (cat) => {
    setEditingCategory(cat);
    setShowModal(true);
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.bg }} edges={['top']}>
      {/* Header */}
      <View
        className="flex-row items-center px-4 py-3 border-b"
        style={{ borderColor: colors.border }}
      >
        <TouchableOpacity onPress={() => router.back()} className="p-1 mr-2">
          <ArrowLeft size={22} color={colors.text} />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-2xl font-bold tracking-tight" style={{ color: colors.text }}>
            Categories
          </Text>
          <Text className="text-[13px] mt-0.5" style={{ color: colors.text3 }}>
            Design and organize your financial classification system.
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <Button
          onPress={openAdd}
          className="mb-8"
          icon={<Plus size={18} color="#FFF" />}
          textClassName="normal-case tracking-normal"
        >
          New Category
        </Button>

        {isLoading && !grouped.INCOME?.length && !grouped.EXPENSE?.length && !grouped.TRANSFER?.length ? (
          <LoadingSkeleton colors={colors} />
        ) : (
          <View className="gap-10">
            {Object.entries(TYPE_CONFIG).map(([type, config]) => {
              const list = grouped[type] || [];
              const TypeIcon = config.Icon;
              return (
                <View key={type}>
                  <View
                    className="flex-row items-center justify-between pb-2 mb-4 border-b"
                    style={{ borderColor: colors.border }}
                  >
                    <View className="flex-row items-center gap-2">
                      <TypeIcon size={18} color={config.color} />
                      <Text
                        className="text-sm font-bold uppercase tracking-wider"
                        style={{ color: colors.text2 }}
                      >
                        {config.label}
                      </Text>
                    </View>
                    <View className="px-2 py-0.5 rounded-full" style={{ backgroundColor: colors.bg3 }}>
                      <Text className="text-[10px] font-mono" style={{ color: colors.text3 }}>
                        {list.length} Categor{list.length !== 1 ? 'ies' : 'y'}
                      </Text>
                    </View>
                  </View>

                  {list.length > 0 ? (
                    list.map((cat) => (
                      <CategoryCard
                        key={cat.id}
                        cat={cat}
                        colors={colors}
                        onEdit={openEdit}
                        onDelete={setDeletingCategory}
                      />
                    ))
                  ) : (
                    <View
                      className="py-10 items-center justify-center border-2 border-dashed rounded-2xl"
                      style={{ borderColor: colors.border, backgroundColor: colors.bg2 }}
                    >
                      <Text
                        className="text-[10px] uppercase font-bold tracking-widest"
                        style={{ color: colors.text3 }}
                      >
                        No {type.toLowerCase()} categories
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <AddCategoryModal
        visible={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingCategory(null);
        }}
        editCategory={editingCategory}
        onSave={handleSave}
        loading={saving}
      />

      {/* Delete confirmation */}
      <Modal
        visible={!!deletingCategory}
        transparent
        animationType="fade"
        onRequestClose={() => setDeletingCategory(null)}
      >
        <View className="flex-1 justify-center px-6" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <View
            className="rounded-3xl p-6"
            style={{ backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.border }}
          >
            <Text className="text-xl font-bold mb-2" style={{ color: colors.text }}>
              Confirm Delete
            </Text>
            <Text className="text-sm mb-6" style={{ color: colors.text3 }}>
              Deleting{' '}
              <Text className="font-bold" style={{ color: colors.text }}>
                "{deletingCategory?.name}"
              </Text>{' '}
              will result in its transactions being orphaned or reassigned to "General". This cannot be undone.
            </Text>
            <View className="flex-row gap-3 justify-end">
              <Button
                variant="outline"
                onPress={() => setDeletingCategory(null)}
                textClassName="normal-case"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onPress={handleDelete}
                loading={saving}
                textClassName="normal-case"
              >
                Delete
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
