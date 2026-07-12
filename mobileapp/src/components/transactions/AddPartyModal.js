import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { X } from 'lucide-react-native';
import Button from '../common/Button';
import { useTheme } from '../../context/ThemeContext';

const RELATIONS = [
  { value: 'FRIEND', label: 'Friend' },
  { value: 'FAMILY', label: 'Family' },
  { value: 'VENDOR', label: 'Vendor' },
  { value: 'CLIENT', label: 'Client' },
];

export default function AddPartyModal({ visible, onClose, onSave, loading = false }) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('FRIEND');

  useEffect(() => {
    if (!visible) return;
    setName('');
    setRelation('FRIEND');
  }, [visible]);

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), relation });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <View className="flex-1 justify-center px-6" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <View
            className="rounded-3xl p-6"
            style={{ backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.border }}
          >
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-lg font-black" style={{ color: colors.text }}>
                Add Counterparty
              </Text>
              <TouchableOpacity onPress={onClose} className="p-2">
                <X size={20} color={colors.text3} />
              </TouchableOpacity>
            </View>

            <Text className="text-[10px] font-bold uppercase tracking-widest mb-2 ml-1" style={{ color: colors.text3 }}>
              Contact Name
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Rahul, Mom, Landlord…"
              placeholderTextColor={`${colors.text3}66`}
              className="px-4 py-3 rounded-xl border mb-4 text-sm font-semibold"
              style={{ borderColor: colors.border, color: colors.text, backgroundColor: colors.bg3 }}
            />

            <Text className="text-[10px] font-bold uppercase tracking-widest mb-2 ml-1" style={{ color: colors.text3 }}>
              Relation
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-5">
              {RELATIONS.map((r) => (
                <TouchableOpacity
                  key={r.value}
                  onPress={() => setRelation(r.value)}
                  className="px-3 py-2 rounded-xl border"
                  style={{
                    backgroundColor: relation === r.value ? `${colors.primary}22` : colors.bg3,
                    borderColor: relation === r.value ? colors.primary : colors.border,
                  }}
                >
                  <Text
                    className="text-xs font-bold"
                    style={{ color: relation === r.value ? colors.primary : colors.text3 }}
                  >
                    {r.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View className="flex-row gap-3">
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
                Save Contact
              </Button>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
