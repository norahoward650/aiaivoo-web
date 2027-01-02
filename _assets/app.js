const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const names = ['Twilight Peaks','Crystal Fjord','Ember Valley','Aurora Falls','Orchid Moon'];
const modes = ['Easy','Medium','Hard'];
const labels = modes.flatMap(mode => names.map((name,i) => mode+' · Level '+(i+1)+' · '+name));
const cache = {};
function read(key) {
  try { return localStorage.getItem('aiaivoo-'+key) ?? cache[key]; }
  catch { return cache[key]; }
}
function save(key,value) {
  cache[key] = value;
  try { localStorage.setItem('aiaivoo-'+key,value); } catch {}
}
function theme(dark) {
  document.body.classList.toggle('dark',dark);
  $('#theme').setAttribute('aria-pressed',dark);
}
theme(read('theme')==='dark');
$('#theme').onclick = () => {
  const dark = !document.body.classList.contains('dark');
  theme(dark);
  save('theme',dark?'dark':'light');
};
const input = $('input'), results = $('#results');
function search() {
  results.replaceChildren();
  const words = input.value.toLowerCase().trim().split(/\s+/);
  labels.forEach((text,id) => {
    if (!words.every(word => text.toLowerCase().includes(word))) return;
    const link = document.createElement('a');
    link.href = 'play.html?level='+(id+1);
    link.textContent = text;
    results.append(link);
  });
  if (!results.childElementCount) results.textContent = 'No levels found. Try “Easy” or “Moon”.';
  results.hidden = false;
}
input.oninput = input.onfocus = search;
$('form').onsubmit = e => { e.preventDefault(); results.querySelector('a')?.click(); };
document.addEventListener('click',e => { if (!e.target.closest('form')) results.hidden = true; });
document.addEventListener('keydown',e => {
  if(e.key==='Escape') {
    results.hidden = true;
    $('#player')?.classList.remove('expanded');
  }
});
$('form').onfocusout = e => { if (!$('form').contains(e.relatedTarget)) results.hidden = true; };

// Coordinates are written as xy, from the emitter through each turn to the ring.
const routes = [
  '04 34 31 91','02 52 55 95','05 25 22 72 76','01 61 64 34 36','03 33 35 75 71',
  '05 35 31 81 84 54','01 71 75 45 42 92','04 24 20 60 65 85 82',
  '03 53 56 86 81 21 24','06 46 42 72 75 95 90',
  '01 81 85 25 23 63 66 96','04 34 30 80 86 56 52 92',
  '02 62 65 15 10 80 84 44 46','05 75 71 21 23 93 96 46 44',
  '03 23 26 86 80 40 44 64 61 91'
];
function puzzle(id) {
  const path = routes[id].split(' ').map(s=>[+s[0],+s[1]]);
  const mirrors = path.slice(1,-1).map(([x,y],i) => {
    const [a,b] = path[i], [c,d] = path[i+2];
    const slope = Math.sign((c-a)*(d-b));
    return {x,y,slope:i%3===0 || id>=5 && i%2===1 ? -slope : slope};
  });
  if (id>=10) {
    for(let x=1;x<9 && mirrors.length<path.length;x++) {
      for(let y=1;y<6;y++) {
        if(path.some(([a,b],j) => {
          const [c,d]=path[j+1]||path[j];
          return (x-a)*(x-c)<=0 && (y-b)*(y-d)<=0;
        })) continue;
        mirrors.push({x,y,slope:1});
        break;
      }
    }
  }
  return {source:path[0],target:path.at(-1),mirrors};
}
function trace({source,target,mirrors}) {
  let [x,y]=source, dx=1,dy=0;
  const points=[source];
  for(let i=0;i<280;i++) {
    x+=dx; y+=dy;
    if(x<0||y<0||x>=10||y>=7) {
      points.push([x-dx/2,y-dy/2]);
      break;
    }
    if(x===target[0]&&y===target[1]) return {points:[...points,target],hit:true};
    const m=mirrors.find(m=>m.x===x && m.y===y);
    if(m) {
      points.push([x,y]);
      [dx,dy]=[dy*m.slope,dx*m.slope];
    }
  }
  return {points,hit:false};
}

if ($('#player')) {
  const player=$('#player'),canvas=$('canvas'),ctx=canvas.getContext('2d');
  const params=new URLSearchParams(location.search);
  let id=params.has('random')?Math.floor(Math.random()*15):Math.max(0,Math.min(14,(Number(params.get('level'))|0)-1));
  let state,moves,selected,won;
  function refresh() {
    const diff=Math.floor(id/5), world=id%5;
    $('.stage').style.backgroundImage='url("'+all('.card img')[world].src+'")';
    all('[data-world]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.world===world));
    all('[data-diff]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.diff===diff));
    let count=0;
    all('.row').forEach((el,i)=>{
      const best=read(diff*5+i);
      if(best) count++;
      el.querySelector('small').textContent=best?'Best · '+best:'Level 0'+(i+1);
      el.setAttribute('aria-label',labels[diff*5+i]+(best?' best '+best+' moves':''));
    });
    $('#progress').textContent=count+' of 5 solved';
    $('progress').value=count;
  }
  function draw() {
    const {points,hit}=trace(state);
    ctx.setTransform(108,0,0,108,54,54);
    ctx.clearRect(-.5,-.5,10,7);
    function line(path,color,width,glow=0) {
      ctx.beginPath();
      path.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
      ctx.shadowBlur=glow;ctx.shadowColor=ctx.strokeStyle=color;ctx.stroke();ctx.shadowBlur=0;
    }
    function dot([x,y],r,color,glow=0) {
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      ctx.shadowBlur=glow;ctx.shadowColor=ctx.fillStyle=color;ctx.fill();ctx.shadowBlur=0;
    }
    for(let x=0;x<10;x++)for(let y=0;y<7;y++)dot([x,y],.035,'#7775ab');
    line(points,'#ff278d',.114,28);line(points,'#fff4fc',.045);
    dot(state.source,.28,'#ff2397',24);dot(state.source,.15,'white');
    dot(state.target,.32,'#ffbc27',22);dot(state.target,.22,hit?'white':'#402753');
    dot(state.target,.085,'#ffda56');
    state.mirrors.forEach(({x,y,slope},i)=>{
      dot([x,y],.45,i===selected?'#8955ff':'#40397e');
      dot([x,y],.40,'#242051');
      const path=[[x-.26,y-.26*slope],[x+.26,y+.26*slope]];
      line(path,'#42dfff',.15,10);line(path,'white',.065);
    });
    $('#moves').textContent=moves+(moves===1?' move':' moves');
    const mirror=state.mirrors[selected];
    canvas.setAttribute('aria-label','Arrow keys select, Enter or Space flips. Mirror '+(selected+1)+' of '+state.mirrors.length+', column '+(mirror.x+1)+', row '+(mirror.y+1)+', slopes '+(mirror.slope>0?'down':'up')+' to the right.');
    if(hit&&!won) {
      won=true;
      const best=Math.min(Number(read(id))||Infinity,moves);
      save(id,best);refresh();
      $('#result').textContent=$('#moves').textContent+' · Best '+best;
      $('#win').hidden=false;
      $('#next').focus({preventScroll:true});
    }
  }
  function start(next=id,scroll=false) {
    id=next;state=puzzle(id);moves=0;selected=0;won=false;
    $('#intro').hidden=$('#win').hidden=true;
    $('#board').hidden=false;
    $('#level').textContent=modes[Math.floor(id/5)]+' · Level '+(id%5+1);
    refresh();draw();
    if(scroll) player.scrollIntoView({block:'start'});
    canvas.focus({preventScroll:true});
  }
  function turn(i) {
    if(won||i<0)return;
    selected=i;state.mirrors[i].slope*=-1;moves++;draw();
  }
  canvas.onclick=e=>{
    const rect=canvas.getBoundingClientRect();
    const x=(e.clientX-rect.left)*10/rect.width-.5,y=(e.clientY-rect.top)*7/rect.height-.5;
    turn(state.mirrors.findIndex(m=>Math.abs(x-m.x)<=.5&&Math.abs(y-m.y)<=.5));
  };
  canvas.onkeydown=e=>{
    if(won)return;
    if(e.key==='Enter'||e.key===' '){e.preventDefault();turn(selected);}
    if(e.key.startsWith('Arrow')){
      e.preventDefault();
      const n=state.mirrors.length;
      selected=(selected+n+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1))%n;draw();
    }
  };
  all('[data-world]').forEach(el=>el.onclick=()=>start(id-id%5+Number(el.dataset.world),true));
  all('[data-diff]').forEach(el=>el.onclick=()=>start(Number(el.dataset.diff)*5+id%5,true));
  $('#start').onclick=$('#reset').onclick=$('#again').onclick=()=>start();
  $('#next').onclick=()=>start((id+1)%15);
  $('#random').onclick=()=>start((id+1+Math.floor(Math.random()*14))%15,true);
  player.append($('dialog'),$('#toast'));
  $('#help').onclick=()=>$('dialog').showModal();
  $('#dismiss').onclick=$('#got').onclick=()=>$('dialog').close();
  $('#full').onclick=async()=>{
    if(document.fullscreenElement) return document.exitFullscreen();
    if(!player.classList.contains('expanded')&&player.requestFullscreen){
      try{await player.requestFullscreen();return;}catch{}
    }
    player.classList.toggle('expanded');
  };
  let timer;
  $('#share').onclick=async()=>{
    const url=new URL('play.html?level='+(id+1),location.href).href;
    try{await navigator.clipboard.writeText(url);$('#toast').textContent='Level link copied';}
    catch{$('#toast').textContent=url;}
    $('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,5000);
  };
  if(document.body.classList.contains('play')) start();else refresh();
}
