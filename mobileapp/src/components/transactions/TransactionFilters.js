import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import {
  Search,
  ChevronDown,
  ChevronUp,
  FilterX,
  Calendar,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import SettingsSelectModal, {
  SettingsSelectTrigger,
} from '../settings/SettingsSelectModal';
import DateRangeModal, { formatRangeLabel } from './DateRangeModal';

const TYPE_OPTIONS = [
  { value: 'all', label: 'All Movements' },
  { value: 'expense', label: '↑ Expense' },
  { value: 'income', label: '↓ Income' },
  { value: 'transfer', label: '⇄ Transfer' },
  { value: 'debt', label: '↓ Debt' },
];

function FilterLabel({ children }) {
  const { colors } = useTheme();
  return (
    <Text
      className="text-[9px] uppercase tracking-[0.2em] font-black mb-2 ml-1"
      style={{ color: colors.text3 }}
    >
      {children}
    </Text>
  );
}

export default function TransactionFilters({
  search,
  setSearch,
  dateRange,
  setDateRange,
  type,
  setType,
  account,
  setAccount,
  category,
  setCategory,
  party,
  setParty,
  accounts = [],
  categoriesList = [],
  parties = [],
  resetFilters,
  setPage,
}) {
  const { colors } = useTheme();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [partyModalOpen, setPartyModalOpen] = useState(false);

  const accountOptions = [
    { value: 'all', label: 'All Accounts' },
    ...accounts
      .filter((a) => !a.isDeleted)
      .map((a) => ({
        value: a.publicId || String(a.id),
        label: a.name,
      })),
  ];

  const categoryOptions = [
    { value: 'all', label: 'All Categories' },
    ...categoriesList.map((c) => ({
      value: c.publicId || String(c.id),
      label: `${c.icon || ''} ${c.name}`.trim(),
    })),
  ];

  const partyOptions = [
    { value: 'all', label: 'All Parties' },
    ...parties.map((p) => ({
      value: p.publicId || String(p.id),
      label: p.name,
    })),
  ];

  const onFilterChange = (setter) => (val) => {
    setter(val);
    setPage?.(1);
  };

  const typeLabel = TYPE_OPTIONS.find((o) => o.value === type)?.label || 'All Movements';
  const accountLabel =
    accountOptions.find((o) => o.value === account)?.label || 'All Accounts';
  const categoryLabel =
    categoryOptions.find((o) => o.value === category)?.label || 'All Categories';
  const partyLabel =
    partyOptions.find((o) => o.value === party)?.label || 'All Parties';

  return (
    <View
      className="rounded-2xl border mb-4 overflow-hidden"
      style={{ backgroundColor: colors.surface, borderColor: colors.border }}
    >
      <View className="p-4 gap-4">
        <View>
          <FilterLabel>Search Records</FilterLabel>
          <View
            className="flex-row items-center px-3 h-11 rounded-xl border"
            style={{ backgroundColor: colors.bg3, borderColor: colors.border }}
          >
            <Search size={16} color={colors.text3} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Filter by title, category…"
              placeholderTextColor={colors.text3}
              className="flex-1 ml-2 text-sm font-bold"
              style={{ color: colors.text }}
            />
          </View>
        </View>

        <View>
          <FilterLabel>Time Horizon</FilterLabel>
          <TouchableOpacity
            onPress={() => setDateModalOpen(true)}
            className="flex-row items-center px-4 h-11 rounded-xl border"
            style={{ backgroundColor: colors.bg3, borderColor: colors.border }}
          >
            <Calendar size={16} color={colors.primary} />
            <Text
              className="flex-1 ml-2 text-sm font-bold"
              style={{ color: colors.text }}
              numberOfLines={1}
            >
              {formatRangeLabel(dateRange)}
            </Text>
            <ChevronDown size={16} color={colors.text3} />
          </TouchableOpacity>
        </View>

        <View>
          <FilterLabel>Movement Type</FilterLabel>
          <SettingsSelectTrigger
            label="All Movements"
            value={typeLabel}
            onPress={() => setTypeModalOpen(true)}
          />
        </View>

        <View>
          <FilterLabel>Source Account</FilterLabel>
          <SettingsSelectTrigger
            label="All Accounts"
            value={accountLabel}
            onPress={() => setAccountModalOpen(true)}
          />
        </View>
      </View>

      <View
        className="px-4 py-3 border-t flex-row items-center justify-between"
        style={{ borderColor: colors.border, backgroundColor: `${colors.bg3}80` }}
      >
        <Text className="text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: colors.text3 }}>
          Advanced Analysis
        </Text>
        <TouchableOpacity
          onPress={() => setShowAdvanced(!showAdvanced)}
          className="flex-row items-center gap-1 px-3 py-1.5 rounded-full"
          style={{ backgroundColor: `${colors.primary}10` }}
        >
          <Text className="text-[9px] font-black uppercase" style={{ color: colors.primary }}>
            {showAdvanced ? 'Hide Filters' : 'Show Filters'}
          </Text>
          {showAdvanced ? (
            <ChevronUp size={12} color={colors.primary} />
          ) : (
            <ChevronDown size={12} color={colors.primary} />
          )}
        </TouchableOpacity>
      </View>

      {showAdvanced && (
        <View className="p-4 gap-4" style={{ backgroundColor: `${colors.bg3}40` }}>
          <View>
            <FilterLabel>Category Taxonomy</FilterLabel>
            <SettingsSelectTrigger
              label="All Categories"
              value={categoryLabel}
              onPress={() => setCategoryModalOpen(true)}
            />
          </View>
          <View>
            <FilterLabel>Counterparty</FilterLabel>
            <SettingsSelectTrigger
              label="All Parties"
              value={partyLabel}
              onPress={() => setPartyModalOpen(true)}
            />
          </View>
          <TouchableOpacity
            onPress={resetFilters}
            className="h-11 rounded-xl border flex-row items-center justify-center gap-2"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}
          >
            <FilterX size={14} color="#EF4444" />
            <Text className="text-[10px] font-black uppercase tracking-widest text-red">
              Clear Filters
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <DateRangeModal
        visible={dateModalOpen}
        onClose={() => setDateModalOpen(false)}
        value={dateRange}
        onChange={setDateRange}
      />
      <SettingsSelectModal
        visible={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        title="Movement Type"
        options={TYPE_OPTIONS}
        selectedValue={type}
        onSelect={onFilterChange(setType)}
      />
      <SettingsSelectModal
        visible={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title="Source Account"
        options={accountOptions}
        selectedValue={account}
        onSelect={onFilterChange(setAccount)}
      />
      <SettingsSelectModal
        visible={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title="Category"
        options={categoryOptions}
        selectedValue={category}
        onSelect={onFilterChange(setCategory)}
      />
      <SettingsSelectModal
        visible={partyModalOpen}
        onClose={() => setPartyModalOpen(false)}
        title="Counterparty"
        options={partyOptions}
        selectedValue={party}
        onSelect={onFilterChange(setParty)}
      />
    </View>
  );
}
