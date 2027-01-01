import React from 'react';
import { Tabs } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@fin/design-system';
import { useAuth } from '../../src/auth/AuthProvider';
import { SignIn } from '../../src/auth/SignIn';
import {House,Wallet,MessageCircle,ChartPie,Settings,LucideIcon} from 'lucide-react-native';
import {Preferences} from '../../src/features/onboarding/Preferences';
import {feedback} from '../../src/shared/visual';
const icons:Record<string,LucideIcon>={index:House,plan:ChartPie,manager:MessageCircle,money:Wallet,settings:Settings};
export default function TabLayout() {
  const { session, loading } = useAuth();
  if (loading) return <SafeAreaView style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.paper }}><ActivityIndicator color={colors.forest} /></SafeAreaView>;
  if (!session) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}><SignIn /></SafeAreaView>;
  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.paper }}><Preferences key={session.user.id} id={session.user.id}><Tabs screenListeners={{tabPress:feedback}} screenOptions={({ route }) => ({ headerShown: false, tabBarHideOnKeyboard:true, sceneStyle: { backgroundColor: colors.paper },
    tabBarActiveTintColor: colors.forest, tabBarInactiveTintColor: colors.muted,
    tabBarStyle: { backgroundColor: colors.paper, borderTopColor: colors.line },
    tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
    tabBarIcon: ({color,focused})=>{const Icon=icons[route.name]??House;return <Icon color={color} size={23} strokeWidth={focused?2.6:1.7}/>;},
  })}><Tabs.Screen name="index" options={{ title: 'Home' }} /><Tabs.Screen name="plan" options={{ title: 'Plan' }} />
    <Tabs.Screen name="manager" options={{ title: 'Manager' }} /><Tabs.Screen name="money" options={{ title: 'Money' }} /><Tabs.Screen name="settings" options={{title:'Settings'}}/></Tabs></Preferences></SafeAreaView>;
}
