import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Pressable,
} from 'react-native';
import {
  MoreVertical,
  Star,
  Edit,
  Trash2,
  Play,
  Pause,
  ChevronDown,
  ChevronUp,
  CalendarDays,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { getTypeConfig, getBillingCycleDates } from '../../utils/accountTypes';

function AccountMenu({ visible, onClose, actions, colors }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} onPress={onClose}>
        <Pressable
          className="rounded-t-3xl px-4 pt-3 pb-8"
          style={{ backgroundColor: colors.bg2, borderTopWidth: 1, borderColor: colors.border }}
          onPress={(e) => e.stopPropagation()}
        >
          <View className="w-12 h-1.5 rounded-full self-center mb-4" style={{ backgroundColor: colors.bg3 }} />
          {actions.map((action, idx) => (
            <TouchableOpacity
              key={action.label}
              onPress={() => {
                onClose();
                action.onPress();
              }}
              disabled={action.disabled}
              className="flex-row items-center gap-3 py-3.5 px-2"
              style={{
                opacity: action.disabled ? 0.4 : 1,
                borderBottomWidth: idx < actions.length - 1 ? 1 : 0,
                borderColor: colors.border,
              }}
            >
              {action.icon}
              <Text className="text-sm font-semibold" style={{ color: action.color || colors.text }}>
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function AccountCard({
  account,
  formatAmount,
  onSetDefault,
  onToggleActive,
  onEdit,
  onDelete,
}) {
  const { colors } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);

  const cfg = getTypeConfig(account.type);
  const balanceInt = Number(account.balance || 0);
  const isInactive = !Number(account.isActive);
  const isDefault = Number(account.isDefault) === 1;
  const isCash = account.type === 'CASH';

  const cycle =
    account.type === 'CREDIT_CARD' && account.statementDay && account.dueDay
      ? getBillingCycleDates(account.statementDay, account.dueDay)
      : null;

  const menuActions = [
    {
      label: Number(account.isActive) === 1 ? 'Set Inactive' : 'Set Active',
      icon:
        Number(account.isActive) === 1 ? (
          <Pause size={16} color="#EF4444" />
        ) : (
          <Play size={16} color="#22C55E" />
        ),
      color: Number(account.isActive) === 1 ? '#EF4444' : '#22C55E',
      disabled: isCash && Number(account.isActive) === 1,
      onPress: onToggleActive,
    },
    ...(account.type !== 'INVESTMENT'
      ? [
          {
            label: isDefault ? 'Default Account' : 'Set as Default',
            icon: <Star size={16} color={isDefault ? '#F59E0B' : colors.text2} fill={isDefault ? '#F59E0B' : 'none'} />,
            disabled:
              isDefault ||
              (account.type === 'CREDIT_CARD' && account.creditCardType !== 'RUPAY'),
            onPress: onSetDefault,
          },
        ]
      : []),
    {
      label: 'Edit Account',
      icon: <Edit size={16} color={colors.accent} />,
      color: colors.accent,
      onPress: onEdit,
    },
    ...(!isCash
      ? [
          {
            label: 'Delete Account',
            icon: <Trash2 size={16} color="#EF4444" />,
            color: '#EF4444',
            onPress: onDelete,
          },
        ]
      : []),
  ];

  return (
    <View
      className="rounded-2xl p-4 mb-3 border"
      style={{
        backgroundColor: colors.bg2,
        borderColor: isDefault ? colors.accent : colors.border,
        opacity: isInactive ? 0.55 : 1,
      }}
    >
      {isInactive && (
        <View
          className="absolute top-2.5 self-center px-2 py-0.5 rounded-md z-10"
          style={{ backgroundColor: colors.bg3, borderWidth: 1, borderColor: colors.border }}
        >
          <Text className="text-[9px] font-bold uppercase tracking-widest" style={{ color: colors.text3 }}>
            INACTIVE
          </Text>
        </View>
      )}

      <View className="flex-row items-center justify-between mb-3">
        <View
          className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-lg border"
          style={{ backgroundColor: cfg.badgeBg, borderColor: cfg.badgeBorder }}
        >
          <Text className="text-sm">{cfg.emoji}</Text>
          <Text className="text-[10px] font-bold uppercase tracking-wider" style={{ color: cfg.balanceColor }}>
            {cfg.label}
          </Text>
        </View>
        <TouchableOpacity onPress={() => setMenuOpen(true)} className="p-1.5 rounded-lg" hitSlop={8}>
          <MoreVertical size={16} color={colors.text2} />
        </TouchableOpacity>
      </View>

      <Text className="text-[15px] font-bold mb-1 pr-6" style={{ color: colors.text }} numberOfLines={1}>
        {account.name}
        {isDefault && (
          <Text className="text-[9px] font-bold uppercase" style={{ color: '#F59E0B' }}>
            {' '}★ Default
          </Text>
        )}
      </Text>

      <Text className="text-xs mb-3" style={{ color: colors.text3 }}>
        {account.type === 'CASH'
          ? 'Always available'
          : account.accountNumber
            ? `•••• •••• •••• ${account.accountNumber}`
            : '—'}
      </Text>

      <View className="flex-row items-end justify-between">
        <Text className="text-[22px] font-black" style={{ color: cfg.balanceColor }}>
          {cfg.isNegative
            ? `${formatAmount(Math.abs(balanceInt))}${balanceInt < 0 ? ' Owed' : ''}`
            : formatAmount(balanceInt)}
        </Text>

        {cycle && (
          <TouchableOpacity
            onPress={() => setInsightsOpen((v) => !v)}
            className="flex-row items-center gap-1 px-2 py-1 rounded-lg"
            style={{ backgroundColor: `${colors.accent}18` }}
          >
            <Text className="text-[10px] font-bold" style={{ color: colors.accent }}>
              Insights
            </Text>
            {insightsOpen ? (
              <ChevronUp size={12} color={colors.accent} />
            ) : (
              <ChevronDown size={12} color={colors.accent} />
            )}
          </TouchableOpacity>
        )}
      </View>

      {cfg.isNegative && account.creditLimit > 0 && (
        <Text className="text-[11px] mt-1.5" style={{ color: colors.text3 }}>
          Limit: {formatAmount(account.creditLimit)}
        </Text>
      )}

      {account.type === 'INVESTMENT' && (
        <View className="flex-row gap-4 mt-3 pt-3 border-t" style={{ borderColor: `${colors.border}80` }}>
          <View>
            <Text className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: colors.text3 }}>
              Invested
            </Text>
            <Text className="text-xs font-semibold" style={{ color: colors.text2 }}>
              {formatAmount(account.investedAmount || 0)}
            </Text>
          </View>
          <View>
            <Text className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: colors.text3 }}>
              Current
            </Text>
            <Text
              className="text-sm font-black"
              style={{
                color:
                  Number(account.balance || 0) >= Number(account.investedAmount || 0)
                    ? colors.green
                    : colors.red,
              }}
            >
              {formatAmount(account.balance || 0)}
            </Text>
          </View>
        </View>
      )}

      {cycle && insightsOpen && (
        <View className="mt-3 pt-3 border-t gap-3" style={{ borderColor: `${colors.border}80` }}>
          <View>
            <View className="flex-row justify-between mb-1">
              <Text className="text-[9px] font-medium" style={{ color: colors.text3 }}>
                Last: {cycle.lastStatementStr}
              </Text>
              <Text className="text-[9px] font-medium" style={{ color: colors.text3 }}>
                Next: {cycle.nextStatementStr}
              </Text>
            </View>
            <View className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: colors.bg3 }}>
              <View
                className="h-full rounded-full"
                style={{ width: `${cycle.progressPercent}%`, backgroundColor: '#3B82F6' }}
              />
            </View>
          </View>

          <View
            className="flex-row justify-between items-center px-3 py-2 rounded-xl"
            style={{ backgroundColor: 'rgba(239,68,68,0.1)' }}
          >
            <View className="flex-row items-center gap-2">
              <CalendarDays size={14} color="#EF4444" />
              <Text className="text-xs font-semibold" style={{ color: '#EF4444' }}>
                Payment Due
              </Text>
            </View>
            <View className="flex-row items-center gap-2">
              <Text className="text-xs font-bold" style={{ color: colors.text }}>
                {cycle.dueDateStr}
              </Text>
              <View className="px-1.5 py-0.5 rounded" style={{ backgroundColor: '#EF4444' }}>
                <Text className="text-[9px] font-bold text-white">
                  {cycle.daysToDue === 0
                    ? 'Today'
                    : cycle.daysToDue === 1
                      ? 'Tomorrow'
                      : `In ${cycle.daysToDue}d`}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}

      <AccountMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        actions={menuActions}
        colors={colors}
      />
    </View>
  );
}
