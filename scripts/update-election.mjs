import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const SOURCE='https://www.abc.net.au/news/elections/vic-election-2026/results/party-totals';
export function parse(html){
 const m=html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);if(!m)throw Error('Structured results missing');
 const found=[];function walk(v){if(!v||typeof v!=='object')return;if(v.meta?.electionCode&&v.meta.electionCode!=='VIC26')throw Error('Wrong election');if(v.results?.totals)found.push(v.results);for(const x of Object.values(v))walk(x);}walk(JSON.parse(m[1]));
 const r=found.find(x=>x.totals.parties?.ALL?.data);if(!r||!Number.isFinite(Date.parse(r.updated)))throw Error('Result timestamp missing');
 const n=(v)=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
 const parties=r.totals.parties.ALL.data.map(p=>({code:p.code,name:p.name,seats:n(p.seatsWon),votes:n(p.voteCount),share:n(p.vote),swing:n(p.swing),seat_change:n(p.seatsChanged),leading:null}));
 if(new Set(parties.map(p=>p.code)).size!==parties.length||!['LIB','ALP','NAT','ONP','GRN'].every(c=>parties.some(p=>p.code===c)))throw Error('Incomplete party totals');
 if(parties.some(p=>!Number.isInteger(p.seats)||p.seats<0||!Number.isInteger(p.votes)||p.votes<0||p.share===null||p.share<0||p.share>100))throw Error('Invalid figures');
 const called=parties.reduce((s,p)=>s+p.seats,0),votes=parties.reduce((s,p)=>s+p.votes,0),counted=n(r.counted);
 if(called>88||counted===null||counted<0||counted>100)throw Error('Invalid statewide total');
 const summary=r.totals.accumulatedParties?.ALL?.data;if(!summary||summary.reduce((s,p)=>s+Number(p.seatsWon),0)!==called)throw Error('Inconsistent seat totals');
 return {election:'2026 Victorian state election',source:'ABC News election results',source_url:SOURCE,source_updated:r.updated,status:votes||called||counted?'counting':'awaiting',seats_total:88,seats_called:called,seats_in_doubt:88-called,percent_counted:counted,votes_counted:votes,parties,leading_available:false};
}
async function main(){const target=resolve(root,'data/election-results.json');let base=existsSync(target)?JSON.parse(readFileSync(target)):null;
 try{const html=process.env.ELECTION_HTML?readFileSync(process.env.ELECTION_HTML,'utf8'):await(async()=>{const r=await fetch(SOURCE+'?t='+Date.now(),{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('HTTP '+r.status);return r.text();})();const next=parse(html);if(base&&Date.parse(next.source_updated)<Date.parse(base.source_updated))throw Error('Older source snapshot');if(base?.status==='counting'&&next.status!=='counting')throw Error('Pre-count reset');writeFileSync(target,JSON.stringify(next,null,2)+'\n');writeFileSync(resolve(root,'data/election-health.json'),JSON.stringify({ok:true,checked:new Date().toISOString()})+'\n');console.log('Saved verified party totals from '+next.source_updated);
 }catch(e){writeFileSync(resolve(root,'data/election-health.json'),JSON.stringify({ok:false,checked:new Date().toISOString()})+'\n');console.error('Last verified figures retained:',e.message);}}
if(process.argv[1]===fileURLToPath(import.meta.url))await main();
