import React, { useEffect, useRef } from 'react';
import { View, Text, Modal, TouchableOpacity, Animated, Dimensions, ScrollView } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { 
  LayoutDashboard, ArrowLeftRight, Building2, Wallet, RefreshCcw, Handshake, Users, 
  TrendingUp, FileText, Settings, LogOut, X, Lock
} from 'lucide-react-native';
import { useAuthContext } from '../../context/AuthContext';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');
const DRAWER_WIDTH = width * 0.75; // 75% of screen

export default function SideMenu({ isOpen, onClose }) {
  const router = useRouter();
  const pathname = usePathname();
  const { logout } = useAuthContext();
  
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;

  useEffect(() => {
    if (isOpen) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: -DRAWER_WIDTH,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [isOpen]);

  const handleNavigate = (route) => {
    onClose();
    setTimeout(() => {
      // Small timeout to allow drawer to close before navigating
      router.push(route);
    }, 200);
  };

  const NavItem = ({ icon: Icon, label, route }) => {
    const isActive = pathname === route;
    return (
      <TouchableOpacity 
        onPress={() => handleNavigate(route)}
        className={`flex-row items-center px-4 py-3 mx-2 my-1 rounded-xl ${isActive ? 'bg-accent/20' : ''}`}
      >
        <Icon size={20} color={isActive ? '#7C5CFC' : '#6B6B80'} />
        <Text className={`ml-3 font-bold text-sm ${isActive ? 'text-accent' : 'text-text3'}`}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  const SectionTitle = ({ title }) => (
    <Text className="text-[10px] font-black uppercase text-text3/50 px-6 mt-4 mb-1 tracking-widest">
      {title}
    </Text>
  );

  return (
    <Modal visible={isOpen} transparent animationType="none" onRequestClose={onClose}>
      <View className="flex-1 flex-row">
        {/* Overlay */}
        <TouchableOpacity 
          activeOpacity={1} 
          onPress={onClose} 
          className="absolute inset-0 bg-black/60" 
        />
        
        {/* Sidebar */}
        <Animated.View 
          style={{ 
            width: DRAWER_WIDTH, 
            maxWidth: 320,
            transform: [{ translateX: slideAnim }],
            backgroundColor: '#12121A' // Deep dark for sidebar
          }}
          className="flex-1 shadow-2xl shadow-black h-full"
        >
          <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
            {/* Logo area */}
            <View className="flex-row items-center justify-between px-6 pb-6 pt-4 border-b border-border/10">
              <View className="flex-row items-center gap-3">
                <View className="w-10 h-10 rounded-xl bg-[#3b82f6] items-center justify-center">
                  <Text className="text-white font-black text-lg">cs</Text>
                </View>
                <View>
                  <Text className="text-text font-black text-lg leading-tight tracking-tight">capistat</Text>
                  <Text className="text-text3 text-[9px] font-bold uppercase tracking-widest">Capital Statistic</Text>
                </View>
              </View>
              <TouchableOpacity onPress={onClose} className="p-2">
                <X size={20} color="#6B6B80" />
              </TouchableOpacity>
            </View>

            <ScrollView className="flex-1 pt-4" showsVerticalScrollIndicator={false}>
              <NavItem icon={LayoutDashboard} label="Dashboard" route="/dashboard" />
              <NavItem icon={ArrowLeftRight} label="Transactions" route="/transactions" />
              <NavItem icon={Building2} label="Accounts" route="/accounts" />
              
              <SectionTitle title="FINANCE" />
              <NavItem icon={Wallet} label="Budget" route="/budget" />
              <NavItem icon={RefreshCcw} label="Recurring" route="/recurring" />
              <NavItem icon={Handshake} label="Loans" route="/loans" />
              <NavItem icon={Users} label="Bill Split" route="/split" />
              <NavItem icon={TrendingUp} label="Net Worth" route="/net-worth" />
              
              <SectionTitle title="INSIGHTS" />
              <NavItem icon={FileText} label="Reports" route="/analytics" />
              <NavItem icon={Settings} label="Settings" route="/settings" />
            </ScrollView>

            <View className="p-4 border-t border-border/10 mt-auto">
              <View className="border border-border/30 bg-[#1A1A24] p-3 rounded-xl mb-3 shadow-lg shadow-black/20">
                <Text className="text-white font-black text-xs uppercase tracking-wider mb-1">PRO MEMBER</Text>
                <Text className="text-text3 text-[10px]">All features unlocked</Text>
              </View>
              
              <TouchableOpacity onPress={logout} className="flex-row items-center gap-3 px-3 py-2 rounded-xl hover:bg-red-500/10">
                <LogOut size={18} color="#6B6B80" />
                <Text className="text-text3 font-bold text-sm">Logout</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}
