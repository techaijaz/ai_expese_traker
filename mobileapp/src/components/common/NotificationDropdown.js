import React, { useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, FlatList, ScrollView } from 'react-native';
import { X, Bell } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import useNotifications, { initSocket } from '../../hooks/useNotifications';
import { useTheme } from '../../context/ThemeContext';

export default function NotificationDropdown({ visible, onClose }) {
  const { colors } = useTheme();
  const { notifications, markRead, markAllRead, fetchNotifications } = useNotifications();

  useEffect(() => {
    let socket;
    initSocket(() => fetchNotifications()).then((s) => { socket = s; });
    return () => { socket?.disconnect?.(); };
  }, [fetchNotifications]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/50">
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.bg2, maxHeight: '70%', borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
          <View className="flex-row items-center justify-between px-4 py-4 border-b" style={{ borderColor: colors.border }}>
            <View className="flex-row items-center gap-2">
              <Bell size={18} color={colors.primary} />
              <Text className="text-lg font-black" style={{ color: colors.text }}>Notifications</Text>
            </View>
            <View className="flex-row items-center gap-3">
              <TouchableOpacity onPress={markAllRead}>
                <Text className="text-xs font-bold" style={{ color: colors.primary }}>Mark all read</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose}><X size={20} color={colors.text3} /></TouchableOpacity>
            </View>
          </View>
          <FlatList
            data={notifications}
            keyExtractor={(item) => String(item.id)}
            refreshing={false}
            onRefresh={fetchNotifications}
            ListEmptyComponent={
              <View className="p-8 items-center">
                <Text style={{ color: colors.text3 }}>No notifications</Text>
              </View>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => markRead(item.id)}
                className="px-4 py-3 border-b"
                style={{
                  borderColor: colors.border,
                  backgroundColor: item.isRead ? 'transparent' : `${colors.primary}15`,
                }}
              >
                <Text className="text-sm font-bold" style={{ color: colors.text }}>{item.title}</Text>
                <Text className="text-xs mt-1" style={{ color: colors.text3 }}>{item.message}</Text>
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </View>
    </Modal>
  );
}
