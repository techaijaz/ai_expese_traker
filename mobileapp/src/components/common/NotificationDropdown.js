import React, { useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, FlatList, ActivityIndicator } from 'react-native';
import { X, Bell, CheckCircle, XCircle } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import useNotifications, { initSocket } from '../../hooks/useNotifications';
import useExpenses from '../../hooks/useExpenses';
import { useTheme } from '../../context/ThemeContext';

function parseActionMessage(message) {
  try {
    return JSON.parse(message);
  } catch {
    return null;
  }
}

export default function NotificationDropdown({ visible, onClose }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { refresh } = useExpenses();
  const {
    notifications,
    isLoading,
    markRead,
    markAllRead,
    fetchNotifications,
    addLiveNotification,
    approveSms,
    rejectSms,
  } = useNotifications();
  const [actionLoading, setActionLoading] = React.useState(null);

  useEffect(() => {
    let socket;
    initSocket((data) => addLiveNotification(data)).then((s) => { socket = s; });
    return () => { socket?.disconnect?.(); };
  }, [addLiveNotification]);

  const handleApprove = async (pendingSmsId) => {
    setActionLoading(pendingSmsId);
    try {
      await approveSms(pendingSmsId);
      await refresh();
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (pendingSmsId) => {
    setActionLoading(pendingSmsId);
    try {
      await rejectSms(pendingSmsId);
    } finally {
      setActionLoading(null);
    }
  };

  const renderItem = ({ item }) => {
    const isAction = item.type === 'ACTION';
    const parsed = isAction ? parseActionMessage(item.message) : null;
    const isBusy = actionLoading === parsed?.pendingSmsId;

    return (
      <TouchableOpacity
        onPress={() => !isAction && markRead(item.publicId)}
        className="px-4 py-3 border-b"
        style={{
          borderColor: colors.border,
          backgroundColor: item.isRead ? 'transparent' : `${colors.primary}15`,
        }}
      >
        <Text className="text-sm font-bold" style={{ color: colors.text }}>{item.title}</Text>

        {isAction && parsed ? (
          <View className="mt-2">
            <View
              className="rounded-xl p-3"
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
            >
              <View className="flex-row justify-between items-center">
                <Text className="text-xs font-bold flex-1 mr-2" style={{ color: colors.text }}>
                  {parsed.merchant}
                </Text>
                <Text
                  className="text-xs font-black"
                  style={{ color: parsed.type === 'expense' ? '#EF4444' : '#22C55E' }}
                >
                  {parsed.type === 'expense' ? '-' : '+'}₹{parsed.amount}
                </Text>
              </View>
              <Text className="text-[10px] mt-1" style={{ color: colors.text3 }} numberOfLines={2}>
                {parsed.smsContent}
              </Text>
              {parsed.accountName ? (
                <Text className="text-[10px] mt-1" style={{ color: colors.text3 }}>
                  {t('sms.via_account', { account: parsed.accountName })}
                </Text>
              ) : null}
            </View>

            {!item.isRead ? (
              <View className="flex-row gap-2 mt-2">
                <TouchableOpacity
                  onPress={() => handleApprove(parsed.pendingSmsId)}
                  disabled={isBusy}
                  className="flex-1 flex-row items-center justify-center gap-1 py-2 rounded-xl"
                  style={{ backgroundColor: colors.primary, opacity: isBusy ? 0.6 : 1 }}
                >
                  {isBusy ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <CheckCircle size={14} color="#fff" />
                      <Text className="text-xs font-bold text-white">{t('sms.confirm')}</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleReject(parsed.pendingSmsId)}
                  disabled={isBusy}
                  className="flex-1 flex-row items-center justify-center gap-1 py-2 rounded-xl"
                  style={{ backgroundColor: `${colors.border}80`, opacity: isBusy ? 0.6 : 1 }}
                >
                  <XCircle size={14} color={colors.text3} />
                  <Text className="text-xs font-bold" style={{ color: colors.text3 }}>{t('sms.discard')}</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        ) : (
          <Text className="text-xs mt-1" style={{ color: colors.text3 }}>{item.message}</Text>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/50">
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.bg2, maxHeight: '70%', borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
          <View className="flex-row items-center justify-between px-4 py-4 border-b" style={{ borderColor: colors.border }}>
            <View className="flex-row items-center gap-2">
              <Bell size={18} color={colors.primary} />
              <Text className="text-lg font-black" style={{ color: colors.text }}>{t('sms.notifications')}</Text>
            </View>
            <View className="flex-row items-center gap-3">
              <TouchableOpacity onPress={markAllRead}>
                <Text className="text-xs font-bold" style={{ color: colors.primary }}>{t('sms.mark_all_read')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose}><X size={20} color={colors.text3} /></TouchableOpacity>
            </View>
          </View>
          <FlatList
            data={notifications}
            keyExtractor={(item) => String(item.publicId || item.id)}
            refreshing={isLoading}
            onRefresh={fetchNotifications}
            ListEmptyComponent={
              <View className="p-8 items-center">
                <Text style={{ color: colors.text3 }}>{t('sms.no_notifications')}</Text>
              </View>
            }
            renderItem={renderItem}
          />
        </SafeAreaView>
      </View>
    </Modal>
  );
}
