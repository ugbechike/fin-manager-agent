import React from 'react';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../src/auth/AuthProvider';
const query = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30000 }, mutations: { retry: false } } });
export default function RootLayout() {
  return <SafeAreaProvider><QueryClientProvider client={query}><AuthProvider>
    <StatusBar style="dark" /><Stack screenOptions={{ headerShown: false }} />
  </AuthProvider></QueryClientProvider></SafeAreaProvider>;
}
