import React, { useState } from 'react';
import { View, Text, Image, Alert } from 'react-native';
import { User, Lock, ShieldCheck, Activity } from 'lucide-react-native';
import SettingsCard, { SettingsInnerBox, SettingsBadge } from '../SettingsCard';
import Input from '../../common/Input';
import Button from '../../common/Button';
import { useAuthContext } from '../../../context/AuthContext';
import { useTheme } from '../../../context/ThemeContext';
import AuthService from '../../../services/AuthService';
import { getUserInitials } from '../../../hooks/useRequireAuth';

const API_BASE = (process.env.EXPO_PUBLIC_API_URL || 'http://192.168.1.16:8080/api/v1').replace('/api/v1', '');

function getAvatarUri(user) {
  if (!user?.avatar) return null;
  if (user.avatar.startsWith('http')) return user.avatar;
  return `${API_BASE.replace(/\/$/, '')}/${user.avatar.replace(/^\//, '')}`;
}

export default function UserIdentitySection() {
  const { user, refreshUser } = useAuthContext();
  const { colors } = useTheme();
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [current, setCurrent] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const isGoogle = user?.loginMethod === 'google' || !!user?.googleId;
  const hasPassword = !!user?.hasPassword;
  const avatarUri = getAvatarUri(user);
  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.name || 'User';

  const savePassword = async () => {
    if (newPwd.length < 8) {
      Alert.alert('Error', 'Password must be at least 8 characters.');
      return;
    }
    if (newPwd !== confirm) {
      Alert.alert('Error', 'Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const payload = { newPassword: newPwd };
      if (hasPassword && !isGoogle) payload.oldPassword = current;
      const res = await AuthService.changePassword(payload);
      if (res.success) {
        await refreshUser();
        setShowChangePwd(false);
        setCurrent('');
        setNewPwd('');
        setConfirm('');
        Alert.alert('Success', 'Password updated successfully!');
      } else {
        Alert.alert('Error', res.message || 'Update failed.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Update failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SettingsCard
      id="user-identity-card"
      icon={User}
      iconColor={colors.primary}
      iconBg={`${colors.primary}18`}
      title="User Identity"
      description="Manage your profile and security credentials"
    >
      <SettingsInnerBox>
        <View className="flex-row items-center gap-4">
          <View className="relative">
            <View
              className="w-20 h-20 rounded-full items-center justify-center overflow-hidden"
              style={{ borderWidth: 4, borderColor: colors.bg3, backgroundColor: `${colors.primary}18` }}
            >
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} className="w-full h-full" />
              ) : (
                <Text className="text-2xl font-black" style={{ color: colors.primary }}>
                  {getUserInitials(user)}
                </Text>
              )}
            </View>
          </View>
          <View className="flex-1">
            <Text className="text-lg font-black" style={{ color: colors.text }}>{displayName}</Text>
            <Text className="text-sm font-medium mt-0.5" style={{ color: colors.text3 }}>{user?.email}</Text>
            <View className="flex-row flex-wrap mt-3">
              <SettingsBadge icon={ShieldCheck} label="Secured" color="#10B981" bg="rgba(16,185,129,0.1)" border="rgba(16,185,129,0.2)" />
              {isGoogle ? (
                <SettingsBadge
                  icon={Lock}
                  label={hasPassword ? 'Local Password Set' : 'Google Only'}
                  color={hasPassword ? '#3B82F6' : '#F59E0B'}
                  bg={hasPassword ? 'rgba(59,130,246,0.1)' : 'rgba(245,158,11,0.1)'}
                  border={hasPassword ? 'rgba(59,130,246,0.2)' : 'rgba(245,158,11,0.2)'}
                />
              ) : null}
              <SettingsBadge icon={Activity} label="Online" color={colors.primary} bg={`${colors.primary}18`} border={`${colors.primary}33`} />
            </View>
          </View>
        </View>
      </SettingsInnerBox>

      {!hasPassword && isGoogle ? (
        <View
          className="p-4 rounded-2xl flex-row items-start gap-3 mt-4"
          style={{ backgroundColor: 'rgba(245,158,11,0.1)', borderWidth: 1, borderColor: 'rgba(245,158,11,0.2)' }}
        >
          <View className="p-2 rounded-lg" style={{ backgroundColor: 'rgba(245,158,11,0.2)' }}>
            <ShieldCheck size={18} color="#F59E0B" />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold uppercase tracking-wider" style={{ color: '#D97706' }}>
              Security Recommendation
            </Text>
            <Text className="text-xs mt-1 leading-relaxed" style={{ color: colors.text3 }}>
              You're currently authenticated via Google. Setting a local password is required for sensitive operations like Data Resets.
            </Text>
          </View>
        </View>
      ) : null}

      {!showChangePwd ? (
        <Button
          variant={!hasPassword && isGoogle ? 'primary' : 'outline'}
          onPress={() => setShowChangePwd(true)}
          className="mt-4"
          icon={<Lock size={16} color={!hasPassword && isGoogle ? '#FFF' : colors.text} />}
          textClassName={!hasPassword && isGoogle ? '' : 'normal-case'}
        >
          {!hasPassword && isGoogle ? 'Complete Security Setup' : 'Change Password'}
        </Button>
      ) : (
        <View
          className="mt-4 p-4 rounded-2xl"
          style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border }}
        >
          {hasPassword && !isGoogle ? (
            <Input label="Current Password" value={current} onChangeText={setCurrent} secureTextEntry placeholder="••••••••" />
          ) : null}
          <Input label="New Password" value={newPwd} onChangeText={setNewPwd} secureTextEntry placeholder="Min. 8 characters" />
          <Input label="Confirm New Password" value={confirm} onChangeText={setConfirm} secureTextEntry placeholder="••••••••" />
          <View className="flex-row gap-3 mt-2">
            <Button variant="ghost" onPress={() => setShowChangePwd(false)} className="flex-1" textClassName="normal-case">
              Cancel
            </Button>
            <Button onPress={savePassword} loading={loading} className="flex-[2]" textClassName="normal-case">
              Save Password
            </Button>
          </View>
        </View>
      )}
    </SettingsCard>
  );
}
