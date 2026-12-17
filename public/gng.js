/* Guild vs Ghosts: the battle page (a standalone war game in DM Table). Ported from the GNG simulator. */
{

const F={M:{name:"Melee",spd:3,rng:1,die:4,b:2},A:{name:"Archers",spd:1,rng:3,die:6,b:1},G:{name:"Mages",spd:2,rng:2,die:10,b:3}};
const FK=["M","A","G"];
const TIERS={1:{min:90,max:150,sq:[3,5],fmt:["Standard"],size:[20,14]},2:{min:160,max:220,sq:[5,7],fmt:["Standard","A format"],size:[26,18]},3:{min:230,max:290,sq:[7,9],fmt:["Standard","A format","B format","Custom (DM approved)"],size:[32,22]}};
const DEF_RULES={autoMorale:false,elev:true,elevA:2,elevG:3,chipStats:true,chip:10,ac:"rank",dmg:"dieChips",dmgV:2,perDie:10,cas:"point",hp:{M:1,A:1,G:1},order:"MAG",combine:"best",crit:true,init:"army",shift:"round",rough:2,minSq:true,
 cost:{aps:1,bleed:1,long:1,pin:1,org:1,split:1,flank:1,swift:1,parry:1,sculpt:2,spell:2,deus:2,raise:3},prep:{1:1,2:2,3:3},spellRange:6};
const AB={
 aps:{f:"A",name:"Armor Piercing Shot",d:"+d4 damage on this squad's next archer attack",kind:"buff"},
 bleed:{f:"A",name:"Delayed Bleed",d:"Next archer hit deals half its damage again at the start of the target's next turn",kind:"buff"},
 long:{f:"A",name:"Longbow",d:"+1 archer range for the rest of this turn",kind:"buff"},
 pin:{f:"A",name:"Pinning Shot",d:"Next archer attack takes the target's movement on its next turn",kind:"buff"},
 org:{f:"M",name:"Organized Attack",d:"Choose which enemy rank the next melee attack strikes (its AC, its losses first)",kind:"buff"},
 split:{f:"M",name:"Splitting Ranks",d:"The squad-count minimum doesn't count for this army this turn",kind:"army"},
 flank:{f:"M",name:"Deadly Flank",d:"Advantage on melee damage if the target is flanked",kind:"buff"},
 swift:{f:"M",name:"Swift Maneuver",d:"+1 speed and rough terrain costs 1, this turn",kind:"buff"},
 sculpt:{f:"G",name:"Sculpt Land",d:"Make or clear rough terrain on 3 hexes (within 6)",kind:"act"},
 spell:{f:"G",name:"Prepared Spell",d:"Fireball, Thunderbolt or Icy Frost. Uses the mage attack and one of the army's prepared spells",kind:"act"},
 deus:{f:"G",name:"Deus Ex Machina",d:"Change the weather for d6+4 rounds",kind:"act"},
 raise:{f:"G",name:"Raise Dead",d:"This squad's fallen soldiers stand again until your next turn",kind:"act"},
};
const WX={clear:"Clear skies",rain:"Rain",darkness:"Darkness",snow:"Snow",daylight:"Daylight"};
const $=i=>document.getElementById(i);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const rnd=n=>1+Math.floor(Math.random()*n);
const roll=(k,d)=>{let s=0;for(let i=0;i<k;i++)s+=rnd(d);return{s}};
const clone=o=>JSON.parse(JSON.stringify(o));
let S,undo=[],confirmNew=false,fmsg="";
let FMTS={1:{},2:{},3:{}};

// ---------- hex geometry (pointy-top, odd rows shifted right) ----------
const D=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const toCube=(x,y)=>[x-((y-(y&1))>>1),y];
const toOff=(q,r)=>[q+((r-(r&1))>>1),r];
function hd(x1,y1,x2,y2){const[a,b]=toCube(x1,y1),[c,d]=toCube(x2,y2),dq=a-c,dr=b-d;return Math.max(Math.abs(dq),Math.abs(dr),Math.abs(dq+dr))}
function nb(x,y,i){const[q,r]=toCube(x,y);return toOff(q+D[i][0],r+D[i][1])}
const onMap=(x,y)=>x>=0&&y>=0&&x<S.W&&y<S.H;
const HR=22,HW=Math.sqrt(3)*HR,PAD=6;
const ctr=(x,y)=>[PAD+HW/2+HW*(x+0.5*(y&1)),PAD+HR+1.5*HR*y];
const hexPts=r=>[...Array(6)].map((_,i)=>{const a=Math.PI/180*(60*i-90);return`${(r*Math.cos(a)).toFixed(1)},${(r*Math.sin(a)).toFixed(1)}`}).join(" ");
const HP=hexPts(HR),HP2=hexPts(HR-3);

function mkArmy(n){return{name:n,pos:[0,0,0],posPool:0,neg:[0,0,0],negPool:0,grand:0,split:false,nc:false,spells:0}}
function genElev(W,H){const e={};const hills=Math.max(2,Math.round(W*H/90));
 for(let i=0;i<hills;i++){const cx=3+rnd(W-6)-1,cy=rnd(H)-1,top=1+rnd(3)-1;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const d=hd(x,y,cx,cy),v=top-Math.floor(d/2);if(v>0){const k=x+","+y;e[k]=Math.max(e[k]||0,v)}}}
 return e}
const elevAt=(x,y)=>S.rules.elev?(S.elev?.[x+","+y]|0):0;
function genTerrain(W,H){const t={};const n=Math.round(W*H/20);for(let i=0;i<n;i++){t[(4+rnd(W-8)-1)+","+(rnd(H)-1)]="rough"}
 for(let i=0;i<Math.round(W*H/70);i++){const cx=4+rnd(W-8)-1,cy=rnd(H)-1;for(let j=0;j<6;j++){const[x,y]=nb(cx,cy,j);if(x>=0&&x<W&&y>=0&&y<H&&!t[x+","+y])t[x+","+y]="soil"}if(!t[cx+","+cy])t[cx+","+cy]="soil"}return t}
function stdZones(W,H){const z={};for(let y=0;y<H;y++)for(let x=0;x<2;x++){z[x+","+y]=0;z[(W-1-x)+","+y]=1}return z}
function halfZones(W,H){const z={},h=Math.floor(W/2);for(let y=0;y<H;y++)for(let x=0;x<h;x++){z[x+","+y]=0;z[(W-1-x)+","+y]=1}return z}
const BUILTIN={"Standard":{d:"Squads set up in each army's first two columns.",gap:0,zones:stdZones},"A format":{d:"Squads set up anywhere on their army's side of the map, with at least 6 empty columns between any squad and any enemy squad.",gap:6,zones:halfZones},"B format":{d:"Squads set up anywhere on their army's side of the map, with at least 4 empty columns between any squad and any enemy squad.",gap:4,zones:halfZones}};
const builtins=()=>TIERS[S.tier].fmt.filter(n=>BUILTIN[n]);
const gapOK=(s,x,y)=>!(S.gap>0)||!S.squads.some(o=>o.a!==s.a&&o.x!==null&&Math.abs(o.x-x)-1<S.gap);
function fresh(keep){const tier=keep?.tier||1,[W,H]=TIERS[tier].size;
 return{v:2,phase:"setup",tier,W,H,format:"Standard",gap:0,rules:keep?clone(keep.rules):clone(DEF_RULES),terrain:genTerrain(W,H),elev:genElev(W,H),zones:stdZones(W,H),
 armies:[mkArmy("Guild"),mkArmy("Ghosts")],squads:[],nextId:1,turn:null,weather:{type:"clear",left:0,age:0},bleeds:[],log:[],
 ui:freshUi(),pending:null,result:null}}
function freshUi(){return{tab:"squad",sel:null,mode:null,fs:[],split:null,brush:"",end:false,confirm:false,tpar:"odd"}}

const total=s=>s.r.M+s.r.A+s.r.G;
const alive=s=>FK.filter(f=>s.r[f]>0);
const sqAt=(x,y)=>S.squads.find(s=>s.x===x&&s.y===y);
const byId=id=>S.squads.find(s=>s.id===id);
const poss=n=>n.endsWith("s")?n+"'":n+"'s";
const nm=s=>s?`${S.armies[s.a].name} ${s.label}`:"?";
const cost=k=>S.rules.cost[k]??1;
const inZone=(a,x,y)=>S.zones[x+","+y]===a;
const prepMax=()=>S.rules.prep[S.tier]??1;
const CH=()=>Math.max(1,S.rules.chip|0||10);
const chips=(s,f)=>Math.ceil(s.r[f]/CH());
const bonusOf=(s,f)=>S.rules.chipStats?F[f].b*chips(s,f):F[f].b;
function log(t,a){S.log.push({r:S.turn?.round||0,t,a:a??-1});if(S.log.length>300)S.log.shift()}
function push(){undo.push(JSON.stringify(S));if(undo.length>40)undo.shift()}
function blankT(){return{m1:false,m2:false,atk:[],noMove:false}}
function terr(x,y){const t=S.terrain[x+","+y];if(t==="soil"&&S.weather.type==="rain"&&S.weather.age>=2)return"mud";return t||""}
function addSquad(a,r){const n=S.squads.filter(s=>s.a===a).length+1;let label=(a?"Gh":"Gu")+n,i=n;while(S.squads.some(s=>s.label===label)){i++;label=(a?"Gh":"Gu")+i}
 const s={id:S.nextId++,a,label,x:null,y:null,r:{M:r.M|0,A:r.A|0,G:r.G|0},dmg:{M:0,A:0,G:0},lost:{M:0,A:0,G:0},t:blankT(),buff:{},pinned:0,raised:null};S.squads.push(s);return s}

// ---------- turn structure ----------
const unit=()=>S.turn?.order[S.turn.idx];
function activeArmy(){const u=unit();if(!u)return-1;return u.a!==undefined?u.a:(byId(u.sq)?.a??-1)}
function unitSquads(){const u=unit();if(!u)return[];return u.a!==undefined?S.squads.filter(s=>s.a===u.a):[byId(u.sq)].filter(Boolean)}
const isActive=s=>S.phase==="battle"&&unitSquads().includes(s);
const tooFew=a=>S.rules.minSq&&S.squads.filter(s=>s.a===a).length<TIERS[S.tier].sq[0];

function startBattle(){
 push();autoplace();
 S.phase="battle";S.log=[];S.bleeds=[];S.pending=null;
 for(const A of S.armies){A.spells=0;A.nc=false;A.split=false}
 for(const s of S.squads){s.t=blankT();s.buff={};s.lost={M:0,A:0,G:0};s.dmg={M:0,A:0,G:0}}
 let order;
 if(S.rules.init==="squad"){
  const rolls=S.squads.map(s=>({s,r:rnd(20),tb:Math.random()})).sort((a,b)=>b.r-a.r||b.tb-a.tb);
  order=rolls.map(o=>({sq:o.s.id}));log("Initiative by squad: "+rolls.map(o=>`${nm(o.s)} ${o.r}`).join(", "));
 }else{let a,b;do{a=rnd(20);b=rnd(20)}while(a===b);log(`Initiative: Guild ${a}, Ghosts ${b}. ${a>b?"Guild":"Ghosts"} go first.`);order=a>b?[{a:0},{a:1}]:[{a:1},{a:0}]}
 S.turn={round:1,idx:0,order};S.ui.tab="squad";S.ui.brush="";S.roundSnap=[0,1].map(a=>S.squads.filter(s=>s.a===a).reduce((t,s)=>t+total(s),0));
 startUnit();
}
function compliance(a,when){
 const A=S.armies[a],n=S.squads.filter(s=>s.a===a).length,min=TIERS[S.tier].sq[0],perRound=S.rules.init==="squad";
 const end=perRound?"the end of the round":"the end of your turn";
 if(!S.rules.minSq)return{ok:true,title:"Squad minimum not enforced",text:`${A.name} have ${n} squad${n===1?"":"s"}. The squad-minimum penalty is turned off in Rules.`};
 if(A.split)return{ok:true,title:"Splitting Ranks is active",text:`${A.name} have ${n} squad${n===1?"":"s"} (tier ${S.tier} minimum: ${min}). The squad minimum doesn't apply this turn, so there's no morale cost.`};
 if(n>=min)return{ok:true,title:"In compliance",text:`${A.name} have ${n} squads; tier ${S.tier} needs at least ${min}. No morale cost.`};
 const pay=A.posPool>=2;
 return{ok:false,title:"Not in compliance",text:`${A.name} have ${n} squad${n===1?"":"s"}; tier ${S.tier} needs at least ${min}. ${when==="end"?`Ending ${perRound?"the round":"the turn"} like this means`:`If you're still short at ${end},`} you pay 2 positive counters at the start of your next turn${pay?` (${A.posPool} in your pool)`:`, but your pool only has ${A.posPool}, so 3 counters will go to your negative pool instead`}.${when==="end"?" You can still split a squad before ending the turn.":" Splitting a squad during this movement phase fixes it."}`};
}
function cmpHTML(c){return`<div class="cmp${c.ok?"":" bad"}" role="status"><b>Squad limit: ${esc(c.title)}</b><span>${esc(c.text)}</span></div>`}
function charge(a){const A=S.armies[a];if(!A.nc)return;A.nc=false;
 if(A.posPool>=2){A.posPool-=2;log(`${A.name} are below the tier's ${TIERS[S.tier].sq[0]}-squad minimum: they pay 2 positive counters.`,a)}
 else{A.negPool+=3;log(`${A.name} are below the squad minimum and can't pay: 3 counters go to the negative pool.`,a)}}
function startUnit(){
 let guard=0;while(unitSquads().length===0&&guard++<200)advance();
 if(S.phase!=="battle")return;
 const a=activeArmy(),A=S.armies[a];
 log(`— ${poss(S.rules.init==="squad"?nm(unitSquads()[0]):A.name)} turn (round ${S.turn.round}) —`,a);
 if(S.rules.init!=="squad")charge(a);
 for(const s of unitSquads()){
  if(s.raised){const back={};for(const f of FK){const k=Math.min(s.raised[f],s.r[f]);s.r[f]-=k;s.lost[f]+=k;back[f]=k}s.raised=null;log(`${nm(s)}'s raised dead fall again (${fsTxt(back)}).`,a)}
  s.t=blankT();delete s.buff.long;delete s.buff.swift;
  if(s.pinned){s.t.noMove=true;s.pinned=0;log(`${nm(s)} is pinned and can't move this turn.`,a)}
  for(const b of S.bleeds.filter(b=>b.tgt===s.id)){const k=applyDamage(s,b.dmg);log(`Delayed Bleed from ${b.src}: ${b.dmg} damage to ${nm(s)}. ${killsTxt(k)}`,a)}
  S.bleeds=S.bleeds.filter(b=>b.tgt!==s.id);
 }
 cleanup();
 S.ui.sel=unitSquads()[0]?.id??null;S.ui.mode=null;S.ui.fs=[];S.ui.split=null;
}
function endUnit(){
 push();const a=activeArmy(),A=S.armies[a];
 if(S.rules.init!=="squad"){A.nc=!A.split&&tooFew(a);if(A.nc)log(`${A.name} end the turn with fewer than ${TIERS[S.tier].sq[0]} squads. They pay at the start of their next turn unless fixed.`,a)}
 A.split=false;
 if(S.rules.shift==="own"&&S.rules.init!=="squad")shift(a);
 S.pending=null;advance();
 if(S.phase==="battle")startUnit();
}
function advance(){
 S.turn.idx++;
 if(S.turn.idx>=S.turn.order.length){
  if(S.rules.shift==="round"||S.rules.init==="squad"){shift(0);shift(1)}
  const w=S.weather;if(w.type!=="clear"){w.age++;w.left--;if(w.left<=0){log(`${WX[w.type]} ends.`);S.weather={type:"clear",left:0,age:0}}}
  S.turn.round++;S.turn.idx=0;
  if(S.rules.autoMorale)autoAward();
  if(S.rules.init==="squad"){S.turn.order=S.turn.order.filter(u=>byId(u.sq));for(const a of[0,1]){S.armies[a].nc=!S.armies[a].split&&tooFew(a);S.armies[a].split=false;charge(a)}}
 }
}
function autoAward(){
 const now=[0,1].map(a=>S.squads.filter(s=>s.a===a).reduce((t,s)=>t+total(s),0));
 if(S.roundSnap){const lost=[0,1].map(a=>S.roundSnap[a]-now[a]);const notes=["+1 positive to both armies for holding the line"];
  for(const a of[0,1])S.armies[a].pos[0]++;
  if(lost[0]!==lost[1]){const b=lost[0]<lost[1]?0:1;S.armies[b].pos[0]++;notes.push(`+1 more positive to ${S.armies[b].name} (lost fewer soldiers: ${lost[b]} vs ${lost[1-b]})`)}
  for(const a of[0,1])if(lost[a]>=15){S.armies[a].neg[0]++;notes.push(`+1 negative to ${S.armies[a].name} (lost ${lost[a]} soldiers)`)}
  log("Automatic morale: "+notes.join("; ")+".");S.narr={phase:`End of round ${S.turn.round-1} · morale`,text:`Automatic morale awards go into bay 1: ${notes.join("; ")}.`,at:S.log.length}}
 S.roundSnap=now;
}
function shift(a){const A=S.armies[a];A.posPool+=A.pos[2];A.pos=[0,A.pos[0],A.pos[1]];A.negPool+=A.neg[2];A.neg=[0,A.neg[0],A.neg[1]]}

// ---------- movement ----------
function speedOf(s){if(s.t.noMove)return 0;const al=alive(s);if(!al.length)return 0;let v=Math.min(...al.map(f=>F[f].spd));if(s.buff.swift)v+=1;if(S.weather.type==="snow"&&S.weather.age>=2)v-=2;return Math.max(0,v)}
function stepCost(x,y,s){const t=terr(x,y);if(t==="rough"||t==="mud")return s.buff.swift?1:S.rules.rough;return 1}
function reachable(s){
 const sp=speedOf(s),best={},q=[[s.x,s.y,0]];best[s.x+","+s.y]=0;
 while(q.length){q.sort((a,b)=>a[2]-b[2]);const[x,y,c]=q.shift();
  for(let i=0;i<6;i++){const[nx,ny]=nb(x,y,i);if(!onMap(nx,ny)||sqAt(nx,ny))continue;const nc=c+stepCost(nx,ny,s);if(nc>sp)continue;const k=nx+","+ny;if(best[k]!==undefined&&best[k]<=nc)continue;best[k]=nc;q.push([nx,ny,nc])}}
 delete best[s.x+","+s.y];return best;
}
const canMove=s=>isActive(s)&&!s.t.noMove&&s.t.atk.length===0&&!s.t.m2&&speedOf(s)>0;
const canAttack=s=>isActive(s)&&!s.t.m2&&alive(s).some(f=>!s.t.atk.includes(f));
const canReform=s=>isActive(s)&&s.t.atk.length===0&&!s.t.m2;

// ---------- combat ----------
function rangeOf(s,f){let r=F[f].rng;if(f==="A"&&s.buff.long)r+=1;if(f==="A"&&S.weather.type==="rain")r-=1;if(F[f].rng>1&&S.weather.type==="darkness")r-=2;return Math.max(1,r)}
function firstRank(s){const al=alive(s);if(S.rules.order==="largest")return al.slice().sort((a,b)=>s.r[b]-s.r[a])[0];return FK.find(f=>s.r[f]>0)}
function acOf(s,rank){const al=alive(s);if(!al.length)return 10;const m=S.rules.ac;
 if(m==="rank")return 10+bonusOf(s,rank&&s.r[rank]?rank:firstRank(s));
 if(m==="best")return 10+Math.max(...al.map(f=>bonusOf(s,f)));
 return 10+Math.round(al.reduce((t,f)=>t+bonusOf(s,f),0)/al.length)}
function applyDamage(s,dmg,first){
 const k={M:0,A:0,G:0};let i=0;
 while(dmg>0&&total(s)>0){let f;
  if(first&&s.r[first]>0)f=first;
  else if(S.rules.order==="even"){const al=alive(s);f=al[i++%al.length]}
  else f=firstRank(s);
  const need=S.rules.cas==="point"?1:Math.max(1,S.rules.hp[f]|0)-s.dmg[f];
  if(dmg>=need){dmg-=need;s.r[f]--;s.lost[f]++;s.dmg[f]=0;k[f]++}else{s.dmg[f]+=dmg;dmg=0}}
 return k;
}
const fsTxt=k=>FK.filter(f=>k[f]).map(f=>`${k[f]} ${F[f].name.toLowerCase()}`).join(", ")||"none";
const killsTxt=k=>{const t=FK.filter(f=>k[f]).map(f=>`−${k[f]} ${F[f].name.toLowerCase()}`).join(", ");return t?`Losses: ${t}.`:"No soldiers lost."};
function flanked(t,a){for(let i=0;i<3;i++){const[x1,y1]=nb(t.x,t.y,i),[x2,y2]=nb(t.x,t.y,i+3);const p=sqAt(x1,y1),q=sqAt(x2,y2);if(p&&q&&p.a===a&&q.a===a)return true}return false}
function dmgRoll(s,f,crit,adv){if(!s.r[f])return{s:0,txt:""};let k=S.rules.dmg!=="perN"?1:Math.max(1,Math.ceil(s.r[f]/Math.max(1,S.rules.perDie)));if(crit)k*=2;const d=F[f].die,x=roll(k,d);
 if(adv){const y=roll(k,d);const m=Math.max(x.s,y.s);return{s:m,txt:`${F[f].name} ${k}d${d} with advantage (${x.s} or ${y.s}) ${m}`}}
 return{s:x.s,txt:`${F[f].name} ${k}d${d} ${x.s}`}}
function elevAdv(att,tgt,f){if(!S.rules.elev)return false;const d=elevAt(att.x,att.y)-elevAt(tgt.x,tgt.y);
 if(f==="A")return d>=1&&d<=S.rules.elevA;if(f==="G")return d>=S.rules.elevG;return false}
function attackTargets(s,fs){const r=Math.min(...fs.map(f=>rangeOf(s,f)));return S.squads.filter(t=>t.a!==s.a&&hd(s.x,s.y,t.x,t.y)<=r)}
function doAttack(att,tgt,fs,first,reaction){
 const comb=fs.length>1,bon=S.rules.combine==="sum"?fs.reduce((t,f)=>t+bonusOf(att,f),0):Math.max(...fs.map(f=>bonusOf(att,f)));
 const rank=first&&tgt.r[first]?first:firstRank(tgt);
 const hiF=fs.filter(f=>elevAdv(att,tgt,f)),adv=hiF.length>0;
 const mode=comb&&!adv?"dis":adv&&!comb?"adv":"";
 const r1=rnd(20),r2=mode?rnd(20):0,nat=mode==="dis"?Math.min(r1,r2):mode==="adv"?Math.max(r1,r2):r1,ac=acOf(tgt,rank),tot=nat+bon,crit=S.rules.crit&&nat===20,hit=nat===20||(nat!==1&&tot>=ac);
 if(!reaction)att.t.atk.push(...fs);
 let m=`${reaction?"Parry! ":""}${nm(att)} (${fs.map(f=>F[f].name.toLowerCase()).join(" + ")}) attacks ${nm(tgt)}${S.rules.ac==="rank"?`'s ${F[rank].name.toLowerCase()}`:""}: d20 ${mode?`(${r1}, ${r2}, ${mode==="adv"?"advantage from higher ground":"disadvantage"}) `:comb&&adv?"(combined attack's disadvantage cancelled by higher ground) ":""}${nat} + ${bon} = ${tot} vs AC ${ac}`;
 if(!hit){m+=nat===1?" — natural 1, miss.":" — miss.";
  if(!reaction&&fs.includes("M")&&tgt.r.M>0&&S.armies[tgt.a].posPool>=cost("parry"))S.pending={k:"parry",def:tgt.id,att:att.id};
 }else{
  let dmg=0;const parts=[];
  for(const f of fs){const adv=f==="M"&&att.buff.flank&&flanked(tgt,att.a);const d=dmgRoll(att,f,crit,adv);dmg+=d.s;parts.push(d.txt)}
  if(S.rules.dmg==="dieBonus"){dmg+=bon;parts.push(`bonus ${bon}`)}
  if(S.rules.dmg==="dieChips")for(const f of fs){const c=chips(att,f);dmg+=c;parts.push(`${F[f].name.toLowerCase()} chips ${c}`)}
  if(fs.includes("A")&&att.buff.aps){const e=rnd(4);dmg+=e;parts.push(`armor piercing d4 ${e}`)}
  const k=applyDamage(tgt,dmg,rank);
  m+=` — ${crit?"critical hit":"hit"} for ${dmg} (${parts.join(" + ")}). ${killsTxt(k)}`;
  if(fs.includes("A")&&att.buff.bleed){const b=Math.floor(dmg/2);if(b>0)S.bleeds.push({tgt:tgt.id,dmg:b,src:nm(att)});m+=` Bleed: ${b} more at the start of its next turn.`}
  if(fs.includes("A")&&att.buff.pin){tgt.pinned=1;m+=` ${nm(tgt)} is pinned.`}
 }
 if(fs.includes("A")){delete att.buff.aps;delete att.buff.bleed;delete att.buff.pin}
 if(fs.includes("M")){delete att.buff.flank;delete att.buff.org}
 log(m,att.a);cleanup();
}
function mageDamage(c0){const c=c0,d=dmgRoll(c,"G",false,false),b=bonusOf(c,"G");if(S.rules.dmg==="dieBonus")return{s:d.s+b,txt:`${d.txt} + ${b}`};if(S.rules.dmg==="dieChips"){const c=chips(c0,"G");return{s:d.s+c,txt:`${d.txt} + ${c} chips`}}return d}
function castSpell(c,sp,x,y){
 const A=S.armies[c.a];A.posPool-=cost("spell");A.spells++;c.t.atk.push("G");
 const base=mageDamage(c);
 if(sp==="fireball"){const e=rnd(10),dmg=base.s+e;const hit=S.squads.filter(s=>hd(s.x,s.y,x,y)<=2);
  log(`${nm(c)} casts Fireball: ${base.txt} + d10 ${e} = ${dmg} to every squad within 2 hexes.`,c.a);
  for(const s of hit){const k=applyDamage(s,dmg);log(`  ${nm(s)}: ${killsTxt(k)}`,s.a)}}
 if(sp==="thunder"){let dir=0;for(let i=0;i<6;i++){const[nx,ny]=nb(c.x,c.y,i);if(nx===x&&ny===y)dir=i}
  const rain=S.weather.type==="rain",odd=S.ui.tpar!=="even";
  log(`${nm(c)} casts Thunderbolt (${base.s} damage, ${rain?"every hex in the rain":odd?"hexes 1, 3 and 5":"hexes 2, 4 and 6"}).`,c.a);
  let q=c.x,r=c.y;[q,r]=toCube(q,r);
  for(let i=1;i<=6;i++){q+=D[dir][0];r+=D[dir][1];const[cx,cy]=toOff(q,r);if(!onMap(cx,cy))break;if(!rain&&(i%2===1)!==odd)continue;const s=sqAt(cx,cy);if(s){const k=applyDamage(s,base.s);log(`  ${nm(s)} struck: ${killsTxt(k)}`,s.a)}}}
 if(sp==="frost"){const hit=S.squads.filter(s=>hd(s.x,s.y,x,y)<=3);hit.forEach(s=>s.pinned=1);
  log(`${nm(c)} casts Icy Frost: ${hit.length?hit.map(nm).join(", "):"no squads"} lose their next movement.`,c.a)}
 cleanup();
}
function cleanup(){
 for(const s of S.squads.filter(s=>total(s)<=0))log(`${nm(s)} is destroyed.`,s.a);
 S.squads=S.squads.filter(s=>total(s)>0);
 if(S.phase!=="battle")return;
 for(const a of[0,1])if(!S.squads.some(s=>s.a===a)){finish("annihilation",a);return}
}
function netOf(A){return A.pos[0]+A.pos[1]+A.pos[2]+A.posPool-(A.neg[0]+A.neg[1]+A.neg[2]+A.negPool)}
function finish(kind,loser){
 S.phase="over";S.pending=null;S.ui.mode=null;S.ui.end=false;
 const lab={annihilation:"Annihilation",willful:"Willful surrender",forced:"Forced surrender"}[kind];
 log(`${lab}: ${S.armies[1-loser].name} win${kind==="annihilation"?`, ${S.armies[loser].name} are wiped out`:""}.`,1-loser);
 const nets=[];
 for(const a of[0,1]){const A=S.armies[a];const al=S.squads.some(s=>s.a===a);const n=netOf(A);nets.push({a,n,soldiers:S.squads.filter(s=>s.a===a).reduce((t,s)=>t+total(s),0)});
  if(al&&n!==0){A.grand+=Math.sign(n);log(`${A.name}'s net morale is ${n>0?"+":""}${n}: ${n>0?"+1":"−1"} to the Grand Pool (now ${A.grand}).`,a)}}
 S.result={kind:lab,loser,nets};S.ui.tab="squad";
}

// ---------- setup ----------
const PAT=[{M:20,A:10,G:0},{M:0,A:25,G:5},{M:25,A:0,G:5},{M:10,A:10,G:10},{M:30,A:0,G:0},{M:0,A:20,G:10},{M:15,A:15,G:0},{M:20,A:0,G:10},{M:0,A:30,G:0}];
function sample(){S.squads=[];S.nextId=1;const T=TIERS[S.tier],n=Math.round((T.sq[0]+T.sq[1])/2);for(const a of[0,1])for(let i=0;i<n;i++)addSquad(a,PAT[(i+a*2)%PAT.length]);autoplace(true)}
function autoplace(all){
 const cx=(S.W-1)/2,cy=(S.H-1)/2;
 for(const a of[0,1]){
  for(const s of S.squads.filter(s=>s.a===a))if(all||s.x===null||!onMap(s.x,s.y)||(S.phase==="setup"&&!inZone(a,s.x,s.y))){s.x=null;s.y=null}
  let cells=Object.keys(S.zones).filter(k=>S.zones[k]===a).map(k=>k.split(",").map(Number)).filter(([x,y])=>onMap(x,y));
  if(!cells.length)cells=[...Array(S.H)].map((_,y)=>[a?S.W-1:0,y]);
  cells.sort((p,q)=>(a?q[0]-p[0]:p[0]-q[0])||Math.abs(p[1]-cy)-Math.abs(q[1]-cy));
  const todo=S.squads.filter(s=>s.a===a&&s.x===null);if(!todo.length)continue;
  const fixed=S.squads.filter(s=>s.a===a&&s.x!==null).map(s=>[s.x,s.y]);
  const got=[];
  for(const c of cells){if(got.length===todo.length)break;if(sqAt(c[0],c[1])||!gapOK(todo[0],c[0],c[1]))continue;if([...fixed,...got].every(([x,y])=>hd(x,y,c[0],c[1])>1))got.push(c)}
  todo.forEach((s,i)=>{const c=got[i];if(c){s.x=c[0];s.y=c[1]}});
  if(got.length<todo.length)fmsg=`Only ${got.length} of ${todo.length} ${S.armies[a].name} squads fit; place the rest by hand or enlarge the map.`;
 }
}
function issues(){const T=TIERS[S.tier],out=[];
 for(const a of[0,1]){const sq=S.squads.filter(s=>s.a===a),n=sq.reduce((t,s)=>t+total(s),0),A=S.armies[a].name;
  if(n<T.min||n>T.max)out.push(`${A}: ${n} soldiers (tier ${S.tier} needs ${T.min}–${T.max}).`);
  if(sq.length<T.sq[0]||sq.length>T.sq[1])out.push(`${A}: ${sq.length} squads (tier ${S.tier} needs ${T.sq[0]}–${T.sq[1]}).`);
  for(const s of sq)if(!total(s))out.push(`${nm(s)} has no soldiers.`)}
 {const t=[0,1].map(a=>S.squads.filter(s=>s.a===a).reduce((n,s)=>n+total(s),0));if(t[0]!==t[1])out.push(`Armies aren't even: Guild ${t[0]}, Ghosts ${t[1]} soldiers.`)}
 if(S.gap>0)for(const s of S.squads)if(s.x!==null&&!gapOK(s,s.x,s.y)){out.push(`${nm(s)} has fewer than ${S.gap} empty columns between it and an enemy squad (${S.format}).`)}
 for(const s of S.squads)if(s.x===null)out.push(`${nm(s)} isn't placed yet.`);
 if(!Object.values(S.zones).includes(0)||!Object.values(S.zones).includes(1))out.push("Each army needs a setup area on the map.");
 return out}
function resize(W,H){W=Math.max(10,Math.min(48,W|0));H=Math.max(8,Math.min(36,H|0));S.W=W;S.H=H;
 for(const k of Object.keys(S.terrain)){const[x,y]=k.split(",").map(Number);if(!onMap(x,y))delete S.terrain[k]}
 for(const k of Object.keys(S.zones)){const[x,y]=k.split(",").map(Number);if(!onMap(x,y))delete S.zones[k]}
 for(const k of Object.keys(S.elev||{})){const[x,y]=k.split(",").map(Number);if(!onMap(x,y))delete S.elev[k]}
 for(const s of S.squads)if(s.x!==null&&!onMap(s.x,s.y)){s.x=null;s.y=null}}
function setTier(t){S.tier=t;const[W,H]=TIERS[t].size;S.W=W;S.H=H;S.terrain=genTerrain(W,H);S.elev=genElev(W,H);S.zones=stdZones(W,H);S.format="Standard";S.gap=0;autoplace(true)}
function applyFormat(name){
 if(BUILTIN[name]){S.zones=BUILTIN[name].zones(S.W,S.H);S.gap=BUILTIN[name].gap;S.format=name;fmsg="";autoplace(true);return}
 const f=FMTS[S.tier]?.[name];if(!f)return;
 S.W=f.W;S.H=f.H;S.zones=clone(f.zones);S.terrain=clone(f.terrain);S.elev=clone(f.elev||{});S.gap=f.gap|0;S.format=name;fmsg="";autoplace(true);
}
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"format";
async function saveFormat(name){
 name=name.trim().slice(0,40);if(!name||BUILTIN[name]){fmsg="Give the format its own name (not Standard, A format or B format).";render();return}
 FMTS[S.tier]=FMTS[S.tier]||{};FMTS[S.tier][name]={W:S.W,H:S.H,gap:S.gap|0,zones:clone(S.zones),terrain:clone(S.terrain),elev:clone(S.elev||{})};S.format=name;
 fmsg="Saving…";render();
 try{await api("gngformats",{method:"PUT",body:{formats:FMTS}});fmsg=`Saved "${name}" to your account for tier ${S.tier} battles.`}catch(e){fmsg=`Couldn't save the format: ${e.message}`}
 render();
}
async function deleteFormat(name){
 delete FMTS[S.tier]?.[name];if(S.format===name)S.format="Standard";fmsg=`Removed "${name}".`;render();
 try{await api("gngformats",{method:"PUT",body:{formats:FMTS}})}catch{fmsg+=" (Couldn't update your account.)";render()}
}
function exportFormats(){const out={};for(const t of[1,2,3])for(const[n,f]of Object.entries(FMTS[t]||{})){out[`tier ${t}: ${n}`]={size:`${f.W}x${f.H}`,emptyColumnsBetweenEnemySquads:f.gap|0,guild:Object.keys(f.zones).filter(k=>f.zones[k]===0),ghosts:Object.keys(f.zones).filter(k=>f.zones[k]===1),rough:Object.keys(f.terrain).filter(k=>f.terrain[k]==="rough"),soil:Object.keys(f.terrain).filter(k=>f.terrain[k]==="soil"),elevation:Object.fromEntries([1,2,3].map(n=>["level"+n,Object.keys(f.elev||{}).filter(k=>f.elev[k]===n)]))}}return JSON.stringify(out,null,1)}
async function loadFormats(){
 if(!isDM())return;
 try{const f=await api("gngformats");FMTS={1:{},2:{},3:{},...f};render()}catch{}
}

// ---------- auto-play ----------
const AP={on:false,speed:1100,timer:0,ph:{},deus:{},used:[new Set(),new Set()],snap:null,round:0};
const enemies=s=>S.squads.filter(t=>t.a!==s.a);
const nearD=(s,x,y)=>Math.min(99,...enemies(s).map(e=>hd(x,y,e.x,e.y)));
function apTarget(s,f){const r=rangeOf(s,f);return enemies(s).filter(t=>hd(s.x,s.y,t.x,t.y)<=r).sort((a,b)=>acOf(a)-acOf(b)||total(a)-total(b))[0]}
function apMove(s){
 const R=reachable(s),ranged=!s.r.M,want=ranged?Math.min(...alive(s).map(f=>rangeOf(s,f))):1;
 const flankAt=(x,y)=>{if(!s.r.M)return 0;for(const e of enemies(s))for(let i=0;i<6;i++){const[a,b]=nb(e.x,e.y,i);if(a===x&&b===y){const[ox,oy]=nb(e.x,e.y,(i+3)%6);const o=sqAt(ox,oy);if(o&&o.a===s.a&&o!==s)return 1}}return 0};
 const sc=(x,y,c)=>{const d=nearD(s,x,y);return Math.abs(d-want)*10+(ranged&&d<want?25:0)+c*.1-(ranged||s.r.A?elevAt(x,y)*4:0)-flankAt(x,y)*40};
 let best=null,bs=sc(s.x,s.y,0);
 for(const k in R){const[x,y]=k.split(",").map(Number);const v=sc(x,y,R[k]);if(v<bs-0.5){bs=v;best=[x,y]}}
 return best;
}
function say(phase,text){S.narr={phase,text,at:S.log.length}}
// --- AI ability choices: each returns a candidate {k, go()} or null; unused abilities are preferred so every one gets shown ---
const TXT={aps:"its archers add a d4 to their next hit",bleed:"their next hit deals half its damage again at the start of the target's next turn",long:"+1 archer range this turn",pin:"its next hit takes the target's movement next turn",org:"it picks which enemy rank its melee strikes",flank:"it rolls melee damage twice and keeps the higher",swift:"+1 speed this turn and rough terrain costs only 1",split:"the squad-count minimum doesn't apply to the army this turn",sculpt:"it raises rough terrain in the enemy's path",raise:"its fallen soldiers stand again until its army's next turn"};
function buffC(s,k,why){if(abBlock(s,k))return null;return{k,go(){S.ui.sel=s.id;act("ability",{ab:k},true);say(`Morale ability · ${AB[k].name}`,`${nm(s)} spends ${cost(k)} positive counter${cost(k)===1?"":"s"}: ${TXT[k]}. ${why}`)}}}
function preMoveCands(s){
 const out=[],A=S.armies[s.a],d=nearD(s,s.x,s.y),inR=alive(s).some(f=>apTarget(s,f));
 if(s.r.M&&canMove(s)&&!inR&&d-1>speedOf(s)&&d-1<=speedOf(s)+1)out.push(buffC(s,"swift","Without it the squad would stop one hex short of the enemy."));
 if(s.r.G&&S.turn.round>=2&&S.weather.type==="clear"&&!AP.used[s.a].has("deus")&&!abBlock(s,"deus")){
  const foeA=enemies(s).reduce((t,e)=>t+e.r.A,0),myA=S.squads.filter(q=>q.a===s.a).reduce((t,q)=>t+q.r.A,0);
  const w=foeA>myA?(Math.random()<.5?"rain":"darkness"):(Math.random()<.5?"snow":"daylight");
  out.push({k:"deus",go(){S.ui.sel=s.id;act("weather",{w},true);say("Morale ability · Deus Ex Machina",`${nm(s)} spends ${cost("deus")} positive counters and channels divinity: ${WX[w]} for ${S.weather.left} rounds. ${{rain:"Archers lose 1 range; soil turns to mud after 2 rounds; Thunderbolt hits every hex.",darkness:"Ranged attacks lose 2 range — bad news for the side with more archers.",snow:"Speed drops by 2 after 2 rounds.",daylight:"Both armies gain a positive counter."}[w]}`)}})}
 if(s.r.G&&FK.reduce((t,f)=>t+s.lost[f],0)>=8&&enemies(s).some(e=>hd(e.x,e.y,s.x,s.y)<=3)&&!abBlock(s,"raise")){const n=FK.reduce((t,f)=>t+s.lost[f],0);
  out.push({k:"raise",go(){S.ui.sel=s.id;act("ability",{ab:"raise"},true);say("Morale ability · Raise Dead",`${nm(s)} spends ${cost("raise")} positive counters: ${n} fallen soldiers stand again until its army's next turn, soaking up the enemy's attacks.`)}})}
 if(s.r.G&&!AP.used[s.a].has("sculpt")&&!abBlock(s,"sculpt")){const e=enemies(s).filter(e=>e.r.M).sort((a,b)=>hd(a.x,a.y,s.x,s.y)-hd(b.x,b.y,s.x,s.y))[0];
  if(e&&hd(e.x,e.y,s.x,s.y)<=6&&hd(e.x,e.y,s.x,s.y)>=3){const cells=[];for(let y=0;y<S.H;y++)for(let x=0;x<S.W;x++){if(sqAt(x,y)||S.terrain[x+","+y]==="rough"||hd(x,y,s.x,s.y)>6)continue;const de=hd(x,y,e.x,e.y),ds=hd(x,y,s.x,s.y);if(de===1&&ds<hd(e.x,e.y,s.x,s.y))cells.push([x,y,ds])}
   cells.sort((a,b)=>a[2]-b[2]);const pick=cells.slice(0,3);
   if(pick.length>=2)out.push({k:"sculpt",go(){push();S.armies[s.a].posPool-=cost("sculpt");for(const[x,y]of pick)S.terrain[x+","+y]="rough";S.ui.flash=[pick[0][0],pick[0][1]];log(`${nm(s)} uses Sculpt Land: rough terrain rises in front of ${nm(e)}.`,s.a);
    say("Morale ability · Sculpt Land",`${nm(s)} spends ${cost("sculpt")} positive counters to raise ${pick.length} hexes of rough terrain in front of ${nm(e)}'s melee. Rough terrain costs ${S.rules.rough} movement per hex.`)}})}}
 return out.filter(Boolean);
}
function preAtkCands(s){
 const out=[];
 if(s.r.A&&!s.t.atk.includes("A")){const t=apTarget(s,"A");
  if(!t&&!s.buff.long){const r=rangeOf(s,"A");if(enemies(s).some(e=>hd(e.x,e.y,s.x,s.y)===r+1))out.push(buffC(s,"long","An enemy is just one hex out of range."))}
  if(t){if(t.r.M&&!t.pinned)out.push(buffC(s,"pin",`${nm(t)} has melee that would charge next turn.`));
   if(total(t)>=15)out.push(buffC(s,"bleed",`${nm(t)} is big enough for the bleed to matter.`));
   out.push(buffC(s,"aps","Extra damage on the next archer hit."))}}
 if(s.r.M&&!s.t.atk.includes("M")){const adj=enemies(s).filter(e=>hd(e.x,e.y,s.x,s.y)<=1);
  if(adj.some(t=>flanked(t,s.a)))out.push(buffC(s,"flank","The target has enemies on opposite sides."));
  if(adj.some(t=>alive(t).length>1))out.push(buffC(s,"org","The target has a weaker rank behind its front line."))}
 if(s.r.G&&!s.t.atk.includes("G")&&!abBlock(s,"spell")){const sp=bestSpell(s);if(sp)out.push({k:"spell:"+sp.sp,go(){push();S.ui.flash=[sp.x,sp.y];if(sp.sp==="thunder")S.ui.tpar=sp.par;castSpell(s,sp.sp,sp.x,sp.y);
  say("Morale ability · Prepared Spell",`${nm(s)} spends ${cost("spell")} positive counters on ${({fireball:"Fireball",thunder:"Thunderbolt",frost:"Icy Frost"})[sp.sp]}: ${sp.why}`)}})}
 return out.filter(Boolean);
}
function bestSpell(s){
 const R=S.rules.spellRange,opts=[];
 let fb=null,fv=0;for(let y=0;y<S.H;y++)for(let x=0;x<S.W;x++){if(hd(x,y,s.x,s.y)>R)continue;const hit=S.squads.filter(q=>hd(q.x,q.y,x,y)<=2);if(hit.some(q=>q.a===s.a))continue;if(hit.length>fv){fv=hit.length;fb=[x,y]}}
 if(fb)opts.push({sp:"fireball",x:fb[0],y:fb[1],v:fv*2,why:`it hits ${fv} enemy squad${fv===1?"":"s"} within 2 hexes for the mages' damage plus an extra d10.`});
 let fr=null,frv=0;for(let y=0;y<S.H;y++)for(let x=0;x<S.W;x++){if(hd(x,y,s.x,s.y)>R)continue;const hit=S.squads.filter(q=>hd(q.x,q.y,x,y)<=3);if(hit.some(q=>q.a===s.a))continue;const v=hit.filter(q=>q.r.M&&!q.pinned).length;if(v>frv){frv=v;fr=[x,y]}}
 if(fr)opts.push({sp:"frost",x:fr[0],y:fr[1],v:frv*1.5,why:`${frv} enemy melee squad${frv===1?"":"s"} within 3 hexes lose their next movement.`});
 for(let i=0;i<6;i++)for(const par of["odd","even"]){let[q,r]=toCube(s.x,s.y),hits=0,friend=false;for(let k=1;k<=6;k++){q+=D[i][0];r+=D[i][1];const[cx,cy]=toOff(q,r);if(!onMap(cx,cy))break;if(S.weather.type!=="rain"&&(k%2===1)!==(par==="odd"))continue;const o=sqAt(cx,cy);if(o){if(o.a===s.a)friend=true;else hits++}}
  if(hits&&!friend){const[nx,ny]=nb(s.x,s.y,i);opts.push({sp:"thunder",x:nx,y:ny,par,v:hits*2,why:`the bolt runs 6 hexes and strikes ${S.weather.type==="rain"?"every hex (rain)":par==="odd"?"hexes 1, 3 and 5":"hexes 2, 4 and 6"}, catching ${hits} enemy squad${hits===1?"":"s"}.`})}}
 if(!opts.length)return null;
 const unused=opts.filter(o=>!AP.used[s.a].has("spell:"+o.sp)&&!AP.used[1-s.a].has("spell:"+o.sp));
 if(unused.length)return unused.find(o=>o.sp==="thunder")||unused[rnd(unused.length)-1];
 return opts.sort((a,b)=>b.v-a.v)[0];
}
function pickAbility(s,cands){
 const A=S.armies[s.a];if(!cands.length)return false;
 const fresh=cands.filter(c=>!AP.used[s.a].has(c.k));
 const pool=fresh.length?fresh:(A.posPool>=4&&Math.random()<.6?cands:[]);
 if(!pool.length)return false;
 const c=pool[rnd(pool.length)-1];AP.used[s.a].add(c.k);c.go();return true;
}
function apSplitFix(s){
 const a=s.a,min=TIERS[S.tier].sq[0];if(S.squads.filter(q=>q.a===a).length>=min||S.armies[a].split)return false;
 if(canReform(s)){const f=FK.filter(f=>chips(s,f)>=2).sort((x,y)=>s.r[y]-s.r[x])[0]||(alive(s).length>1?alive(s)[1]:null);
  const hasSpot=[0,1,2,3,4,5].some(i=>{const[x,y]=nb(s.x,s.y,i);return onMap(x,y)&&!sqAt(x,y)});
  if(f&&hasSpot&&total(s)>CH()){S.ui.sel=s.id;act("split",{},true);S.ui.split={M:0,A:0,G:0,[f]:Math.max(1,Math.floor(chips(s,f)/2))};const L=S.log.length;act("dosplit",{},true);
   if(S.log.length>L){say("Movement · split squad",`${S.armies[a].name} are below the tier's ${min}-squad minimum, so ${nm(s)} splits off chips into a new squad to avoid the 2-counter penalty. ${S.log[L].t}`);return true}}}
 if(!abBlock(s,"split")&&s.r.M){S.ui.sel=s.id;act("ability",{ab:"split"},true);AP.used[a].add("split");say("Morale ability · Splitting Ranks",`${S.armies[a].name} are below the ${min}-squad minimum and can't split right now, so ${nm(s)} spends ${cost("split")} positive counter: the minimum doesn't count this turn.`);return true}
 return false;
}
function apFlankHex(s){
 if(enemies(s).some(e=>hd(e.x,e.y,s.x,s.y)<=1&&flanked(e,s.a)))return null;
 const R=reachable(s);
 for(const e of enemies(s))for(let i=0;i<6;i++){const[x,y]=nb(e.x,e.y,i);if(R[x+","+y]===undefined)continue;const[ox,oy]=nb(e.x,e.y,(i+3)%6);const o=sqAt(ox,oy);if(o&&o.a===s.a&&o!==s)return[x,y,e]}
 return null}
function apStep(){
 if(S.phase!=="battle"){apStop();render();return}
 S.ui.flash=null;
 if(S.pending?.k==="parry"){const d=byId(S.pending.def);if(d&&!aiSide(d.a))return;const L=S.log.length;AP.used[d.a].add("parry");act("parry",{},true);say("Reaction · Parry",`The melee attack on ${nm(d)} missed, so it spends ${cost("parry")} positive counter to strike straight back. ${S.log[L]?.t||""}`);return}
 if(S.pending)S.pending=null;
 const A=S.armies[activeArmy()];
 for(const s of unitSquads())for(let g=0;g<8;g++){const st=AP.ph[s.id]||"abil";if(st==="done")break;S.ui.sel=s.id;
  if(st==="abil"){AP.ph[s.id]="m1";if(apSplitFix(s))return;if(pickAbility(s,preMoveCands(s)))return;continue}
  if(st==="m1"&&s.r.M&&canMove(s)){const fl=apFlankHex(s);if(fl){AP.ph[s.id]="abil2";push();s.t.m1=true;s.x=fl[0];s.y=fl[1];log(`${nm(s)} moves to ${fl[0]+1},${fl[1]+1} to flank ${nm(fl[2])}.`,s.a);
    say("Movement Phase 1 · flanking",`${nm(s)} moves opposite another ${S.armies[s.a].name} squad, so ${nm(fl[2])} now has enemies on two opposite sides — it's flanked.`);return}}
  if(st==="m1"){AP.ph[s.id]="abil2";const any=alive(s).some(f=>apTarget(s,f));if(canMove(s)&&!any){const m=apMove(s);if(m){const from=nearD(s,s.x,s.y);push();s.t.m1=true;s.x=m[0];s.y=m[1];log(`${nm(s)} moves to ${m[0]+1},${m[1]+1}.`,s.a);
     say("Movement Phase 1",`${nm(s)} moves up to its slowest member's speed (${speedOf(s)}${s.buff.swift?", with Swift Maneuver":""}). Nearest enemy: ${from} → ${nearD(s,s.x,s.y)} hexes away.${elevAt(s.x,s.y)?` It now stands on elevation ${elevAt(s.x,s.y)}.`:""}`);return}}continue}
  if(st==="abil2"){AP.ph[s.id]="atk";if(pickAbility(s,preAtkCands(s)))return;continue}
  if(st==="atk"){const opts=alive(s).filter(f=>!s.t.atk.includes(f)&&apTarget(s,f));
   if(opts.length){let fs=[opts[0]];const t=apTarget(s,opts[0]);
    if(opts.length>1&&Math.random()<.25&&opts.every(f=>hd(s.x,s.y,t.x,t.y)<=rangeOf(s,f)))fs=opts;
    let rank=null;if(fs.includes("M")&&s.buff.org)rank=alive(t).sort((x,y)=>acOf(t,x)-acOf(t,y))[0];
    const L=S.log.length;push();S.ui.flash=[t.x,t.y];doAttack(s,t,fs,rank);
    say(fs.length>1?"Attack Phase · combined attack":rank?"Attack Phase · Organized Attack":"Attack Phase",(fs.length>1?"Combined attacks roll once at disadvantage. ":"")+(rank?`Organized Attack aims at the ${F[rank].name.toLowerCase()} rank (AC ${acOf(t,rank)}). `:"")+(S.log[L]?.t||""));return}
   AP.ph[s.id]="m2";continue}
  if(st==="m2"){AP.ph[s.id]="done";if(canMove(s)){const m=apMove(s);if(m){push();s.t.m2=true;s.x=m[0];s.y=m[1];log(`${nm(s)} moves to ${m[0]+1},${m[1]+1}.`,s.a);
     say("Movement Phase 2",`${nm(s)} didn't attack, so it gets a second move.`);return}}continue}
 }
 const a=activeArmy(),c=compliance(a,"end"),r0=S.turn.round;
 say("End of turn",`${A.name} end their turn. ${c.ok?"Squad limit: in compliance.":"Squad limit: NOT in compliance — "+c.text}`);
 AP.ph={};endUnit();
}
function apStop(){AP.on=false;clearTimeout(AP.timer)}

// ---------- rendering ----------
function render(){if(!S)return;renderTop();renderBoard();renderSide();renderOv();renderNarr();renderStatus();if(NET.loaded&&NET.you&&!NET.busy&&sharedJSON()!==NET.lastSaved)saveNow()}
function renderNarr(){const n=$("narr"),v=S.narr;if(!v||S.phase==="setup"||S.log.length-(v.at||0)>8){n.hidden=true;return}n.hidden=false;n.innerHTML=`<small>${esc(v.phase)}${S.turn?` · round ${S.turn.round}`:""}</small><span>${esc(v.text)}</span>`}
function renderOv(){const o=$("ov");
 if(!(S.ui.endAsk&&S.phase==="battle")){o.innerHTML="";return}
 const a=activeArmy(),who=S.rules.init==="squad"?nm(unitSquads()[0]):S.armies[a].name,c=compliance(a,"end");
 o.innerHTML=`<div class="ov"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlgT"><h2 id="dlgT">End ${esc(poss(who))} turn?</h2>${cmpHTML(c)}
 <div class="row"><button class="pri" data-act="endturn" data-ok="1">End turn</button><button data-act="endno">Keep playing</button></div></div></div>`;
 o.querySelector(".pri")?.focus();}
function renderTop(){
 const t=$("tb");let h="";
 const seat=a=>{const st=NET.seats[a];return`<span class="pill" style="border-color:${a?"var(--gh)":"var(--gu)"}">${a?"Ghosts":"Guild"}: ${st?esc(st.ai?"Computer":st.name):"open"}${mySide()===a?" (you)":""}</span>`};
 h+=seat(0)+seat(1);
 if(S.phase==="setup"){
  if(isDM())h+=`<label class="pill">Tier <select id="tierSel" aria-label="Battle tier">${[1,2,3].map(n=>`<option value="${n}"${S.tier==n?" selected":""}>${n}: ${TIERS[n].min}–${TIERS[n].max} soldiers</option>`).join("")}</select></label>
  <button data-act="sample">Sample armies</button><button data-act="autoplace">Auto place</button><button class="pri" data-act="start">Roll initiative</button>`;
  else if(NET.you)h+=`<span class="pill">Tier ${S.tier}</span><button data-act="sampleside" data-a="${mySide()}">Random army</button><button data-act="autoplace">Auto place my army</button>${aiSide(1-mySide())?`<button class="pri" data-act="start">Roll initiative</button>`:`<span class="pill">The DM starts the battle</span>`}`;
  else h+=`<span class="pill">Setting up</span>`;
 }else if(S.phase==="battle"){const a=activeArmy(),w=S.weather,mine=canAct(a),who=S.rules.init==="squad"?nm(unitSquads()[0]):S.armies[a].name;
  h+=`<span class="pill">Round ${S.turn.round}</span><span class="pill turn" style="--ac:${a?"var(--gh)":"var(--gu)"}">${esc(poss(who))} turn${mySide()===a?" (yours)":aiSide(a)?" (computer)":""}</span>
  <span class="pill">${WX[w.type]}${w.type!=="clear"?` · ${w.left} left`:""}</span>`;
  if(aiSide(0)||aiSide(1))h+=`<select id="apSpeed" aria-label="Computer speed">${[[2000,"Computer: slow"],[1100,"Computer: normal"],[450,"Computer: fast"]].map(([v,l])=>`<option value="${v}"${AP.speed==v?" selected":""}>${l}</option>`).join("")}</select>`;
  if(mine&&!aiSide(a)||isDM())h+=`<button data-act="undo"${undo.length?"":" disabled"}>Undo</button><button class="pri" data-act="endturn">End turn</button>`;
  else h+=`<span class="pill">Waiting for ${esc(S.armies[a].name)}…</span>`;
  if(NET.you)h+=`<button data-act="endbattle">${isDM()?"End battle…":"Surrender…"}</button>`;
 }else{h+=`<span class="pill">Battle over</span>`;if(isDM()||(NET.you&&aiSide(1-mySide())))h+=`<button class="pri" data-act="rematch">Set up again</button>`}
 if(isDM())h+=`<button data-act="new">${confirmNew?"Tap again to wipe":"New battle"}</button>`;
 if(t._h!==h){t.innerHTML=h;t._h=h}
}
function boardMarks(){
 const m={},sel=byId(S.ui.sel),md=S.ui.mode;
 if(S.phase==="setup"){if(sel&&!S.ui.brush)for(const k of Object.keys(S.zones))if(S.zones[k]===sel.a){const[x,y]=k.split(",").map(Number);if(!sqAt(x,y)&&gapOK(sel,x,y))m[k]="aim"}return m}
 if(S.ui.flash)m[S.ui.flash.join()]="tgt";
 if(S.phase!=="battle"||!sel||!md)return m;
 const all=(fn)=>{for(let y=0;y<S.H;y++)for(let x=0;x<S.W;x++)if(fn(x,y))m[x+","+y]="aim"};
 if(md.k==="move")for(const k of Object.keys(reachable(sel)))m[k]="reach";
 if(md.k==="attack")for(const t of attackTargets(sel,S.ui.fs))m[t.x+","+t.y]="tgt";
 if(md.k==="spell"){if(md.sp==="thunder"){for(let i=0;i<6;i++){const[x,y]=nb(sel.x,sel.y,i);if(onMap(x,y))m[x+","+y]="tgt"}}else all((x,y)=>hd(x,y,sel.x,sel.y)<=S.rules.spellRange)}
 if(md.k==="sculpt")all((x,y)=>hd(x,y,sel.x,sel.y)<=6&&!sqAt(x,y));
 if(md.k==="join")for(const s of unitSquads())if(s!==sel&&hd(s.x,s.y,sel.x,sel.y)<=1)m[s.x+","+s.y]="tgt";
 return m;
}
function token(s,act){
 const n=total(s),done=S.phase==="battle"&&act.includes(s)&&!canMove(s)&&!canAttack(s),r=HR*0.78;
 const flags=(s.pinned||s.t.noMove?"❄":"")+(s.raised?"✝":"");
 let x=-13,bars="";for(const f of FK)if(s.r[f]){const w=26*s.r[f]/n;bars+=`<rect x="${x.toFixed(1)}" y="8" width="${w.toFixed(1)}" height="4" fill="${{M:"#7a2219",A:"#2d5a2a",G:"#4a2a7a"}[f]}"/>`;x+=w}
 return`<g class="tok${done?" done":""}"><circle class="body" r="${r}" fill="url(#g${s.a})" stroke="rgba(0,0,0,.45)" stroke-width="1"/>${s.id===S.ui.sel?`<circle class="selring" r="${r+2}"/>`:""}
 <text class="l" y="-7">${esc(s.label)}</text><text class="n" y="5">${n}</text>${bars}${flags?`<text class="fl" x="13" y="-11">${flags}</text>`:""}${elevAt(s.x,s.y)?`<g transform="translate(-14,-13)"><rect x="-8" y="-7" width="16" height="12" rx="4" fill="#1d1912" stroke="#c3922f" stroke-width="1"/><text class="fl" y="2.5" style="font-weight:700">▲${elevAt(s.x,s.y)}</text></g>`:""}</g>`;
}
function renderBoard(){
 const m=boardMarks(),act=unitSquads(),setup=S.phase==="setup";
 const w=PAD*2+HW*(S.W+0.5),h=PAD*2+HR*2+1.5*HR*(S.H-1);
 let g=`<defs><pattern id="pr" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="7" fill="rgba(150,120,70,.6)"/></pattern>
 <pattern id="ps" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.4" fill="rgba(170,120,70,.65)"/></pattern>
 <pattern id="pm" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="rgba(70,95,120,.3)"/><rect width="3" height="7" fill="rgba(110,80,45,.85)"/></pattern>
 <linearGradient id="g0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0c463"/><stop offset="1" stop-color="#b98422"/></linearGradient>
 <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4d1ff"/><stop offset="1" stop-color="#6f84c9"/></linearGradient></defs>`;
 for(let y=0;y<S.H;y++)for(let x=0;x<S.W;x++){
  const k=x+","+y,[cx,cy]=ctr(x,y),tr=terr(x,y),s=sqAt(x,y),ev=elevAt(x,y),z=setup&&S.zones[k]!==undefined?` z${S.zones[k]}`:"";
  g+=`<g class="hx${z}${m[k]?" "+m[k]:""}" data-x="${x}" data-y="${y}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})"><polygon class="hb" points="${HP}"/>${ev?`<polygon class="ev" points="${HP}" style="fill:rgba(255,236,190,${(0.07*ev).toFixed(2)})"/>`:""}${tr?`<polygon class="tr" points="${HP}" fill="url(#p${tr[0]})"/>`:""}<polygon class="mk" points="${HP2}"/>${ev&&!s?`<text class="evn" y="5">${ev}</text>`:""}${s?token(s,act):""}</g>`;
 }
 const b=$("board");b.setAttribute("viewBox",`0 0 ${w.toFixed(0)} ${h.toFixed(0)}`);b.setAttribute("width",w.toFixed(0));b.setAttribute("height",h.toFixed(0));
 b.classList.toggle("paint",setup&&!!S.ui.brush);b.innerHTML=g;
}
const TABS=[["squad","Squad"],["armies","Armies"],["morale","Morale"],["rules","Rules"],["log","Log"]];
function renderSide(){
 const tab=S.ui.tab;
 let h=`<div class="tabs" role="tablist">${TABS.map(([k,l])=>`<button role="tab" aria-selected="${tab===k}" data-act="tab" data-tab="${k}">${l}</button>`).join("")}</div><div class="pane">`;
 h+=({squad:paneSquad,armies:paneArmies,morale:paneMorale,rules:paneRules,log:paneLog})[tab]();
 $("side").innerHTML=h+"</div>";
}
function recentLog(n){return`<div class="log">${S.log.slice(-n).reverse().map(l=>`<p class="a${l.a}">${esc(l.t)}</p>`).join("")}</div>`}
function acLine(s){return S.rules.ac==="rank"?alive(s).map(f=>`<span class="chip">${F[f].name} AC ${acOf(s,f)} · +${bonusOf(s,f)}</span>`).join(""):`<span class="chip">AC ${acOf(s)}</span>`+alive(s).map(f=>`<span class="chip">${F[f].name} +${bonusOf(s,f)}</span>`).join("")}
function paneSquad(){
 let h="";
 if(S.phase==="over"&&S.result){const R=S.result;
  h+=`<div class="banner"><h2>${esc(R.kind)}</h2><div>${esc(S.armies[1-R.loser].name)} win.</div>${R.nets.map(n=>`<div>${esc(S.armies[n.a].name)}: ${n.soldiers} soldiers left · net morale ${n.n>0?"+":""}${n.n} · Grand Pool ${S.armies[n.a].grand}</div>`).join("")}</div>`;
  return h+recentLog(8)}
 if(S.phase==="setup")return h+seatsBox()+(isDM()?`<h2>Setting up</h2><p class="muted">Pick the tier, format and map. Each player builds their army in the Armies tab (or press Sample armies to build both). To place a squad, click it, then click a hex in its army's setup area. Press Roll initiative when everyone is ready.</p>${mapTools()}`:NET.you?`<h2>Build your army</h2><p class="muted">Add squads for ${mySide()?"Ghosts":"Guild"} in the Armies tab, chip by chip, or press Random army. To place a squad, click it, then click a lit hex in your setup area.</p>`:"");
 if(!NET.you)h+=`<div class="banner"><b>You're watching.</b><span class="muted">${NET.seats[0]&&NET.seats[1]?"Both armies are taken.":"An army is open: pick it from the setup screen next battle."}</span></div>`;
 if(S.ui.end)h+=endPanel();
 if(S.pending?.k==="parry"&&!canAct(byId(S.pending.def)?.a??-1)){const d=byId(S.pending.def);if(d)h+=`<div class="banner"><b>Waiting for ${esc(S.armies[d.a].name)}</b><span class="muted">${esc(nm(d))} can Parry the missed attack.</span></div>`}
 else if(S.pending?.k==="parry"){const d=byId(S.pending.def),a=byId(S.pending.att);if(d&&a)h+=`<div class="banner"><b>${esc(nm(d))} can Parry</b><span class="muted">The melee attack missed. Spend ${cost("parry")} positive counter(s) for ${esc(nm(d))}'s melee to strike back at ${esc(nm(a))}.</span><div class="row"><button class="pri" data-act="parry">Parry</button><button data-act="noparry">Let it go</button></div></div>`}
 if(S.pending?.k==="org"){const t=byId(S.pending.tgt);if(t)h+=`<div class="banner"><b>Organized Attack</b><span class="muted">Choose which of ${esc(nm(t))}'s ranks to strike: you roll against that rank's AC and it takes the losses first.</span><div class="row">${alive(t).map(f=>`<button data-act="orgpick" data-f="${f}">${F[f].name} (${t.r[f]}, AC ${acOf(t,f)})</button>`).join("")}</div></div>`}
 const s=byId(S.ui.sel);
 if(!s)return h+`<p class="muted">Click a squad on the map.</p>`+recentLog(6);
 const A=S.armies[s.a],act=isActive(s)&&canAct(s.a)&&!(aiSide(s.a)&&!isDM());
 h+=`<div class="row" style="justify-content:space-between"><h2>${esc(nm(s))}</h2><span class="chip" style="border-color:${s.a?"var(--gh)":"var(--gu)"}">${total(s)} soldiers</span></div>
 <div class="ranks">${FK.map(f=>`<div>${F[f].name}<b>${s.r[f]}</b><small>${chips(s,f)} chip${chips(s,f)===1?"":"s"}</small>${s.dmg[f]?`<small>front soldier hurt ${s.dmg[f]}</small>`:""}${s.lost[f]?`<small>${s.lost[f]} fallen</small>`:""}</div>`).join("")}</div>
 <div class="chips">${acLine(s)}<span class="chip">Speed ${speedOf(s)}</span>${S.rules.elev?`<span class="chip">Elevation ${elevAt(s.x,s.y)}</span>`:""}${alive(s).map(f=>`<span class="chip">${F[f].name} range ${rangeOf(s,f)}</span>`).join("")}
 ${s.t.m1?`<span class="chip g">Moved</span>`:""}${s.t.m2?`<span class="chip g">Moved twice</span>`:""}${s.t.atk.length?`<span class="chip g">Attacked: ${s.t.atk.map(f=>F[f].name).join(", ")}</span>`:""}
 ${s.t.noMove||s.pinned?`<span class="chip r">Pinned</span>`:""}${s.raised?`<span class="chip">Raised dead</span>`:""}
 ${Object.keys(s.buff).map(k=>`<span class="chip g">${AB[k]?.name||k}</span>`).join("")}${A.split?`<span class="chip g">Splitting Ranks</span>`:""}</div>`;
 if(!act)return h+`<p class="muted">${!isActive(s)?"Not this squad's turn.":aiSide(s.a)?"The computer is playing this squad.":"This is the other army's squad."}</p>`+recentLog(5);
 const md=S.ui.mode;
 h+=`<div class="box"><h3>${s.t.m1?"Movement phase 2":"Movement phase 1"}</h3>`;
 if(s.t.m1&&!s.t.m2&&!s.t.atk.length&&!s.t.noMove)h+=cmpHTML(compliance(s.a,"m2"));
 if(md?.k==="move")h+=`<p class="muted">Click a green hex to move (speed ${speedOf(s)}).</p><button data-act="cancel">Cancel</button>`;
 else h+=`<div class="row"><button data-act="move"${canMove(s)?"":" disabled"}>Move</button><button data-act="split"${canReform(s)&&total(s)>1?"":" disabled"}>Split</button><button data-act="join"${canReform(s)?"":" disabled"}>Join</button></div>
  <p class="muted">${!canMove(s)?(s.t.noMove?"Pinned: no movement this turn.":s.t.atk.length?"This squad attacked, so it has no second movement.":s.t.m2?"Both movement phases used.":"Can't move."):"Move up to the slowest member's speed. A squad that doesn't attack may move again after the attack phase."}</p>`;
 if(md?.k==="join")h+=`<p class="muted">Click a friendly squad next to this one to merge it in.</p><button data-act="cancel">Cancel</button>`;
 if(md?.k==="split"){const sp=S.ui.split||{M:0,A:0,G:0};h+=`<p class="muted">How many chips leave to form a new squad next to this one? (${CH()} soldiers a chip; a part-chip moves what's left of it.)</p><div class="row">${alive(s).map(f=>`<label class="muted">${F[f].name} chips<br><input type="number" min="0" max="${chips(s,f)}" value="${sp[f]||0}" data-split="${f}" aria-label="${F[f].name} chips to split off"></label>`).join("")}</div><div class="row"><button class="pri" data-act="dosplit">Split off</button><button data-act="cancel">Cancel</button></div>`}
 h+=`</div>`;
 const avail=alive(s).filter(f=>!s.t.atk.includes(f));
 h+=`<div class="box"><h3>Attack phase</h3>`;
 if(!canAttack(s))h+=`<p class="muted">${s.t.m2?"Moved twice: no attack this turn.":"Every faction in this squad has attacked."}</p>`;
 else{const fs=S.ui.fs.filter(f=>avail.includes(f));
  h+=`<div class="fpick">${avail.map(f=>`<label><input type="checkbox" data-fs="${f}"${fs.includes(f)?" checked":""}>${F[f].name} · +${bonusOf(s,f)} to hit · d${F[f].die}${S.rules.dmg==="dieBonus"?`+${bonusOf(s,f)}`:S.rules.dmg==="dieChips"?`+${chips(s,f)}`:""} damage · range ${rangeOf(s,f)}</label>`).join("")}</div>`;
  if(fs.length>1)h+=`<p class="muted">Combined attack: one roll at disadvantage, ${S.rules.combine==="sum"?"bonuses added":"best bonus"}, every faction's die, shortest range (${Math.min(...fs.map(f=>rangeOf(s,f)))}).</p>`;
  if(md?.k==="attack"){const n=attackTargets(s,fs).length;h+=`<p class="muted">${n?"Click a target ringed in red.":"No enemy squads in range."}</p><button data-act="cancel">Cancel</button>`}
  else h+=`<button class="pri" data-act="aim"${fs.length?"":" disabled"}>Choose target</button>`}
 h+=`</div>`;
 h+=`<div class="box"><h3>Morale abilities <span class="muted">· ${A.posPool} positive in pool · ${prepMax()-A.spells} of ${prepMax()} spells left</span></h3>`;
 if(md?.k==="spell")h+=`<div class="banner"><b>${{fireball:"Fireball",thunder:"Thunderbolt",frost:"Icy Frost"}[md.sp]}</b>${md.sp==="thunder"?`<div class="row"><button data-act="tpar" data-p="odd" class="${S.ui.tpar!=="even"?"on":""}">Hexes 1, 3, 5</button><button data-act="tpar" data-p="even" class="${S.ui.tpar==="even"?"on":""}">Hexes 2, 4, 6</button></div><span class="muted">Click a hex next to the squad to aim the bolt. In rain it hits all six.</span>`:`<span class="muted">Click a hex within ${S.rules.spellRange} as the center.</span>`}<button data-act="cancel">Cancel</button></div>`;
 else if(md?.k==="pickspell")h+=`<div class="banner"><b>Prepared Spell</b><div class="row"><button data-act="spell" data-sp="fireball">Fireball</button><button data-act="spell" data-sp="thunder">Thunderbolt</button><button data-act="spell" data-sp="frost">Icy Frost</button></div><span class="muted">Fireball: radius 2, mage damage + d10. Thunderbolt: 6 hexes in a line, every other hex (all in rain). Icy Frost: radius 3, those squads can't move next turn.</span><button data-act="cancel">Cancel</button></div>`;
 else if(md?.k==="deus")h+=`<div class="banner"><b>Deus Ex Machina</b><div class="row">${["rain","darkness","snow","daylight"].map(w=>`<button data-act="weather" data-w="${w}">${WX[w]}</button>`).join("")}</div><button data-act="cancel">Cancel</button></div>`;
 else if(md?.k==="sculpt")h+=`<div class="banner"><b>Sculpt Land</b><span class="muted">Click ${md.left} more hex(es) to add or clear rough terrain.</span><button data-act="cancel">Done</button></div>`;
 for(const[k,ab]of Object.entries(AB)){if(!s.r[ab.f])continue;const why=abBlock(s,k);
  h+=`<div class="ab"><div><b>${ab.name}</b> <span class="muted">· ${cost(k)}</span><small>${ab.d}</small>${why?`<small>${why}</small>`:""}</div><button data-act="ability" data-ab="${k}"${why?" disabled":""}>Use</button></div>`}
 if(s.r.M)h+=`<div class="ab"><div><b>Parry</b> <span class="muted">· ${cost("parry")}</span><small>A reaction: offered when an enemy melee attack misses this squad.</small></div><span></span></div>`;
 return h+`</div>`+recentLog(5);
}
function abBlock(s,k){const A=S.armies[s.a];
 if(A.posPool<cost(k))return"Not enough positive counters in the pool.";
 if(AB[k].kind==="buff"&&s.buff[k])return"Already active.";
 if(k==="split"&&A.split)return"Already active.";
 if(k==="spell"){if(s.t.atk.includes("G"))return"The mages already attacked.";if(s.t.m2)return"Moved twice.";if(A.spells>=prepMax())return`No prepared spells left (${prepMax()} per army at tier ${S.tier}).`}
 if(k==="raise"&&!FK.some(f=>s.lost[f]))return"No fallen soldiers in this squad.";
 if(k==="swift"&&(s.t.m2||s.t.atk.length))return"Movement is over for this squad.";
 if(["aps","bleed","pin"].includes(k)&&s.t.atk.includes("A"))return"The archers already attacked.";
 if(["org","flank"].includes(k)&&s.t.atk.includes("M"))return"The melee already attacked.";
 return"";
}
function endPanel(){if(!isDM()){const me=mySide();return`<div class="banner"><b>Surrender?</b><span class="muted">A willful surrender ends the battle now and ${esc(S.armies[1-me].name)} win.</span><div class="row"><button data-act="finish" data-kind="willful" data-l="${me}">We surrender</button><button data-act="endcancel">Keep fighting</button></div></div>`}
 return`<div class="banner"><b>End the battle</b>
 <div class="row">${[0,1].map(a=>`<button data-act="finish" data-kind="willful" data-l="${a}">${esc(S.armies[a].name)} surrender (willful)</button>`).join("")}</div>
 <div class="row">${[0,1].map(a=>`<button data-act="finish" data-kind="forced" data-l="${a}">${esc(S.armies[a].name)} forced to surrender</button>`).join("")}</div>
 <div class="row">${[0,1].map(a=>`<button data-act="saves" data-l="${a}">Death saves: ${esc(S.armies[a].name)}</button>`).join("")}</div>
 <span class="muted">Death saves roll d20 until 3 successes (10+) or 3 failures; a 20 is an instant success, a 1 counts as two failures. What a pass or a fail means is still open in your rules.</span>
 <button data-act="endcancel">Keep fighting</button></div>`}
function mapTools(){const b=S.ui.brush,T=TIERS[S.tier],saved=Object.keys(FMTS[S.tier]||{});
 const B=[["","Off",""],["z0","Guild area","#4a3a1b"],["z1","Ghosts area","#2c3350"],["zx","Erase area",""],["rough","Rough",""],["soil","Soil",""],["clear","Clear terrain",""],["e0","Elevation 0",""],["e1","Elevation 1",""],["e2","Elevation 2",""],["e3","Elevation 3",""]];
 return`<div class="box"><h3>Map and setup formats</h3>
 <div class="row"><label class="muted">Format <select id="fmtSel">${[...builtins(),...saved.filter(n=>!BUILTIN[n])].map(n=>`<option${S.format===n?" selected":""}>${esc(n)}</option>`).join("")}</select></label>${saved.includes(S.format)&&!BUILTIN[S.format]?`<button data-act="delfmt">Delete</button>`:""}</div>
 ${BUILTIN[S.format]?`<p class="muted"><b>${esc(S.format)}:</b> ${BUILTIN[S.format].d}</p>`:""}
 <div class="row"><label class="muted">Empty columns required between enemy squads <input type="number" min="0" max="20" value="${S.gap|0}" data-map="gap" aria-label="Empty columns required between enemy squads"></label></div>
 <p class="muted">Tier ${S.tier} formats: ${T.fmt.join(", ")}. To make a custom one, pick a brush, then click or drag across hexes to paint each army's setup area, terrain and elevation (0–3). Save it under a name, such as "A format", and Claude can read it.</p>
 <div class="brush">${B.map(([k,l,c])=>`<button data-act="brush" data-b="${k}" class="${b===k?"on":""}">${c?`<span class="sw" style="background:${c}"></span>`:""}${l}</button>`).join("")}</div>
 <div class="row"><input type="text" id="fname" maxlength="40" placeholder="Format name" aria-label="Format name" value="${BUILTIN[S.format]?"":esc(S.format)}"><button class="pri" data-act="savefmt">Save format</button></div>
 ${fmsg?`<p class="muted" role="status">${esc(fmsg)}</p>`:""}
 <div class="row"><label class="muted">Map <input type="number" min="10" max="48" value="${S.W}" data-map="W" aria-label="Map width in hexes"></label>×<input type="number" min="8" max="36" value="${S.H}" data-map="H" aria-label="Map height in hexes"><span class="muted">hexes</span></div>
 <div class="row"><button data-act="newmap">Random terrain</button><button data-act="clearmap">Clear terrain</button><button data-act="flatten">Flatten</button><button data-act="copyfmt">Copy formats</button></div></div>`}
function paneArmies(){
 const T=TIERS[S.tier];let h="";
 if(S.phase==="setup"){
  if(!NET.you)h+=seatsBox();
  h+=`<p class="muted">Tier ${S.tier}: ${T.min}–${T.max} soldiers (${Math.ceil(T.min/CH())}–${Math.floor(T.max/CH())} chips of ${CH()}) in ${T.sq[0]}–${T.sq[1]} squads, both armies the same size. No squad size limits. Formats: ${T.fmt.join(", ")}.</p>`;
  const is=issues();if(is.length)h+=`<div class="box warn"><b>Not to the tier rules yet</b>${is.map(i=>`<span class="muted">${esc(i)}</span>`).join("")}</div>`;
  if(S.ui.confirm)h+=`<div class="banner"><b>Start anyway?</b><span class="muted">The armies don't meet the tier rules listed above. You can still play it out.</span><div class="row"><button class="pri" data-act="startanyway">Start anyway</button><button data-act="nostart">Back</button></div></div>`;
 }
 for(const a of[0,1]){const A=S.armies[a],sq=S.squads.filter(s=>s.a===a),n=sq.reduce((t,s)=>t+total(s),0);
  const pools=FK.map(f=>sq.reduce((t,s)=>t+s.r[f],0));
  h+=`<div class="box"><div class="row" style="justify-content:space-between"><h3><span class="dot" style="display:inline-block;background:${a?"var(--gh)":"var(--gu)"}"></span> ${esc(A.name)}</h3><span class="chip">${n} soldiers · ${sq.length} squads</span></div>
  <div class="muted">Faction pools: ${FK.map((f,i)=>`${pools[i]} ${F[f].name.toLowerCase()} (${Math.ceil(pools[i]/CH())} chips)`).join(", ")}</div>`;
  for(const s of sq){
   if(S.phase==="setup")h+=`<div class="sqrow"><button data-act="select" data-id="${s.id}" class="${s.id===S.ui.sel?"on":""}" aria-label="Select ${esc(nm(s))} to place">${esc(s.label)}</button>
    <div class="nums">${FK.map(f=>`<label>${F[f].name} chips<input type="number" min="0" max="30" value="${chips(s,f)}" data-edit="${s.id}" data-f="${f}"${canAct(s.a)?"":" disabled"}></label>`).join("")}</div>
    <div><div class="muted">${total(s)} soldiers${s.x===null?" · not placed":""}</div>${canAct(s.a)?`<button data-act="delsq" data-id="${s.id}" aria-label="Remove ${esc(nm(s))}">✕</button>`:""}</div></div>`;
   else h+=`<div class="sqrow"><button data-act="select" data-id="${s.id}" class="${s.id===S.ui.sel?"on":""}">${esc(s.label)}</button><div class="muted">${s.r.M} melee · ${s.r.A} archers · ${s.r.G} mages</div><b>${total(s)}</b></div>`;
  }
  if(S.phase==="setup"&&canAct(a))h+=`<div class="row"><button data-act="addsq" data-a="${a}">Add squad</button><button data-act="sampleside" data-a="${a}">Random army</button></div>`;
  h+=`</div>`}
 if(S.phase==="setup")h+=isDM()?mapTools():`<div class="box"><h3>Map</h3><p class="muted"><b>${esc(S.format)}</b>${BUILTIN[S.format]?": "+BUILTIN[S.format].d:""} The DM sets the map, format and rules.</p></div>`;
 return h;
}
function paneMorale(){
 let h=`<p class="muted">Counters the DM awards land in bay 1. ${S.rules.shift==="own"&&S.rules.init!=="squad"?"At the end of each army's own turn":"At the end of each full round"}, they move one bay toward the pool. Only pool counters can be spent.</p>`;
 for(const a of[0,1]){const A=S.armies[a];
  h+=`<div class="box mor"><div class="row" style="justify-content:space-between"><h3>${esc(A.name)}</h3><span class="chip">Net ${netOf(A)>0?"+":""}${netOf(A)} · Grand Pool ${A.grand}</span></div>
  <div class="track pos"><b>Positive</b>${A.pos.map(v=>`<div class="bay">${v}</div>`).join("")}<span>→</span><div class="bay pool" title="Positive pool">${A.posPool}</div></div>
  <div class="track neg"><b>Negative</b>${A.neg.map(v=>`<div class="bay">${v}</div>`).join("")}<span>→</span><div class="bay pool" title="Negative pool">${A.negPool}</div></div>
  ${isDM()?`<div class="row"><button data-act="award" data-a="${a}" data-k="pos">+1 positive</button><button data-act="award" data-a="${a}" data-k="neg">+1 negative</button><button data-act="spendneg" data-a="${a}"${A.negPool?"":" disabled"}>DM spends 1 negative</button></div>`:""}</div>`}
 h+=`<div class="box"><h3>Weather</h3><div class="muted">${WX[S.weather.type]}${S.weather.type!=="clear"?`, ${S.weather.left} round(s) left, ${S.weather.age} passed`:""}</div>${isDM()?"":`<p class="muted">Only the DM can override the weather.</p>`}<div class="row"${isDM()?"":" hidden"}>${Object.keys(WX).map(w=>`<button data-act="setwx" data-w="${w}" class="${S.weather.type===w?"on":""}">${WX[w]}</button>`).join("")}</div><span class="muted">DM override. Rain: archers −1 range, soil turns to mud after 2 rounds, Thunderbolt hits every hex. Darkness: ranged −2. Snow: −2 speed after 2 rounds. Daylight: +1 positive to both armies.</span></div>`;
 return h;
}
function sel(id,val,opts){return`<select data-rule="${id}">${opts.map(([v,l])=>`<option value="${v}"${String(val)===String(v)?" selected":""}>${esc(l)}</option>`).join("")}</select>`}
function paneRules(){const R=S.rules;
 return`${isDM()?"":`<p class="muted"><b>Only the DM can change the rules.</b></p>`}<fieldset class="rulesfs"${isDM()?"":" disabled"}><p class="muted">Set to your questionnaire answers. Change any of them to try another version.</p>
 <div class="set"><label>Rank stats</label>${sel("chipStats",R.chipStats,[["true","From chips: AC 10 + bonus × chips, attack + bonus × chips"],["false","Flat: AC 10 + bonus, attack + bonus"]])}<div class="row">Soldiers per chip <input type="number" min="1" max="100" value="${R.chip}" data-rule="chip" aria-label="Soldiers per chip"></div><span class="muted">A chip still counts while any of its soldiers are alive.</span></div>
 <div class="set"><label>Armor class</label>${sel("ac",R.ac,[["rank","Each rank has its own AC; attacks hit a rank"],["avg","One squad AC: average of the ranks"],["best","One squad AC: the best rank"]])}<span class="muted">By rank, an attack strikes the front rank (melee, then archers, then mages) unless Organized Attack picks one.</span></div>
 <div class="set"><label>Damage</label>${sel("dmg",R.dmg,[["dieChips","One faction die + that faction's chips"],["dieOnly","One faction die, nothing added"],["dieBonus","One faction die + the attack bonus"],["perN","One die per N soldiers, nothing added"]])}${R.dmg==="perN"?`<div class="row">N = <input type="number" min="1" max="100" value="${R.perDie}" data-rule="perDie" aria-label="Soldiers per damage die"></div>`:""}</div>
 <div class="set"><label>Casualties</label>${sel("cas",R.cas,[["point","Every point of damage kills one soldier"],["hp","Damage spent against each soldier's HP"]])}
 ${R.cas==="hp"?`<div class="grid2">${FK.map(f=>`<label>${F[f].name} HP<input type="number" min="1" max="20" value="${R.hp[f]}" data-rule="hp.${f}"></label>`).join("")}</div>`:""}</div>
 <div class="set"><label>Which rank dies first</label>${sel("order",R.order,[["MAG","Melee, then archers, then mages"],["largest","Largest rank first"],["even","Spread evenly"]])}</div>
 <div class="set"><label>Combined attacks</label>${sel("combine",R.combine,[["best","Best bonus"],["sum","Bonuses added together"]])}</div>
 <div class="set"><label>Natural 20</label>${sel("crit",R.crit,[["true","Doubles the damage dice"],["false","Just a hit"]])}</div>
 <div class="set"><label>Initiative</label>${sel("init",R.init,[["army","Per army: whole armies take turns"],["squad","Per squad"]])}<span class="muted">Takes effect at the next Roll initiative.</span></div>
 <div class="set"><label>Morale bays move</label>${sel("shift",R.shift,[["round","At the end of each full round"],["own","At the end of that army's turn"]])}</div>
 <div class="set"><label>Squad minimum</label>${sel("minSq",R.minSq,[["true","Fewer squads than the tier minimum costs 2 positive a turn"],["false","No penalty"]])}</div>
 <div class="set"><label>Elevation</label>${sel("elev",R.elev,[["true","On: hexes 0–3 high"],["false","Off: flat map"]])}
 <div class="grid2"><label>Archers: advantage on targets lower by 1 to<input type="number" min="1" max="3" value="${R.elevA}" data-rule="elevA"></label><label>Mages: advantage on targets lower by at least<input type="number" min="1" max="3" value="${R.elevG}" data-rule="elevG"></label></div>
 <span class="muted">Advantage applies to the attack roll. In a combined attack it cancels the disadvantage.</span></div>
 <div class="set"><label>Rough terrain cost per hex</label><input type="number" min="1" max="5" value="${R.rough}" data-rule="rough"></div>
 <div class="set"><label>Prepared spells per army, per battle</label><div class="grid2">${[1,2,3].map(t=>`<label>Tier ${t}<input type="number" min="0" max="10" value="${R.prep[t]}" data-rule="prep.${t}"></label>`).join("")}</div></div>
 <div class="set"><label>Spell range (hexes)</label><input type="number" min="1" max="20" value="${R.spellRange}" data-rule="spellRange"></div>
 <div class="set"><label>Ability costs (positive counters)</label><div class="grid2">${Object.keys(AB).concat("parry").map(k=>`<label>${AB[k]?.name||"Parry"}<input type="number" min="0" max="10" value="${R.cost[k]}" data-rule="cost.${k}"></label>`).join("")}</div></div>
 <div class="set"><label>Automatic morale awards</label>${sel("autoMorale",R.autoMorale,[["false","Off: the DM awards counters"],["true","On: +1 to both armies each round, +1 to whoever lost fewer, −1 for heavy losses"]])}<span class="muted">Turns on by itself when the computer plays an army.</span></div>
 <button data-act="resetrules">Back to your answers</button></fieldset>`}
function paneLog(){return S.log.length?recentLog(300):`<p class="muted">Nothing yet.</p>`}

// ---------- actions ----------
function setRule(path,val){const R=S.rules,p=path.split(".");
 if(p[0]==="hp")R.hp[p[1]]=Math.max(1,+val||1);
 else if(p[0]==="cost")R.cost[p[1]]=Math.max(0,+val||0);
 else if(p[0]==="prep")R.prep[p[1]]=Math.max(0,+val||0);
 else if(["elevA","elevG"].includes(p[0]))R[p[0]]=Math.max(1,Math.min(3,+val||1));
 else if(["perDie","rough","spellRange","chip"].includes(p[0]))R[p[0]]=Math.max(1,+val||1);
 else if(p[0]==="crit"||p[0]==="minSq"||p[0]==="chipStats"||p[0]==="elev"||p[0]==="autoMorale")R[p[0]]=val==="true";
 else R[p[0]]=val;
}
function act(k,d,internal){
 if(!S)return;
 const s=byId(S.ui.sel);
 if(!internal){const why=deny(k,d);if(why){toast(why);return}}
 if(k!=="new")confirmNew=false;
 switch(k){
 case"tab":S.ui.tab=d.tab;break;
 case"sit":sit(+d.side);return;
 case"leave":leaveSeat(+d.side);return;
 case"aion":setAI(+d.side,true);return;
 case"aioff":setAI(+d.side,false);return;
 case"demo":startDemo();return;
 case"copylink":navigator.clipboard?.writeText(location.origin+location.pathname+"?code="+CODE).then(()=>toast("Battle link copied."),()=>toast("Copy was blocked. The code is "+CODE));return;
 case"sampleside":push();aiArmy(+d.a);break;
 case"new":if(!confirmNew){confirmNew=true;renderTop();return}confirmNew=false;undo=[];apStop();AP.deus={};AP.used=[new Set(),new Set()];S=fresh(S);break;
 case"rematch":undo=[];apStop();AP.deus={};AP.used=[new Set(),new Set()];{const keep=S;S=fresh(keep);Object.assign(S,{W:keep.W,H:keep.H,terrain:keep.terrain,zones:keep.zones,format:keep.format});S.armies.forEach((A,i)=>A.grand=keep.armies[i].grand)}break;
 case"sample":push();sample();break;
 case"autoplace":push();if(isDM())autoplace();else autoplaceSide(mySide());break;
 case"start":if(issues().length){S.ui.tab="armies";S.ui.confirm=true;break}S.ui.confirm=false;startBattle();break;
 case"startanyway":S.ui.confirm=false;startBattle();break;
 case"nostart":S.ui.confirm=false;break;
 case"addsq":push();S.ui.sel=addSquad(+d.a,{M:CH(),A:CH(),G:0}).id;S.ui.brush="";break;
 case"delsq":push();S.squads=S.squads.filter(x=>x.id!==+d.id);break;
 case"select":S.ui.sel=+d.id;S.ui.mode=null;S.ui.fs=[];S.ui.brush="";break;
 case"brush":S.ui.brush=d.b;break;
 case"newmap":push();S.terrain=genTerrain(S.W,S.H);S.elev=genElev(S.W,S.H);break;
 case"clearmap":push();S.terrain={};break;
 case"flatten":push();S.elev={};break;
 case"savefmt":saveFormat($("fname")?.value||"");return;
 case"delfmt":push();deleteFormat(S.format);return;
 case"copyfmt":{const txt=exportFormats();navigator.clipboard?.writeText(txt).then(()=>{fmsg="Formats copied. Paste them into the chat if you like.";render()},()=>{fmsg="Copy was blocked here; saved formats are still readable by Claude.";render()});return}
 case"undo":if(undo.length){const ui=S.ui;S=JSON.parse(undo.pop());S.ui={...S.ui,tab:ui.tab,mode:null,fs:[],split:null,endAsk:false};S.pending=null}break;
 case"endturn":S.ui.mode=null;if(!d.ok){S.ui.endAsk=true;break}S.ui.endAsk=false;endUnit();break;
 case"endno":S.ui.endAsk=false;break;
 case"endbattle":S.ui.end=true;S.ui.tab="squad";break;
 case"endcancel":S.ui.end=false;break;
 case"finish":push();finish(d.kind,+d.l);break;
 case"saves":{let su=0,fa=0;const r=[];while(su<3&&fa<3){const v=rnd(20);r.push(v);if(v===20)su=3;else if(v===1)fa+=2;else if(v>=10)su++;else fa++}log(`${S.armies[+d.l].name} death saves: ${r.join(", ")} — ${su>=3?"pass":"fail"}.`,+d.l);break}
 case"cancel":S.ui.mode=null;S.ui.split=null;break;
 case"move":S.ui.mode={k:"move"};break;
 case"join":S.ui.mode={k:"join"};break;
 case"split":S.ui.mode={k:"split"};S.ui.split={M:0,A:0,G:0};break;
 case"dosplit":{const sp=S.ui.split||{};const take={};let n=0;for(const f of FK){take[f]=Math.max(0,Math.min(s.r[f],(sp[f]|0)*CH()));n+=take[f]}
  if(!n||n>=total(s)){log("Split needs at least one soldier to leave and one to stay.");break}
  let spot=null;for(let i=0;i<6;i++){const[x,y]=nb(s.x,s.y,i);if(onMap(x,y)&&!sqAt(x,y)){spot=[x,y];break}}
  if(!spot){log(`${nm(s)} has no empty hex beside it to split into.`,s.a);break}
  push();for(const f of FK)s.r[f]-=take[f];const ns=addSquad(s.a,take);ns.x=spot[0];ns.y=spot[1];ns.t=clone(s.t);
  if(S.rules.init==="squad"){const i=S.turn.order.findIndex(u=>u.sq===s.id);S.turn.order.splice(i+1,0,{sq:ns.id})}
  log(`${nm(s)} splits: ${fsTxt(take)} form ${nm(ns)}.`,s.a);S.ui.mode=null;S.ui.split=null;break}
 case"aim":S.ui.mode={k:"attack"};break;
 case"tpar":S.ui.tpar=d.p;break;
 case"ability":{const key=d.ab,A=S.armies[s.a];if(abBlock(s,key))break;
  if(key==="spell"){S.ui.mode={k:"pickspell"};break}
  if(key==="deus"){S.ui.mode={k:"deus"};break}
  push();
  if(key==="sculpt"){A.posPool-=cost(key);S.ui.mode={k:"sculpt",left:3};log(`${nm(s)} uses Sculpt Land.`,s.a);break}
  if(key==="raise"){A.posPool-=cost(key);const r={...s.lost};for(const f of FK){s.r[f]+=r[f];s.lost[f]=0}s.raised=r;log(`${nm(s)} uses Raise Dead: ${fsTxt(r)} stand again until ${poss(A.name)} next turn.`,s.a);break}
  A.posPool-=cost(key);if(key==="split")A.split=true;else s.buff[key]=true;log(`${nm(s)} uses ${AB[key].name} (${cost(key)} positive).`,s.a);break}
 case"spell":S.ui.mode={k:"spell",sp:d.sp};break;
 case"weather":{push();const A=S.armies[s.a];A.posPool-=cost("deus");const dur=rnd(6)+4;S.weather={type:d.w,left:dur,age:0};if(d.w==="daylight"){S.armies[0].pos[0]++;S.armies[1].pos[0]++}
  log(`${nm(s)} calls on the gods: ${WX[d.w]} for ${dur} rounds.${d.w==="daylight"?" Both armies gain 1 positive counter.":""}`,s.a);S.ui.mode=null;break}
 case"setwx":push();S.weather=d.w==="clear"?{type:"clear",left:0,age:0}:{type:d.w,left:rnd(6)+4,age:0};if(d.w==="daylight"){S.armies[0].pos[0]++;S.armies[1].pos[0]++}log(`DM sets the weather: ${WX[d.w]}${d.w!=="clear"?` for ${S.weather.left} rounds`:""}.`);break;
 case"award":push();S.armies[+d.a][d.k][0]++;log(`DM awards ${S.armies[+d.a].name} 1 ${d.k==="pos"?"positive":"negative"} counter.`,+d.a);break;
 case"spendneg":push();S.armies[+d.a].negPool--;log(`DM spends 1 of ${S.armies[+d.a].name}'s negative counters.`,+d.a);break;
 case"parry":{const p=S.pending,def=byId(p.def),at=byId(p.att);S.pending=null;if(def&&at){push();S.armies[def.a].posPool-=cost("parry");doAttack(def,at,["M"],null,true)}break}
 case"noparry":S.pending=null;break;
 case"orgpick":{const p=S.pending;S.pending=null;const at=byId(p.att),t=byId(p.tgt);if(at&&t){push();doAttack(at,t,p.fs,d.f)}S.ui.mode=null;S.ui.fs=[];break}
 case"resetrules":push();S.rules=clone(DEF_RULES);break;
 }
 render();
}
function paint(x,y){const k=x+","+y,b=S.ui.brush;
 if(b==="z0"||b==="z1"){const a=+b[1];S.zones[k]=a;const q=sqAt(x,y);if(q&&q.a!==a){q.x=null;q.y=null}}
 else if(b==="zx"){delete S.zones[k];const q=sqAt(x,y);if(q){q.x=null;q.y=null}}
 else if(/^e[0-3]$/.test(b)){S.elev=S.elev||{};if(b==="e0")delete S.elev[k];else S.elev[k]=+b[1]}
 else if(b==="clear")delete S.terrain[k];else S.terrain[k]=b;
 if(S.format!=="Standard"||b.startsWith("z"))S.format=S.format;}
function cellClick(x,y){if(!S)return;S.ui.flash=null;
 const s=byId(S.ui.sel),there=sqAt(x,y);let md=S.ui.mode;confirmNew=false;
 if(S.phase==="setup"){
  if(S.ui.brush)return;
  if(there){S.ui.sel=there.id}else if(s&&inZone(s.a,x,y)){if(!canAct(s.a)){toast(NET.you?"That's the other army's squad.":"You're watching. Pick an army to play.");render();return}if(gapOK(s,x,y)){push();s.x=x;s.y=y;fmsg=""}else fmsg=`Too close: ${S.format} needs at least ${S.gap} empty columns between ${nm(s)} and every enemy squad.`}
  render();return}
 if(S.phase!=="battle"){if(there)S.ui.sel=there.id;render();return}
 if(s&&md&&!canAct(activeArmy())){S.ui.mode=null;md=null}
 if(s&&md){
  if(md.k==="move"){const r=reachable(s);if(r[x+","+y]!==undefined){push();if(!s.t.m1)s.t.m1=true;else s.t.m2=true;log(`${nm(s)} moves to ${x+1},${y+1}.`,s.a);s.x=x;s.y=y;S.ui.mode=null;render();return}}
  if(md.k==="attack"&&there&&attackTargets(s,S.ui.fs).includes(there)){
   if(s.buff.org&&S.ui.fs.includes("M")){S.pending={k:"org",att:s.id,tgt:there.id,fs:S.ui.fs.slice()};S.ui.mode=null;render();return}
   push();doAttack(s,there,S.ui.fs.slice());S.ui.mode=null;S.ui.fs=[];render();return}
  if(md.k==="spell"){const ok=md.sp==="thunder"?hd(x,y,s.x,s.y)===1:hd(x,y,s.x,s.y)<=S.rules.spellRange;
   if(ok){push();castSpell(s,md.sp,x,y);S.ui.mode=null;render();return}}
  if(md.k==="sculpt"&&!there&&hd(x,y,s.x,s.y)<=6){push();const k=x+","+y;if(S.terrain[k]==="rough")delete S.terrain[k];else S.terrain[k]="rough";md.left--;if(md.left<=0)S.ui.mode=null;render();return}
  if(md.k==="join"&&there&&there!==s&&there.a===s.a&&isActive(there)&&hd(there.x,there.y,s.x,s.y)<=1){push();
   for(const f of FK){s.r[f]+=there.r[f];s.lost[f]+=there.lost[f];s.dmg[f]=Math.max(s.dmg[f],there.dmg[f])}
   s.t.m1=s.t.m1||there.t.m1;s.t.m2=s.t.m2||there.t.m2;s.t.noMove=s.t.noMove||there.t.noMove;s.t.atk=[...new Set([...s.t.atk,...there.t.atk])];Object.assign(s.buff,there.buff);
   S.squads=S.squads.filter(q=>q!==there);if(S.rules.init==="squad")S.turn.order=S.turn.order.filter(u=>u.sq!==there.id||u===unit());
   log(`${nm(there)} joins ${nm(s)} (${total(s)} soldiers).`,s.a);S.ui.mode=null;render();return}
 }
 if(there){S.ui.sel=there.id;S.ui.mode=null;S.ui.fs=[];S.ui.tab="squad"}
 render();
}
const hexOf=e=>{const el=e.target.closest?.("[data-x]");return el?[+el.dataset.x,+el.dataset.y]:null};
let painting=false,lastK="";
$("board").addEventListener("pointerdown",e=>{if(!S||S.phase!=="setup"||!S.ui.brush||!isDM())return;const h=hexOf(e);if(!h)return;e.preventDefault();painting=true;push();lastK=h.join();paint(...h);renderBoard()});
$("board").addEventListener("pointermove",e=>{if(!painting)return;const el=document.elementFromPoint(e.clientX,e.clientY)?.closest?.("[data-x]");if(!el)return;const k=el.dataset.x+","+el.dataset.y;if(k===lastK)return;lastK=k;paint(+el.dataset.x,+el.dataset.y);renderBoard()});
addEventListener("pointerup",()=>{if(painting){painting=false;render()}});
addEventListener("pointercancel",()=>{painting=false});
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-act]");if(b&&!b.disabled){act(b.dataset.act,b.dataset);return}
 const h=e.target.closest?.("#board")?hexOf(e):null;if(h)cellClick(...h);
});
document.addEventListener("change",e=>{
 const t=e.target;
 if(!S)return;
 if(t.id==="apSpeed"){AP.speed=+t.value;return}
 if(t.id==="sitName")return;
 if((t.id==="tierSel"||t.id==="fmtSel"||t.dataset.map||t.dataset.rule)&&!isDM()){toast("Only the DM can change that.");render();return}
 if(t.dataset.edit){const q=byId(+t.dataset.edit);if(!q||!canAct(q.a)||S.phase!=="setup"){toast("That's the other army's squad.");render();return}}
 if(t.id==="tierSel"){push();setTier(+t.value);render();return}
 if(t.id==="fmtSel"){push();applyFormat(t.value);render();return}
 if(t.dataset.map==="gap"){push();S.gap=Math.max(0,Math.min(20,+t.value|0));render();return}
 if(t.dataset.map){push();resize(t.dataset.map==="W"?+t.value:S.W,t.dataset.map==="H"?+t.value:S.H);render();return}
 if(t.dataset.fs){const f=t.dataset.fs;S.ui.fs=t.checked?[...new Set([...S.ui.fs,f])]:S.ui.fs.filter(x=>x!==f);if(S.ui.mode?.k==="attack"&&!S.ui.fs.length)S.ui.mode=null;render();return}
 if(t.dataset.split){S.ui.split={...(S.ui.split||{}),[t.dataset.split]:+t.value};return}
 if(t.dataset.edit){push();const s=byId(+t.dataset.edit);if(s)s.r[t.dataset.f]=Math.max(0,Math.min(30,+t.value|0))*CH();render();return}
 if(t.dataset.rule){push();setRule(t.dataset.rule,t.value);render();return}
});
document.addEventListener("keydown",e=>{if(S&&e.key==="Escape"&&(S.ui.mode||S.ui.brush||S.ui.endAsk)){S.ui.mode=null;S.ui.brush="";S.ui.endAsk=false;render()}});
// ---------- DM Table: who's who, saving and syncing ----------
const CODE=(new URLSearchParams(location.search).get("code")||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
const ACCT=(()=>{try{return JSON.parse(localStorage.getItem("account")||"null")}catch{return null}})();
const SEATK="gngSeat:"+CODE;
const NET={ver:-1,you:"",mySeat:-1,seats:[null,null],name:"",busy:false,again:false,lastSaved:"",loaded:false,err:""};
const seatTok=()=>{try{return localStorage.getItem(SEATK)||""}catch{return""}};
async function api(path,o={}){
 const h={};if(ACCT?.token)h["x-acct"]=ACCT.token;const t=seatTok();if(t)h["x-seat"]=t;
 let body;if(o.raw!==undefined){h["content-type"]="application/json";body=o.raw}else if(o.body!==undefined){h["content-type"]="application/json";body=JSON.stringify(o.body)}
 const r=await fetch("/api/"+path,{method:o.method||"GET",headers:h,body,cache:"no-store"});
 let d=null;try{d=await r.json()}catch{}
 if(!r.ok){const e=new Error(d?.error||r.statusText||"Request failed");e.status=r.status;e.data=d;throw e}
 return d;
}
const isDM=()=>NET.you==="dm";
const mySide=()=>NET.you==="p0"?0:NET.you==="p1"?1:-1;
const aiSide=a=>!!NET.seats[a]?.ai;
const humanAt=a=>!!NET.seats[a]&&!NET.seats[a].ai;
const canAct=a=>a>=0&&(isDM()||mySide()===a);
// The computer's moves are made on one device: the other army's player if there is one, otherwise the DM's.
const amDriver=a=>aiSide(a)&&(mySide()===1-a||(isDM()&&!humanAt(1-a)));
const DM_ACTS=new Set(["sample","newmap","clearmap","flatten","savefmt","delfmt","copyfmt","award","spendneg","setwx","resetrules","saves","new","brush","demo"]);
const LOCAL_ACTS=new Set(["tab","select","cancel","endno","endbattle","endcancel","nostart","tpar","sit","leave","aion","aioff","copylink","move","join","split","aim","spell"]);
function deny(k,d){
 if(["tab","select","cancel","endno","endbattle","endcancel","nostart","tpar","copylink","sit"].includes(k))return"";
 if(k==="leave"||k==="aion"||k==="aioff")return"";  // the server checks these
 if(!NET.you)return"You're watching. Pick an army to play.";
 if(isDM())return"";
 const me=mySide();
 if(DM_ACTS.has(k))return"Only the DM can do that.";
 if(k==="addsq"||k==="sampleside")return +d.a===me?"":"That's the other army.";
 if(k==="delsq"){const q=byId(+d.id);return q&&q.a===me?"":"That's the other army's squad."}
 if(k==="autoplace")return S.phase==="setup"?"":"Not now.";
 if(k==="start"||k==="startanyway"||k==="rematch")return aiSide(1-me)?"":"The DM starts the battle.";
 if(k==="finish")return d.kind==="willful"&&+d.l===me?"":"Only the DM can end the battle that way.";
 if(k==="parry"||k==="noparry"){const q=byId(S.pending?.def);return q&&q.a===me?"":"That's the other army's decision."}
 if(k==="orgpick"){const q=byId(S.pending?.att);return q&&q.a===me?"":"Not your attack."}
 if(S.phase==="battle"&&activeArmy()!==me)return"It's not your turn.";
 if(S.phase!=="battle"&&S.phase!=="setup")return"The battle is over.";
 return"";
}
let toastT=0;function toast(m){const t=$("toast");if(!t)return;t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,3500)}
const sharedJSON=()=>JSON.stringify(S,(k,v)=>k==="ui"?undefined:v);
function migrate(d){const st=d;st.rules={...clone(DEF_RULES),...st.rules};if(!st.elev)st.elev={};if(st.gap===undefined)st.gap=0;return st}
function applyRemote(r){
 if(!r)return;
 NET.ver=r.ver;NET.you=r.you||"";NET.mySeat=r.mySeat??-1;if(r.seats)NET.seats=r.seats;if(r.name)NET.name=r.name;
 if(r.state){const ui=S?.ui;S=migrate(r.state);S.ui={...freshUi(),...(ui||{})};if(S.ui.sel&&!byId(S.ui.sel))S.ui.sel=null;if(S.ui.mode&&!canAct(activeArmy()))S.ui.mode=null;undo=[]}
 NET.lastSaved=S?sharedJSON():"";
}
async function saveNow(){
 if(!S||!NET.you||!NET.loaded)return;
 if(NET.busy){NET.again=true;return}
 const json=sharedJSON();if(json===NET.lastSaved)return;
 NET.busy=true;
 try{const r=await api("gng/"+CODE,{method:"PUT",raw:`{"ver":${NET.ver},"state":${json}}`});NET.ver=r.ver;NET.lastSaved=json;NET.err=""}
 catch(e){
  if(e.status===409&&e.data){applyRemote(e.data);toast("The battle changed on another device, so it's showing the latest version.")}
  else if(e.status===403){NET.err="You can't change this battle (you're not seated).";await poll(true)}
  else NET.err="Couldn't save: "+e.message+". Retrying…";
  render();
 }
 NET.busy=false;
 if(NET.again){NET.again=false;saveNow()}
 renderStatus();
}
let pollBusy=false;
async function poll(force){
 if(pollBusy||(NET.busy&&!force))return;
 if(S&&NET.you&&sharedJSON()!==NET.lastSaved){saveNow();return}
 pollBusy=true;
 try{const r=await api(`gng/${CODE}?since=${NET.ver}`);
  if(r.same){const changed=r.you!==NET.you||JSON.stringify(r.seats)!==JSON.stringify(NET.seats);NET.you=r.you||"";NET.mySeat=r.mySeat??-1;NET.seats=r.seats||NET.seats;if(changed)render()}
  else{applyRemote(r);render()}
  NET.err="";
 }catch(e){NET.err=e.status===404?"This battle was deleted.":"Can't reach the server. Retrying…"}
 pollBusy=false;renderStatus();
}
function renderStatus(){const el=$("netStatus");if(!el)return;const t=NET.err||(NET.busy?"Saving…":"");el.textContent=t;el.hidden=!t}
// Seats
async function sit(side){
 const name=($("sitName")?.value||"").trim();
 try{const r=await api(`gng/${CODE}/seat`,{method:"POST",body:{side,name}});localStorage.setItem(SEATK,r.token);toast(`You're playing ${side?"Ghosts":"Guild"}.`);NET.ver=-1;await poll(true)}
 catch(e){toast(e.message)}
}
async function leaveSeat(side){
 try{await api(`gng/${CODE}/seat?side=${side}`,{method:"DELETE"});if(mySide()===side)localStorage.removeItem(SEATK);NET.ver=-1;await poll(true)}catch(e){toast(e.message)}
}
async function setAI(side,on){
 try{const r=await api(`gng/${CODE}/ai`,{method:"POST",body:{side,on}});NET.seats=r.seats;
  if(on&&S){S.rules.autoMorale=true;if(S.phase==="setup"&&!S.squads.some(q=>q.a===side)){push();aiArmy(side)}}
  render();toast(on?`The computer will play ${side?"Ghosts":"Guild"}.`:`${side?"Ghosts":"Guild"} are open for a player.`)}
 catch(e){toast(e.message)}
}
async function startDemo(){
 if(humanAt(0)||humanAt(1)){toast("Players are seated. Free both seats to watch the computer play itself.");return}
 try{for(const side of[0,1])if(!aiSide(side)){const r=await api(`gng/${CODE}/ai`,{method:"POST",body:{side,on:true}});NET.seats=r.seats}}catch(e){toast(e.message);return}
 push();S.rules.autoMorale=true;S.squads=S.squads.filter(()=>false);S.nextId=1;aiArmy(0);aiArmy(1);startBattle();
 for(const A of S.armies)A.posPool+=6;log("Demo: each army starts with 6 positive counters so the morale abilities show up early.");
 AP.used=[new Set(),new Set()];AP.deus={};
 say("Computer vs computer",`Both armies are played by the battle AI. Each squad may use one morale ability before moving and one before attacking, and the DM's morale awards are automatic.`);
 render();
}
// The computer builds an army: the same size as the other army if it has one, otherwise the middle of the tier.
const MIX=[{M:2,A:1,G:0},{M:0,A:5,G:1},{M:5,A:0,G:1},{M:1,A:1,G:1},{M:1,A:0,G:0},{M:0,A:2,G:1},{M:1,A:1,G:0},{M:2,A:0,G:1}];
function aiArmy(a){
 const T=TIERS[S.tier],other=S.squads.filter(q=>q.a!==a).reduce((t,q)=>t+total(q),0);
 const target=other>=T.min&&other<=T.max?other:Math.round((T.min+T.max)/2/CH())*CH();
 let chipsLeft=Math.round(target/CH());const n=Math.max(T.sq[0],Math.min(T.sq[1],Math.round(chipsLeft/3)));
 S.squads=S.squads.filter(q=>q.a!==a);
 for(let i=0;i<n;i++){const c=Math.round(chipsLeft/(n-i));chipsLeft-=c;const m=MIX[(i+a*3)%MIX.length],sum=m.M+m.A+m.G;
  const r={M:Math.round(c*m.M/sum),A:Math.round(c*m.A/sum),G:0};r.G=c-r.M-r.A;if(r.G<0){r.A+=r.G;r.G=0}
  addSquad(a,{M:r.M*CH(),A:r.A*CH(),G:r.G*CH()})}
 const keep=S.squads.filter(q=>q.a!==a).map(q=>[q,q.x,q.y]);autoplace();keep.forEach(([q,x,y])=>{q.x=x;q.y=y});
 log(`${S.armies[a].name} build a ${target}-soldier army of ${n} squads.`,a);
}
function autoplaceSide(a){const keep=S.squads.filter(q=>q.a!==a).map(q=>[q,q.x,q.y]);for(const q of S.squads)if(q.a===a){q.x=null;q.y=null}autoplace();keep.forEach(([q,x,y])=>{q.x=x;q.y=y})}
// The computer's turn, run on the driving device
function aiTick(){
 if(!S||!NET.loaded||NET.busy||(NET.you&&sharedJSON()!==NET.lastSaved))return;
 if(S.phase==="setup"){for(const a of[0,1])if(amDriver(a)&&!S.squads.some(q=>q.a===a)){push();aiArmy(a);render();return}return}
 if(S.phase!=="battle")return;
 if(S.pending?.k==="parry"){const d=byId(S.pending.def);if(d&&amDriver(d.a)){apStep();render()}return}
 const a=activeArmy();if(a>=0&&amDriver(a)){apStep();render()}
}
let aiTimer=0;function aiLoop(){clearTimeout(aiTimer);aiTick();aiTimer=setTimeout(aiLoop,AP.speed)}
// Lobby: seats and sharing
function seatsBox(){
 const seatLine=a=>{const st=NET.seats[a],me=mySide()===a,nmA=a?"Ghosts":"Guild";
  let right="";
  if(!st){right=(!NET.you?`<button class="pri" data-act="sit" data-side="${a}">Play ${nmA}</button>`:"")+((isDM()||mySide()===1-a)&&S?.phase!=="battle"?`<button data-act="aion" data-side="${a}">Computer plays ${nmA}</button>`:"")}
  else if(st.ai)right=(isDM()||mySide()===1-a)?`<button data-act="aioff" data-side="${a}">Open for a player</button>`:"";
  else right=me?`<button data-act="leave" data-side="${a}">Leave</button>`:isDM()?`<button data-act="leave" data-side="${a}">Free seat</button>`:"";
  return`<div class="sqrow"><span class="dot" style="background:${a?"var(--gh)":"var(--gu)"}"></span><div><b>${nmA}</b><div class="muted">${st?esc(st.ai?"🖥 Computer":st.name)+(me?" (you)":""):"Open"}</div></div><div class="row">${right}</div></div>`};
 return`<div class="box"><div class="row" style="justify-content:space-between"><h3>Players</h3><span class="chip">Code ${esc(CODE)}</span></div>
 ${seatLine(0)}${seatLine(1)}
 ${!NET.you&&(!NET.seats[0]||!NET.seats[1])?`<label class="muted">Your name<input type="text" id="sitName" maxlength="24" placeholder="Your name" aria-label="Your name" style="width:100%"></label>`:""}
 ${!NET.you?`<p class="muted">You're watching. Pick an open army to play it from this device.</p>`:isDM()?`<p class="muted">You're the DM: you can act for either army, change the map and rules, and award morale.</p>`:`<p class="muted">You control ${mySide()?"Ghosts":"Guild"}.${aiSide(1-mySide())?" The computer plays the other army, and you can start the battle.":" The DM starts the battle."}</p>`}
 <div class="row"><button data-act="copylink">Copy battle link</button>${isDM()&&S?.phase==="setup"?`<button data-act="demo">Watch computer vs computer</button>`:""}</div></div>`;
}
async function boot(){
 if(!CODE){$("side").innerHTML=`<div class="pane"><h2>No battle code</h2><p class="muted">Open a battle from your home page, or join one from the sign-in page.</p><a href="/">Back to DM Table</a></div>`;return}
 try{const r=await api("gng/"+CODE);
  if(r.you===""&&seatTok()){localStorage.removeItem(SEATK)}
  NET.loaded=true;
  if(!r.state&&r.you){S=fresh();S.ui.tab="squad";applyRemote({...r,state:null});NET.lastSaved="";await saveNow()}
  else if(r.state)applyRemote(r);
  else{applyRemote(r);$("side").innerHTML=`<div class="pane"><h2>${esc(NET.name)}</h2><p class="muted">The DM hasn't opened this battle yet. This page will update when they do.</p>${seatsBoxBare()}</div>`}
  document.title=`${NET.name} · Guild vs Ghosts`;
  if(S)render();
  await loadFormats();
 }catch(e){$("side").innerHTML=`<div class="pane"><h2>Can't open this battle</h2><p class="muted">${esc(e.message)}</p><a href="/">Back to DM Table</a></div>`;return}
 setInterval(()=>{if(!document.hidden)poll()},2000);
 aiLoop();
}
function seatsBoxBare(){return""}
window.GNG={AP,apStep,get S(){return S},NET,act,cellClick,reachable,acOf,hd,nb,paint,saveFormat,exportFormats,poll,saveNow,aiTick};
boot();
}
