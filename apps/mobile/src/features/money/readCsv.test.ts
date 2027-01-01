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
import {localWords} from '@fin/statement-parser';
import { groupBatch,pickStatements,readLocalCsv } from './readCsv';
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
    expect(batch[1].preview?.[localWords][0]).toEqual(['NETFLIX']);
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
  it.each(['all valid','mixed','all missing'])('isolates dates across ten TD files (%s)',async mode=>{
    const fetch=vi.spyOn(globalThis,'fetch');
    try{
      const months=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT'];
      const assets=months.map((month,i)=>({name:'PRIVATE'+i+'.pdf',uri:'file:///app/tmp/'+i+'.pdf'}));
      mocks.pick.mockResolvedValueOnce({canceled:false,assets});
      const extract=vi.fn();
      months.forEach((m,i)=>{
        const period=mode==='all missing'||(mode==='mixed'&&i===0)?'':
          m+' 01 / 26 – '+m+' 28 / 26';
        extract.mockResolvedValueOnce([
          'Statement of Account Account Type Statement From To',period,
          'Description Withdrawals Deposits Date Balance','BALANCE FORWARD '+m+'01 100.00',
          'Netflix PRIVATE -5.00 '+m+'02','Pay +10.00 '+m+(mode==='mixed'&&i===4?'29':'28')+' 105.00',
        ].join('\n'));
      });
      mocks.pdf.mockReturnValue({extract});
      const progress=vi.fn();
      const {ready,failures}=groupBatch(await pickStatements('CAD',progress));
      expect(ready).toHaveLength(10);
      expect(failures).toHaveLength(0);
      expect(ready.filter(f=>f.table)).toHaveLength(mode==='mixed'?2:mode==='all valid'?0:10);
      for(const item of ready){
        if(item.table){
          expect(item.table.rows).toHaveLength(2);
          expect(item.table.rows[0].amount).toBe('-5.00');
          expect(item.table.rows[1].date).toBe('');
        }else expect(item.preview?.draft.statement.to).toBe('2026-'+String(item.index+1).padStart(2,'0')+'-28');
      }
      expect(progress).toHaveBeenLastCalledWith(10,10);
      expect(mocks.remove).toHaveBeenCalledTimes(10);
      expect(fetch).not.toHaveBeenCalled();
      expect(JSON.stringify({ready,failures})).not.toMatch(/PRIVATE|file:/);
    }finally{fetch.mockRestore();}
  });
  it('recovers one missing period without keeping text, mixing files or disabling reconciliation',async()=>{
    const assets=[{name:'private.pdf',uri:'file:///app/tmp/private.pdf'}];
    mocks.pick.mockResolvedValue({canceled:false,assets});
    const text=['Statement of Account','Description Withdrawals Deposits Date Balance',
      'Balance forward JAN01 100.00','Pay +5.00 JAN07 105.00','Closing Balance 105.00'].join('\n');
    mocks.pdf.mockReturnValue({extract:vi.fn().mockResolvedValue(text)});
    const [item]=await pickStatements('CAD',vi.fn());
    expect(item.table?.rows[0]).toMatchObject({date:'',hint:'JAN07',amount:'5.00'});
    expect(JSON.stringify(item)).not.toMatch(/private|PAY |forward/i);
    expect(mocks.pick).toHaveBeenCalledTimes(1);
    expect(mocks.remove).toHaveBeenCalledTimes(1);
  });
  it('never hides duplicate PDFs or repeated rows before review',async()=>{
    const assets=Array.from({length:10},()=>({name:'private.pdf',uri:'file:///app/tmp/private.pdf'}));
    mocks.pick.mockResolvedValueOnce({canceled:false,assets});
    const text=['Statement of Account','Description Withdrawals Deposits Date Balance',
      'Balance forward JAN01 100.00','Netflix -5.00 JAN07','Netflix -5.00 JAN07','Closing Balance 90.00'].join('\n');
    mocks.pdf.mockReturnValue({extract:vi.fn().mockResolvedValue(text)});
    const batch=await pickStatements('CAD',vi.fn());
    expect(batch).toHaveLength(10);
    expect(batch.every(t=>t.table?.rows.length===2)).toBe(true);
    expect(mocks.remove).toHaveBeenCalledTimes(10);
  });
  it('cancellation does not read or delete a file', async () => {
    mocks.pick.mockResolvedValueOnce({ canceled: true });
    expect(await readLocalCsv(account)).toBeNull();
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
  });
});
