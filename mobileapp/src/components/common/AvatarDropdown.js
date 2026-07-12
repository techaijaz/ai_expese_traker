import React from 'react';
import { View, Text, Modal, TouchableOpacity, Alert } from 'react-native';
import { Settings, LogOut, User, ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { getUserInitials } from '../../hooks/useRequireAuth';

export default function AvatarDropdown({ visible, onClose }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { user, logout } = useAuthContext();
  const { colors } = useTheme();

  const navigate = (route) => {
    onClose();
    setTimeout(() => router.push(route), 150);
  };

  const onLogout = () => {
    onClose();
    Alert.alert(t('common.logout'), 'Are you sure you want to sign out?', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.logout'), style: 'destructive', onPress: logout },
    ]);
  };

  const MenuItem = ({ icon: Icon, label, onPress, color }) => (
    <TouchableOpacity
      onPress={onPress}
      className="flex-row items-center px-4 py-3.5 border-b"
      style={{ borderColor: colors.border }}
    >
      <View
        className="w-9 h-9 rounded-xl items-center justify-center mr-3"
        style={{ backgroundColor: `${color || colors.primary}18` }}
      >
        <Icon size={18} color={color || colors.primary} />
      </View>
      <Text className="flex-1 text-sm font-bold" style={{ color: colors.text }}>{label}</Text>
      <ChevronRight size={16} color={colors.text3} />
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose} className="flex-1 bg-black/40">
        <View className="items-end px-4 pt-14">
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            <View
              className="rounded-2xl overflow-hidden shadow-lg min-w-[220px]"
              style={{ backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.border }}
            >
              <View className="flex-row items-center gap-3 px-4 py-4 border-b" style={{ borderColor: colors.border }}>
                <View
                  className="w-10 h-10 rounded-full items-center justify-center"
                  style={{ backgroundColor: colors.primary }}
                >
                  <Text className="text-white text-sm font-black uppercase">{getUserInitials(user)}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-black" style={{ color: colors.text }} numberOfLines={1}>
                    {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.name || 'User'}
                  </Text>
                  <Text className="text-[10px] mt-0.5" style={{ color: colors.text3 }} numberOfLines={1}>
                    {user?.email || ''}
                  </Text>
                </View>
              </View>

              <MenuItem
                icon={User}
                label={t('settings.identity')}
                onPress={() => navigate('/(tabs)/settings')}
                color="#3B82F6"
              />
              <MenuItem
                icon={Settings}
                label={t('common.settings')}
                onPress={() => navigate('/(tabs)/settings')}
                color="#7C5CFC"
              />
              <TouchableOpacity
                onPress={onLogout}
                className="flex-row items-center px-4 py-3.5 gap-3"
              >
                <LogOut size={18} color="#EF4444" />
                <Text className="text-sm font-bold text-red-500">{t('common.logout')}</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}
