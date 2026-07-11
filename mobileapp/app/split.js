import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, PlusCircle, Users, ArrowUpRight, ArrowDownLeft, Calendar } from 'lucide-react-native';
import useSplit from '../src/hooks/useSplit';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

export default function SplitDashboardScreen() {
  const router = useRouter();
  const { events, isLoading, createEvent } = useSplit();

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [emailsText, setEmailsText] = useState(''); // Comma separated emails

  const handleCreateEvent = async () => {
    if (!name.trim()) {
      Alert.alert('Validation', 'Please enter an event name');
      return;
    }

    // Split and filter out empty strings
    const memberEmails = emailsText
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e.length > 0);

    const res = await createEvent({
      name: name.trim(),
      memberEmails,
    });

    if (res.success) {
      Alert.alert('Success', 'Split Event created!');
      setName('');
      setEmailsText('');
      setShowAddForm(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const formatAmount = (val) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        {/* Header */}
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
          <TouchableOpacity onPress={() => router.back()} className="p-1">
            <ArrowLeft size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text className="text-lg font-black text-text uppercase tracking-wider">
            Bill Splitter
          </Text>
          <View className="w-8" />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
          {/* Quick Actions */}
          <Button
            variant={showAddForm ? 'primary' : 'outline'}
            size="sm"
            className="mb-5"
            onPress={() => setShowAddForm(!showAddForm)}
            icon={<PlusCircle size={14} color="#FFF" />}
          >
            Create Split Group
          </Button>

          {/* Form: Create Split Group */}
          {showAddForm && (
            <View className="bg-surface border border-border rounded-2xl p-4 mb-5">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Configure Split Event
              </Text>
              <Input
                label="Event / Group Name"
                placeholder="Trip to Goa, Dinner Party, Room Rent..."
                value={name}
                onChangeText={setName}
              />
              <Input
                label="Invite Members (Emails)"
                placeholder="friend1@email.com, friend2@email.com"
                multiline
                numberOfLines={2}
                value={emailsText}
                onChangeText={setEmailsText}
                autoCapitalize="none"
              />
              <Text className="text-[9px] text-text3 mb-4 ml-1">
                Enter emails separated by commas to invite members.
              </Text>

              <Button onPress={handleCreateEvent} loading={isLoading} size="md">
                Create Event
              </Button>
            </View>
          )}

          {/* Active Split Events */}
          <Text className="text-xs font-black text-text3 uppercase tracking-widest mb-3 ml-1">
            Groups & Projects
          </Text>

          {events.length === 0 ? (
            <View className="bg-surface border border-border rounded-xl p-8 items-center">
              <Text className="text-text3 text-xs">No split events active</Text>
            </View>
          ) : (
            events.map((event) => (
              <TouchableOpacity
                key={event.id}
                onPress={() => router.push({ pathname: '/split-detail', params: { id: event.id } })}
                activeOpacity={0.7}
                className="flex-row items-center bg-surface border border-border rounded-xl px-4 py-3.5 mb-2"
              >
                <View className="w-10 h-10 rounded-xl bg-accent/15 items-center justify-center mr-3">
                  <Users size={18} color="#7C5CFC" />
                </View>
                <View className="flex-1 mr-2">
                  <Text className="text-sm font-bold text-text mb-0.5">{event.name}</Text>
                  <View className="flex-row items-center gap-1.5">
                    <Calendar size={10} color="#6B6B80" />
                    <Text className="text-[9px] text-text3 uppercase font-black">
                      {event.status} • {event.memberCount || 1} Members
                    </Text>
                  </View>
                </View>

                {/* Arrow to detail */}
                <ArrowDownLeft size={16} color="#6B6B80" />
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
