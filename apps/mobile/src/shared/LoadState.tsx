import React from 'react';
import { ActivityIndicator } from 'react-native';
import { Button, Notice } from '@fin/design-system';
export function LoadState({ loading, error, retry }: { loading: boolean; error: boolean; retry: () => void }) {
  if (loading) return <ActivityIndicator accessibilityLabel="Loading your financial workspace" />;
  if (error) return <><Notice error>We could not load your workspace. Check your connection and account access.</Notice><Button label="Try again" onPress={retry} secondary /></>;
  return null;
}
