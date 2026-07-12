import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AdminService from '../../src/services/AdminService';
import AppHeader from '../../src/components/common/AppHeader';

export default function AdminUsersScreen() {
  const [users, setUsers] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const res = await AdminService.getUsers();
    if (res.success) setUsers(res.data?.users || res.data || []);
  };

  useEffect(() => { load(); }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const removeUser = (id) => {
    Alert.alert('Delete User', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await AdminService.deleteUser(id); load(); } },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <View className="px-4 pt-2">
        <AppHeader title="User Management" />
      </View>
      <FlatList
        data={users}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7C5CFC" />}
        renderItem={({ item }) => (
          <View className="bg-surface border border-border rounded-xl p-4 mb-2 flex-row justify-between items-center">
            <View>
              <Text className="text-text font-bold">{item.name || item.email}</Text>
              <Text className="text-text3 text-xs">{item.email} · {item.role}</Text>
            </View>
            <TouchableOpacity onPress={() => removeUser(item.id)}>
              <Text className="text-red font-bold text-xs">Delete</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={<Text className="text-text3 text-center mt-8">No users found</Text>}
      />
    </SafeAreaView>
  );
}
