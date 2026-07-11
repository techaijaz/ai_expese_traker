import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { Calendar, X, Check } from 'lucide-react-native';

const PERIODS = [
  { id: 'monthly', label: 'This Month' },
  { id: 'quarterly', label: 'This Quarter' },
  { id: 'last6months', label: 'Last 6 Months' },
  { id: 'yearly', label: 'This Year' },
  { id: 'all', label: 'All Time' },
];

export default function PeriodSelectorModal({
  visible,
  onClose,
  selectedPeriod,
  onSelectPeriod,
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View className="flex-1 bg-black/60 justify-end">
          <TouchableWithoutFeedback>
            <View className="bg-bg rounded-t-3xl p-6">
              {/* Header */}
              <View className="flex-row items-center justify-between mb-6">
                <View className="flex-row items-center gap-3">
                  <View className="w-10 h-10 rounded-xl bg-accent/20 items-center justify-center">
                    <Calendar size={20} color="#7C5CFC" />
                  </View>
                  <Text className="text-xl font-black text-text">
                    Select Time Period
                  </Text>
                </View>
                <TouchableOpacity onPress={onClose} className="p-2">
                  <X size={24} color="#6B6B80" />
                </TouchableOpacity>
              </View>

              {/* Options */}
              <View className="gap-3">
                {PERIODS.map((period) => {
                  const isSelected = selectedPeriod === period.id;
                  return (
                    <TouchableOpacity
                      key={period.id}
                      onPress={() => {
                        onSelectPeriod(period.id);
                        onClose();
                      }}
                      className={`flex-row items-center justify-between p-4 rounded-xl border ${
                        isSelected
                          ? 'border-accent bg-accent/10'
                          : 'border-border bg-surface'
                      }`}
                    >
                      <Text
                        className={`text-base font-bold ${
                          isSelected ? 'text-accent' : 'text-text'
                        }`}
                      >
                        {period.label}
                      </Text>
                      {isSelected && <Check size={20} color="#7C5CFC" />}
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
