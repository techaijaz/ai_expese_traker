import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, ArrowLeftRight, Building2, Tags, Wallet, RefreshCcw, Handshake, Users,
  TrendingUp, FileText, BarChart3, Settings, ShieldCheck, LogOut, UserPlus, MessageSquare,
} from 'lucide-react-native';
import { useAuthContext } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import AppHeader from '../../src/components/common/AppHeader';
import Chatbot from '../../src/components/common/Chatbot';

const CIRCLE_SIZE = 64;
const ICON_SIZE = 26;

export default function MoreScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { user, logout } = useAuthContext();
  const { colors } = useTheme();

  const onLogout = () => {
    Alert.alert(t('common.logout'), 'Are you sure you want to sign out?', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.logout'), style: 'destructive', onPress: logout },
    ]);
  };

  const SectionTitle = ({ title }) => (
    <Text
      className="text-[10px] font-black uppercase px-4 mt-6 mb-3 tracking-widest"
      style={{ color: `${colors.text3}80` }}
    >
      {title}
    </Text>
  );

  const CircularMenuItem = ({ icon: Icon, label, route, color }) => (
    <TouchableOpacity
      onPress={() => router.push(route)}
      className="items-center mb-5"
      style={{ width: '33.33%' }}
      activeOpacity={0.7}
    >
      <View
        className="rounded-full items-center justify-center mb-2"
        style={{
          width: CIRCLE_SIZE,
          height: CIRCLE_SIZE,
          backgroundColor: `${color}18`,
          borderWidth: 2,
          borderColor: `${color}30`,
        }}
      >
        <View
          className="rounded-full items-center justify-center"
          style={{
            width: CIRCLE_SIZE - 14,
            height: CIRCLE_SIZE - 14,
            backgroundColor: color,
          }}
        >
          <Icon size={ICON_SIZE} color="#FFFFFF" strokeWidth={2.2} />
        </View>
      </View>
      <Text
        className="text-[11px] font-bold text-center px-1"
        style={{ color: colors.text }}
        numberOfLines={2}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  const MenuGrid = ({ items }) => (
    <View className="flex-row flex-wrap px-2">
      {items.map((item) => (
        <CircularMenuItem key={item.route} {...item} />
      ))}
    </View>
  );

  const mainItems = [
    { icon: LayoutDashboard, label: t('common.dashboard'), route: '/(tabs)/dashboard', color: '#7C5CFC' },
    { icon: ArrowLeftRight, label: t('common.transactions'), route: '/(tabs)/transactions', color: '#3B82F6' },
    { icon: Building2, label: t('common.accounts'), route: '/accounts', color: '#0EA5E9' },
    { icon: Tags, label: t('common.categories'), route: '/categories', color: '#EC4899' },
    { icon: UserPlus, label: t('settings.counterparties'), route: '/counterparties', color: '#3B82F6' },
  ];

  const financeItems = [
    { icon: Wallet, label: t('common.budget'), route: '/budget', color: '#10B981' },
    { icon: RefreshCcw, label: t('common.recurring'), route: '/recurring', color: '#8B5CF6' },
    { icon: Handshake, label: t('common.loans'), route: '/loans', color: '#F59E0B' },
    { icon: Users, label: t('common.bill_split'), route: '/split', color: '#06B6D4' },
    { icon: TrendingUp, label: t('common.net_worth'), route: '/net-worth', color: '#22C55E' },
  ];

  const insightItems = [
    { icon: FileText, label: t('common.reports'), route: '/(tabs)/analytics', color: '#6366F1' },
    { icon: BarChart3, label: t('common.analysis'), route: '/analysis', color: '#A855F7' },
    { icon: Settings, label: t('common.settings'), route: '/(tabs)/settings', color: '#64748B' },
    ...(Platform.OS === 'android'
      ? [{ icon: MessageSquare, label: t('sms.import_title'), route: '/settings/sms-import', color: '#10B981' }]
      : []),
  ];

  const adminItems = user?.role === 'admin'
    ? [
        { icon: ShieldCheck, label: 'Admin Dashboard', route: '/admin/dashboard', color: '#EF4444' },
        { icon: Users, label: 'User Management', route: '/admin/users', color: '#3B82F6' },
      ]
    : [];

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="px-4 mt-4">
          <AppHeader title={t('common.more')} />
        </View>

        <SectionTitle title={t('common.main')} />
        <MenuGrid items={mainItems} />

        <SectionTitle title={t('common.finance')} />
        <MenuGrid items={financeItems} />

        <SectionTitle title={t('common.insights')} />
        <MenuGrid items={insightItems} />

        {adminItems.length > 0 && (
          <>
            <SectionTitle title={t('common.admin')} />
            <MenuGrid items={adminItems} />
          </>
        )}

        <View className="px-4 mt-4">
          <TouchableOpacity
            onPress={onLogout}
            className="flex-row items-center justify-center gap-2 py-4 rounded-2xl"
            style={{ backgroundColor: `${colors.border}40` }}
            activeOpacity={0.7}
          >
            <View
              className="rounded-full items-center justify-center"
              style={{ width: 40, height: 40, backgroundColor: '#EF444418' }}
            >
              <LogOut size={18} color="#EF4444" />
            </View>
            <Text className="text-sm font-bold" style={{ color: '#EF4444' }}>{t('common.logout')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      <Chatbot />
    </SafeAreaView>
  );
}
