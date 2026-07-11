import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Settings as SettingsIcon,
  LogOut,
  User,
  CreditCard,
  Palette,
  Globe,
  Download,
  Activity,
  Tags,
  Users,
  ShieldAlert,
  ChevronRight
} from 'lucide-react-native';
import useAuth from '../../src/hooks/useAuth';

/**
 * SettingsScreen (Mirrors Frontend Settings.jsx) — pure presentation (SRP).
 * Provides access to configuration and preferences.
 */
export default function SettingsScreen() {
  const { user, handleLogout, isLoading } = useAuth();

  const onLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: handleLogout },
    ]);
  };

  const SettingItem = ({ icon: Icon, label, description, color = '#6B6B80', isDestructive = false }) => (
    <TouchableOpacity className={`flex-row items-center px-4 py-4 border-b border-border/50 ${isDestructive ? 'bg-red-500/5' : 'bg-surface'}`}>
      <View className={`w-10 h-10 rounded-xl items-center justify-center mr-4`} style={{ backgroundColor: `${color}15` }}>
        <Icon size={20} color={color} />
      </View>
      <View className="flex-1">
        <Text className={`text-sm font-bold ${isDestructive ? 'text-red-500' : 'text-text'}`}>{label}</Text>
        {description && (
          <Text className={`text-[10px] mt-0.5 ${isDestructive ? 'text-red-400' : 'text-text3'}`}>{description}</Text>
        )}
      </View>
      <ChevronRight size={16} color={isDestructive ? '#EF4444' : '#6B6B80'} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Header */}
        <View className="flex-row items-center gap-3 px-4 mb-6 mt-4">
          <View className="w-12 h-12 rounded-2xl bg-accent/20 items-center justify-center">
            <SettingsIcon size={22} color="#7C5CFC" />
          </View>
          <View>
            <Text className="text-2xl font-black text-text tracking-tight">
              Settings
            </Text>
            <Text className="text-[10px] uppercase tracking-widest text-text3 font-bold mt-0.5">
              Configuration & Preferences
            </Text>
          </View>
        </View>

        {/* Profile Card */}
        <View className="px-4 mb-6">
          <View className="bg-surface border border-border rounded-2xl p-4">
            <View className="flex-row items-center gap-4">
              <View className="w-12 h-12 rounded-xl bg-accent/20 items-center justify-center">
                <User size={24} color="#7C5CFC" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-black text-text">
                  {user?.name || 'User'}
                </Text>
                <Text className="text-xs text-text3 mt-0.5" numberOfLines={1}>
                  {user?.email || ''}
                </Text>
              </View>
              <View className="bg-bg3 border border-border rounded-lg px-2 py-1">
                <Text className="text-[9px] uppercase tracking-wider text-accent font-black">
                  {user?.plan || 'Free'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Settings List */}
        <View className="border-t border-border/50">
          <SettingItem icon={User} label="User Identity" description="Profile and account details" color="#3B82F6" />
          <SettingItem icon={Palette} label="Appearance" description="Theme and visual preferences" color="#8B5CF6" />
          <SettingItem icon={Globe} label="Regional Specs" description="Currency and localization" color="#10B981" />
          <SettingItem icon={Download} label="Data Export" description="Download your financial data" color="#06B6D4" />
          <SettingItem icon={Activity} label="System Metrics" description="App performance and storage" color="#8B5CF6" />
          <SettingItem icon={Tags} label="Taxonomy" description="Manage categories and tags" color="#EC4899" />
          <SettingItem icon={Users} label="Counterparties" description="Payees and payers" color="#3B82F6" />
          
          <SettingItem 
            icon={ShieldAlert} 
            label="Protocol Override" 
            description="Hard reset and purge all data" 
            color="#EF4444" 
            isDestructive 
          />
        </View>

        {/* Sign Out Button */}
        <View className="px-4 mt-8">
          <TouchableOpacity
            onPress={onLogout}
            activeOpacity={0.8}
            disabled={isLoading}
            className="flex-row items-center justify-center bg-red/10 border border-red/20 py-3.5 rounded-xl gap-2"
          >
            <LogOut size={16} color="#EF4444" />
            <Text className="text-xs font-black text-red uppercase tracking-wider">
              Sign Out
            </Text>
          </TouchableOpacity>
        </View>

        {/* App Version */}
        <Text className="text-center text-[9px] text-text3 uppercase tracking-widest mt-6 opacity-40">
          Capistat Mobile v1.0.0
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
