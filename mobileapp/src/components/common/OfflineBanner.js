import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { WifiOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext';

export default function OfflineBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setIsOffline(!(state.isConnected && state.isInternetReachable !== false));
    });
    return () => unsub();
  }, []);

  if (!isOffline) return null;

  return (
    <View
      style={{ backgroundColor: colors.amber, paddingVertical: 8, paddingHorizontal: 16 }}
      className="flex-row items-center justify-between"
    >
      <View className="flex-row items-center gap-2 flex-1">
        <WifiOff size={16} color="#000" />
        <Text className="text-xs font-bold text-black flex-1">{t('common.offline')}</Text>
      </View>
      <TouchableOpacity onPress={() => NetInfo.refresh()}>
        <Text className="text-xs font-black text-black uppercase">{t('common.retry')}</Text>
      </TouchableOpacity>
    </View>
  );
}
