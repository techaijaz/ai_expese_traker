import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Bell, Calendar } from 'lucide-react-native';
import { useAuthContext } from '../../context/AuthContext';
import { getUserInitials } from '../../hooks/useRequireAuth';
import { useTheme } from '../../context/ThemeContext';
import useNotifications from '../../hooks/useNotifications';
import NotificationDropdown from './NotificationDropdown';
import AvatarDropdown from './AvatarDropdown';
import AppLogo from './AppLogo';

const ICON_BUTTON_SIZE = 48;
const ICON_SIZE = 24;

export default function AppHeader({ title, onCalendarPress }) {
  const { user } = useAuthContext();
  const { colors } = useTheme();
  const { unreadCount } = useNotifications();
  const [notifOpen, setNotifOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);

  return (
    <>
      <View className="flex-row items-center justify-between mb-6">
        <AppLogo subtitle={title} />
        <View className="flex-row items-center gap-3">
          {onCalendarPress && (
            <TouchableOpacity
              onPress={onCalendarPress}
              className="rounded-full items-center justify-center"
              style={{
                width: ICON_BUTTON_SIZE,
                height: ICON_BUTTON_SIZE,
                backgroundColor: `${colors.primary}20`,
              }}
            >
              <Calendar size={ICON_SIZE} color={colors.primary} strokeWidth={2.2} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setNotifOpen(true)}
            className="rounded-full items-center justify-center"
            style={{
              width: ICON_BUTTON_SIZE,
              height: ICON_BUTTON_SIZE,
              backgroundColor: `${colors.primary}12`,
            }}
          >
            <Bell size={ICON_SIZE} color={colors.text3} strokeWidth={2.2} />
            {unreadCount > 0 ? (
              <View
                className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full items-center justify-center px-1"
                style={{ backgroundColor: '#EF4444' }}
              >
                <Text className="text-[10px] font-black text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setAvatarOpen(true)}>
            <View
              className="rounded-full items-center justify-center overflow-hidden border-2"
              style={{
                width: ICON_BUTTON_SIZE,
                height: ICON_BUTTON_SIZE,
                backgroundColor: colors.primary,
                borderColor: `${colors.primary}40`,
              }}
            >
              <Text className="text-white text-sm font-black uppercase">{getUserInitials(user)}</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
      <NotificationDropdown visible={notifOpen} onClose={() => setNotifOpen(false)} />
      <AvatarDropdown visible={avatarOpen} onClose={() => setAvatarOpen(false)} />
    </>
  );
}
