import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, Modal, TouchableOpacity, TextInput, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Bot, X, Send } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ChatService from '../../services/ChatService';
import { useTheme } from '../../context/ThemeContext';

const INITIAL = {
  role: 'assistant',
  content: 'Hello! I am your AI Expense Assistant. Ask me about accounts, transactions, or add expenses.',
};

export default function Chatbot() {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (open) scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, open]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const userMessage = input.trim();
    setInput('');
    const next = [...messages, { role: 'user', content: userMessage }];
    setMessages(next);
    setLoading(true);
    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const res = await ChatService.sendMessage(userMessage, history);
      const reply = res.data?.data?.response || res.data?.reply || res.data?.message || 'Sorry, I could not generate a response.';
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', content: err.response?.data?.message || 'Failed to send message.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        className="absolute bottom-24 right-4 w-14 h-14 rounded-full items-center justify-center shadow-lg z-50"
        style={{ backgroundColor: colors.primary }}
      >
        <Bot size={24} color="#fff" />
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView className="flex-1" style={{ backgroundColor: colors.bg }}>
          <View className="flex-row items-center justify-between px-4 py-3 border-b" style={{ borderColor: colors.border }}>
            <View className="flex-row items-center gap-2">
              <Bot size={20} color={colors.primary} />
              <Text className="text-lg font-black" style={{ color: colors.text }}>AI Assistant</Text>
            </View>
            <TouchableOpacity onPress={() => setOpen(false)}><X size={22} color={colors.text3} /></TouchableOpacity>
          </View>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
            <ScrollView ref={scrollRef} className="flex-1 px-4 py-3" contentContainerStyle={{ paddingBottom: 16 }}>
              {messages.map((msg, i) => (
                <View
                  key={i}
                  className={`mb-3 max-w-[85%] p-3 rounded-2xl ${msg.role === 'user' ? 'self-end' : 'self-start'}`}
                  style={{
                    backgroundColor: msg.role === 'user' ? colors.primary : colors.surface,
                  }}
                >
                  <Text style={{ color: msg.role === 'user' ? '#fff' : colors.text }}>{msg.content}</Text>
                </View>
              ))}
            </ScrollView>
            <View className="flex-row items-center gap-2 px-4 py-3 border-t" style={{ borderColor: colors.border }}>
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder="Ask about your finances..."
                placeholderTextColor={colors.text3}
                className="flex-1 px-4 py-3 rounded-xl border"
                style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
              />
              <TouchableOpacity
                onPress={handleSend}
                disabled={loading}
                className="w-11 h-11 rounded-xl items-center justify-center"
                style={{ backgroundColor: colors.primary }}
              >
                <Send size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
