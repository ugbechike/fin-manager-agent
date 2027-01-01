import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  pdf:vi.fn(), pick: vi.fn(), remove: vi.fn(), read: vi.fn(), size: 100,
}));
vi.mock('expo-document-picker', () => ({ getDocumentAsync: mocks.pick }));
vi.mock('expo',()=>({requireOptionalNativeModule:()=>mocks.pdf()}));
vi.mock('react-native', () => ({Platform:{OS:'ios'}}));
vi.mock('expo-file-system', () => ({ Paths:{document:{uri:'file:///app/Documents/'}}, File: class {
  exists = true;
  get size() { return mocks.size; }
  text() { return mocks.read(); }
  delete() { mocks.remove(); }
} }));
import { pickStatements,readLocalCsv } from './readCsv';
const account = {id:'11111111-1111-4111-8111-111111111111',label:'Savings',currency:'CAD',asOf:'2026-01-01',balance:0} as const;
describe('local file import boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks(); mocks.size = 100;
    mocks.read.mockResolvedValue('date,amount,kind,category,currency\n2026-12-31,-1,expense,other,CAD');
    mocks.pick.mockResolvedValue({ canceled: false, assets: [{ name: 'synthetic.csv', uri: 'file:///app/tmp/synthetic.csv', size: 100 }] });
  });
  it('reads only on device and removes the picker-created temporary copy', async () => {
    expect(await readLocalCsv(account)).toMatchObject({transactions:[{date:'2026-12-31'}]});
    expect(mocks.pick).toHaveBeenCalledWith(expect.objectContaining({ copyToCacheDirectory: false, base64:false }));
    expect(mocks.remove).toHaveBeenCalledOnce();
  });
  it('rejects non-CSV and oversized files and removes temporary copies', async () => {
    mocks.pick.mockResolvedValueOnce({ canceled: false, assets: [{ name: 'statement.pdf', uri: 'file:///app/tmp/statement.pdf', size: 100 }] });
    await expect(readLocalCsv(account)).rejects.toThrow('Unsupported document');
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.remove).toHaveBeenCalledOnce();
    mocks.pick.mockResolvedValueOnce({ canceled: false, assets: [{ name: 'big.csv', uri: 'file:///app/tmp/big.csv', size: 2_000_001 }] });
    await expect(readLocalCsv(account)).rejects.toThrow('Unsupported document');
    expect(mocks.remove).toHaveBeenCalledTimes(2);
  });
  it('removes the temporary copy even when reading fails', async () => {
    mocks.read.mockRejectedValueOnce(new Error('Unreadable'));
    await expect(readLocalCsv(account)).rejects.toThrow('Unreadable');
    expect(mocks.remove).toHaveBeenCalledOnce();
  });
  it('never deletes originals or follows foreign paths', async () => {
    for (const uri of ['file:///app/Documents/original.csv','file:///app/tmp/../original.csv','https://invalid.test/a.csv']) {
      mocks.pick.mockResolvedValueOnce({canceled:false,assets:[{uri,name:'file.csv'}]});
      await expect(readLocalCsv(account)).rejects.toThrow();
    }
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.read).not.toHaveBeenCalled();
  });
  it('disposes of malformed selections and stops on cleanup failure', async () => {
    mocks.read.mockResolvedValueOnce('%PDF disguised');
    await expect(readLocalCsv(account)).rejects.toThrow();
    mocks.remove.mockImplementationOnce(()=>{throw new Error('cleanup failed');});
    await expect(readLocalCsv(account)).rejects.toThrow('cleanup failed');
    expect(mocks.remove).toHaveBeenCalledTimes(2);
  });
  it('never sends raw content and releases temporary web URLs',async()=>{
    const fetch = vi.spyOn(globalThis,'fetch');
    const revoke = vi.spyOn(URL,'revokeObjectURL');
    try {
      const file = {size:100,text:async()=> 'date,amount,description\n2026-01-01,-1,Netflix ref RAW-CANARY'};
      mocks.pick.mockResolvedValueOnce({canceled:false,assets:[{uri:'blob:local',name:'bank.csv',file}]});
      const result = await readLocalCsv(account);
      expect(JSON.stringify(result)).not.toContain('RAW-CANARY');
      expect(fetch).not.toHaveBeenCalled();
      expect(revoke).toHaveBeenCalledWith('blob:local');
      expect(mocks.remove).not.toHaveBeenCalled();
    } finally { fetch.mockRestore(); revoke.mockRestore(); }
  });
  it('reviews mixed batches independently and removes every temporary file',async()=>{
    mocks.pick.mockResolvedValueOnce({canceled:false,assets:['one.csv','two.pdf','bad.pdf'].map(name=>({name,uri:'file:///app/tmp/'+name}))});
    const extract=vi.fn().mockResolvedValueOnce('Opening Balance 30.00\nClosing Balance 15.00\nAccount type Savings\nDate Description Amount\n2026-11-01 Netflix PRIVATE -15.00').mockRejectedValueOnce(new Error('private'));
    mocks.pdf.mockReturnValue({extract});
    const progress=vi.fn();
    const batch=await pickStatements('CAD',progress);
    expect(batch[0].preview?.draft.transactions).toHaveLength(1);
    expect(batch[1].preview?.label).toBe('Savings');
    expect(batch[1].preview?.draft.transactions[0].merchant).toBe('Netflix');
    expect(batch[2].error).toContain('CSV');
    expect(JSON.stringify(batch)).not.toMatch(/private|file:|two.pdf/i);
    expect(mocks.remove).toHaveBeenCalledTimes(3);
    expect(progress).toHaveBeenLastCalledWith(3,3);
  });
  it.each([
    ['PDF_CANCELLED','cancelled'],['PDF_PASSWORD','Password not accepted'],
    ['PDF_IMAGE','readable text'],['PDF_RESTRICTED','copying text'],
    ['PDF_MISMATCH','do not match'],['PDF_LAYOUT','layout'],
  ])('cleans up %s without reporting native details or stopping the batch',async(code,label)=>{
    const fetch=vi.spyOn(globalThis,'fetch');
    try{
      mocks.pick.mockResolvedValueOnce({canceled:false,assets:['first.pdf','second.csv'].map(name=>({name,uri:'file:///app/tmp/'+name}))});
      const extract=vi.fn().mockRejectedValueOnce(Object.assign(new Error('PRIVATE'),{code}));
      mocks.pdf.mockReturnValue({extract});
      const batch=await pickStatements('CAD',vi.fn());
      expect(batch[0].error).toContain(label);
      expect(batch[1].preview?.draft.transactions).toHaveLength(1);
      expect(mocks.remove).toHaveBeenCalledTimes(2);
      expect(JSON.stringify(batch)).not.toMatch(/PRIVATE|first.pdf|file:/);
      expect(extract.mock.calls[0]).toEqual(['file:///app/tmp/first.pdf']);
      expect(fetch).not.toHaveBeenCalled();
    }finally{fetch.mockRestore();}
  });
  it('cancellation does not read or delete a file', async () => {
    mocks.pick.mockResolvedValueOnce({ canceled: true });
    expect(await readLocalCsv(account)).toBeNull();
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
  });
});
