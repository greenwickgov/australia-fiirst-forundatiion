import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';import {fileURLToPath} from 'node:url';
import Sources from '../election-sources.js';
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

async function getJSON(url){const r=await fetch(url+'?v='+Date.now(),{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json();}
async function main(){
 const checked=new Date().toISOString(),health={checked,sources:{}};
 async function save(id,fetcher,file){try{
  const next=await fetcher();Sources.validate(next);const target=resolve(root,'data',file);
  const before=existsSync(target)?JSON.parse(readFileSync(target)):null;
  if(before&&Date.parse(next.source_updated)<Date.parse(before.source_updated))throw Error('Older source snapshot');
  const material=r=>{if(!r)return null;const value={...r};delete value.source_updated;return JSON.stringify(value);};
  const text=JSON.stringify(next,null,2)+'\n';
  // Timestamp-only heartbeats must not continuously cancel Pages deployments.
  if(material(before)!==material(next))writeFileSync(target,text);
  health.sources[id]={ok:true,source_updated:next.source_updated};
  console.log(id+': verified '+next.source_updated);
 }catch(e){health.sources[id]={ok:false,error:e.message};console.error(id+': last verified figures retained: '+e.message);}}
 await Promise.all([
  save('abc',async()=>{const res=await fetch(SOURCE+'?v='+Date.now(),{signal:AbortSignal.timeout(20000)});if(!res.ok)throw Error('HTTP '+res.status);return Sources.abc(parse(await res.text()));},'election-results.json'),
  save('guardian',async()=>{const base=Sources.GUARDIAN_BASE,stamp=await getJSON(base+'lastUpdated.json');const [fw,feed]=await Promise.all([getJSON(base+'firewire.json'),getJSON(base+'feed.json')]);return Sources.guardian(fw,feed,stamp.updated);},'election-guardian.json')
 ]);
 health.ok=Object.values(health.sources).some(s=>s.ok);
 writeFileSync(resolve(root,'data/election-health.json'),JSON.stringify(health,null,2)+'\n');
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main();

