import React, { useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { ShieldAlert } from 'lucide-react-native';
import SettingsCard, { SettingsInnerBox } from '../SettingsCard';
import Input from '../../common/Input';
import Button from '../../common/Button';
import { useAuthContext } from '../../../context/AuthContext';
import { useTheme } from '../../../context/ThemeContext';
import SettingsService from '../../../services/SettingsService';
import AuthService from '../../../services/AuthService';

export default function ProtocolOverrideSection() {
  const { user, refreshUser } = useAuthContext();
  const { colors } = useTheme();
  const [password, setPassword] = useState('');
  const [showSetPwd, setShowSetPwd] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const isGoogle = user?.loginMethod === 'google' || !!user?.googleId;
  const hasPassword = !!user?.hasPassword;

  const executeReset = async () => {
    if (!password.trim()) {
      Alert.alert('Error', 'Please enter your password.');
      return;
    }
    setLoading(true);
    try {
      const res = await SettingsService.hardReset(password);
      if (res.success) {
        Alert.alert('Success', 'System reset successful. All data purged.');
        setPassword('');
      } else {
        Alert.alert('Error', res.message || 'Reset failed.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Reset failed. Please check your password.');
    } finally {
      setLoading(false);
    }
  };

  const handleHardReset = () => {
    if (!hasPassword && isGoogle) {
      setShowSetPwd(true);
      return;
    }
    Alert.alert(
      'Protocol Override',
      'Executing a hard reset will permanently purge all ledger entries, taxonomies, accounts, and counterparty metadata. This action is IRREVERSIBLE.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Execute Purge', style: 'destructive', onPress: executeReset },
      ],
    );
  };

  const setPasswordAndReset = async () => {
    if (newPassword.length < 8) {
      Alert.alert('Error', 'Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      const res = await AuthService.changePassword({ newPassword });
      if (res.success) {
        await refreshUser();
        setShowSetPwd(false);
        setNewPassword('');
        setTimeout(() => handleHardReset(), 300);
      } else {
        Alert.alert('Error', res.message || 'Failed to set password.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to set password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SettingsCard
      icon={ShieldAlert}
      iconColor="#F43F5E"
      iconBg="rgba(244,63,94,0.1)"
      title="Protocol Override"
      description="Purge all local and cloud data modules"
      variant="danger"
    >
      <SettingsInnerBox>
        <Text className="text-xs font-medium leading-relaxed" style={{ color: colors.text3 }}>
          Executing a hard reset will permanently purge all ledger entries, taxonomies, accounts, and counterparty metadata. This action is{' '}
          <Text className="font-bold uppercase" style={{ color: '#F43F5E' }}>Irreversible</Text>.
        </Text>
      </SettingsInnerBox>

      {showSetPwd ? (
        <View className="mt-4">
          <Text className="text-xs mb-2" style={{ color: colors.text3 }}>Set a local password first to authorize the purge.</Text>
          <Input label="New Password" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
          <View className="flex-row gap-3">
            <Button variant="ghost" onPress={() => setShowSetPwd(false)} className="flex-1" textClassName="normal-case">Cancel</Button>
            <Button onPress={setPasswordAndReset} loading={loading} className="flex-1" textClassName="normal-case">Set Password</Button>
          </View>
        </View>
      ) : (
        <>
          <Input
            label="Confirm Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Enter password to authorize"
            containerClassName="mt-4 mb-2"
          />
          <Button variant="destructive" onPress={handleHardReset} loading={loading} textClassName="normal-case">
            Reset All Data Modules
          </Button>
        </>
      )}
    </SettingsCard>
  );
}
