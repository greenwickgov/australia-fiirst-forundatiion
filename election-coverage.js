(()=>{'use strict';const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const people=[{code:'LIB',name:'Liberal',leader:'Jess Wilson',color:'#074aac',badge:'LIB',photo:'KEW_LIB_Wilson'},{code:'ALP',name:'Labor',leader:'Ben Carroll',color:'#bc0009',badge:'ALP',photo:'NIDD_ALP_Carroll'},{code:'NAT',name:'Nationals',leader:"Danny O’Brien",color:'#00634b',badge:'NAT',photo:'GISO_NAT_OBrien'},{code:'ONP',name:'One Nation',leader:'',color:'#ad2b00',badge:'ONP',photo:null},{code:'GRN',name:'Greens',leader:'Ellen Sandell',color:'#007b09',badge:'GRN',photo:'MELB_GRN_Sandell'}];
let snapshot=null,busy=false;
const signed=v=>v==null?'—':(v>0?'+':'')+Number(v).toFixed(1),pct=v=>v==null?'—':Number(v).toFixed(1)+'%',num=v=>v==null?'—':Number(v).toLocaleString('en-AU');
const time=iso=>new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Melbourne',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(new Date(iso))+' AEDT';
function render(r){
 const by=new Map((r?.parties||[]).map(p=>[p.code,p]));
 $('party-cards').innerHTML=people.map(p=>{const d=by.get(p.code)||{},share=d.votes>0?d.share:null;return '<article class="party-card" style="--party:'+p.color+'"><div class="party-top">'+(p.photo?'<img class="leader-portrait" src="https://www.abc.net.au/dat/news/elections/vic/2026/guide/photos/'+p.photo+'.jpg" alt="'+esc(p.leader)+'" loading="lazy" referrerpolicy="no-referrer">':'<span class="leader-portrait leader-initials" aria-hidden="true">ON</span>')+'<span class="party-badge">'+p.badge+'</span></div><h3>'+p.name+'</h3><div class="leader-name">'+esc(p.leader||'One Nation Victoria')+'</div><div class="seat-line"><strong class="seat-number">'+num(d.seats)+'</strong><span class="change-chip">'+(d.seat_change!=null?'<b>'+(d.seat_change>0?'+':'')+d.seat_change+'</b> change':'Awaiting count')+'</span></div><span class="seat-label">'+esc(r?.seat_label||'Seats from selected source')+'</span><div class="leading-line">'+(d.leading==null?'Leading count unavailable':num(d.leading)+' leading in uncalled seats')+'</div><div class="vote-track" aria-hidden="true"><span style="width:'+Math.min(100,Math.max(0,Number(share)||0))+'%"></span></div><div class="vote-line"><strong>'+pct(share)+'</strong><span class="swing">'+(share!=null?signed(d.swing)+' pp':'—')+'</span><span>'+num(d.votes)+' votes</span></div></article>';}).join('');
 $('party-cards').setAttribute('aria-busy','false'); $('coalition-primary').textContent=r?.coalition_primary?'Guardian reports a combined Coalition primary vote: '+pct(r.coalition_primary.share)+' · '+num(r.coalition_primary.votes)+' votes. Separate Liberal and National primary figures are not supplied.':'';
 $('minor-parties').innerHTML=(r?.parties||[]).filter(p=>!people.some(x=>x.code===p.code)&&(p.votes>0||p.seats>0)).sort((a,b)=>b.votes-a.votes).map(p=>'<div class="minor-party"><i></i><strong>'+esc(p.name)+'</strong><span>'+num(p.seats)+' '+(r?.seat_metric==='projected'?'projected':'called')+' · '+pct(p.share)+'</span></div>').join('');
 if(!r)return;
 $('counted').textContent=pct(r.percent_counted);$('in-doubt').textContent=num(r.seats_in_doubt);$('updated').textContent=r.source+' updated: '+time(r.source_updated);
 const age=Date.now()-Date.parse(r.source_updated),stale=age>15*60000;
 $('result-status').textContent=stale?'Source update delayed':r.status==='counting'?'Results updating':'Awaiting published results';
 $('result-message').classList.toggle('warning',stale);$('result-message').textContent=(stale?'This source has not published a new snapshot for over 15 minutes. ':'')+'Checking sources every 10 seconds while this page is visible. Automatic uses the newest verified provider snapshot. Guardian projections and ABC calls are different assessments; they are never added together. Figures change when their provider publishes an update.';
}

const Sources=window.ElectionSources,cache={},health={guardian:{name:'Guardian Australia'},abc:{name:'ABC News'}},stampCache={};
let apiChecked=0,mode='auto',lastPageCheck=0;
const pretty=v=>v?time(v):'Not loaded';
async function getJSON(url,headers={}){const r=await fetch(url+(url.includes('?')?'&':'?')+'v='+Date.now(),{cache:'no-store',headers,signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error('HTTP '+r.status);let data=await r.json();if(data.encoding==='base64'&&data.content)data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(data.content.replace(/\s/g,'')),c=>c.charCodeAt(0))));return data;}
function accept(id,r){Sources.validate(r);if(cache[id]&&Date.parse(r.source_updated)<Date.parse(cache[id].source_updated))return;cache[id]=r;health[id]={...health[id],ok:true,checked:new Date().toISOString(),error:null};updateView();}
function updateView(){
 const chosen=Sources.choose(cache,mode);if(chosen){snapshot=chosen;render(chosen);$('results-source').textContent='Selected result source: '+chosen.source;$('results-source').href=chosen.source_url;}
 else if(mode!=='auto'){$('result-status').textContent='Selected source unavailable';$('result-message').textContent='No verified snapshot is available for this source. Choose Automatic or another source. Previously displayed figures retain their original source label.';}
 $('source-checks').innerHTML=Object.entries(health).map(([id,h])=>{const r=cache[id];return '<article class="source-health"><strong>'+h.name+'</strong><span class="health-state">'+(h.stored?'Stored backup · direct check failed':h.ok===false?'Check failed · last figures retained':h.checked?'Checked '+new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Melbourne',hour:'numeric',minute:'2-digit',second:'2-digit'}).format(new Date(h.checked))+' AEDT':'Checking…')+'</span><small>Published: '+pretty(r?.source_updated)+'</small><small>'+(r?(r.seat_metric==='projected'?'Projected':'Called')+' seats: Coalition '+r.parties.filter(p=>['LIB','NAT'].includes(p.code)).reduce((n,p)=>n+(p.seats||0),0)+' · Labor '+(r.parties.find(p=>p.code==='ALP')?.seats??'—')+' · Greens '+(r.parties.find(p=>p.code==='GRN')?.seats??'—'):'No verified figures loaded')+'</small></article>';}).join('');
 $('active-source').textContent=chosen?'Showing '+chosen.source+' · '+(chosen.seat_metric==='projected'?'projected seats':'called seats'):'Waiting for a verified source';
}
async function guardianDirect(){
 health.guardian.stored=false;
 const base=Sources.GUARDIAN_BASE;
 const stamp=await getJSON(base+'lastUpdated.json');
 if(stampCache.guardian===stamp.updated&&cache.guardian){health.guardian={...health.guardian,ok:true,checked:new Date().toISOString()};return;}
 const [firewire,feed]=await Promise.all([getJSON(base+'firewire.json'),getJSON(base+'feed.json')]);
 const r=Sources.guardian(firewire,feed,stamp.updated);stampCache.guardian=stamp.updated;accept('guardian',r);
}
async function guardianCheck(){try{await guardianDirect();}catch(error){
 const r=await getJSON('https://raw.githubusercontent.com/greenwickgov/australia-fiirst-forundatiion/Main/data/election-guardian.json');
 if(r.source_id!=='guardian')throw error;Sources.validate(r);accept('guardian',r);health.guardian.stored=true;
}}
async function abcCheck(){
 const urls=[{url:'https://raw.githubusercontent.com/greenwickgov/australia-fiirst-forundatiion/Main/data/election-results.json'}, {url:'data/election-results.json'}];
 if(Date.now()-apiChecked>=75000){apiChecked=Date.now();urls.unshift({url:'https://api.github.com/repos/greenwickgov/australia-fiirst-forundatiion/contents/data/election-results.json?ref=Main',headers:{Accept:'application/vnd.github.raw+json'}});}
 let good=0;await Promise.allSettled(urls.map(async x=>{const raw=await getJSON(x.url,x.headers);if(raw.source_id==='guardian')return;const r=Sources.abc(raw);accept('abc',r);good++;}));if(!good)throw Error('ABC snapshot unavailable');
}
async function load(){if(busy)return;busy=true;$('refresh-results').disabled=true;
 await Promise.allSettled([['guardian',guardianCheck],['abc',abcCheck]].map(async([id,check])=>{try{await check();}catch(e){health[id]={...health[id],ok:false,checked:new Date().toISOString(),error:e.message};}}));
 lastPageCheck=Date.now();updateView();if(snapshot){$('result-message').textContent+=' Last page check: '+new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Melbourne',hour:'numeric',minute:'2-digit',second:'2-digit'}).format(new Date(lastPageCheck))+' AEDT.';}
 else{$('result-status').textContent='Results unavailable';$('result-message').textContent='Both result sources are unavailable. Retrying in 10 seconds.';}
 busy=false;$('refresh-results').disabled=false;
}
$('result-source-select').addEventListener('change',e=>{mode=e.target.value;updateView();});
render(null);updateView();$('refresh-results').addEventListener('click',load);load();setInterval(()=>{if(!document.hidden)load();},10000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
})();
