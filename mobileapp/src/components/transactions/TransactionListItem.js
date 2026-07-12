import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

function getTypeStyle(t) {
  if (!t) return { badgeBg: 'rgba(100,116,139,0.1)', badgeText: '#64748B', label: 'Unknown' };
  const typeName = (t.type || 'expense').toLowerCase();
  if (typeName === 'income') {
    return { badgeBg: 'rgba(125,136,244,0.15)', badgeText: '#7d88f4', label: 'INCOME' };
  }
  if (typeName === 'transfer') {
    return { badgeBg: 'rgba(91,161,245,0.15)', badgeText: '#5ba1f5', label: 'TRANSFER' };
  }
  if (typeName === 'debt') {
    return { badgeBg: 'rgba(245,161,91,0.15)', badgeText: '#f5a15b', label: 'DEBT' };
  }
  return { badgeBg: 'rgba(241,70,93,0.15)', badgeText: '#f1465d', label: 'EXPENSE' };
}

function getAmountDisplay(t) {
  if (!t) return { color: '#64748B', prefix: '' };
  const typeName = (t.type || 'expense').toLowerCase();
  if (typeName === 'income') return { color: '#7d88f4', prefix: '+' };
  if (typeName === 'transfer') return { color: '#94a3b8', prefix: '' };
  if (typeName === 'debt') {
    const sub = (t.debtType || '').toUpperCase();
    if (sub === 'BORROWED') return { color: '#10B981', prefix: '+' };
    return { color: '#f1465d', prefix: '-' };
  }
  return { color: '#f1465d', prefix: '-' };
}

function getCategoryName(t) {
  if (typeof t.categoryId === 'object' && t.categoryId?.name) return t.categoryId.name;
  return t.categoryName || 'Unclassified';
}

function getCategoryIcon(t) {
  if (typeof t.categoryId === 'object' && t.categoryId?.icon) return t.categoryId.icon;
  return '📦';
}

function getAccountName(t) {
  if (typeof t.accountId === 'object' && t.accountId?.name) return t.accountId.name;
  return t.account?.name || 'Main';
}

export default function TransactionListItem({
  transaction,
  formatAmount,
  formatDate,
  onPress,
  onEdit,
  onDelete,
}) {
  const { colors } = useTheme();
  const styles = getTypeStyle(transaction);
  const amt = getAmountDisplay(transaction);
  const title = transaction.title || transaction.description || 'Untitled';
  const dateStr = formatDate
    ? formatDate(transaction.date)
    : transaction.date
      ? new Date(transaction.date).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '';

  return (
    <TouchableOpacity
      onPress={() => onPress?.(transaction)}
      activeOpacity={0.7}
      className="py-4 border-b"
      style={{ borderColor: colors.border }}
    >
      <View className="flex-row justify-between items-start mb-3">
        <View className="flex-row items-center gap-3 flex-1 mr-3">
          <View
            className="w-10 h-10 rounded-xl items-center justify-center border"
            style={{ backgroundColor: colors.bg3, borderColor: colors.border }}
          >
            <Text className="text-xl">{getCategoryIcon(transaction)}</Text>
          </View>
          <View className="flex-1">
            <Text
              className="text-sm font-bold leading-tight"
              style={{ color: colors.text }}
              numberOfLines={1}
            >
              {title}
            </Text>
            <View className="flex-row items-center gap-2 mt-1">
              <View
                className="px-1.5 py-0.5 rounded border"
                style={{ backgroundColor: styles.badgeBg, borderColor: `${styles.badgeText}33` }}
              >
                <Text
                  className="text-[8px] font-black tracking-widest"
                  style={{ color: styles.badgeText }}
                >
                  {styles.label}
                </Text>
              </View>
              <Text className="text-[9px] font-bold uppercase" style={{ color: colors.text3 }}>
                {dateStr}
              </Text>
            </View>
          </View>
        </View>
        <View className="items-end">
          <Text className="text-base font-bold font-mono" style={{ color: amt.color }}>
            {amt.prefix}
            {formatAmount(transaction.amount)}
          </Text>
          <Text className="text-[10px] font-bold mt-1" style={{ color: colors.text3 }}>
            {getCategoryName(transaction)}
          </Text>
        </View>
      </View>

      <View className="flex-row items-center justify-between">
        <Text className="text-[9px] font-black uppercase tracking-widest" style={{ color: colors.text3 }}>
          Source:{' '}
          <Text style={{ color: colors.text }}>{getAccountName(transaction)}</Text>
        </Text>
        <View className="flex-row items-center gap-2">
          <TouchableOpacity
            onPress={() => onEdit?.(transaction)}
            className="h-8 w-8 rounded-lg items-center justify-center border"
            style={{ backgroundColor: colors.bg3, borderColor: colors.border }}
          >
            <Pencil size={14} color={colors.text3} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onDelete?.(transaction.id)}
            className="h-8 w-8 rounded-lg items-center justify-center"
            style={{ backgroundColor: 'rgba(239,68,68,0.1)' }}
          >
            <Trash2 size={14} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}
