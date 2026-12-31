import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  pick: vi.fn(), remove: vi.fn(), read: vi.fn(), size: 100,
}));
vi.mock('expo-document-picker', () => ({ getDocumentAsync: mocks.pick }));
vi.mock('expo-file-system', () => ({ File: class {
  exists = true;
  get size() { return mocks.size; }
  text() { return mocks.read(); }
  delete() { mocks.remove(); }
} }));
import { readLocalCsv } from './readCsv';
describe('local file import boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks(); mocks.size = 100;
    mocks.read.mockResolvedValue('date,amount,kind,category,currency\n2026-12-31,-1,expense,other,CAD');
    mocks.pick.mockResolvedValue({ canceled: false, assets: [{ name: 'synthetic.csv', uri: 'file:///app/cache/synthetic.csv', size: 100 }] });
  });
  it('reads only on device and removes the picker-created cache copy', async () => {
    expect(await readLocalCsv()).toContain('2026-12-31');
    expect(mocks.pick).toHaveBeenCalledWith(expect.objectContaining({ copyToCacheDirectory: true }));
    expect(mocks.remove).toHaveBeenCalledOnce();
  });
  it('rejects non-CSV and oversized files and removes temporary copies', async () => {
    mocks.pick.mockResolvedValueOnce({ canceled: false, assets: [{ name: 'statement.pdf', uri: 'file:///app/cache/statement.pdf', size: 100 }] });
    await expect(readLocalCsv()).rejects.toThrow('Invalid CSV');
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.remove).toHaveBeenCalledOnce();
    mocks.pick.mockResolvedValueOnce({ canceled: false, assets: [{ name: 'big.csv', uri: 'file:///app/cache/big.csv', size: 2_000_001 }] });
    await expect(readLocalCsv()).rejects.toThrow('Invalid CSV');
    expect(mocks.remove).toHaveBeenCalledTimes(2);
  });
  it('removes the cache copy even when reading fails', async () => {
    mocks.read.mockRejectedValueOnce(new Error('Unreadable'));
    await expect(readLocalCsv()).rejects.toThrow('Unreadable');
    expect(mocks.remove).toHaveBeenCalledOnce();
  });
  it('cancellation does not read or delete a file', async () => {
    mocks.pick.mockResolvedValueOnce({ canceled: true });
    expect(await readLocalCsv()).toBeNull();
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
  });
});
