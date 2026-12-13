'use strict';
const $=id=>document.getElementById(id);
const cv=$('field'), c=cv.getContext('2d'), W=cv.width,H=cv.height;
c.imageSmoothingEnabled=false;
const defs=[
 ['karakasa','唐傘お化け',8,1,69,39],
 ['tanuki','化け狸',13,1,60,40],
 ['hitodama','火の玉',6,1,93,34],
 ['green-bear','緑の熊',25,2,49,44],
 ['nurikabe','ぬりかべ',35,2,39,53],
 ['ittan','一反木綿',10,1,65,51],
 ['wolf','狼',12,1,114,48],
 ['bat','コウモリ',7,1,87,45],
 ['mummy','ミイラ男',18,1,53,50],
 ['skull','ドクロのおばけ',12,1,68,44],
 ['frog','カエルのおばけ',11,1,67,48],
 ['fox','妖狐',23,2,107,51],
 ['spider','蜘蛛',16,1,83,44],
 ['amikiri','網剪',28,2,72,50],
 ['kappa','カッパ',15,1,70,48],
 ['roots','動く植物',16,1,61,49],
 ['shojo','猩々',33,2,58,54],
 ['lantern','提灯お化け',11,1,71,46],
 ['sune','すねこすり',8,1,104,44],
 ['yuki-onna','雪女',21,2,66,51],
 ['hitotsume', '一つ目小僧', 14, 1, 66, 47],
 ['zori', '化け草履', 8, 1, 95, 44],
 ['kedama', '毛玉お化け', 11, 1, 79, 47],
 ['cloud', '雲のお化け', 10, 1, 64, 54],
 ['tengu', '天狗', 29, 2, 102, 53],
 ['octopus', 'タコ入道', 34, 2, 50, 56],
 ['mimic', 'ミミック', 23, 2, 61, 51],
 ['nurarihyon', 'ぬらりひょん', 21, 2, 46, 50],
 ['aka-oni', '赤鬼', 31, 2, 104, 52],
 ['ao-oni', '青鬼', 39, 2, 40, 56]
];
const gear={
 bow:{name:'弓',icon:'🏹',cost:27,dmg:10,cd:.85,desc:'灯籠の隣で速射'},
 rock:{name:'ゴロゴロ岩',icon:'🪨',cost:60,dmg:12,cd:2.25,desc:'周囲をまとめて攻撃'},
 lamp:{name:'お札の灯籠',icon:'🏮',cost:46,desc:'常時補助'},
 star:{name:'手裏剣',icon:'✦',cost:54,dmg:6,cd:.38,desc:'すばやい連射'},
 match:{name:'火縄銃',icon:'<img class="gear-icon" src="art/matchlock.svg" alt="">',cost:100,dmg:28,cd:1.8,desc:'単体に大ダメージ'}
};
const art=src=>{const img=new Image();img.src=src;return img};
const spritePath=i=>'art/'+defs[i][0]+(i<4?'.png':'.svg');
const background=art('art/castle.webp'), sprites=defs.map((_,i)=>art(spritePath(i)));
const kinds=['moat','lightning','gear'], labels={moat:'堀',lightning:'神の雷',gear:'防衛設備'};
const key='yokai-pocchan-castle:save:v1';
const cnt=()=>({moat:0,lightning:0,gear:0});
const attackTypes=Object.keys(gear).filter(k=>gear[k].dmg>0);
const freshGearStats=()=>Object.fromEntries(Object.keys(gear).map(k=>[k,{dmg:0,fin:0}]));
const freshBoosts=()=>Object.fromEntries(attackTypes.map(k=>[k,0]));
const processionNames={normal:'百鬼夜行',oni:'鬼鬼夜行',front:'正々堂々百鬼夜行',back:'不意打ち百鬼夜行',single:'一種百鬼夜行',grand:'千鬼夜行'};
const variants=['oni','front','back','single'];
const processionSize=type=>type==='grand'?1000:100;
const cycleTarget=10;
const grandSize=processionSize('grand');
const grandBestKinds=['moat','gear'];
function updateGrandBests(bests,result){
 if(!result||kinds.reduce((n,k)=>n+result[k],0)!==grandSize)return;
 for(const k of grandBestKinds)bests[k]=Math.max(bests[k],result[k]);
}
const fresh=()=>({cycle:0,procession:null,grandResult:null,boosts:freshBoosts(),power:0,stored:[],board:Array(64).fill(null),stats:{total:0,by:cnt(),species:defs.map(cnt),gear:freshGearStats(),parades:0,grandParades:0,grandBests:{moat:0,gear:0}}});
let state=fresh(), refunded=null;
const isLevel=n=>Number.isSafeInteger(n)&&n>=0;
function restoreGrandCounts(data,settled){
 const counts=cnt();
 for(const k of kinds)if(isLevel(data?.[k]))counts[k]=data[k];
 if(kinds.reduce((n,k)=>n+counts[k],0)>settled)return cnt();
 return counts;
}
try{
 const o=JSON.parse(localStorage.getItem(key));
 if(o?.board?.length===64&&Array.isArray(o.stats?.species)){
  // Stable species indices: retain the original four and start new records at zero.
  o.stats.species=defs.map((_,i)=>({...cnt(),...o.stats.species[i]}));
  // Retire the old master switch without changing per-device settings.
  delete o.defenseEnabled;
  delete o.charge;
  o.stats.grandParades=isLevel(o.stats.grandParades)?o.stats.grandParades:0;
  o.stats.gear=Object.fromEntries(Object.entries(freshGearStats()).map(([k,v])=>[k,{...v,...o.stats.gear?.[k]}]));
  for(const item of o.board)if(item?.type==='lamp')item.go=0;
  o.stored=Array.isArray(o.stored)?o.stored.filter(x=>x&&Object.hasOwn(gear,x.type)&&Number.isSafeInteger(x.lv)&&x.lv>0):[];
  if(!o.boosts){
   // A merge used to sum the bonuses, but did not keep the purchase history.
   // Credit the full displayed bonus at the old price curve so no player loses spent power.
   refunded=0;
   for(const item of [...o.board,...o.stored]){
    if(attackTypes.includes(item?.type)&&isLevel(item.up))refunded+=item.up*(20+6*(item.up-1));
   }
   o.power+=refunded;
  }
  o.boosts=Object.fromEntries(attackTypes.map(k=>[k,isLevel(o.boosts?.[k])?o.boosts[k]:0]));
  for(const item of [...o.board,...o.stored])if(item)delete item.up;
  o.cycle=isLevel(o.cycle)?Math.min(cycleTarget,o.cycle):0;
  const run=o.procession;
  if(!run||!Object.hasOwn(processionNames,run.type)||!Array.isArray(run.entries)||run.entries.length!==processionSize(run.type)||
    !run.entries.some(Boolean)||!run.entries.every(e=>e===null||(Array.isArray(e)&&isLevel(e[0])&&e[0]<4&&isLevel(e[1])&&e[1]<defs.length)))o.procession=null;
  if(o.procession?.type==='grand')run.counts=restoreGrandCounts(run.counts,run.entries.filter(e=>e===null).length);
  o.grandResult=o.grandResult?restoreGrandCounts(o.grandResult,grandSize):null;
  const previousBests=o.stats.grandBests;
  o.stats.grandBests=Object.fromEntries(grandBestKinds.map(k=>[k,isLevel(previousBests?.[k])&&previousBests[k]<=grandSize?previousBests[k]:0]));
  if(!previousBests)updateGrandBests(o.stats.grandBests,o.grandResult);
  state=o;
 }
}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}};
if(refunded!==null)save();
const boostLevel=type=>state.boosts[type]??0;
const boostPrice=type=>20+boostLevel(type)*12;
addEventListener('pagehide',save); document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
let foes=[],fx=[],queue=[],next=.2,now=0,last=0,toastUntil=0,dirty=true,saveAt=0,lastSummon=-10,lastLightning=-10,paradeLeft=0,finaleShown=false,paused=false,watchingMoat=false,selection=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const announce=(text,lasts=2.1)=>{$('toast').textContent=text;toastUntil=now+lasts};
const scale=(x,y)=>[x*W,y*H];
const outline=[[.115,.273],[.885,.273],[.920,.295],[.923,.705],[.899,.728],[.106,.728],[.078,.708],[.077,.297]].map(p=>scale(...p));
const inside=(x,y)=>outline.every(([a,b],i)=>{const [p,q]=outline[(i+1)%outline.length];return (p-a)*(y-b)-(q-b)*(x-a)>=0});
const range=(a,b)=>a+Math.random()*(b-a);
const total=o=>kinds.reduce((sum,k)=>sum+o[k],0);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const fmt=n=>n.toLocaleString('ja-JP');
function spawn(side=Math.floor(Math.random()*4),parade=false,chosen){
 const a=range(.04,.96), [x,y]=[scale(a,.022),scale(.976,a),scale(a,.977),scale(.024,a)][side];
 const b=range(.16,.84), [tx,ty]=[scale(b,.302),scale(.89,b*.36+.318),scale(b,.70),scale(.11,b*.36+.318)][side];
 const d=Math.hypot(tx-x,ty-y), dx=(tx-x)/d,dy=(ty-y)/d;
 // Find the first point touched by the feet on the painted shoreline.
 let lo=0,hi=d;
 for(let i=0;i<16;i++){const mid=(lo+hi)/2;if(inside(x+dx*mid,y+dy*mid))hi=mid;else lo=mid}
 const kind=chosen??Math.floor(Math.random()*defs.length), spec=defs[kind];
 const f={x,y,dx,dy,edge:hi,left:hi,kind,hp:spec[2],max:spec[2],speed:spec[4]*range(.91,1.09),age:range(0,2),parade,dead:false,seen:false};
 foes.push(f);return f;
}
function addBurst(n){
 const shift=Math.floor(Math.random()*4);
 for(let i=0;i<n;i++)queue.push({at:now+i*.105,side:(i+shift)%4,parade:false});
}
function shuffled(a,random){
 for(let j=a.length-1;j>0;j--){const k=Math.floor(random()*(j+1));[a[j],a[k]]=[a[k],a[j]]}
 return a;
}
function chooseProcession(random=Math.random){
 if(state.cycle>=cycleTarget)return 'grand';
 const roll=random();
 return roll<.20?variants[Math.floor(roll/.05)]:'normal';
}
function makeProcession(type,random=Math.random){
 const size=processionSize(type),shift=Math.floor(random()*4);
 const line=[];
 if(type==='oni'){
  const red=defs.findIndex(d=>d[0]==='aka-oni'),blue=defs.findIndex(d=>d[0]==='ao-oni');
  line.push(...shuffled(Array.from({length:size},(_,i)=>i<50?red:blue),random));
 }else if(type==='single'){
  line.push(...Array(size).fill(Math.floor(random()*defs.length)));
 }else{
  while(line.length<size)line.push(...shuffled(defs.map((_,i)=>i),random));
 }
 return {type,entries:Array.from({length:size},(_,i)=>[type==='front'?2:type==='back'?0:(i+shift)%4,line[i]])};
}
const themedProcession=()=>state.procession&&variants.includes(state.procession.type);
function processionTitle(run=state.procession){
 if(!run)return '';
 return run.type==='single'?defs[run.entries.find(Boolean)[1]][1]+'百鬼夜行':processionNames[run.type];
}
function queueProcession(){
 const run=state.procession;
 if(!run)return;
 let time=0;
 run.entries.forEach((e,i)=>{
  if(!e)return;
  const [side,kind]=e;
  const grand=run.type==='grand',finale=grand&&i>=900;
  queue.push({at:now+time,side,kind,parade:true,index:i,finale});
  time+=finale?.013:grand?.020:i%4===3?.036:.023;
  paradeLeft++;
 });
}
function startProcession(type){
 if(paused||paradeLeft)return false;
 if(type!=='grand')state.stats.parades++;
 state.procession=makeProcession(type);
 if(type==='grand'){
  state.procession.counts=cnt();
  state.grandResult=null;
  renderGrandResult();
 }
 finaleShown=false;
 queueProcession();
 announce(processionTitle()+'！ '+fmt(paradeLeft)+'匹が来る！',3);
 save();drawInfo();
 return true;
}
// Visual choreography only. Keys match the sprite names, not save indices.
const falls={
 karakasa:   ['twirl', 'spray',  1.12,.72,'#f9b6ef'], // spins like a wet umbrella
 tanuki:     ['tumble','bubble',  1.02,.81,'#ffd3a2'],
 hitodama:   ['dive',  'steam',   1.00,.47,'#ffdc8a'],
 'green-bear':['stomp','spray',   1.09,1.36,'#bef8ba'],
 nurikabe:   ['slab',  'wave',    1.26,1.78,'#e1fcff'],
 ittan:      ['glide', 'ripple',  1.25,.80,'#f7f6ff'],
 wolf:       ['dash',  'wake',    .94,1.11,'#dbf5ff'],
 bat:        ['flutter','spray',  .94,.53,'#ddcbfa'],
 mummy:      ['tumble','ribbon', 1.20,.76,'#fbe7c5'],
 skull:      ['bob',   'bubble',  1.27,.64,'#fdf2cb'],
 frog:       ['hop',   'spray',   1.08,1.00,'#bcf9b4'],
 fox:        ['dash',  'sparkle',1.09,.91,'#ffd385'],
 spider:     ['recoil','ribbon', 1.01,.58,'#dbd3ff'],
 amikiri:    ['snap',  'wake',   1.06,1.19,'#ffd0bc'],
 kappa:      ['dive',  'bubble', 1.18,.87,'#bdfdde'],
 roots:      ['recoil','leaf',   1.20,.83,'#b0ec80'],
 shojo:      ['stomp', 'wave',   1.27,1.57,'#ffe1bf'],
 lantern:    ['bob',   'ember',  1.19,.57,'#ffcd68'],
 sune:       ['recoil','spray',  1.15,.69,'#fff0c8'],
 'yuki-onna':['glide', 'ice',    1.28,.98,'#e5faff'],
 hitotsume:  ['recoil','sparkle',1.07,.79,'#fff0a8'],
 zori:       ['hop',   'ripple', 1.00,.66,'#ffe4ac'],
 kedama:     ['tumble','fluff',  1.18,.88,'#ead6ff'],
 cloud:      ['glide', 'rain',   1.24,.75,'#d1edff'],
 tengu:      ['flutter','leaf',  1.21,1.04,'#c9f2ab'],
 octopus:    ['snap',  'ink',    1.25,1.25,'#c3a7fc'],
 mimic:      ['stomp', 'sparkle',1.12,1.22,'#ffe395'],
 nurarihyon: ['bob',   'ripple', 1.29,.74,'#e6f5cb'],
 'aka-oni':  ['hop',   'wave',   1.12,1.48,'#ffc4b4'],
 'ao-oni':   ['slab',  'spray',  1.29,1.66,'#b9f0ff']
};
const defaultFall=['dive','spray',1,1,'#ccf8ff'];
const impact={twirl:.42,tumble:.35,dive:.25,stomp:.30,slab:.50,glide:.48,dash:.22,flutter:.46,bob:.26,hop:.48,recoil:.51,snap:.32};
function makeFall(f){
 const [motion,accent,dur,size,color]=falls[defs[f.kind][0]]??defaultFall;
 return {type:'moat-fall',kind:f.kind,x:f.x,y:f.y,dx:f.dx||0,dy:f.dy||0,age:0,dur,motion,accent,size,color};
}
function fallEffect(f){
 fx.push(makeFall(f));
 if(fx.length>260)fx.shift();
}
const clamp01=x=>Math.min(1,Math.max(0,x));
function paintFall(f,cx=c){
 const t=f.age/f.dur, at=reduced?.05:impact[f.motion], w=clamp01((t-at)/(1-at));
 const px=f.x+f.dx*7,py=f.y+f.dy*7, img=sprites[f.kind], sz=defs[f.kind][5];
 if(!reduced&&img.complete&&img.naturalWidth&&t<.75){
  const pre=clamp01(t/at), arc=Math.sin(pre*Math.PI);
  let rise=0,turn=0,drift=pre*8,squash=1;
  switch(f.motion){
   case 'twirl':rise=arc*12;turn=pre*Math.PI*2;break;
   case 'tumble':rise=arc*11;turn=pre*2.8;break;
   case 'dive':rise=arc*3;turn=pre*.65;drift=pre*14;break;
   case 'stomp':rise=arc*5;squash=1-arc*.2;break;
   case 'slab':turn=pre*1.34;drift=pre*10;break;
   case 'glide':rise=15*(1-pre)+arc*5;turn=Math.sin(pre*6)*.36;drift=pre*15;break;
   case 'dash':rise=arc*6;drift=pre*23;turn=pre*.28;break;
   case 'flutter':rise=arc*18;turn=Math.sin(pre*12)*.46;break;
   case 'bob':rise=arc*8+Math.sin(w*Math.PI*4)*7*(1-w);turn=arc*.19;break;
   case 'hop':rise=arc*23;drift=pre*12;break;
   case 'recoil':rise=arc*5;drift=pre*8-Math.sin(pre*Math.PI)*9;turn=-arc*.42;squash=1+arc*.14;break;
   case 'snap':rise=arc*8;turn=Math.sin(pre*11)*.55;drift=pre*11;break;
  }
  const post=Math.pow(w,.7), dir=f.dx<-.1?-1:1;
  cx.save();cx.globalAlpha=1-clamp01(w*2.4);cx.beginPath();
  cx.rect(px-sz*2,py-sz*3,sz*4,sz*3+6+(1-pre)*15);cx.clip();
  cx.translate(f.x+f.dx*drift,f.y+f.dy*drift-rise+post*sz*.88);
  cx.rotate(turn*dir);cx.scale(dir,squash);cx.drawImage(img,-sz*.5,-sz,sz,sz);cx.restore();
 }
 if(t<at)return;
 cx.save();cx.globalAlpha=(1-w)*.94;cx.lineWidth=f.size>1.4?4.5:3;
 const ring=(x,y,rx,ry,color)=>{cx.strokeStyle=color;cx.beginPath();cx.ellipse(x,y,rx,ry,0,0,Math.PI*2);cx.stroke()};
 const width=(9+w*30)*f.size, height=(4+w*12)*f.size;
 ring(px,py,width,height,'#b9f9ff');
 if(reduced){cx.restore();return}
 if(['wave','ripple','bubble','wake'].includes(f.accent)){
  ring(px-f.dx*w*11,py-f.dy*w*10,width*.65,height*.7,f.color);
 }
 const count=f.size>1.4?8:5;
 cx.fillStyle=f.color;cx.strokeStyle=f.color;cx.lineWidth=2.5;
 for(let i=0;i<count;i++){
  const a=i*2.399 + f.kind*.43, vx=Math.cos(a),vy=Math.sin(a);
  let x=px+vx*w*38*f.size, y=py+vy*w*14*f.size-Math.sin(w*Math.PI)*(i%3+2)*7*f.size;
  const dot=(r)=>{cx.beginPath();cx.arc(x,y,r,0,Math.PI*2);cx.fill()};
  const cross=(r)=>{cx.fillRect(x-r,y-1,r*2,2);cx.fillRect(x-1,y-r,2,r*2)};
  switch(f.accent){
   case 'bubble':y=py-w*(19+i*4);cx.beginPath();cx.arc(x,y,3+i%3,0,Math.PI*2);cx.stroke();break;
   case 'steam':y=py-w*(28+(i%3)*9);x=px+vx*(8+w*14);dot(3+w*7);break;
   case 'ice':cross(4+i%2);cx.fillRect(x+4,y+4,2,2);break;
   case 'sparkle':case 'ember':cross(3+i%3);break;
   case 'leaf':cx.save();cx.translate(x,y);cx.rotate(a+w*4);cx.fillRect(-4,-2,8,4);cx.restore();break;
   case 'rain':cx.fillRect(x,py-15+(w*29)+i%3*4,2.5,8);break;
   case 'ink':y=py+vy*w*12;dot(5+w*8);break;
   case 'fluff':dot(3+i%3);break;
   case 'ribbon':cx.beginPath();cx.moveTo(x-5,y-2);cx.lineTo(x,y+2);cx.lineTo(x+6,y-1);cx.stroke();break;
   case 'wake':x=px+f.dx*w*i*9+vx*10;y=py+f.dy*w*i*7+vy*5;ring(x,y,3+w*5,2+w*2,f.color);break;
   case 'ripple':if(i<2)dot(2.5);break;
   default:cx.fillRect(Math.round(x),Math.round(y),f.size>1.4?5:3.5,i%2?5:8);break;
  }
 }
 cx.restore();
}

function effect(x,y,type){fx.push({x,y,type,age:0,dur:type==='thunder'?.42:(gear[type]?.dmg ? .26 : .66)});if(fx.length>260)fx.shift()}
function finish(f,by,weapon){
 if(f.dead)return;
 f.dead=true;

 const bonus=by==='gear'?3:by==='lightning'?2:1;
 state.power+=defs[f.kind][3]*bonus;
 state.stats.total++;state.stats.by[by]++;state.stats.species[f.kind][by]++;
 if(weapon)state.stats.gear[weapon].fin++;
 if(by==='moat')fallEffect(f);
 else effect(f.x,f.y,by==='gear'?'hit':'spark');
 if(f.parade&&state.procession?.entries[f.processionIndex]){
  const run=state.procession;
  run.entries[f.processionIndex]=null;
  if(run.type==='grand')run.counts[by]++;
  if(--paradeLeft===0){
   state.cycle=run.type==='grand'?0:Math.min(cycleTarget,state.cycle+1);
   state.procession=null;
   if(run.type==='grand'){
    state.stats.grandParades++;
    updateGrandBests(state.stats.grandBests,run.counts);
    state.grandResult=run.counts;
    renderGrandResult();
   }
   announce(processionNames[run.type]+'が終わったよ！',3);
   save();
  }
 }
 dirty=true;
}
function hurt(f,h,type){
 if(f.dead)return;
 const dealt=Math.min(f.hp,h);
 f.hp-=dealt;f.seen=true;state.stats.gear[type].dmg+=dealt;dirty=true;
 if(f.hp<=0)finish(f,'gear',type);
}
function near(i,j){return Math.abs((i%8)-(j%8))+Math.abs((i>>3)-(j>>3))===1}
const enabled=o=>!!o&&o.enabled!==false;
const active=o=>!watchingMoat&&enabled(o);
const lampSlots=(board,isOn=active)=>board.flatMap((o,i)=>isOn(o)&&o.type==='lamp'?[i]:[]);
const boostedBow=(o,i,lamps,isOn=active)=>isOn(o)&&o.type==='bow'&&lamps.some(j=>near(i,j));
function countBoostedBows(board){
 const lamps=lampSlots(board,enabled);
 return board.reduce((n,o,i)=>n+Number(boostedBow(o,i,lamps,enabled)),0);
}
function fire(obj,candidates){
 const target=candidates[0];
 if(!target||!gear[obj.type]?.dmg)return false;
 const amount=Math.round(gear[obj.type].dmg*(1+(obj.lv-1)*.66+boostLevel(obj.type)*.26));
 effect(target.x,target.y,obj.type);
 if(obj.type==='rock'){for(const f of candidates)if(dist(target,f)<=92)hurt(f,amount,'rock')}
 else hurt(target,amount,obj.type);
 return true;
}
function tick(dt) {
 now+=dt;
 const grand=state.procession?.type==='grand';
 if(now>=next){
  if(!themedProcession()){
   const count=Math.random()<.5?1:2;
   for(let i=0;i<count&&(!grand||foes.length<(finaleShown?124:112));i++)spawn();
  }
  next=now+1;
 }
 const waiting=[];
 let grandSpawned=0;
 for(const q of queue){
  if(q.at>now||(!q.parade&&(themedProcession()||(grand&&foes.length>=(finaleShown?124:112))))||(grand&&q.parade&&(foes.length>=(q.finale?124:112)||grandSpawned>=(q.finale?7:5)))){waiting.push(q);continue}
  const f=spawn(q.side,q.parade,q.kind);
  if(q.parade)f.processionIndex=q.index;
  if(grand&&q.parade){
   grandSpawned++;
   if(q.finale&&!finaleShown){finaleShown=true;announce('千鬼夜行・大詰め！ 最後の100匹が押し寄せる！',3)}
  }
 }
 queue=waiting;
 const lamps=lampSlots(state.board);
 const bestLamp=lamps.reduce((lv,i)=>Math.max(lv,state.board[i].lv),0);
 // Permanent light while enabled; no stacking or attack cycle.
 const pace=bestLamp?1-Math.min(.32,.16+(bestLamp-1)*.035):1;
 for(const f of foes){if(f.dead)continue;f.age+=dt;const step=Math.min(f.left,f.speed*dt*pace);f.x+=f.dx*step;f.y+=f.dy*step;f.left-=step;if(f.left<=.001)finish(f,'moat')}
 const candidates=foes.filter(f=>!f.dead).sort((a,b)=>a.left-b.left);
 state.board.forEach((o,i)=>{
  if(!active(o)||o.type==='lamp')return;const cd=gear[o.type].cd*(boostedBow(o,i,lamps)?.65:1);
  o.go=Math.min(1,(o.go||0)+dt/cd);
  if(o.go>=1&&fire(o,candidates.filter(f=>!f.dead)))o.go=0;
 });
 foes=foes.filter(f=>!f.dead);
 for(const f of fx)f.age+=dt;fx=fx.filter(f=>f.age<f.dur);
 if(toastUntil&&now>=toastUntil){toastUntil=0;$('toast').textContent=paradeLeft?processionTitle()+'：あと '+fmt(paradeLeft)+' 匹':'草原をタップで神の雷'}
 if(now-saveAt>=3){saveAt=now;save()}
}
function pose(f){
 if(reduced)return [0,[2,5,7,9,17,19,23,24].includes(f.kind)?7:0];
 const wave=Math.sin(f.age*(f.kind===7?11:f.kind===4?3:f.kind===6?16:f.kind===8?5:8));
 const approach=Math.min(1,f.left/32);
 if(f.kind===9)return [0,9+Math.sin(f.age*4)*4];
 if(f.kind===10)return [0,Math.pow(Math.max(0,Math.sin(f.age*8)),2)*12*approach];
 if(f.kind===11)return [0,Math.abs(Math.sin(f.age*17))*4];
 if(f.kind===12)return [Math.sin(f.age*15)*3*approach,0];
 if(f.kind===13)return [Math.sin(f.age*7)*4*approach,3+Math.sin(f.age*6)*3];
 if(f.kind===14)return [Math.sin(f.age*9)*2,Math.abs(Math.sin(f.age*9))*3];
 if(f.kind===15)return [Math.sin(f.age*6)*4,Math.abs(Math.sin(f.age*6))*3];
 if(f.kind===16)return [Math.sin(f.age*4)*3,Math.abs(Math.sin(f.age*4))*3];
 if(f.kind===17)return [Math.sin(f.age*5)*5*approach,8+Math.sin(f.age*7)*5];
 if(f.kind===18)return [0,Math.abs(Math.sin(f.age*19))*5];
 if(f.kind===19)return [Math.sin(f.age*3)*2*approach,7+Math.sin(f.age*4)*2];
 if(f.kind===20)return [Math.sin(f.age*5)*2*approach,Math.abs(wave)*3];
 if(f.kind===21)return [Math.sin(f.age*14)*3*approach,Math.abs(Math.sin(f.age*11))*11*approach];
 if(f.kind===22)return [Math.sin(f.age*9)*5*approach,Math.abs(Math.sin(f.age*12))*7];
 if(f.kind===23)return [Math.sin(f.age*2.8)*4*approach,10+Math.sin(f.age*3)*4];
 if(f.kind===24)return [Math.sin(f.age*6)*5*approach,6+Math.abs(Math.sin(f.age*10))*9];
 if(f.kind===25)return [Math.sin(f.age*6)*5*approach,Math.abs(Math.sin(f.age*6))*3];
 if(f.kind===26)return [Math.sin(f.age*11)*3*approach,Math.pow(Math.abs(Math.sin(f.age*7)),3)*12*approach];
 if(f.kind===27)return [Math.sin(f.age*2.4)*1.2,Math.abs(Math.sin(f.age*3.5))*1.5];
 if(f.kind===28)return [Math.sin(f.age*13)*2*approach,Math.pow(Math.abs(Math.sin(f.age*13)),2)*7*approach];
 if(f.kind===29)return [Math.sin(f.age*4)*3,Math.abs(Math.sin(f.age*4))*2.4];
 if(f.kind===5)return [wave*6*approach,12+wave*5];
 if(f.kind===7)return [wave*11*approach,(13+wave*5)*approach];
 if(f.kind===4)return [wave*1.4,0];
 if(f.kind===8)return [wave*3,Math.abs(wave)*2];
 if(f.kind===6)return [0,Math.abs(wave)*5];
 if(f.kind===2)return [0,12+wave*5];
 return [0,Math.abs(wave)*(f.kind===0?10:3)];
}
function draw(){
 c.fillStyle='#6c9f37';c.fillRect(0,0,W,H);
 if(background.complete&&background.naturalWidth)c.drawImage(background,0,0,W,H);
 for(const f of [...foes].sort((a,b)=>a.y-b.y)){
  const img=sprites[f.kind], size=defs[f.kind][5],[sway,hop]=pose(f), foot=f.y-hop;
  c.fillStyle='#24362945';c.beginPath();c.ellipse(f.x,f.y+1,size*.33,4,0,0,Math.PI*2);c.fill();
  if(img.complete&&img.naturalWidth){c.save();c.translate(Math.round(f.x+sway),Math.round(foot));if(f.dx<-.1)c.scale(-1,1);c.drawImage(img,-size/2,-size,size,size);c.restore()}
  if(f.seen&&f.hp<f.max){c.fillStyle='#18221b';c.fillRect(f.x-15,foot-size-6,30,5);c.fillStyle='#ffe28a';c.fillRect(f.x-15,foot-size-6,30*f.hp/f.max,5)}
 }
 for(const f of fx){
  if(f.type==='moat-fall'){paintFall(f);continue}
  const t=f.age/f.dur, alpha=1-t; c.save();c.globalAlpha=alpha;
  if(f.type==='thunder'){
   c.fillStyle='#ffffb330';c.beginPath();c.arc(f.x,f.y,115,0,Math.PI*2);c.fill();
   c.strokeStyle='#fff4a0';c.lineWidth=9;c.beginPath();c.moveTo(f.x+35,f.y-152);c.lineTo(f.x-23,f.y-74);c.lineTo(f.x+13,f.y-80);c.lineTo(f.x,f.y);c.stroke();
  }else if(f.type==='bow'||f.type==='rock'){
   c.fillStyle=f.type==='bow'?'#fff4bd':'#dcc9ab';const x=W*.5+(f.x-W*.5)*t,y=H*.46+(f.y-H*.46)*t;c.beginPath();c.arc(x,y,f.type==='bow'?4:11,0,Math.PI*2);c.fill();
  }else if(f.type==='star'){
   const x=W*.5+(f.x-W*.5)*t,y=H*.46+(f.y-H*.46)*t;
   c.translate(x,y);c.rotate(reduced?0:t*12);c.fillStyle='#baf8ec';
   c.fillRect(-7,-2,14,4);c.fillRect(-2,-7,4,14);
  }else if(f.type==='match'){
   c.strokeStyle='#ffe1a1';c.lineWidth=4;
   c.beginPath();c.moveTo(W*.5+(f.x-W*.5)*t,H*.46+(f.y-H*.46)*t);c.lineTo(f.x,f.y);c.stroke();
   c.fillStyle='#ffdba8';c.beginPath();c.arc(f.x,f.y,7+12*t,0,Math.PI*2);c.fill();
  }else{
   c.strokeStyle='#ffeb97';c.lineWidth=4;
   c.beginPath();c.ellipse(f.x,f.y,7+t*22,4+t*11,0,0,Math.PI*2);c.stroke();
   if(!reduced)for(let i=0;i<5;i++){const a=i*1.25;c.fillStyle=c.strokeStyle;c.fillRect(Math.round(f.x+Math.cos(a)*t*31),Math.round(f.y+Math.sin(a)*t*21),4,4)}
  }
  c.restore();
 }
}
const shop=$('shop'), board=$('board');
let placementFeedback='', moving=false, storageFeedback='', storageSignature;
const storageKey=o=>[o.type,o.lv].join(':');
const storageGuide='空きマスで配置、光ったマスで直接合体。';
function renderStorage(){
 const list=$('stored-list'), selected=selection?.stored;
 write($('stored-count'),fmt(state.stored.length)+'個');
 const cancel=$('store-cancel');
 cancel.hidden=!selected;
 const counts=new Map();
 for(const item of state.stored){
  const k=storageKey(item);
  if(counts.has(k))counts.get(k).qty++;
  else counts.set(k,{item,qty:1});
 }
 const signature=JSON.stringify([...counts].map(([k,v])=>[k,v.qty]));
 if(signature!==storageSignature){
  storageSignature=signature;list.innerHTML='';
  if(!counts.size){const p=document.createElement('p');p.textContent='預けた設備はありません。';list.append(p)}
  for(const [key,{item,qty}] of counts){
   const g=gear[item.type], b=document.createElement('button');
   b.type='button';b.dataset.stored=key;
   b.innerHTML=g.icon+' '+g.name+' Lv '+item.lv+' <strong>×'+fmt(qty)+'</strong>';
   b.onclick=()=>{
    selection=selection?.stored===key?null:{stored:key};moving=false;placementFeedback='';
    storageFeedback='';renderBoard();
   };
   list.append(b);
  }
 }
 for(const b of list.children)if(b.dataset.stored){
  const active=b.dataset.stored===selected;
  b.classList.toggle('selected',active);b.setAttribute('aria-pressed',active);
 }
 write($('store-note'),storageFeedback);
}
const canMerge=(from,to)=>!!from&&!!to&&from.type===to.type&&from.lv===to.lv;
const merged=(from,to)=>({...to,lv:to.lv+1,enabled:to.enabled!==false&&from.enabled!==false});
const mergeCost=o=>o?gear[o.type].cost*2**(o.lv-1):null;
const write=(el,value)=>{if(el.textContent!==value)el.textContent=value};
function cancelPlacement(){
 if(!selection?.type&&!selection?.stored)return;
 selection=null;placementFeedback='';storageFeedback='';renderBoard();
}
$('place-done').onclick=cancelPlacement;
$('store-cancel').onclick=cancelPlacement;
$('store-slot').onclick=()=>{
 const i=selection?.i,o=state.board[i];if(!o)return;
 state.stored.push({...o,go:0});state.board[i]=null;selection=null;moving=false;
 storageFeedback=gear[o.type].name+' Lv '+o.lv+' を預けました。';
 $('gear-storage').open=true;dirty=true;save();renderBoard();
};
Object.entries(gear).forEach(([type,g])=>{const b=document.createElement('button');b.innerHTML=g.icon+' '+g.name+'<span>'+g.cost+' 妖力</span>'+(g.desc?'<small>'+g.desc+'</small>':'');b.onclick=()=>{selection=selection?.type===type?null:{type};moving=false;placementFeedback='';storageFeedback='';renderBoard()};b.dataset.shop=type;shop.append(b)});
const tiles=Array.from({length:64},(_,i)=>{
 const b=document.createElement('button');b.className='tile';b.dataset.cell=i;
 b.innerHTML='<i class="fill"></i><span></span><b></b>';
 b.onclick=()=>pick(i);board.append(b);return b
});
// Batch editing is opt-in: tracking a finger only selects, it never spends or moves items.
const batchModes={
 merge:{label:'合体',hint:'同じ種類・同じLvを、なぞった順で2つずつ合体。先に選んだマスに残ります。'},
 deposit:{label:'預ける',hint:'預けたい設備のマスをなぞって選びます。'},
 withdraw:{label:'引き出す',hint:'設備を選び、置きたい空きマスをなぞります。'},
 buy:{label:'買う',hint:'設備を選び、買って置きたい空きマスをなぞります。'},
 buymerge:{label:'買って合体',hint:'設備をなぞると、同じ種類・同じLvを1つずつ買って、その場でLvを1上げます。空きマスは不要です。'}
};
let batch=null,stroke=null,batchSourceSignature='',sortMode=null,sortResult='',sortUndo=null;
const sortUndoValid=()=>!!sortUndo&&state.board.every((item,i)=>{
 const prev=sortUndo.after[i];
 return item===prev.item&&item?.lv===prev.lv&&item?.enabled===prev.enabled;
});
const typeRank=new Map(Object.keys(gear).map((k,i)=>[k,i]));
function sortedBoard(items,mode){
 const byKind=(a,b)=>typeRank.get(a.type)-typeRank.get(b.type);
 const byLevel=(a,b)=>b.lv-a.lv;
 const sorted=items.filter(Boolean).sort((a,b)=>mode==='level'?byLevel(a,b)||byKind(a,b):byKind(a,b)||byLevel(a,b));
 return sorted.concat(Array(items.length-sorted.length).fill(null));
}
function renderSort(){
 const preview=sortMode?sortedBoard(state.board,sortMode):null;
 const open=$('sort-open');
 open.setAttribute('aria-expanded',String(!!preview));
 write(open,preview?'整理をやめる':'盤面を整理');
 $('sort-tools').hidden=!preview;
 if(sortUndo&&!sortUndoValid()){sortUndo=null;sortResult=''}
 $('sort-undo').hidden=!sortUndo;
 $('sort-done').hidden=!sortResult;
 $('sort-result').hidden=!sortResult;
 write($('sort-result'),sortResult);
 if(preview){
  for(const mode of ['kind','level'])$('sort-'+mode).setAttribute('aria-pressed',String(sortMode===mode));
  const moved=preview.filter((item,i)=>item&&item!==state.board[i]).length;
  $('sort-apply').disabled=!moved;
  write($('sort-note'),moved?'プレビュー：'+moved+'個が移動。左上から詰めます。':'この順に並んでいます。配置は変わりません。');
  const before=countBoostedBows(state.board),after=countBoostedBows(preview);
  const forecast=$('sort-forecast');
  forecast.dataset.change=after<before?'down':after>before?'up':'same';
  write($('sort-bows'),'灯籠で速くなる弓：'+before+'台 → '+after+'台');
  let detail=after<before?'加速する弓が'+(before-after)+'台減ります。':after>before?'加速する弓が'+(after-before)+'台増えます。':'加速する弓の台数は変わりません。';
  if(watchingMoat)detail+=' 鑑賞をやめた後の台数です。';
  write($('sort-bows-detail'),detail);
 }
 return preview;
}
$('sort-open').onclick=()=>{
 sortMode=sortMode?null:'kind';sortUndo=null;sortResult='';batch=null;stroke=null;selection=null;moving=false;
 renderBoard();
};
for(const mode of ['kind','level'])$('sort-'+mode).onclick=()=>{if(sortMode){sortMode=mode;renderBoard()}};
$('sort-apply').onclick=()=>{
 if(!sortMode)return;
 const nextBoard=sortedBoard(state.board,sortMode);
 if(!nextBoard.some((item,i)=>item!==state.board[i]))return;
 sortUndo={before:state.board.slice(),after:nextBoard.map(item=>({item,lv:item?.lv,enabled:item?.enabled}))};
 state.board=nextBoard;sortMode=null;sortResult='盤面を並べ替えました。';
 dirty=true;save();renderBoard();
};
$('sort-undo').onclick=()=>{
 if(!sortUndoValid()||sortMode||batch)return;
 state.board=sortUndo.before;
 sortUndo=null;sortResult='元の配置に戻しました。';
 selection=null;moving=false;
 dirty=true;save();renderBoard();$('sort-open').focus({preventScroll:true});
};
function sameTarget(){
 if(!batch||!['merge','deposit','buymerge'].includes(batch.mode))return null;
 const i=[...batch.cells].at(-1);
 return state.board[i]??null;
}
$('batch-same').onclick=()=>{
 const model=sameTarget();if(!model||stroke)return;
 for(let i=0;i<state.board.length;i++)if(canMerge(model,state.board[i]))markBatch(i);
 renderBoard();
};
function selectBatchMode(mode){
 batch={mode,source:'',cells:new Set(),message:''};stroke=null;
 renderBoard();
}
function closeBatch(){batch=null;stroke=null;renderBoard()}
function batchChoices(){
 if(batch.mode==='buy')return Object.entries(gear).map(([id,g])=>[id,g.name+'（'+fmt(g.cost)+' 妖力）']);
 if(batch.mode!=='withdraw')return [];
 const groups=new Map();
 for(const item of state.stored){
  const id=storageKey(item);
  if(groups.has(id))groups.get(id).qty++;
  else groups.set(id,{item,qty:1});
 }
 return [...groups].map(([id,{item,qty}])=>[id,gear[item.type].name+' Lv '+item.lv+' ×'+fmt(qty)]);
}
function batchEligible(i){
 if(!batch||!Number.isInteger(i)||i<0||i>=tiles.length)return false;
 const slot=state.board[i];
 if(batch.mode==='merge'||batch.mode==='deposit')return !!slot;
 if(batch.mode==='buymerge')return !!slot&&Number.isSafeInteger(mergeCost(slot));
 return !slot&&!!batch.source;
}
function batchPlan(){
 const cells=[...batch.cells].filter(batchEligible);
 const n=cells.length;
 if(batch.mode==='merge'){
  const pending=new Map(),pairs=[];
  for(const i of cells){
   const key=storageKey(state.board[i]);
   if(pending.has(key)){pairs.push([pending.get(key),i]);pending.delete(key)}
   else pending.set(key,i);
  }
  return {cells,pairs,n:pairs.length,rest:pending.size,valid:pairs.length>0};
 }
 if(batch.mode==='withdraw'){
  const stock=state.stored.filter(o=>storageKey(o)===batch.source).length;
  return {cells,n,stock,valid:n>0&&n<=stock};
 }
 const cost=batch.mode==='buymerge'?cells.reduce((sum,i)=>sum+mergeCost(state.board[i]),0):batch.mode==='buy'&&batch.source?gear[batch.source].cost*n:0;
 return {cells,n,cost,valid:n>0&&Number.isSafeInteger(cost)&&state.power>=cost};
}
function markBatch(i,toggle=false){
 if(!batchEligible(i))return false;
 batch.message='';
 if(batch.cells.has(i)){
  if(!toggle)return false;
  batch.cells.delete(i);
 }else batch.cells.add(i);
 return true;
}
function renderBatch(){
 const dock=$('batch-actions');
 $('batch-tools').hidden=dock.hidden=!batch;
 dock.classList.toggle('batch-docked',!!batch&&(batch.cells.size>0||!!batch.message));
 dock.classList.toggle('batch-tracing',!!stroke);
 $('batch-open').setAttribute('aria-expanded',String(!!batch));
 write($('batch-open'),batch?'まとめ操作を終了':'なぞってまとめる');
 board.classList.toggle('batch',!!batch);
 $('shop').hidden=$('place-done').hidden=$('place-note').hidden=$('rack-foot').hidden=!!batch||!!sortMode;
 if(!batch)return;
 for(const mode of Object.keys(batchModes))$('batch-'+mode).setAttribute('aria-pressed',String(mode===batch.mode));
 const useSource=batch.mode==='buy'||batch.mode==='withdraw';
 $('batch-source-row').hidden=!useSource;
 const select=$('batch-source');
 if(useSource){
  const choices=batchChoices();
  const signature=JSON.stringify([batch.mode,choices]);
  if(signature!==batchSourceSignature){
   batchSourceSignature=signature;
   select.innerHTML='';
   for(const [id,label] of [['',choices.length?'設備を選ぶ':'保管中の設備なし'],...choices]){
    const option=document.createElement('option');option.value=id;option.textContent=label;select.append(option);
   }
  }
  if(batch.source&&!choices.some(([id])=>id===batch.source))batch.source='';
  if(select.value!==batch.source)select.value=batch.source;
  select.disabled=!choices.length;
  write($('batch-source-label'),batch.mode==='buy'?'買う設備':'引き出す設備');
 }
 write($('batch-hint'),batchModes[batch.mode].hint+' 選んだら画面下のボタンで確定。タップで1マスずつ選び直せます。');
 const plan=batchPlan(), label=batchModes[batch.mode].label;
 const status=batch.message||(batch.mode==='merge'?(plan.cells.length+'マス選択・'+plan.n+'組を合体'+(plan.rest?'（相手のない'+plan.rest+'個はそのまま）':'')):
   plan.n+'マス選択'+(plan.cost?Number.isSafeInteger(plan.cost)?'・合計 '+fmt(plan.cost)+' 妖力'+(plan.cost>state.power?'（あと '+fmt(plan.cost-state.power)+' 妖力必要）':''):'・合計が上限を超えています':'')+
   (batch.mode==='withdraw'&&plan.n>plan.stock?'（在庫は '+fmt(plan.stock)+' 個）':''));
 write($('batch-status'),status);
 const apply=$('batch-apply');apply.disabled=!plan.valid||!!stroke;
 write(apply,batch.mode==='merge'?(plan.n?plan.n+'組を合体':'まとめて合体'):plan.n?plan.n+'個を'+label:'まとめて'+label);
 $('batch-clear').disabled=!batch.cells.size||!!stroke;
 const same=$('batch-same'), model=sameTarget();
 same.hidden=!model;
 same.disabled=!!stroke||!model||!state.board.some((item,i)=>canMerge(model,item)&&!batch.cells.has(i));
 if(model)same.setAttribute('aria-label','同じ設備を選ぶ：'+gear[model.type].name+' Lv '+model.lv);
 return plan;
}
function applyBatch(){
 if(!batch||stroke)return;
 const p=batchPlan();
 if(!p.valid)return;
 if(batch.mode==='merge'){
  for(const [into,from] of p.pairs){
   state.board[into]=merged(state.board[from],state.board[into]);state.board[from]=null;
  }
  batch.message=p.n+'組を合体しました。';
 }else if(batch.mode==='deposit'){
  for(const i of p.cells){state.stored.push({...state.board[i],go:0});state.board[i]=null}
  batch.message=p.n+'個を預けました。';
 }else if(batch.mode==='withdraw'){
  for(const i of p.cells){
   const k=state.stored.findIndex(x=>storageKey(x)===batch.source);
   state.board[i]=state.stored.splice(k,1)[0];
  }
  batch.message=p.n+'個を引き出しました。';
 }else if(batch.mode==='buymerge'){
  state.power-=p.cost;
  for(const i of p.cells)state.board[i].lv++;
  batch.message=p.n+'個を買って合体しました。';
 }else{
  state.power-=p.cost;
  for(const i of p.cells)state.board[i]={type:batch.source,lv:1,go:0};
  batch.message=p.n+'個を買って配置しました。';
 }
 batch.cells.clear();dirty=true;save();drawInfo();renderBoard();
}
$('batch-open').onclick=()=>{
 if(batch){closeBatch();return}
 selection=null;moving=false;placementFeedback='';storageFeedback='';sortMode=null;sortUndo=null;sortResult='';
 selectBatchMode('merge');
};
for(const mode of Object.keys(batchModes))$('batch-'+mode).onclick=()=>{if(batch?.mode!==mode)selectBatchMode(mode)};
$('batch-source').onchange=e=>{
 if(!batch)return;
 batch.source=batchChoices().some(([id])=>id===e.target.value)?e.target.value:'';
 batch.cells.clear();batch.message='';renderBoard();
};
$('batch-clear').onclick=()=>{if(!batch||stroke)return;batch.cells.clear();batch.message='';renderBoard()};
$('batch-apply').onclick=applyBatch;
function cellAt(x,y){
 const cell=document.elementFromPoint(x,y)?.closest('.tile');
 return cell&&board.contains(cell)?Number(cell.dataset.cell):-1;
}
function traceSegment(a,b,at){
 const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/6));
 let changed=false;
 for(let i=0;i<=n;i++)changed=markBatch(at(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))||changed;
 return changed;
}
board.addEventListener('pointerdown',e=>{
 if(!batch||stroke||e.button!==0)return;
 const p={x:e.clientX,y:e.clientY};
 if(cellAt(p.x,p.y)<0)return;
 stroke={id:e.pointerId,start:p,last:p,dragging:false,original:new Set(batch.cells),message:batch.message};
 board.setPointerCapture(e.pointerId);
 renderBatch();
});
function tracePointer(e){
 if(!batch||stroke?.id!==e.pointerId)return;
 const p={x:e.clientX,y:e.clientY};
 if(!stroke.dragging&&Math.hypot(p.x-stroke.start.x,p.y-stroke.start.y)>=6)stroke.dragging=true;
 if(stroke.dragging){
  if(traceSegment(stroke.last,p,cellAt))renderBoard();
  stroke.last=p;
 }
}
board.addEventListener('pointermove',tracePointer);
board.addEventListener('pointerup',e=>{
 if(!batch||stroke?.id!==e.pointerId)return;
 tracePointer(e);
 if(!stroke.dragging)markBatch(cellAt(e.clientX,e.clientY),true);
 stroke=null;renderBoard();
});
function cancelStroke(e){
 if(!batch||stroke?.id!==e.pointerId)return;
 batch.cells=stroke.original;batch.message=stroke.message;stroke=null;renderBoard();
}
board.addEventListener('pointercancel',cancelStroke);
board.addEventListener('lostpointercapture',cancelStroke);
// A native pointer tap was handled above; keyboard and assistive clicks still use the tile button.
board.addEventListener('click',e=>{if(batch&&e.detail>0){e.preventDefault();e.stopPropagation()}},true);

function pick(i){
 if(sortMode)return;
 if(batch){markBatch(i,true);renderBoard();return}
 const o=state.board[i];
 if(selection?.stored){
  const k=selection.stored, at=state.stored.findIndex(x=>storageKey(x)===k);
  if(at<0){cancelPlacement();return}
  const item=state.stored[at];
  if(o&&!canMerge(item,o)){
   storageFeedback='直接合体できるのは同じ種類・同じLvだけです。'+storageGuide;
   renderBoard();return;
  }
  state.stored.splice(at,1);
  const placed=state.board[i]=o?merged(item,o):item;
  if(!state.stored.some(x=>storageKey(x)===k))selection=null;
  const name=gear[placed.type].name+' Lv '+placed.lv;
  storageFeedback=(o?name+' に合体しました。':name+' を配置しました。')+(selection?' '+storageGuide:'');
  if(o)announce(name+' に合体！');
 }else if(selection?.type){
  const type=selection.type,g=gear[type];
  if(o){placementFeedback='ここには設備があります。空きマスを選んでください。';renderBoard();return}
  if(state.power<g.cost){placementFeedback='購入には妖力があと '+fmt(g.cost-state.power)+' 必要です。';renderBoard();return}
  state.power-=g.cost;state.board[i]={type,lv:1,go:0};placementFeedback=g.name+'を配置。続けて空きマスを押せます。';
 }else if(selection?.i===i){selection=null;moving=false}
 else if(selection?.i!=null){
  const a=state.board[selection.i];
  moving=false;
  if(!o){state.board[i]=a;state.board[selection.i]=null;selection={i}}
  else if(canMerge(a,o)){
   state.board[i]=merged(a,o);state.board[selection.i]=null;selection={i};announce(gear[o.type].name+'がLv '+(o.lv+1)+' に合体！');
  }else {state.board[selection.i]=o;state.board[i]=a;selection={i}}
 }else if(o){selection={i}}
 dirty=true;save();drawInfo();renderBoard();
}
function renderBoard(){
 if($('rack').hidden)return;
 const plan=renderBatch(), sorted=renderSort(), shown=sorted??state.board;
 const isOn=sorted?enabled:active,shownLamps=lampSlots(shown,isOn);
 const upgrades=new Set(batch?.mode==='buymerge'?plan.cells:batch?.mode==='merge'?plan.pairs.map(pair=>pair[0]):[]);
 const materials=new Set(batch?.mode==='merge'?plan.pairs.map(pair=>pair[1]):[]);
 const o=selection?.i!=null?state.board[selection.i]:null;
 const single=$('slot-toggle');
 const placing=selection?.type, retrieving=selection?.stored;
 const storedItem=retrieving?state.stored.find(item=>storageKey(item)===retrieving):null;
 $('store-slot').disabled=!o;
 $('place-done').disabled=!placing&&!retrieving;
 write($('place-note'),retrieving?'保管庫から取り出し中。'+storageGuide:placing?(placementFeedback||gear[placing].name+'を配置中。空きマスをタップ。'):'買って置きたい設備を選んでください。');
 board.classList.toggle('placing',!!placing||!!retrieving);
 const move=$('move-slot');
 const movingNow=!!o&&moving;
 move.disabled=!o;
 move.setAttribute('aria-pressed',movingNow);
 write(move,movingNow?'移動をやめる':'移動');
 board.classList.toggle('moving',movingNow);
 const price=mergeCost(o), validPrice=Number.isSafeInteger(price);
 const merge=$('buy-merge');
 merge.disabled=!o||!validPrice||state.power<price;
 write(merge,o&&validPrice?'買って合体（'+fmt(price)+' 妖力）':'買って合体');
 write($('merge-note'),!o?'':!validPrice?'このLvでは買って合体できません。':state.power<price?'合体には妖力があと '+fmt(price-state.power)+' 必要です。':gear[o.type].name+' Lv '+o.lv+' を1つ買って、ここで Lv '+(o.lv+1)+' に。');
 single.disabled=!o;
 if(o)single.setAttribute('aria-pressed',o.enabled!==false);else single.removeAttribute('aria-pressed');
 {const label=o?(o.enabled!==false?'この設備をOFF':'この設備をON'):'個別オン／オフ';if(single.textContent!==label)single.textContent=label;}
 for(const b of shop.children){const g=gear[b.dataset.shop];b.classList.toggle('selected',selection?.type===b.dataset.shop);b.setAttribute('aria-pressed',selection?.type===b.dataset.shop)}
 tiles.forEach((b,i)=>{
  const slot=shown[i], g=slot&&gear[slot.type], upgrade=upgrades.has(i), material=materials.has(i);
  b.disabled=!!sorted;
  b.classList.toggle('sort-moved',!!sorted&&!!slot&&slot!==state.board[i]);
  b.classList.toggle('merge-preview',upgrade);
  b.classList.toggle('merge-material',material);
  if(slot)b.dataset.occupied='';else delete b.dataset.occupied;
  const label=g?g.name+' Lv '+slot.lv+(boostLevel(slot.type)?' 共通強化 ＋'+fmt(boostLevel(slot.type)):''):'空きマス';
  const candidate=i!==selection?.i&&canMerge(storedItem??o,slot);
  b.classList.toggle('merge-candidate',candidate);
  const marked=!!batch?.cells.has(i);
  b.classList.toggle('batch-eligible',batchEligible(i));
  b.classList.toggle('batch-marked',marked);
  const pressed=String(batch?marked:i===selection?.i);
  if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
  const name=(Math.floor(i/8)+1)+'行'+(i%8+1)+'列 '+label+(slot&&!active(slot)?(slot.enabled===false?'・個別停止':'・一括停止'):'')+(candidate?'・合体できます':'')+(upgrade?'・合体後 Lv '+(slot.lv+1):material?'・合体の材料':'');
  if(b.getAttribute('aria-label')!==name)b.setAttribute('aria-label',name);
  const icon=g?.icon||'';
  if(b.dataset.icon!==icon){b.children[1].innerHTML=icon;b.dataset.icon=icon}
  write(b.children[2],g?(upgrade?slot.lv+'→'+(slot.lv+1):material?'素材':String(slot.lv)):'');
  const support=slot?.type==='lamp';
  b.children[0].hidden=!!support;
  b.children[0].style.transform='scaleY('+(active(slot)&&!support?slot.go||0:0)+')';
  b.classList.toggle('support',support&&active(slot));
  b.classList.toggle('off',!!slot&&!active(slot));
  b.classList.toggle('selected',i===selection?.i);
  b.classList.toggle('lit',boostedBow(slot,i,shownLamps,isOn));
 });
 const type=o?.type??placing;
 const canBoost=attackTypes.includes(type);
 const cost=canBoost?boostPrice(type):null;
 $('boost').disabled=!canBoost||!Number.isSafeInteger(cost)||state.power<cost;
 write($('boost'),canBoost?gear[type].name+'をまとめて強化（'+fmt(cost)+' 妖力）':'種類ごとに強化');
 write($('boost-note'),canBoost?'共通強化 ＋'+fmt(boostLevel(type))+'：配置中・保管中・新しく買う'+gear[type].name+'に適用。':type==='lamp'?'お札の灯籠は、合体でLvを上げられます。':'');
 write($('selection'),movingNow?'移動先をタップ。光ったマスを選ぶと合体します。':o?gear[o.type].name+' Lv '+o.lv+(o.type==='lamp'?'・常時補助':'')+'：'+(o.enabled===false?'個別停止中':watchingMoat?'鑑賞中につきお休み':'稼働中'):retrieving&&storedItem?gear[storedItem.type].name+' Lv '+storedItem.lv+' を取り出し中。':selection?.type?'空きマスをタップ':'設備をタップすると操作できます。');
 renderStorage();
}
let bookReady=false, bookPreview=null, bookContext=null;
const bookPanel=$('fall-preview'), bookCanvas=$('fall-canvas');
function mountBook(){
 if(bookReady)return;
 bookReady=true;
 $('record-list').innerHTML=kinds.map(k=>'<div class="record"><span>'+labels[k]+'で倒した数</span><em id="by-'+k+'"></em></div>').join('')+
 '<div class="record"><span>百鬼夜行</span><em id="book-parades"></em></div>'+
 '<div class="record"><span>千鬼夜行</span><em id="book-grand-parades"></em></div>'+
 '<div class="grand-bests"><h3>千鬼夜行の自己ベスト</h3>'+
 '<div class="record"><span>堀だけ</span><em id="book-grand-best-moat"></em></div>'+
 '<div class="record"><span>防衛設備だけ</span><em id="book-grand-best-gear"></em></div></div><h3>妖怪別</h3>'+
 defs.map((d,i)=>'<div class="species-entry" id="book-entry-'+i+'"><div class="species">'+
 '<div><span class="species-name"><img src="'+spritePath(i)+'" alt="">'+d[1]+'</span><span class="species-count"><em id="book-total-'+i+'"></em><br><span id="book-count-'+i+'"></span></span></div>'+
 '<button type="button" id="book-play-'+i+'" aria-label="'+d[1]+'のぽちゃんを見る" aria-expanded="false" aria-controls="fall-preview">ぽちゃんを見る</button></div></div>').join('')+
 '<h3>設備別</h3>'+attackTypes.map(k=>'<div class="record"><span>'+gear[k].name+'</span><em id="book-gear-'+k+'"></em></div>').join('');
 defs.forEach((_,i)=>{$('book-play-'+i).onclick=()=>playBookFall(i)});
}
function updateBook(){
 mountBook();
 const s=state.stats;
 for(const k of kinds)write($('by-'+k),fmt(s.by[k])+' 匹');
 write($('book-parades'),fmt(s.parades)+' 回');
 write($('book-grand-parades'),fmt(s.grandParades)+' 回');
 for(const k of grandBestKinds){
  const n=s.grandBests[k];
  write($('book-grand-best-'+k),fmt(n)+'／'+fmt(grandSize)+' 匹'+(n===grandSize?'　達成！':''));
 }
 s.species.forEach((v,i)=>{
  write($('book-total-'+i),fmt(total(v))+' 匹');
  write($('book-count-'+i),'堀 '+fmt(v.moat)+' ／ 雷 '+fmt(v.lightning)+' ／ 設備 '+fmt(v.gear));
 });
 for(const k of attackTypes)write($('book-gear-'+k),'与ダメ '+fmt(s.gear[k].dmg)+' ／ '+fmt(s.gear[k].fin)+' 匹');
}
function playBookFall(i){
 if(!defs[i])return;
 if(bookPreview&&bookPreview.i!==i)$('book-play-'+bookPreview.i).setAttribute('aria-expanded','false');
 $('book-entry-'+i).append(bookPanel);
 bookPanel.hidden=false;
 $('book-play-'+i).setAttribute('aria-expanded','true');
 write($('fall-name'),defs[i][1]+'のぽちゃん');
 bookContext??=bookCanvas.getContext('2d');
 const look=makeFall({kind:i,x:200,y:137,dx:1,dy:0});
 bookPreview={i,look,age:0};
 if(bookContext)drawBookFall();
}
function closeBookFall(focus=false){
 if(!bookPreview)return;
 const button=$('book-play-'+bookPreview.i);
 button.setAttribute('aria-expanded','false');bookPanel.hidden=true;bookPreview=null;
 if(focus)button.focus({preventScroll:true});
}
$('fall-replay').onclick=()=>{if(bookPreview)playBookFall(bookPreview.i)};
$('fall-close').onclick=()=>closeBookFall(true);
function drawBookFall(){
 const p=bookContext,{i,age,look}=bookPreview;
 p.imageSmoothingEnabled=false;
 p.fillStyle='#17685f';p.fillRect(0,0,400,204);
 p.fillStyle='#208175';p.fillRect(0,70,400,80);
 p.fillStyle='#369887';
 for(let j=0;j<26;j++){
  const x=177+(j*83)%210,y=12+(j*49)%183;
  p.fillRect(x,y,8+j%4*2,2);p.fillRect(x+3,y+2,5,2);
 }
 p.fillStyle='#89b65c';p.fillRect(0,0,164,204);
 p.fillStyle='#a4c66d';p.fillRect(0,0,152,204);
 p.fillStyle='#7b9d53';
 for(let j=0;j<13;j++){
  const x=9+(j*53)%132,y=9+(j*73)%184;
  p.fillRect(x,y,5,2);p.fillRect(x+2,y+2,2,3);
 }
 for(let y=0;y<204;y+=18){
  const x=155+((y/18)%2)*3;
  p.fillStyle='#5b6650';p.fillRect(x,y,16,18);
  p.fillStyle='#aa9a76';p.fillRect(x+2,y+1,13,14);
  p.fillStyle='#d1c197';p.fillRect(x+4,y+2,9,3);
 }
 const lead=reduced?0:.62;
 if(age<lead){
  const q=age/lead, img=sprites[i];
  const x=71+129*q, hop=Math.abs(Math.sin(q*12))*7;
  p.fillStyle='#25473d50';p.fillRect(x-19,138,38,4);
  if(img.complete&&img.naturalWidth)p.drawImage(img,Math.round(x-35),Math.round(137-70-hop),70,70);
 }else if(age<lead+look.dur){
  look.age=age-lead;p.save();p.translate(200,137);p.scale(1.48,1.48);p.translate(-200,-137);paintFall(look,p);p.restore();
 }
}
function advanceBookFall(dt){
 if(!bookPreview||!bookContext||bookPanel.hidden||$('records').hidden)return;
 const end=(reduced?0:.62)+bookPreview.look.dur;
 if(bookPreview.age>=end)return;
 bookPreview.age=Math.min(end,bookPreview.age+dt);
 drawBookFall();
}

function renderGrandResult(){
 const result=state.grandResult;
 const panel=$('grand-result');
 if(result){
  const unknown=grandSize-kinds.reduce((n,k)=>n+result[k],0);
  for(const k of kinds)write($('grand-'+k),fmt(result[k])+' 匹');
  $('grand-unknown').hidden=!unknown;
  write($('grand-unknown'),unknown?'更新前に迎えた '+fmt(unknown)+' 匹は内訳なし':'');
  const ending=result.moat===grandSize?'moat':result.gear===grandSize?'defense':'standard';
  panel.dataset.ending=ending;
  const headline=ending==='moat'?'1,000匹、みんなぽちゃん！':ending==='defense'?'1,000匹、守りきった！':'千鬼夜行おしまい！ 1,000匹';
  write($('grand-headline'),headline);
 }else{
  delete panel.dataset.ending;
 }
 panel.hidden=!result;
}
$('grand-dismiss').onclick=()=>{state.grandResult=null;renderGrandResult();save()};
function drawInfo(){
 $('power').textContent=fmt(state.power);$('total').textContent=fmt(state.stats.total);
 $('summon').disabled=paused||!!themedProcession()||now-lastSummon<2;
 $('parade').disabled=paused||paradeLeft>0;
 const grand=state.cycle>=cycleTarget||state.procession?.type==='grand';
 $('parade').classList.toggle('grand',grand);
 write($('parade-title'),grand?'千鬼夜行':'百鬼夜行');
 const remaining=$('parade-remaining');
 remaining.hidden=!paradeLeft;
 write(remaining,paradeLeft?'残り '+fmt(paradeLeft)+' 匹':'');
 if(!$('records').hidden)updateBook();
}
$('moat-watch').onclick=()=>{
 watchingMoat=!watchingMoat;
 const b=$('moat-watch');
 b.setAttribute('aria-pressed',String(watchingMoat));
 write(b,watchingMoat?'鑑賞をやめる':'堀を眺める');
 write($('moat-note'),watchingMoat?'鑑賞中：防衛設備はお休み':'防衛設備だけお休み');
 renderBoard();
};
$('move-slot').onclick=()=>{if(!state.board[selection?.i])return;moving=!moving;renderBoard()};
$('slot-toggle').onclick=()=>{
 const o=state.board[selection?.i];if(!o)return;
 o.enabled=o.enabled===false;
 save();renderBoard();
};
$('buy-merge').onclick=()=>{
 const o=state.board[selection?.i],price=mergeCost(o);
 if(!o||!Number.isSafeInteger(price)||state.power<price)return;
 moving=false;state.power-=price;o.lv++;dirty=true;
 save();drawInfo();renderBoard();announce(gear[o.type].name+'がLv '+o.lv+' に合体！');
};
$('boost').onclick=()=>{
 const type=state.board[selection?.i]?.type??selection?.type;
 if(!attackTypes.includes(type))return;
 const cost=boostPrice(type);if(!Number.isSafeInteger(cost)||state.power<cost)return;
 state.power-=cost;state.boosts[type]++;
 save();drawInfo();renderBoard();announce(gear[type].name+'の共通強化 ＋'+fmt(boostLevel(type))+'！');
};
$('summon').onclick=()=>{if(paused||themedProcession()||now-lastSummon<2)return;lastSummon=now;addBurst(10);announce('妖怪を10匹呼んだ！');drawInfo()};
$('parade').onclick=()=>{
 if(!paused&&!paradeLeft)startProcession(chooseProcession());
};
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'再開':'一時停止';$('pause').setAttribute('aria-label',paused?'再開':'一時停止');$('toast').textContent=paused?'一時停止中':paradeLeft?processionTitle():'草原をタップで神の雷';drawInfo()};
cv.addEventListener('click',e=>{
 if(paused||now-lastLightning<.26)return;
 const b=cv.getBoundingClientRect(), x=(e.clientX-b.left)*W/b.width,y=(e.clientY-b.top)*H/b.height;
 lastLightning=now;effect(x,y,'thunder');let n=0;
 for(const f of foes)if(Math.hypot(f.x-x,f.y-y)<115){finish(f,'lightning');n++}
 if(n){announce('神の雷！ '+n+'匹・妖力×2',1.25);drawInfo()}
});
for(const id of ['rack','records'])$([id,'tab'].join('-')).onclick=()=>{
 const open=$(id).hidden;
 for(const j of ['rack','records']){$(j).hidden=j!==id||!open;$(j+'-tab').setAttribute('aria-expanded',j===id&&open)}
 if($('records').hidden)closeBookFall();
 if($('rack').hidden){batch=null;stroke=null;sortMode=null;sortUndo=null;sortResult=''}
 drawInfo();renderBoard();if(open)$(id).scrollIntoView({block:'nearest',behavior:reduced?'instant':'smooth'});
};
let renderAt=0, boardAt=0;
function frame(t){const dt=last?Math.min(.055,(t-last)/1000):0;last=t;
 if(!document.hidden&&!paused){tick(dt);draw();if(now>=renderAt){renderAt=now+.16;drawInfo();dirty=false}
 if(now>=boardAt){boardAt=now+.085;renderBoard()}}
 if(!document.hidden)advanceBookFall(dt);
 requestAnimationFrame(frame);
}
queueProcession();
renderGrandResult();
if(paradeLeft)announce(processionTitle()+'の続き！',3);
drawInfo();requestAnimationFrame(frame);

if(refunded>0)announce('個別強化を共通強化に変更しました。妖力 '+fmt(refunded)+' をお返ししました。',7);
