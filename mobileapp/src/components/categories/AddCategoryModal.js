import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { X } from 'lucide-react-native';
import Button from '../common/Button';
import { useTheme } from '../../context/ThemeContext';

const ICONS = [
  '🍔', '🛒', '🏠', '🚗', '✈️', '💊', '🎮', '📚', '💡', '👕',
  '💳', '💰', '📈', '🏋️', '🎵', '🎁', '☕', '🔧', '📱', '🐾',
  '👶', '💄', '🎬', '💼', '🛡️', '🏦', '🚕', '⛽', '🎉', '🥩',
  '🍷', '💍', '🧹', '📦', '💻', '📰', '💸', '🛍️', '🏥', '✂️', '📌',
];

const TYPE_CONFIG = {
  EXPENSE: { label: 'Expense', color: '#EF4444', bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.2)' },
  INCOME: { label: 'Income', color: '#10B981', bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.2)' },
  TRANSFER: { label: 'Transfer', color: '#6366F1', bg: 'rgba(99,102,241,0.1)', border: 'rgba(99,102,241,0.2)' },
};

export default function AddCategoryModal({
  visible,
  onClose,
  onSave,
  editCategory = null,
  defaultType = 'EXPENSE',
  loading = false,
}) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [type, setType] = useState('EXPENSE');
  const [icon, setIcon] = useState('🏷️');

  useEffect(() => {
    if (!visible) return;
    if (editCategory) {
      setName(editCategory.name || '');
      setType(editCategory.type || 'EXPENSE');
      setIcon(editCategory.icon || '🏷️');
    } else {
      setName('');
      setType(defaultType || 'EXPENSE');
      setIcon('🏷️');
    }
  }, [visible, editCategory, defaultType]);

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), type, icon });
  };

  const activeConf = TYPE_CONFIG[type] || TYPE_CONFIG.EXPENSE;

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
            <View className="w-12 h-1.5 rounded-full self-center mb-5" style={{ backgroundColor: colors.bg4 }} />

            <View className="flex-row items-center justify-between mb-6">
              <View className="flex-row items-center gap-3 flex-1">
                <View
                  className="w-11 h-11 rounded-2xl items-center justify-center"
                  style={{ backgroundColor: activeConf.bg }}
                >
                  <Text className="text-xl">{editCategory ? '✏️' : '📁'}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-xl font-black" style={{ color: colors.text }}>
                    {editCategory ? 'Modify Category' : 'Create Category'}
                  </Text>
                  <Text className="text-[11px] mt-0.5" style={{ color: colors.text3 }}>
                    Set up a new bucket for your transactions.
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={onClose} className="p-2">
                <X size={20} color={colors.text3} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} className="max-h-[70%]">
              {/* Type selector */}
              <Text className="text-[10px] font-bold uppercase tracking-widest mb-2 ml-1" style={{ color: colors.text3 }}>
                Category Type
              </Text>
              <View
                className="flex-row p-1 rounded-2xl mb-5 gap-1"
                style={{ backgroundColor: colors.bg3, borderWidth: 1.5, borderColor: activeConf.border }}
              >
                {Object.entries(TYPE_CONFIG).map(([key, conf]) => {
                  const isActive = type === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => setType(key)}
                      className="flex-1 py-2.5 rounded-xl items-center"
                      style={{
                        backgroundColor: isActive ? conf.bg : 'transparent',
                        borderWidth: isActive ? 1.5 : 0,
                        borderColor: conf.border,
                      }}
                    >
                      <Text
                        className="text-[10px] font-black uppercase tracking-widest"
                        style={{ color: isActive ? conf.color : colors.text3 }}
                      >
                        {conf.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Name input */}
              <Text className="text-[10px] font-bold uppercase tracking-widest mb-2 ml-1" style={{ color: colors.text3 }}>
                Category Name
              </Text>
              <View
                className="flex-row items-center gap-3 p-3.5 rounded-2xl mb-5 border"
                style={{ backgroundColor: colors.bg3, borderColor: colors.border }}
              >
                <View
                  className="w-10 h-10 items-center justify-center rounded-xl border"
                  style={{ backgroundColor: colors.bg2, borderColor: colors.border }}
                >
                  <Text className="text-xl">{icon}</Text>
                </View>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Shopping, Bills, Salary…"
                  placeholderTextColor={`${colors.text3}66`}
                  className="flex-1 text-sm font-semibold"
                  style={{ color: colors.text }}
                />
              </View>

              {/* Icon picker */}
              <Text className="text-[10px] font-bold uppercase tracking-widest mb-2 ml-1" style={{ color: colors.text3 }}>
                Choose Identity Icon
              </Text>
              <View
                className="p-3 rounded-2xl border mb-6"
                style={{ backgroundColor: `${colors.bg3}80`, borderColor: colors.border }}
              >
                <View className="flex-row flex-wrap gap-2">
                  {ICONS.map((ic) => (
                    <TouchableOpacity
                      key={ic}
                      onPress={() => setIcon(ic)}
                      className="w-11 h-11 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: icon === ic ? 'rgba(99,102,241,0.15)' : colors.bg3,
                        borderColor: icon === ic ? '#6366F1' : colors.border,
                      }}
                    >
                      <Text className="text-xl">{ic}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>

            <View className="flex-row gap-3 mt-2">
              <Button variant="outline" className="flex-1" onPress={onClose} textClassName="normal-case">
                Cancel
              </Button>
              <Button
                className="flex-[2]"
                onPress={handleSave}
                loading={loading}
                disabled={!name.trim()}
                textClassName="normal-case"
              >
                {editCategory ? 'Update Category' : 'Create Category'}
              </Button>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
