import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { Calendar, X, Check } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

const PRESETS = [
  {
    id: 'month',
    label: 'This Month',
    getRange: () => ({
      from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      to: new Date(),
    }),
  },
  {
    id: '30days',
    label: 'Last 30 Days',
    getRange: () => {
      const to = new Date();
      const from = new Date();
      from.setDate(from.getDate() - 30);
      return { from, to };
    },
  },
  {
    id: 'quarter',
    label: 'This Quarter',
    getRange: () => {
      const now = new Date();
      const qStart = Math.floor(now.getMonth() / 3) * 3;
      return {
        from: new Date(now.getFullYear(), qStart, 1),
        to: now,
      };
    },
  },
  {
    id: 'year',
    label: 'This Year',
    getRange: () => ({
      from: new Date(new Date().getFullYear(), 0, 1),
      to: new Date(),
    }),
  },
  {
    id: 'all',
    label: 'All Time',
    getRange: () => ({
      from: new Date(2000, 0, 1),
      to: new Date(),
    }),
  },
];

function formatRangeLabel(range) {
  if (!range?.from || !range?.to) return 'Select period';
  const opts = { day: '2-digit', month: 'short', year: 'numeric' };
  const from = range.from.toLocaleDateString('en-IN', opts);
  const to = range.to.toLocaleDateString('en-IN', opts);
  return `${from} – ${to}`;
}

export { formatRangeLabel };

export default function DateRangeModal({ visible, onClose, value, onChange }) {
  const { colors } = useTheme();

  const isPresetActive = (preset) => {
    if (!value?.from || !value?.to) return false;
    const { from, to } = preset.getRange();
    return (
      value.from.toDateString() === from.toDateString() &&
      value.to.toDateString() === to.toDateString()
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View className="flex-1 bg-black/60 justify-end">
          <TouchableWithoutFeedback>
            <View
              className="rounded-t-3xl p-6"
              style={{ backgroundColor: colors.bg }}
            >
              <View className="flex-row items-center justify-between mb-6">
                <View className="flex-row items-center gap-3">
                  <View
                    className="w-10 h-10 rounded-xl items-center justify-center"
                    style={{ backgroundColor: `${colors.primary}33` }}
                  >
                    <Calendar size={20} color={colors.primary} />
                  </View>
                  <Text className="text-xl font-black" style={{ color: colors.text }}>
                    Time Horizon
                  </Text>
                </View>
                <TouchableOpacity onPress={onClose} className="p-2">
                  <X size={24} color={colors.text3} />
                </TouchableOpacity>
              </View>

              <View className="gap-3">
                {PRESETS.map((preset) => {
                  const selected = isPresetActive(preset);
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      onPress={() => {
                        onChange(preset.getRange());
                        onClose();
                      }}
                      className="flex-row items-center justify-between p-4 rounded-xl border"
                      style={{
                        borderColor: selected ? colors.primary : colors.border,
                        backgroundColor: selected ? `${colors.primary}18` : colors.surface,
                      }}
                    >
                      <Text
                        className="text-base font-bold"
                        style={{ color: selected ? colors.primary : colors.text }}
                      >
                        {preset.label}
                      </Text>
                      {selected ? <Check size={20} color={colors.primary} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View className="h-4" />
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}
