(()=>{'use strict';const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const people=[{code:'LIB',name:'Liberal',leader:'Jess Wilson',color:'#074aac',badge:'LIB',photo:'KEW_LIB_Wilson'},{code:'ALP',name:'Labor',leader:'Ben Carroll',color:'#bc0009',badge:'ALP',photo:'NIDD_ALP_Carroll'},{code:'NAT',name:'Nationals',leader:"Danny O’Brien",color:'#00634b',badge:'NAT',photo:'GISO_NAT_OBrien'},{code:'ONP',name:'One Nation',leader:'',color:'#ad2b00',badge:'ONP',photo:null},{code:'GRN',name:'Greens',leader:'Ellen Sandell',color:'#007b09',badge:'GRN',photo:'MELB_GRN_Sandell'}];
let snapshot=null,busy=false;
const signed=v=>v==null?'—':(v>0?'+':'')+Number(v).toFixed(1),pct=v=>v==null?'—':Number(v).toFixed(1)+'%',num=v=>v==null?'—':Number(v).toLocaleString('en-AU');
const time=iso=>new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Melbourne',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(new Date(iso))+' AEDT';
function render(r){
 const by=new Map((r?.parties||[]).map(p=>[p.code,p]));
 $('party-cards').innerHTML=people.map(p=>{const d=by.get(p.code)||{},share=d.votes>0?d.share:null;return '<article class="party-card" style="--party:'+p.color+'"><div class="party-top">'+(p.photo?'<img class="leader-portrait" src="https://www.abc.net.au/dat/news/elections/vic/2026/guide/photos/'+p.photo+'.jpg" alt="'+esc(p.leader)+'" loading="lazy" referrerpolicy="no-referrer">':'<span class="leader-portrait leader-initials" aria-hidden="true">ON</span>')+'<span class="party-badge">'+p.badge+'</span></div><h3>'+p.name+'</h3><div class="leader-name">'+esc(p.leader||'One Nation Victoria')+'</div><div class="seat-line"><strong class="seat-number">'+num(d.seats)+'</strong><span class="change-chip">'+(d.seat_change!=null?'<b>'+(d.seat_change>0?'+':'')+d.seat_change+'</b> change':'Awaiting count')+'</span></div><span class="seat-label">Seats called by source</span><div class="leading-line">'+(d.leading==null?'Leading count unavailable':num(d.leading)+' leading in uncalled seats')+'</div><div class="vote-track" aria-hidden="true"><span style="width:'+Math.min(100,Math.max(0,Number(share)||0))+'%"></span></div><div class="vote-line"><strong>'+pct(share)+'</strong><span class="swing">'+(share!=null?signed(d.swing)+' pp':'—')+'</span><span>'+num(d.votes)+' votes</span></div></article>';}).join('');
 $('party-cards').setAttribute('aria-busy','false');
 $('minor-parties').innerHTML=(r?.parties||[]).filter(p=>!people.some(x=>x.code===p.code)&&(p.votes>0||p.seats>0)).sort((a,b)=>b.votes-a.votes).map(p=>'<div class="minor-party"><i></i><strong>'+esc(p.name)+'</strong><span>'+num(p.seats)+' called · '+pct(p.share)+'</span></div>').join('');
 if(!r)return;
 $('counted').textContent=pct(r.percent_counted);$('in-doubt').textContent=num(r.seats_in_doubt);$('updated').textContent='Source updated: '+time(r.source_updated);
 const age=Date.now()-Date.parse(r.source_updated),stale=age>5*60000;
 $('result-status').textContent=stale?'Source update delayed':r.status==='counting'?'Results updating':'Awaiting published results';
 $('result-message').classList.toggle('warning',stale);$('result-message').textContent=(stale?'This source snapshot is more than five minutes old. ':'')+'Page and background source checks run every 10 seconds while active. Figures change when the source publishes a new count; delivery can be delayed. Seat-change figures and vote swings are supplied by the source; a partial count is not the final election outcome.';
}
let apiChecked=0,lastPageCheck=0;
function valid(r){return Array.isArray(r?.parties)&&r.seats_total===88&&Number.isFinite(Date.parse(r.source_updated))&&r.parties.every(p=>Number.isInteger(p.seats)&&p.seats>=0)&&r.parties.reduce((n,p)=>n+p.seats,0)===r.seats_called;}
async function load(){if(busy)return;busy=true;$('refresh-results').disabled=true;
 const remote='https://raw.githubusercontent.com/greenwickgov/australia-fiirst-forundatiion/Main/data/election-results.json';
 const now=Date.now(),requests=[{url:remote+'?v='+now},{url:'data/election-results.json?v='+now}];
 // Use the repository API to bypass a stale branch/CDN snapshot. At most
 // one automatic API request per 75 seconds stays within public rate limits.
 if(now-apiChecked>=75000){apiChecked=now;requests.unshift({url:'https://api.github.com/repos/greenwickgov/australia-fiirst-forundatiion/contents/data/election-results.json?ref=Main&v='+Math.floor(now/75000),api:true});}
 let received=0;
 await Promise.allSettled(requests.map(async req=>{const response=await fetch(req.url,{cache:'no-store',headers:req.api?{Accept:'application/vnd.github.raw+json'}:{},signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error('HTTP '+response.status);let r=await response.json();if(r.encoding==='base64'&&r.content){r=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(r.content.replace(/\s/g,'')),c=>c.charCodeAt(0))));}if(!valid(r))throw Error('Invalid result snapshot');received++;if(!snapshot||Date.parse(r.source_updated)>=Date.parse(snapshot.source_updated)){snapshot=r;render(r);}lastPageCheck=Date.now();}));
 if(!received){$('result-status').textContent='Connection unavailable';$('result-message').classList.add('warning');$('result-message').textContent=snapshot?'Unable to retrieve a newer snapshot. The last verified results remain on screen.':'Results are temporarily unavailable. Please refresh or view the linked result source.';}
 else{$('result-message').textContent+=' Last page check: '+new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Melbourne',hour:'numeric',minute:'2-digit',second:'2-digit'}).format(new Date(lastPageCheck))+' AEDT.';}
 busy=false;$('refresh-results').disabled=false;
}
render(null);$('refresh-results').addEventListener('click',load);load();setInterval(()=>{if(!document.hidden)load();},10000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
})();
