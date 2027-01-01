import { Day } from '@fin/api-contracts';

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const name = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';
const named = '(?:'+name+'[ -]?\\d{1,2}|\\d{1,2}[ -]?'+name+')(?:/(?:\\d{4}|\\d{2})\\b|,? [12]\\d{3}\\b)?(?!/)';
const numeric = '\\d{1,2}/\\d{1,2}(?:/\\d{4})?';
export const token = '(?:\\d{4}[-/]\\d{2}[-/]\\d{2}|'+named+'|'+numeric+')';
export const atStart = new RegExp('^('+token+')\\s+', 'i');
export const anywhere = new RegExp('\\b'+token+'\\b','i');
const pair = new RegExp('(?:^|\\s)('+named+') +('+named+')(?=\\s|$)','i');
const range = new RegExp('\\b('+token+')\\s*(?:to|through|until|[-–—])\\s*('+token+')\\b','i');

// PDFKit can split a date around the slash, a line break or a typeset dash.
export function normalizeDates(line:string){
  return line.replace(/[\u200B\uFEFF\u00ad]/g,'').replace(/[\u2010-\u2015\u2212]/g,'-')
    .replace(/[\u2044\u2215]/g,'/').replace(/(\d) *\/ *(?=\d)/g,'$1/')
    .replace(/(\d),([12]\d{3})\b/g,'$1, $2')
    .replace(/(\d{1,2})\/(\d{2,4})\s*-\s*(?=[A-Za-z]{3}\d)/g,'$1/$2 - ');
}
type Period = {from:string;to:string};
function parts(input:string) {
  const raw = input.toLowerCase().replace(/[.,]/g,'');
  if (/^\d{4}[-/]/.test(raw)) return raw.replace(/\//g,'-');
  const digits = raw.match(/\d+/g) ?? [];
  const month = raw.match(/[a-z]+/)?.[0].slice(0,3);
  let m = month ? months.indexOf(month)+1 : Number(digits[0]);
  let day = Number(digits[month?0:1]);
  // Without a declared convention, 03/04 is ambiguous.
  if (!month && m<=12 && day<=12 && m!==day) throw new Error('PDF_DATE');
  if (!month && m>12) [m,day]=[day,m];
  const shortYear=month&&raw.match(/\/(\d{2})$/)?.[1];
  const year = shortYear ? '20'+shortYear : digits.find(s=>s.length===4);
  const pad=(n:number)=>String(n).padStart(2,'0');
  return (year?year+'-':'')+pad(m)+'-'+pad(day);
}
export function periodOf(lines:string[]):Period|undefined {
  let from='', to='';
  function set(start:string,end:string) {
    if ((from&&from!==start)||(to&&to!==end)) throw new Error('PDF_DATE_CONFLICT');
    from=start; to=end;
  }
  const labelled=/\bstatement\s*(?:from|period)\b/i;
  const hasLabel=lines.some(line=>labelled.test(line));
  let until=-1;
  for(const [i,line] of lines.entries()){
    if(labelled.test(line))until=i+4;
    const explicit=/^period (?:start|end):? /i.test(line);
    if(hasLabel&&i>until&&!explicit)continue;
    const header=i<=until;
    let match=line.match(range);
    if(header&&!match){
      // Only join adjacent header fragments. Do not scan transaction descriptions for periods.
      const joined=lines.slice(i,i+3).join(' ');
      const adjacent=joined.match(pair);
      match=joined.match(range)??(adjacent&&adjacent.slice(1).every(d=>/(?:\/\d{2}|[ /]\d{4})$/.test(d))?adjacent:null);
    }
    if(match)until=-1;
    if(match){
      let start=parts(match[1]),end=parts(match[2]);
      if(end.length===10&&start.length===5){
        const year=Number(end.slice(0,4))-(start>end.slice(5)?1:0);
        start=year+'-'+start;
      }
      set(start,end);
    } else if(/^period (?:start|end):? /i.test(line)){
      const d=parts(line.replace(/^period (?:start|end):? /i,''));
      if(/^period start/i.test(line))set(d,to); else set(from,d);
    }
  }
  if(!from&&!to)return;
  if(!Day.safeParse(from).success||!Day.safeParse(to).success||from>to)throw new Error('PDF_DATE');
  return {from,to};
}

export function dateOf(input:string, period?:Period) {
  const value=parts(input);
  if(value.length===10){
    if(!Day.safeParse(value).success||(period&&(value<period.from||value>period.to)))throw new Error('PDF_DATE_RANGE');
    return value;
  }
  if(!period)throw new Error('PDF_DATE_PERIOD');
  const options=[...new Set([period.from.slice(0,4),period.to.slice(0,4)])]
    .map(year=>year+'-'+value)
    .filter(day=>day>=period.from&&day<=period.to&&Day.safeParse(day).success);
  if(options.length!==1||Number(period.to.slice(0,4))-Number(period.from.slice(0,4))>1)throw new Error('PDF_DATE_RANGE');
  return options[0];
}
