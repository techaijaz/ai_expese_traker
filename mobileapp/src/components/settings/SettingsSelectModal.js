import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TouchableWithoutFeedback,
  ScrollView,
} from 'react-native';
import { X, Check, ChevronDown } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

export function SettingsSelectTrigger({ label, value, onPress, disabled }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      className="flex-row items-center justify-between px-4 py-3 rounded-xl border"
      style={{
        backgroundColor: colors.bg3,
        borderColor: colors.border,
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <Text className="text-sm font-medium flex-1" style={{ color: colors.text }} numberOfLines={1}>
        {value || label}
      </Text>
      <ChevronDown size={16} color={colors.text3} />
    </TouchableOpacity>
  );
}

export default function SettingsSelectModal({
  visible,
  onClose,
  title,
  options = [],
  selectedValue,
  onSelect,
}) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View className="flex-1 bg-black/60 justify-end">
          <TouchableWithoutFeedback>
            <View
              className="rounded-t-3xl p-6"
              style={{ backgroundColor: colors.bg, maxHeight: '70%' }}
            >
              <View className="flex-row items-center justify-between mb-4">
                <Text className="text-lg font-black" style={{ color: colors.text }}>{title}</Text>
                <TouchableOpacity onPress={onClose} className="p-2">
                  <X size={22} color={colors.text3} />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                {options.map((opt) => {
                  const value = typeof opt === 'string' ? opt : opt.value;
                  const label = typeof opt === 'string' ? opt : opt.label;
                  const isSelected = selectedValue === value;
                  return (
                    <TouchableOpacity
                      key={value}
                      onPress={() => {
                        onSelect(value);
                        onClose();
                      }}
                      className="flex-row items-center justify-between p-4 rounded-xl border mb-2"
                      style={{
                        borderColor: isSelected ? colors.primary : colors.border,
                        backgroundColor: isSelected ? `${colors.primary}18` : colors.surface,
                      }}
                    >
                      <Text
                        className="text-sm font-bold flex-1"
                        style={{ color: isSelected ? colors.primary : colors.text }}
                      >
                        {label}
                      </Text>
                      {isSelected ? <Check size={18} color={colors.primary} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <View className="h-4" />
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}
