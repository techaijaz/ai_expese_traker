import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import SettingsLayout from '../../src/components/settings/SettingsLayout';
import SettingsService from '../../src/services/SettingsService';
import Button from '../../src/components/common/Button';

export default function SubscriptionSettings() {
  const [sub, setSub] = useState(null);

  useEffect(() => {
    SettingsService.getSubscription().then((res) => {
      if (res.success) setSub(res.data);
    });
  }, []);

  return (
    <SettingsLayout title="Subscription" description="Manage your plan">
      <View className="bg-surface border border-border rounded-2xl p-4 mb-4">
        <Text className="text-lg font-black text-text">{sub?.plan || 'Free'}</Text>
        <Text className="text-text3 text-sm mt-1">{sub?.status || 'Active'}</Text>
        {sub?.expiresAt ? <Text className="text-text3 text-xs mt-2">Expires: {sub.expiresAt}</Text> : null}
      </View>
      <Button variant="outline">Upgrade Plan</Button>
    </SettingsLayout>
  );
}
