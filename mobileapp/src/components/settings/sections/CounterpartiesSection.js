import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Alert, Modal, TextInput } from 'react-native';
import { Users, UserPlus, Pencil, Trash2, X } from 'lucide-react-native';
import SettingsCard, { SettingsInnerBox } from '../SettingsCard';
import Button from '../../common/Button';
import { useTheme } from '../../../context/ThemeContext';
import { useAuthContext } from '../../../context/AuthContext';
import PartyService from '../../../services/PartyService';

export default function CounterpartiesSection() {
  const { colors } = useTheme();
  const { user } = useAuthContext();
  const prefs = user?.settings || user?.preferences || {};
  const formatAmount = (val) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: prefs.currency || 'INR',
      minimumFractionDigits: prefs.decimalPlaces ?? 2,
      maximumFractionDigits: prefs.decimalPlaces ?? 2,
    }).format(val ?? 0);
  const [parties, setParties] = useState([]);
  const [page, setPage] = useState(1);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const itemsPerPage = 10;

  const load = async () => {
    try {
      const res = await PartyService.getAll();
      if (res?.success) setParties(res.data || []);
      else setParties(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setParties([]);
    }
  };

  useEffect(() => { load(); }, []);

  const displayable = parties.filter(Boolean);
  const totalPages = Math.ceil(displayable.length / itemsPerPage) || 1;
  const paginated = displayable.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  const onDelete = (party) => {
    Alert.alert(
      'Confirm Delete',
      `Permanently remove "${party.name}"? This will affect related debt records.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await PartyService.delete(party.publicId || party.id);
            await load();
          },
        },
      ],
    );
  };

  const onAdd = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    await PartyService.create({ name: newName.trim(), relation: 'FRIEND' });
    setNewName('');
    setShowAdd(false);
    await load();
    setSaving(false);
  };

  return (
    <SettingsCard
      icon={Users}
      iconColor="#6366F1"
      iconBg="rgba(99,102,241,0.1)"
      title="Counterparties"
      description="Manage people you lend to or borrow from"
    >
      <SettingsInnerBox className="p-1">
        {displayable.length === 0 ? (
          <View className="items-center py-10">
            <View className="w-12 h-12 rounded-2xl items-center justify-center mb-4" style={{ backgroundColor: colors.bg3 }}>
              <Users size={22} color={colors.text3} />
            </View>
            <Text className="text-xs font-bold uppercase tracking-widest" style={{ color: colors.text3 }}>
              No counterparties found
            </Text>
            <Text className="text-[10px] mt-1" style={{ color: `${colors.text3}99` }}>
              Add contacts for tracking debts and loans
            </Text>
          </View>
        ) : (
          <View>
            {paginated.map((party, idx) => {
              const netDebt = Number(party.netDebt) || 0;
              const debtColor = netDebt > 0 ? '#22C55E' : netDebt < 0 ? '#EF4444' : colors.text3;
              const debtLabel =
                netDebt === 0
                  ? 'Settled'
                  : netDebt > 0
                    ? `+${formatAmount(netDebt)}`
                    : formatAmount(netDebt);

              return (
              <View
                key={party.publicId || party.id || idx}
                className="flex-row items-center justify-between p-3"
                style={{ borderBottomWidth: idx < paginated.length - 1 ? 1 : 0, borderBottomColor: colors.border }}
              >
                <View className="flex-row items-center gap-3 flex-1">
                  <View className="w-9 h-9 rounded-xl items-center justify-center" style={{ backgroundColor: '#6366F1' }}>
                    <Text className="text-white text-xs font-black">{party.name?.charAt(0)?.toUpperCase()}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-bold" style={{ color: colors.text }} numberOfLines={1}>{party.name}</Text>
                    <Text className="text-[9px] font-black uppercase tracking-widest opacity-70" style={{ color: colors.text3 }}>
                      {party.relation || party.type || 'Contact'}
                    </Text>
                  </View>
                </View>
                <Text className="text-xs font-black mr-2" style={{ color: debtColor }}>
                  {debtLabel}
                </Text>
                <View className="flex-row items-center gap-1">
                  <TouchableOpacity className="w-8 h-8 rounded-lg items-center justify-center" onPress={() => Alert.alert('Edit', 'Counterparty editing coming soon.')}>
                    <Pencil size={14} color="#6366F1" />
                  </TouchableOpacity>
                  <TouchableOpacity className="w-8 h-8 rounded-lg items-center justify-center" onPress={() => onDelete(party)}>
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
        icon={<UserPlus size={14} color="#6366F1" />}
        textClassName="normal-case text-[11px] tracking-widest"
      >
        Add Counterparty
      </Button>

      <Modal visible={showAdd} transparent animationType="fade" onRequestClose={() => setShowAdd(false)}>
        <View className="flex-1 bg-black/60 justify-center px-6">
          <View className="rounded-3xl p-6" style={{ backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.border }}>
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-lg font-bold" style={{ color: colors.text }}>Add Counterparty</Text>
              <TouchableOpacity onPress={() => setShowAdd(false)}><X size={20} color={colors.text3} /></TouchableOpacity>
            </View>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Contact name"
              placeholderTextColor={colors.text3}
              className="px-4 py-3 rounded-xl border mb-4 text-sm"
              style={{ borderColor: colors.border, color: colors.text, backgroundColor: colors.bg3 }}
            />
            <Button onPress={onAdd} loading={saving} textClassName="normal-case">Save Contact</Button>
          </View>
        </View>
      </Modal>
    </SettingsCard>
  );
}
