import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { ArrowUpRight, ArrowDownLeft } from 'lucide-react-native';

/**
 * TransactionCard — extensible transaction list item (OCP).
 * Extend via props without modifying the core card logic.
 *
 * Props:
 *  - transaction: { id, description, amount, type, categoryName, date }
 *  - onPress: callback
 *  - formatAmount: formatter function
 */
export default function TransactionCard({ transaction, onPress, formatAmount }) {
  const isIncome = transaction.type === 'income';

  return (
    <TouchableOpacity
      onPress={() => onPress?.(transaction)}
      activeOpacity={0.7}
      className="flex-row items-center bg-surface border border-border rounded-xl px-4 py-3 mb-2"
    >
      {/* Icon */}
      <View
        className={`w-10 h-10 rounded-xl items-center justify-center mr-3 ${
          isIncome ? 'bg-green/10' : 'bg-red/10'
        }`}
      >
        {isIncome ? (
          <ArrowDownLeft size={18} color="#22C55E" />
        ) : (
          <ArrowUpRight size={18} color="#EF4444" />
        )}
      </View>

      {/* Details */}
      <View className="flex-1">
        <Text className="text-sm font-bold text-text" numberOfLines={1}>
          {transaction.title || transaction.description || 'Untitled'}
        </Text>
        <Text className="text-[10px] text-text3 uppercase tracking-wider mt-0.5">
          {transaction.categoryId?.name || transaction.categoryName || 'Uncategorized'}
        </Text>
      </View>

      {/* Amount */}
      <View className="items-end">
        <Text
          className={`text-sm font-black ${isIncome ? 'text-green' : 'text-red'}`}
        >
          {isIncome ? '+' : '-'}
          {formatAmount ? formatAmount(Math.abs(transaction.amount)) : Math.abs(transaction.amount)}
        </Text>
        <Text className="text-[9px] text-text3 mt-0.5">
          {transaction.date
            ? new Date(transaction.date).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
              })
            : ''}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
