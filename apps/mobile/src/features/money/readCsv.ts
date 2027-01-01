import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { extractStatement } from '@fin/statement-parser';
import type { AccountType } from '@fin/api-contracts';

function isPickerCopy(uri: string) {
  // iOS Expo picker uses UIDocumentPicker(asCopy: true), even with cache copies off.
  const normalize = (s: string) => s.replace(/^file:\/\/\/private\/var\//, 'file:///var/');
  const documents = normalize(Paths.document.uri).replace(/\/$/, '');
  if (!documents.endsWith('/Documents')) return false;
  const path = normalize(uri);
  const root = documents.slice(0,-'Documents'.length);
  return (path.startsWith(root + 'tmp/') || path.startsWith(documents + '/Inbox/')) &&
    !/\/\.\.?\/|%2e|%2f|%5c|\\|[?#]/i.test(path);
}

export async function readLocalCsv(account: AccountType) {
  const selection = await DocumentPicker.getDocumentAsync({
    type: ['text/csv','text/plain','application/vnd.ms-excel'], copyToCacheDirectory: false,
    multiple: false, base64: false,
  });
  if (selection.canceled) return null;
  const asset = selection.assets[0];
  const web = asset.file;
  const owned = !web && Platform.OS === 'ios' && isPickerCopy(asset.uri);
  const content = Platform.OS === 'android' && asset.uri.startsWith('content://');
  if (!web && !owned && !content) throw new Error('Unsupported source');
  const native = web ? undefined : new File(asset.uri);
  const file = web ?? native!;
  try {
    if (!/\.csv$/i.test(asset.name) || !file.size || file.size > 1_000_000 ||
      (asset.size ?? 0) > 1_000_000) throw new Error('Unsupported document');
    return extractStatement('csv', await file.text(), account.id, account.currency);
  } finally {
    if (owned) native?.delete();
    if (web && asset.uri.startsWith('blob:')) URL.revokeObjectURL(asset.uri);
  }
}
