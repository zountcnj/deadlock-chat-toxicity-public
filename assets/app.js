{
const MIN=30, PAGE=30;
// One script for every page style. The build writes the data to stats.js.
const S=window.DEADLOCK_STATS, ROOT=document.body.dataset.root, $=id=>document.getElementById(id);
const F=Object.fromEntries(S.cellFields.map((f,i)=>[f,i]));
const NAME={toxic:'sent a toxic message',slur:'used a slur',swear:'swore'};
const KIND={s:'slur',i:'insult',w:'swearing'};
const state={rank:'',hero:'',measure:'toxic',word:'',kind:'',common:false,uncensor:false,small:false,view:'list',heroView:'list',shown:PAGE};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const num=n=>n.toLocaleString('en');
const plural=(n,w)=>num(n)+' '+w+(n===1?'':'s');
const pct=x=>x===0?'0%':x<.01?'<1%':(x<.1?(x*100).toFixed(1):Math.round(x*100))+'%';
const mask=(w,k)=>k==='s'&&!state.uncensor?[...w][0]+'•'.repeat(Math.max(2,[...w].length-1)):w;
const wordOf=new Map(S.words.map(w=>[w[0],w]));

// Wilson interval: stays sensible for small samples and rates near zero.
const range=(k,n,z=1.96)=>{const p=k/n,d=1+z*z/n,c=p+z*z/(2*n),h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n));return[Math.max(0,(c-h)/d),Math.min(1,(c+h)/d)]};

// Number of players per cell who match the current measure, or said the chosen word.
function hits(useWord){
  if(useWord&&state.word){const a=new Array(S.cells.length).fill(0),c=wordOf.get(state.word)[2];for(let i=0;i<c.length;i+=3)a[c[i]]=c[i+2];return a}
  return S.cells.map(c=>c[F[state.measure]]);
}
function group(by,h,keep){
  const g=new Map();
  S.cells.forEach((c,i)=>{if(!keep(c))return;const k=by(c),e=g.get(k)||{n:0,k:0};e.n+=c[F.players];e.k+=h[i];g.set(k,e)});
  return g;
}
const inRank=c=>state.rank===''||c[F.tier]===+state.rank, inHero=c=>state.hero===''||c[F.hero]===+state.hero;

const nameWithIcon=(name,file)=>`<span class="name">${file?`<img src="${ROOT}assets/icons/${file}.webp" alt="" width="28" height="28">`:'<span class="noicon"></span>'}${esc(name)}</span>`;
const rankLabel=key=>key===''?nameWithIcon('All ranks',''):nameWithIcon(S.tiers[key],icon('ranks',key));
function barRow({key,label,e,max,avg,pressed}){
  const thin=e.n<MIN,p=e.n?e.k/e.n:0,[lo,hi]=e.n?range(e.k,e.n):[0,0],w=x=>Math.min(100,x/max*100);
  const tip=`${num(e.k)} of ${plural(e.n,'player')}. Likely range ${pct(lo)} to ${pct(hi)}.`;
  return `<li><button class="row${thin?' thin':''}" data-key="${esc(key)}" aria-pressed="${pressed}" data-tip="${esc(tip)}">${label}<span class="track"><i style="width:${w(p)}%"></i><b style="left:${w(lo)}%;width:${w(hi)-w(lo)}%"></b>${avg==null?'':`<u style="left:${w(avg)}%"></u>`}</span><span class="val">${num(e.k)} <small>out of ${num(e.n)}</small> (${pct(p).replace('.0%','%')})</span></button></li>`;
}
function barCol({key,label,e,max,avg,pressed}){
  const p=e.k/e.n,[lo,hi]=range(e.k,e.n),y=x=>Math.min(100,x/max*100);
  const tip=`${label}: ${num(e.k)} of ${plural(e.n,'player')} (${pct(p)}). Likely range ${pct(lo)} to ${pct(hi)}.`,file=icon('heroes',key);
  return `<li><button class="col${e.n<MIN?' thin':''}" data-key="${esc(key)}" aria-pressed="${pressed}" data-tip="${esc(tip)}"><span class="plot"><i style="height:${y(p)}%"></i><b style="bottom:${y(lo)}%;height:${y(hi)-y(lo)}%"></b><u style="bottom:${y(avg)}%"></u></span><span class="n">${pct(p)}</span>${file?`<img src="${ROOT}assets/icons/${file}.webp" alt="" width="28" height="28">`:'<span class="noicon"></span>'}<span class="t">${esc(label)}</span></button></li>`;
}
const emptyRow=(key,label,n,pressed)=>`<li><button class="row" data-key="${esc(key)}" aria-pressed="${pressed}" data-tip="Needs ${MIN} players">${label}<span class="none">Not enough data yet</span><span class="val"><small>${plural(n,'player')}</small></span></button></li>`;
const scale=list=>Math.max(.02,...list.map(e=>Math.min(1,range(e.k,e.n)[1])));
const total=g=>[...g.values()].reduce((a,e)=>({n:a.n+e.n,k:a.k+e.k}),{n:0,k:0});

let lastFilters='',lastHeroFilters='';
function draw(){
  document.body.dataset.measure=state.measure;
  const rankName=state.rank===''?'':S.tiers[state.rank], heroName=state.hero===''?'':S.heroes[state.hero];
  const cells=S.cells.filter(c=>inRank(c)&&inHero(c)), sum=f=>cells.reduce((a,c)=>a+c[F[f]],0);
  const all={n:sum('players'),k:sum(state.measure)};
  const who=[rankName,heroName].filter(Boolean).join(' ')+(rankName||heroName?' players':'');
  if(all.n<MIN) $('headline').textContent=`Not enough chat from ${who||'players'} yet`;
  else if(!all.k) $('headline').textContent=`No ${who||'players'} ${NAME[state.measure]}`;
  else $('headline').textContent=`${pct(all.k/all.n)} of ${who||'players'} ${NAME[state.measure]}`;
  $('summary').textContent=`${plural(sum('messages'),'message')} from ${plural(all.n,'player')}, ${num(sum('chatted'))} of whom typed in chat. Ranked matches played ${dates}.`;

  // Rank ladder
  const h=hits(false),g=group(c=>c[F.tier],h,inHero),allRanks=total(g);
  const enough=[...g.values()].filter(e=>e.n>=MIN),max=scale(enough);
  $('ladderTitle').textContent=`Players who ${NAME[state.measure]}, by rank${heroName?`: ${heroName}`:''}`;
  const order=S.tiers.map((_,i)=>i).slice(1).reverse().concat(0);
  $('ladder').innerHTML=[['',allRanks]].concat(order.map(t=>[t,g.get(t)||{n:0,k:0}]))
    .map(([key,e])=>e.n<MIN?emptyRow(key,rankLabel(key),e.n,String(key)===state.rank):barRow({key,label:rankLabel(key),e,max,avg:allRanks.n>=MIN?allRanks.k/allRanks.n:null,pressed:String(key)===state.rank})).join('');

  // Words
  const ok=S.cells.map(c=>inRank(c)&&inHero(c));
  let list=S.words.map(([w,k,c])=>{let uses=0,ppl=0;for(let i=0;i<c.length;i+=3)if(ok[c[i]]){uses+=c[i+1];ppl+=c[i+2]}return{w,k,uses,ppl}})
    .filter(x=>x.uses&&(state.kind?x.k===state.kind:state.common||x.k!=='c')).sort((a,b)=>b.uses-a.uses||b.ppl-a.ppl);
  const top=list[0]?.uses||1,hist=state.view==='hist',page=list.slice(0,state.shown);
  $('wordsTitle').textContent=`Most used ${state.kind?{s:'slurs',i:'insults',w:'swear words'}[state.kind]:'words'}${rankName?` in ${rankName}`:''}${heroName?` by ${heroName}`:''}`;
  const tipFor=x=>`${hist?`“${mask(x.w,x.k)}”${KIND[x.k]?` (${KIND[x.k]})`:''}: used`:'Used'} ${plural(x.uses,'time')} by ${plural(x.ppl,'player')}`;
  const attrs=x=>`data-word="${esc(x.w)}" aria-pressed="${x.w===state.word}" data-tip="${esc(tipFor(x))}"`;
  const box=$('words'),filters=[state.rank,state.hero,state.kind,state.common,state.view].join();
  box.className=hist&&page.length?'hist':'words';
  box.innerHTML=page.map(x=>hist?`<button class="col" ${attrs(x)}><span class="n">${num(x.uses)}</span><i class="${KIND[x.k]?x.k:''}" style="height:${x.uses/top*220}px"></i><span class="t" dir="auto">${esc(mask(x.w,x.k))}</span></button>`:`<button class="word" ${attrs(x)}><span class="t" dir="auto">${esc(mask(x.w,x.k))}${KIND[x.k]?`<em>${KIND[x.k]}</em>`:''}</span><span class="n">${num(x.uses)}</span><i class="${KIND[x.k]?x.k:''}" style="width:${x.uses/top*100}%"></i></button>`).join('')||'<p class="none">None found with these filters.</p>';
  if(filters!==lastFilters){box.scrollLeft=0;lastFilters=filters}
  $('scrollHint').hidden=!hist||box.scrollWidth<=box.clientWidth;
  const kinds=Object.keys(KIND).filter(k=>page.some(x=>x.k===k));
  $('legend').hidden=!hist||!kinds.length;
  $('legend').innerHTML=kinds.map(k=>`<span><i class="${k}"></i>${KIND[k][0].toUpperCase()+KIND[k].slice(1)}</span>`).join('')+(page.some(x=>!KIND[x.k])?'<span><i></i>Other</span>':'');
  for(const b of $('view').children)b.setAttribute('aria-pressed',b.dataset.v===state.view);
  $('more').hidden=list.length<=state.shown;

  // Heroes
  const wd=state.word&&wordOf.get(state.word),shown=wd&&mask(wd[0],wd[1]);
  const hg=group(c=>c[F.hero],hits(true),inRank),avgE=total(hg),avg=avgE.n?avgE.k/avgE.n:0;
  const rows=[...hg].map(([key,e])=>({key,label:S.heroes[key],e})).sort((a,b)=>b.e.k/b.e.n-a.e.k/a.e.n||b.e.n-a.e.n);
  const good=rows.filter(r=>r.e.n>=MIN),vis=state.small?rows:good,hm=vis.length?scale(vis.map(r=>r.e)):1;
  $('heroTitle').textContent=`Which heroes ${wd?`say “${shown}”`:{toxic:'are most toxic',slur:'use slurs',swear:'swear'}[state.measure]}${rankName?` in ${rankName}`:''}`;
  // Stricter than the drawn 95% range: with about 40 heroes, 95% would name one or two by luck alone.
  const above=good.filter(r=>range(r.e.k,r.e.n,3)[0]>avg);
  $('heroSub').textContent=good.length?`Share of players on each hero. The average is ${pct(avg)}. `+(above.length?`Clearly above it: ${above.map(r=>r.label).join(', ')}.`:'No hero is clearly above it so far; the gaps could be chance.'):'';
  $('heroSub').hidden=!good.length;
  const held=rows.length-good.length,most=rows.reduce((a,r)=>Math.max(a,r.e.n),0);
  $('heroNote').hidden=!held;$('small').parentElement.hidden=!held;
  $('heroNote').textContent=good.length?`${plural(held,'hero').replace('heros','heroes')} held back: each needs at least ${MIN} players with these filters.`
    :`No hero has the ${MIN} players needed for a fair comparison${rankName?` in ${rankName}`:''} yet. The most so far is ${most}.`;
  const heroBox=$('heroRows'),cols=state.heroView==='hist'&&vis.length>0,heroFilters=[state.rank,state.measure,state.word,state.small,state.heroView].join();
  heroBox.className=cols?'hist':'rows cols';
  heroBox.innerHTML=vis.map(r=>{const o={...r,max:hm,avg,pressed:String(r.key)===state.hero};return cols?barCol(o):barRow({...o,label:nameWithIcon(r.label,icon('heroes',r.key))})}).join('');
  if(heroFilters!==lastHeroFilters){heroBox.scrollLeft=0;lastHeroFilters=heroFilters}
  $('heroScrollHint').hidden=!cols||heroBox.scrollWidth<=heroBox.clientWidth;
  for(const b of $('heroView').children)b.setAttribute('aria-pressed',b.dataset.v===state.heroView);
  $('clearWord').hidden=!wd;$('clearWord').textContent=wd?`Stop filtering by “${shown}”`:'';

  for(const b of $('measure').children)b.setAttribute('aria-pressed',b.dataset.m===state.measure);
  rankPick.set(state.rank);heroPick.set(state.hero);$('kind').value=state.kind;
  for(const c of['common','uncensor','small'])$(c).checked=state[c];
  $('reset').hidden=state.rank===''&&state.hero==='';
}
function set(o){
  const f=document.activeElement,box=f?.closest?.('#ladder,#words,#heroRows')?.id,key=f?.dataset?.key??f?.dataset?.word;
  Object.assign(state,o);draw();$('tip').hidden=true;
  if(box)[...$(box).querySelectorAll('button')].find(b=>(b.dataset.key??b.dataset.word)===key)?.focus({preventScroll:true});
}
const day=t=>new Date(t*1000).toLocaleDateString('en',{day:'numeric',month:'long',year:'numeric'});
const dates=S.matches?(day(S.first)===day(S.last)?`on ${day(S.last)}`:`${day(S.first)} to ${day(S.last)}`):'';

// A drop-down menu with icons, which <select> cannot show. Works by keyboard like a native one.
function pick(id,label,items,onPick){
  const root=$(id),face=o=>`${o.icon?`<img src="${ROOT}assets/icons/${esc(o.icon)}.webp" alt="" width="28" height="28">`:'<span class="noicon"></span>'}<span>${esc(o.label)}</span>`;
  root.innerHTML=`<span id="${id}-label">${label}</span><button type="button" id="${id}-button" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-list" aria-labelledby="${id}-label ${id}-button"></button><ul id="${id}-list" role="listbox" aria-labelledby="${id}-label" hidden>${items.map((o,i)=>`<li role="option" id="${id}-${i}" data-i="${i}">${face(o)}</li>`).join('')}</ul>`;
  const button=root.querySelector('button'),list=root.querySelector('ul'),options=[...list.children];
  let current=0,active=0,typed='',timer;
  const mark=i=>{options[active].classList.remove('active');active=Math.max(0,Math.min(items.length-1,i));options[active].classList.add('active');
    if(!list.hidden){button.setAttribute('aria-activedescendant',options[active].id);options[active].scrollIntoView({block:'nearest'})}};
  const open=()=>{list.hidden=false;button.setAttribute('aria-expanded','true');mark(current)};
  const close=()=>{typed='';list.hidden=true;button.setAttribute('aria-expanded','false');button.removeAttribute('aria-activedescendant')};
  const choose=i=>{close();if(i!==current)onPick(items[i].value)};
  button.onclick=()=>list.hidden?open():close();
  button.onblur=close;
  list.onpointerdown=e=>e.preventDefault(); // keeps focus on the button, so the menu stays open while clicking or scrolling
  list.onclick=e=>{const li=e.target.closest('li');if(li)choose(+li.dataset.i)};
  list.onpointermove=e=>{const li=e.target.closest('li');if(li&&+li.dataset.i!==active){options[active].classList.remove('active');active=+li.dataset.i;li.classList.add('active')}};
  button.onkeydown=e=>{
    const move={ArrowDown:1,ArrowUp:-1,PageDown:8,PageUp:-8,Home:-1e3,End:1e3}[e.key];
    if(move){e.preventDefault();list.hidden?open():mark(active+move)}
    else if(e.key==='Escape'&&!list.hidden){e.preventDefault();close()}
    else if((e.key==='Enter'||(e.key===' '&&!typed))&&!list.hidden){e.preventDefault();choose(active)}
    else if(e.key==='Tab'&&!list.hidden)choose(active);
    else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(e.key!==' '||typed)){
      e.preventDefault();clearTimeout(timer);timer=setTimeout(()=>typed='',700);typed+=e.key.toLowerCase();if(list.hidden)open();
      const from=typed.length===1?active+1:active,at=items.map((_,i)=>(from+i)%items.length).find(i=>items[i].label.toLowerCase().startsWith(typed));
      if(at!==undefined)mark(at);
    }
  };
  return{set(v){options[current].removeAttribute('aria-selected');current=Math.max(0,items.findIndex(o=>o.value===v));options[current].setAttribute('aria-selected','true');button.innerHTML=face(items[current])}};
}
const icon=(kind,id)=>S.icons[kind].includes(+id)?`${kind}/${id}`:'';
const rankPick=pick('rank','Rank',[{value:'',label:'All ranks'}].concat(S.tiers.map((t,i)=>({value:String(i),label:t,icon:icon('ranks',i)})).slice(1),[{value:'0',label:S.tiers[0],icon:icon('ranks',0)}]),v=>set({rank:v,shown:PAGE}));
const heroPick=pick('hero','Hero',[{value:'',label:'All heroes'}].concat(Object.entries(S.heroes).sort((a,b)=>a[1].localeCompare(b[1])).map(([i,n])=>({value:i,label:n,icon:icon('heroes',i)}))),v=>set({hero:v,shown:PAGE}));
// The page holds plain links to the other styles; this turns them into a menu.
const styles=[...$('style').children].map(e=>({value:e.getAttribute('href')||'',label:e.textContent}));
pick('style','Style',styles,v=>{location.href=v}).set('');
// Dark mode: only the clean style shows the button. The choice is remembered on this device.
const dark=$('dark'),rootClass=document.documentElement.classList;
dark.setAttribute('aria-pressed',rootClass.contains('dark'));
dark.onclick=()=>{const on=rootClass.toggle('dark');dark.setAttribute('aria-pressed',on);try{on?localStorage.setItem('deadlock-chat-dark','1'):localStorage.removeItem('deadlock-chat-dark')}catch{}};
for(const e of document.querySelectorAll('.min'))e.textContent=MIN;
$('speakers').textContent=S.minSpeakers;
$('kind').onchange=e=>set({kind:e.target.value,shown:PAGE});
for(const c of['common','uncensor','small'])$(c).onchange=e=>set({[c]:e.target.checked});
$('measure').onclick=e=>{const m=e.target.dataset.m;if(m)set({measure:m,word:''})};
$('view').onclick=e=>{const v=e.target.dataset.v;if(v)set({view:v})};
$('heroView').onclick=e=>{const v=e.target.dataset.v;if(v)set({heroView:v})};
$('reset').onclick=()=>set({rank:'',hero:'',shown:PAGE});
$('more').onclick=()=>set({shown:state.shown+PAGE});
$('clearWord').onclick=()=>set({word:''});
$('ladder').onclick=e=>{const b=e.target.closest('button');if(b)set({rank:b.dataset.key===state.rank?'':b.dataset.key,shown:PAGE})};
$('heroRows').onclick=e=>{const b=e.target.closest('button');if(b)set({hero:b.dataset.key===state.hero?'':b.dataset.key,shown:PAGE})};
$('words').onclick=e=>{const b=e.target.closest('button');if(!b)return;const w=b.dataset.word===state.word?'':b.dataset.word;set({word:w});if(w)$('heroes').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
const tip=$('tip'),show=(b,x,y)=>{tip.textContent=b.dataset.tip;tip.hidden=false;tip.style.left=Math.max(8,Math.min(x+14,innerWidth-tip.offsetWidth-8))+'px';tip.style.top=(y+tip.offsetHeight+24>innerHeight?y-tip.offsetHeight-12:y+18)+'px'};
document.addEventListener('pointermove',e=>{const b=e.pointerType==='mouse'&&e.target.closest?.('[data-tip]');b?show(b,e.clientX,e.clientY):tip.hidden=true});
document.addEventListener('focusin',e=>{if(e.target.matches('[data-tip]:focus-visible')){const r=e.target.getBoundingClientRect();show(e.target,r.left,r.bottom-10)}else tip.hidden=true});
addEventListener('scroll',()=>tip.hidden=true,{passive:true});
draw();
}
