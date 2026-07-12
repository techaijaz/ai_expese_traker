import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Alert, Modal, TextInput } from 'react-native';
import { Tag, Plus, Pencil, Trash2, X } from 'lucide-react-native';
import SettingsCard, { SettingsInnerBox } from '../SettingsCard';
import Button from '../../common/Button';
import { useTheme } from '../../../context/ThemeContext';
import CategoryService from '../../../services/CategoryService';

const TYPE_STYLES = {
  INCOME: { color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  EXPENSE: { color: '#F43F5E', bg: 'rgba(244,63,94,0.1)' },
  TRANSFER: { color: '#6366F1', bg: 'rgba(99,102,241,0.1)' },
};

export default function TaxonomySection() {
  const { colors } = useTheme();
  const [grouped, setGrouped] = useState({});
  const [page, setPage] = useState(1);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('EXPENSE');
  const [saving, setSaving] = useState(false);
  const itemsPerPage = 10;

  const load = async () => {
    const res = await CategoryService.getGrouped();
    if (res.success) setGrouped(res.data || {});
  };

  useEffect(() => { load(); }, []);

  const categories = useMemo(() => {
    const { INCOME = [], EXPENSE = [], TRANSFER = [] } = grouped;
    return [...INCOME, ...EXPENSE, ...TRANSFER];
  }, [grouped]);

  const totalPages = Math.ceil(categories.length / itemsPerPage) || 1;
  const paginated = categories.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  const onDelete = (cat) => {
    Alert.alert(
      'Confirm Delete',
      `Deleting "${cat.name}" will result in its transactions being orphaned or reassigned to "General". This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await CategoryService.delete(cat.id);
            await load();
          },
        },
      ],
    );
  };

  const onAdd = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    await CategoryService.create({ name: newName.trim(), type: newType, color: '#6366F1' });
    setNewName('');
    setShowAdd(false);
    await load();
    setSaving(false);
  };

  return (
    <SettingsCard
      icon={Tag}
      iconColor="#6366F1"
      iconBg="rgba(99,102,241,0.1)"
      title="Categories"
      description="Manage your income and expense categories"
    >
      <SettingsInnerBox className="p-1">
        {categories.length === 0 ? (
          <View className="items-center py-10">
            <View className="w-12 h-12 rounded-2xl items-center justify-center mb-4" style={{ backgroundColor: colors.bg3 }}>
              <Tag size={22} color={colors.text3} />
            </View>
            <Text className="text-xs font-bold uppercase tracking-widest" style={{ color: colors.text3 }}>
              No categories identified
            </Text>
            <Text className="text-[10px] mt-1" style={{ color: `${colors.text3}99` }}>
              Start by adding your first category below
            </Text>
          </View>
        ) : (
          <View>
            {paginated.map((cat, idx) => {
              const styles = TYPE_STYLES[cat.type] || { color: colors.text3, bg: colors.bg3 };
              return (
                <View
                  key={cat.id}
                  className="flex-row items-center justify-between p-3"
                  style={{ borderBottomWidth: idx < paginated.length - 1 ? 1 : 0, borderBottomColor: colors.border }}
                >
                  <View className="flex-row items-center gap-3 flex-1">
                    <View className="w-9 h-9 rounded-xl items-center justify-center" style={{ backgroundColor: styles.bg }}>
                      <Text style={{ color: styles.color }}>{cat.icon || '🏷️'}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-bold" style={{ color: colors.text }} numberOfLines={1}>{cat.name}</Text>
                      <Text className="text-[9px] font-black uppercase tracking-widest opacity-70" style={{ color: colors.text3 }}>
                        {cat.type}
                      </Text>
                    </View>
                  </View>
                  <View className="flex-row items-center gap-1">
                    <TouchableOpacity className="w-8 h-8 rounded-lg items-center justify-center" onPress={() => Alert.alert('Edit', 'Category editing coming soon.')}>
                      <Pencil size={14} color="#6366F1" />
                    </TouchableOpacity>
                    <TouchableOpacity className="w-8 h-8 rounded-lg items-center justify-center" onPress={() => onDelete(cat)}>
                      <Trash2 size={14} color="#F43F5E" />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
            {totalPages > 1 ? (
              <View className="flex-row items-center justify-between p-3" style={{ backgroundColor: `${colors.bg3}80` }}>
                <TouchableOpacity disabled={page === 1} onPress={() => setPage((p) => Math.max(1, p - 1))}>
                  <Text className="text-[10px] font-bold uppercase" style={{ color: page === 1 ? colors.text3 : colors.text }}>Prev</Text>
                </TouchableOpacity>
                <Text className="text-[10px] font-bold uppercase tracking-widest" style={{ color: colors.text3 }}>
                  Page {page} of {totalPages}
                </Text>
                <TouchableOpacity disabled={page === totalPages} onPress={() => setPage((p) => Math.min(totalPages, p + 1))}>
                  <Text className="text-[10px] font-bold uppercase" style={{ color: page === totalPages ? colors.text3 : colors.text }}>Next</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        )}
      </SettingsInnerBox>

      <Button
        variant="outline"
        onPress={() => setShowAdd(true)}
        className="mt-4 border-2 border-dashed"
        icon={<Plus size={14} color="#6366F1" />}
        textClassName="normal-case text-[11px] tracking-widest"
      >
        Add New Category
      </Button>

      <Modal visible={showAdd} transparent animationType="fade" onRequestClose={() => setShowAdd(false)}>
        <View className="flex-1 bg-black/60 justify-center px-6">
          <View className="rounded-3xl p-6" style={{ backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.border }}>
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-lg font-bold" style={{ color: colors.text }}>Add New Category</Text>
              <TouchableOpacity onPress={() => setShowAdd(false)}><X size={20} color={colors.text3} /></TouchableOpacity>
            </View>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Category name"
              placeholderTextColor={colors.text3}
              className="px-4 py-3 rounded-xl border mb-4 text-sm"
              style={{ borderColor: colors.border, color: colors.text, backgroundColor: colors.bg3 }}
            />
            <View className="flex-row gap-2 mb-4">
              {['EXPENSE', 'INCOME', 'TRANSFER'].map((t) => (
                <TouchableOpacity key={t} onPress={() => setNewType(t)}
                  className="px-3 py-2 rounded-xl border"
                  style={{ borderColor: newType === t ? '#6366F1' : colors.border, backgroundColor: newType === t ? 'rgba(99,102,241,0.1)' : colors.surface }}>
                  <Text className="text-[10px] font-bold" style={{ color: newType === t ? '#6366F1' : colors.text3 }}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Button onPress={onAdd} loading={saving} textClassName="normal-case">Save Category</Button>
          </View>
        </View>
      </Modal>
    </SettingsCard>
  );
}
