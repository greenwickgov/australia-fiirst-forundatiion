(function(root){'use strict';
const GUARDIAN_BASE='https://interactive.guim.co.uk/2026/11/aus-vic-election/results-data/';
const GUARDIAN_URL='https://www.theguardian.com/australia-news/ng-interactive/2026/nov/30/victorian-election-results-2026-live-tracker-victoria-state-poll-who-won-is-winning-votes-count-map-seats-latest-update';
const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
const codes={lib:'LIB',nat:'NAT',alp:'ALP',grn:'GRN',on:'ONP',ind:'IND'};
function validate(r){
 if(!r||r.seats_total!==88||!Array.isArray(r.parties)||!Number.isFinite(Date.parse(r.source_updated)))throw Error('Invalid election snapshot');
 if(Date.parse(r.source_updated)>Date.now()+300000)throw Error('Future source timestamp');
 if(new Set(r.parties.map(p=>p.code)).size!==r.parties.length)throw Error('Duplicate party');
 if(r.parties.some(p=>p.seats!==null&&(!Number.isInteger(p.seats)||p.seats<0)))throw Error('Invalid seat count');
 if(r.parties.some(p=>p.votes!=null&&(!Number.isInteger(p.votes)||p.votes<0)||p.share!=null&&(p.share<0||p.share>100)))throw Error('Invalid vote totals');
 const total=r.parties.reduce((n,p)=>n+(p.seats||0),0);if(total>88||total!==r.seats_called)throw Error('Seat totals do not reconcile');
 if(r.percent_counted!=null&&(r.percent_counted<0||r.percent_counted>100))throw Error('Invalid progress');
 return r;
}
function guardian(firewire,feed,stamp){
 if(firewire?.TOTAL_SEATS!==88||firewire.MAJORITY_SEATS!==45||!Array.isArray(firewire.parties)||!Array.isArray(feed?.partiesTable))throw Error('Guardian schema changed');
 if(stamp!==feed.updated)throw Error('Guardian files have different publication timestamps');
 if(firewire.parties.some(p=>!Number.isInteger(number(p.value))||number(p.value)<0))throw Error('Missing Guardian seat totals');
 const seats=new Map(firewire.parties.map(p=>[codes[p.key]||p.key.toUpperCase(),{code:codes[p.key]||p.key.toUpperCase(),name:p.shortName||p.name,seats:number(p.value),votes:null,share:null,swing:null,seat_change:null,leading:null}]));
 for(const c of ['LIB','NAT','ALP','GRN','ONP'])if(!seats.has(c))throw Error('Incomplete Guardian seat totals');
 const names={'Labor party':'ALP','Greens':'GRN','One Nation':'ONP','Independent':'IND','Victorian Socialists':'VS','Family First':'FFP','Animal Justice party':'AJP'};
 let coalition=null;
 for(const [i,p] of feed.partiesTable.entries()){
  if(p.party==='Coalition'){coalition={votes:number(p.votes),share:number(p.votesPercent),swing:number(p.swing)};continue;}
  const code=names[p.party]||'MINOR_'+i,old=seats.get(code)||{code,name:p.party,seats:null,seat_change:null,leading:null};
  seats.set(code,{...old,votes:number(p.votes),share:number(p.votesPercent),swing:number(p.swing)});
 }
 const parties=[...seats.values()],total=parties.reduce((n,p)=>n+(p.seats||0),0);
 return validate({election:'2026 Victorian state election',source_id:'guardian',source:'Guardian Australia',source_url:GUARDIAN_URL,source_updated:stamp,status:'counting',seat_metric:'projected',seat_label:'Seats projected by Guardian',seats_total:88,seats_called:total,seats_in_doubt:88-total,percent_counted:number(firewire.votesCountedPercent),votes_counted:feed.partiesTable.reduce((n,p)=>n+(number(p.votes)||0),0),parties,coalition_primary:coalition,leading_available:false});
}
function abc(r){validate(r);if(!['LIB','NAT','ALP','GRN','ONP'].every(c=>r.parties.some(p=>p.code===c)))throw Error('Incomplete ABC totals');return {...r,source_id:'abc',seat_metric:'called',seat_label:'Seats called by ABC News'};}
function choose(cache,mode){const values=Object.values(cache).filter(Boolean);if(mode!=='auto')return cache[mode]||null;return values.sort((a,b)=>Date.parse(b.source_updated)-Date.parse(a.source_updated))[0]||null;}
const api={GUARDIAN_BASE,GUARDIAN_URL,guardian,abc,validate,choose};if(typeof module==='object'&&module.exports)module.exports=api;else root.ElectionSources=api;
})(typeof window!=='undefined'?window:globalThis);
