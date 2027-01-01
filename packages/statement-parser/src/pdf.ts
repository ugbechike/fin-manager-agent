// Strict text-layer grammar. Never guess a column layout or ignore an ambiguous amount.
export function pdfRows(text:string) {
  if (text.length>1_000_000) throw new Error('PDF too large');
  const metadata = new Map<string,string>();
  const rows:string[][]=[];
  let header=false;
  for (const raw of text.split(/\r\n?|\n/)) {
    const line=raw.trim().replace(/\s+/g,' ');
    if(line.length>1000||rows.length>2000)throw new Error('PDF limits exceeded');
    if(!line || /^Page \d+( of \d+)?$/i.test(line))continue;
    if(/^date (description|merchant) amount$/i.test(line)){header=true;continue;}
    const field=line.match(/^(opening balance|closing balance|minimum payment|interest charges|account type|currency|period start|period end):? (.+)$/i);
    if(field){
      if(field[2].length>40)throw new Error('Invalid statement value');
      const key=field[1].toLowerCase().replace(' ','_');
      if(metadata.has(key)&&metadata.get(key)!==field[2])throw new Error('Conflicting values');
      metadata.set(key,field[2]);continue;
    }
    const row=line.match(/^(\d{4}-\d{2}-\d{2}) (.+) ([+-]?\d{1,10}\.\d\d)$/);
    if(header && row && !/\d\.\d\d\b/.test(row[2]))rows.push(row.slice(1));
    else if(header || /\d[.,]\d\d\b|\d{4}-\d\d-\d\d/.test(line))throw new Error('Unknown PDF layout');
  }
  if(!rows.length || !metadata.has('opening_balance') || !metadata.has('closing_balance'))throw new Error('Incomplete PDF');
  if(rows.length>2000)throw new Error('Too many entries');
  const quote=(v:string)=>'"'+v.replace(/"/g,'""')+'"';
  return [['date','description','amount',...metadata.keys()],...rows.map(row=>[...row,...metadata.values()])]
    .map(row=>row.map(quote).join(',')).join('\n');
}
