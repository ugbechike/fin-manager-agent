import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { configureApi } from '@fin/api-client';
import { tokenStorage } from './storage';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publicKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const baseUrl = process.env.EXPO_PUBLIC_API_URL;
const validApi = baseUrl && (baseUrl.startsWith('https://') || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseUrl));
export const configured = Boolean(url?.startsWith('https://') && publicKey && validApi);
export const supabase = configured ? createClient(url!, publicKey!, {
  auth: { storage: tokenStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
}) : null;
if (configured && baseUrl) configureApi({ baseUrl, getToken: async () => {
  const { data } = await supabase!.auth.getSession();
  return data.session?.access_token ?? null;
} });
