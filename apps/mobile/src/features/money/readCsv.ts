import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
export async function readLocalCsv(): Promise<string | null> {
  const selection = await DocumentPicker.getDocumentAsync({
    type: ['text/csv', 'text/plain', 'application/vnd.ms-excel'], copyToCacheDirectory: true,
  });
  if (selection.canceled) return null;
  const asset = selection.assets[0];
  if (asset.file) {
    if (!asset.name.toLowerCase().endsWith('.csv') || asset.file.size > 2_000_000) throw new Error('Invalid CSV');
    return asset.file.text();
  }
  const localCopy = new File(asset.uri);
  try {
    if (!asset.name.toLowerCase().endsWith('.csv') || (asset.size ?? localCopy.size) > 2_000_000) throw new Error('Invalid CSV');
    return await localCopy.text();
  } finally {
    // The picker created this app-private cache copy; the user's original is untouched.
    if (localCopy.exists) localCopy.delete();
  }
}
