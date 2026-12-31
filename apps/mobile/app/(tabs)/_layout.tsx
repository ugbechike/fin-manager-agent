import React from 'react';
import { Tabs } from 'expo-router';
import { ActivityIndicator, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@fin/design-system';
import { useAuth } from '../../src/auth/AuthProvider';
import { SignIn } from '../../src/auth/SignIn';
const icons: Record<string, string> = { index: '◉', plan: '▤', manager: '✳', money: '◎' };
export default function TabLayout() {
  const { session, loading } = useAuth();
  if (loading) return <SafeAreaView style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.paper }}><ActivityIndicator color={colors.forest} /></SafeAreaView>;
  if (!session) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}><SignIn /></SafeAreaView>;
  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.paper }}><Tabs screenOptions={({ route }) => ({ headerShown: false, sceneStyle: { backgroundColor: colors.paper },
    tabBarActiveTintColor: colors.forest, tabBarInactiveTintColor: colors.muted,
    tabBarStyle: { backgroundColor: colors.paper, borderTopColor: colors.line },
    tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
    tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 25 }}>{icons[route.name]}</Text>,
  })}><Tabs.Screen name="index" options={{ title: 'Home' }} /><Tabs.Screen name="plan" options={{ title: 'Plan' }} />
    <Tabs.Screen name="manager" options={{ title: 'Manager' }} /><Tabs.Screen name="money" options={{ title: 'Money' }} /></Tabs></SafeAreaView>;
}
