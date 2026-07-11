import React from 'react';
import { View, Text } from 'react-native';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react-native';

/**
 * KpiCard — Premium KPI stat card (OCP).
 * Upgraded to match the exact visual style of the web PremiumKpiCard.
 *
 * Props:
 *  - title: string
 *  - value: string | number
 *  - trend: { value, direction: 'up'|'down'|'neutral', sentiment: 'positive'|'negative' }
 *  - icon: Lucide icon component
 *  - color: 'blue' | 'green' | 'red' | 'amber' | 'purple'
 */

const COLOR_MAP = {
  blue: {
    text: '#3B82F6',
    bg: 'bg-[#3B82F6]/10',
    border: 'border-[#3B82F6]/20',
    bar: 'bg-[#3B82F6]',
  },
  green: {
    text: '#10B981',
    bg: 'bg-[#10B981]/10',
    border: 'border-[#10B981]/20',
    bar: 'bg-[#10B981]',
  },
  red: {
    text: '#EF4444',
    bg: 'bg-[#EF4444]/10',
    border: 'border-[#EF4444]/20',
    bar: 'bg-[#EF4444]',
  },
  amber: {
    text: '#F59E0B',
    bg: 'bg-[#F59E0B]/10',
    border: 'border-[#F59E0B]/20',
    bar: 'bg-[#F59E0B]',
  },
  purple: {
    text: '#8B5CF6',
    bg: 'bg-[#8B5CF6]/10',
    border: 'border-[#8B5CF6]/20',
    bar: 'bg-[#8B5CF6]',
  },
};

export default function KpiCard({
  title,
  value,
  trend,
  icon: Icon,
  color = 'blue',
  className = '',
}) {
  const c = COLOR_MAP[color] || COLOR_MAP.blue;
  const isPositive = trend?.sentiment === 'positive' || trend?.direction === 'up';
  const isNegative = trend?.sentiment === 'negative' || trend?.direction === 'down';

  return (
    <View
      className={`bg-surface border border-border/40 rounded-2xl p-5 relative overflow-hidden ${className}`}
      style={{
        shadowColor: c.text,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 12,
        elevation: 2,
      }}
    >
      {/* Header Row */}
      <View className="flex-row items-center justify-between mb-4">
        <Text className="text-[10px] font-black uppercase tracking-[0.15em] text-text3">
          {title}
        </Text>
        {Icon && (
          <View
            className={`w-11 h-11 rounded-2xl border ${c.bg} ${c.border} items-center justify-center`}
          >
            <Icon size={20} color={c.text} />
          </View>
        )}
      </View>

      {/* Main Value */}
      <Text className="text-3xl font-black text-text tracking-tighter leading-none mb-3">
        {value}
      </Text>

      {/* Trend Row */}
      {trend && (
        <View className="flex-row items-center flex-wrap gap-2">
          <View
            className={`flex-row items-center gap-1 px-2.5 py-1 rounded-full border ${
              isPositive
                ? 'bg-green/10 border-green/20'
                : isNegative
                  ? 'bg-red/10 border-red/20'
                  : 'bg-bg3 border-border'
            }`}
          >
            {trend.direction === 'up' && <TrendingUp size={11} color="#22C55E" />}
            {trend.direction === 'down' && <TrendingDown size={11} color="#EF4444" />}
            <Text
              className={`text-[10px] font-bold tracking-wider ${
                isPositive ? 'text-green' : isNegative ? 'text-red' : 'text-text3'
              }`}
            >
              {trend.value}
            </Text>
          </View>

          {trend.label && (
            <Text className="text-[10px] font-medium text-text3 italic">
              {trend.label}
            </Text>
          )}
        </View>
      )}

      {/* Bottom accent progress line */}
      <View className={`absolute bottom-0 left-0 right-0 h-[3px] ${c.bar}`} />
    </View>
  );
}
