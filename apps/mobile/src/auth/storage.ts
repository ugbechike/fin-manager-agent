import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
const memory = new Map<string, string>();
const keyFor = (key: string) => key.replace(/[^\w.-]/g, '_');
export const tokenStorage = {
  async getItem(key: string) {
    if (Platform.OS === 'web') return memory.get(key) ?? null;
    const base = keyFor(key);
    const count = Number(await SecureStore.getItemAsync(`${base}.count`));
    if (!Number.isInteger(count) || count < 1 || count > 32) return null;
    const chunks = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${base}.${i}`)));
    return chunks.some(value => value === null) ? null : chunks.join('');
  },
  async setItem(key: string, value: string) {
    if (Platform.OS === 'web') { memory.set(key, value); return; }
    await tokenStorage.removeItem(key);
    const base = keyFor(key);
    const chunks = value.match(/[\s\S]{1,1800}/g) ?? [''];
    if (chunks.length > 32) throw new Error('Session exceeds secure storage limit.');
    await Promise.all(chunks.map((chunk, i) => SecureStore.setItemAsync(`${base}.${i}`, chunk,
      { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY })));
    await SecureStore.setItemAsync(`${base}.count`, String(chunks.length));
  },
  async removeItem(key: string) {
    if (Platform.OS === 'web') { memory.delete(key); return; }
    const base = keyFor(key);
    const count = Number(await SecureStore.getItemAsync(`${base}.count`));
    await SecureStore.deleteItemAsync(`${base}.count`);
    if (Number.isInteger(count) && count > 0 && count <= 32)
      await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.deleteItemAsync(`${base}.${i}`)));
  },
};
