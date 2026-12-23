(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, fn) => {
    const b = el('button', '', text);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  const pressed = (b, state) => b.setAttribute('aria-pressed', String(state));
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem('melodies.' + key)) ?? fallback; }
    catch { return fallback; }
  };
  const save = (key, value) => {
    try { localStorage.setItem('melodies.' + key, JSON.stringify(value)); }
    catch { /* The session remains usable when storage is disabled. */ }
  };
  // The tunes are written for guitar; on bass they move down and get their own fingering.
  const bass = window.Site?.inst === 'bass';
  const strings = bass ? 'GDAE' : 'eBGDAE';
  const tuning = bass ? [43,38,33,28] : [64,59,55,50,45,40];
  const written = t => [64,59,55,50,45,40]['eBGDAE'.indexOf(t[0])] + Number(t.slice(1));
  const names = ['C C♯ D E♭ E F F♯ G G♯ A B♭ B','Do Do♯ Re Mi♭ Mi Fa Fa♯ Sol Sol♯ La Si♭ Si'].map(s => s.split(' '));
  const tokens = tab => tab.match(/[EADGBe]\d+|[-.]/g);
  const pitch = t => tuning[strings.indexOf(t[0])] + Number(t.slice(1));
  const isNote = t => t !== '-' && t !== '.';
  const noteName = t => names[0][pitch(t)%12];
  const normalize = s => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
  function fit(list) {
    const notes = list.filter(isNote);
    if (!bass || !notes.length) return list;
    const all = notes.map(written), low = Math.min(...all), high = Math.max(...all);
    const down = [12,24].find(d => low-d>=tuning.at(-1) && high-d<=tuning[0]+14) ?? 12;
    if (down===12 && notes.every(t => strings.includes(t[0]))) return list;
    // The cheapest way through the phrase: few jumps along the neck, few across it.
    let paths = [{cost:0, string:null, fret:0, seq:[]}];
    for (const p of all) {
      const next = [];
      tuning.forEach((open,i) => {
        const fret = p-down-open;
        if (fret<0 || fret>21) return;
        const best = paths.map(q => {
          const far = fret && q.fret ? Math.abs(fret-q.fret) : 0;
          return {q, cost:q.cost + (q.string===null ? 0 : Math.abs(i-q.string)*1.25) + far + Math.max(0,far-3)*2 + fret*.19 + Math.max(0,fret-7)*.8};
        }).reduce((a,b) => b.cost<a.cost ? b : a);
        next.push({cost:best.cost, string:i, fret, seq:[...best.q.seq, strings[i]+fret]});
      });
      paths = next;
    }
    const seq = paths.reduce((a,b) => b.cost<a.cost ? b : a).seq;
    let k = 0;
    return list.map(t => isNote(t) ? seq[k++] : t);
  }
  const saved = new Set(read('saved', []));
  let spelling = read('solfege', false);
  let current, filtered, page = 0, onlySaved = false;
  const pageSize = 24;
  const catalog = [];
  const ids = new Set();

  function register(collection, title, artist, style, bpm, tab, meter, extras = {}) {
    const excerpt = tokens(tab);
    const frets = excerpt.filter(isNote).map(t => Number(t.slice(1))).filter(n => n);
    const range = frets.length ? Math.max(...frets) - Math.min(...frets) : 0;
    const steps = collection === 'Guided picks' ? 8 : 16;
    const dense = steps === 16 && excerpt.some((t,i) => isNote(t) && i%2);
    const level = range > 6 || (dense && range > 4) ? 'Stretch' : range > 3 || dense ? 'Medium' : 'Easy';
    const slug = normalize(title + artist);
    if (ids.has(slug)) return;
    ids.add(slug);
    catalog.push({id:slug, collection, title, artist, style, bpm, tab, meter, steps, level, ...extras,
      search:[title,artist,style,collection,title==='Careless Whisper'?'Careful Whisper':''].map(normalize).join(' ')});
  }
  for (const [title,artist,style,bpm,tab,listen,task,ref,meter='4/4'] of picks)
    register('Guided picks', title, artist, style, bpm, tab, meter, {listen,task,ref});
  for (const [title,artist,style,bpm,tab] of popTunes)
    register('Hit archive', title, artist, style, bpm, tab, '4/4');

  // One audio clock for both the plucked sound and the moving fret markers.
  let ac, session, preview;
  function context() { return ac = Sound.ctx(); }
  function stop() {
    if (!session) return;
    cancelAnimationFrame(session.frame);
    clearInterval(session.interval);
    const {gain, reset} = session;
    gain.gain.setTargetAtTime(0,ac.currentTime,.008);
    setTimeout(() => gain.disconnect(),100);
    reset();
    session = null;
  }
  function tone(out, midi, when, seconds, click = false) {
    if (!click) return Sound.pluck(midi, when, {dest:out, vel:bass?1.2:.85, length:Math.max(.12,seconds*.97), tone:bass?1900:5200});
    const o = ac.createOscillator(), amp = ac.createGain();
    o.frequency.value = 440 * 2**((midi-69)/12);
    amp.gain.setValueAtTime(.16,when);
    amp.gain.exponentialRampToValueAtTime(.0001,when+.04);
    o.connect(amp).connect(out);
    o.start(when);
    o.stop(when+.05);
  }
  function audition(t) {
    stop();
    const audio = context();
    if (preview) preview.gain.setTargetAtTime(0,ac.currentTime,.01);
    preview = audio.createGain();
    preview.connect(audio.destination);
    tone(preview,pitch(t),audio.currentTime+.008,.85);
    const node=preview;
    setTimeout(()=>node.disconnect(),1000);
  }
  function grid(tune) {
    const [num,den] = tune.meter.split('/').map(Number);
    let list=tune.fitted?tokens(tune.tab):fit(tokens(tune.tab)), steps=tune.steps;
    // Collapse pairs of sixteenths when every attack falls on an eighth.
    if (steps===16 && list.every((v,i)=> !(i%2) || v==='.' || (v==='-' && list[i-1]==='-'))) {
      list = list.filter((_,i)=>!(i%2));
      steps = 8;
    }
    const bar = steps*num/den;
    const beat = den===8 && num%3===0 ? steps*3/8 : steps/den;
    return {list,bar,beat,steps};
  }

  function player(root,tune) {
    const {list,bar,beat,steps}=grid(tune);
    const barCount=list.length/bar;
    const group=el('div','transport');
    const play=button('▶  Play',start);
    play.className='start';
    const loop=button('↻  Loop',()=>{pressed(loop,loop.getAttribute('aria-pressed')!=='true');roll.build();});
    const click=button('Click',()=>pressed(click,click.getAttribute('aria-pressed')!=='true'));
    click.title='Metronome';
    pressed(loop,false);
    pressed(click,false);
    const tempo=el('input');
    Object.assign(tempo,{type:'range',min:40,max:180,step:1,value:tune.bpm});
    tempo.setAttribute('aria-label','Practice tempo in beats per minute');
    const rate=el('output','',tune.bpm+' BPM');
    const speed=el('label','tempo');
    speed.append(tempo,rate);
    tempo.oninput=()=>{rate.textContent=tempo.value+' BPM';};
    const scope=el('select');
    scope.setAttribute('aria-label','Bars to play');
    scope.add(new Option('All bars',0));
    for (let i=1;i<=barCount;i++) scope.add(new Option('Bar '+i,i));
    scope.onchange=()=>{stop(); at=-1; if (+scope.value) pressed(loop,true); roll.build(); neck?.point(-1);};
    group.append(play,loop,click,speed,scope);
    const tabs=el('div','score');
    const meta=el('div','tab-info');
    meta.append(el('span','',tune.meter+'  ·  '+(steps===8?'Eighth':'Sixteenth')+' notes'),el('span','','Standard tuning'));
    const notation=el('select');
    notation.add(new Option('C D E','0'));
    notation.add(new Option('Do Re Mi','1'));
    notation.value=String(Number(spelling));
    notation.setAttribute('aria-label','Note names');
    meta.append(notation);
    const columns=[], attacks=[];
    for (let b=0;b<barCount;b++) {
      const block=el('div','measure');
      // Keep at most ten columns on one phone row.
      const width = {12:6,14:7,16:8,18:6,24:8}[bar] || bar;
      block.style.setProperty('--cells',width);
      block.classList.toggle('wide',bar>10);
      const gutter=el('div','gutter');
      gutter.append(el('b','',String(b+1)),...[...strings].map(s=>el('span','',s)),el('span'));
      block.append(gutter);
      for (let j=0;j<bar;j++) {
        if(j && j%width===0) {
          const extra=gutter.cloneNode(true);
          extra.firstChild.textContent='↳';
          block.append(extra);
        }
        const i=b*bar+j, t=list[i];
        const col=el('div','column'+(j%beat?'':' down'));
        const count=j%beat===0 ? Math.floor(j/beat)+1 : beat===2 ? '&' : beat===4 ? ['','e','&','a'][j%4] : '·';
        col.append(el('span','beat',count));
        for (const s of strings) {
          const line=el('span','string');
          if (t[0]===s) {
            const n=button(t.slice(1),()=>pick(i));
            n.setAttribute('aria-label',noteName(t)+', string '+(strings.indexOf(s)+1)+', fret '+t.slice(1));
            line.append(n);
          }
          col.append(line);
        }
        const label=el('span','pitch',t==='-'?'–':'·');
        if (isNote(t)) attacks.push({label,t});
        col.append(label);
        columns.push(col);
        block.append(col);
      }
      tabs.append(block);
    }
    function spell() {
      for (const {label,t} of attacks) {
        label.textContent=names[+spelling][pitch(t)%12];
        label.classList.toggle('long',label.textContent.length>2);
      }
    }
    spell();
    notation.onchange=()=>{spelling=notation.value==='1';save('solfege',spelling);spell();neck?.refresh();roll.build();};
    const legend=el('div','legend','0  open string     ·  sustain     –  rest');
    // The same notes on the neck. A held note stays lit until the next one.
    const events=list.map(t=>({notes:isNote(t)?[{string:strings.indexOf(t[0])+1,fret:Number(t.slice(1)),ops:[]}]:[]}));
    const attackAt=i=>{while(i>0 && list[i]==='.') i--;return i;};
    const barOf=i=>Math.floor(i/bar)*bar;
    const neck=window.Guide?.path(events,{tuning:[...tuning].reverse(),text:midi=>names[+spelling][midi%12],group:i=>events.slice(barOf(i),barOf(i)+bar)});
    const dock=el('div','dock');
    dock.append(group);
    if(neck) dock.append(neck.node);
    const first=()=>Math.max(0,+scope.value-1)*bar;
    const last=()=>scope.value==='0'?list.length:first()+bar;
    const roll=roller();
    dock.append(roll.node);
    // The rolling tab: the notes slide to a fixed line and sound as they cross it.
    // The loop is drawn several times in a row, so that it has no seam.
    function roller() {
      const node=el('div','roll'), belt=el('div','belt'), line=el('div','head');
      const cell=steps===8?46:31, gap=27, top=34, height=top+gap*(strings.length-1)+44;
      const svg=(tag,attrs,text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const k in attrs)n.setAttribute(k,attrs[k]);if(text!==undefined)n.textContent=text;return n;};
      node.style.height=height+'px';
      const back=el('div','lanes');
      [...strings].forEach((s,i)=>{const row=el('span','',s);row.style.top=top+i*gap+'px';back.append(row);});
      const letters=back.cloneNode(true);
      letters.className='letters';
      node.append(back,belt,line,letters);
      let spots=[], from=0, end=0, lit;
      function build() {
        from=first(); end=last(); spots=[]; lit=null;
        const size=end-from, again=loop.getAttribute('aria-pressed')==='true', copies=again?Math.ceil(1500/(size*cell))+1:1;
        const lead=again?1:0;
        const fig=svg('svg',{width:(copies+lead)*size*cell+cell,height,'aria-hidden':'true'});
        for(let c=-lead;c<copies;c++) {
          const box=svg('g',{class:c<0?'before':c>0?'after':''});
          const x0=(c+lead)*size*cell;
          for(let j=0;j<size;j++) {
            const i=from+j, x=x0+j*cell, t=list[i];
            if(i%bar===0) box.append(svg('line',{x1:x,x2:x,y1:top-12,y2:top+gap*(strings.length-1)+12,class:'edge'}));
            if((i%bar)%beat===0) box.append(svg('text',{x:x+13,y:15,class:'num'},(i%bar)/beat+1));
            if(!isNote(t)) continue;
            let stop=i+1; while(stop<end && list[stop]==='.') stop++;
            const y=top+strings.indexOf(t[0])*gap, g=svg('g',{class:'spot'});
            g.append(svg('rect',{x:x+1,y:y-12,width:(stop-i)*cell-5,height:24,rx:9}),
              svg('text',{x:x+13,y:y+6,class:'fret'},t.slice(1)),
              svg('text',{x:x+13,y:height-8,class:'name'},names[+spelling][pitch(t)%12]));
            g.addEventListener('click',()=>pick(i));
            if(c===0) spots.push({g,i,stop});
            box.append(g);
          }
          if(c===copies-1) box.append(svg('line',{x1:x0+size*cell,x2:x0+size*cell,y1:top-12,y2:top+gap*(strings.length-1)+12,class:'edge'}));
          fig.append(box);
        }
        belt.style.left=`calc(var(--head) - ${lead*size*cell}px)`;
        belt.replaceChildren(fig);
        node.classList.remove('looped');
        move(at>=from && at<end?at:from,false);
      }
      // p: the place in the tune, with decimals. sounding: light the note under the line.
      function move(p,sounding=true,round=0) {
        belt.style.transform=`translate3d(${-(p-from)*cell}px,0,0)`;
        node.classList.toggle('looped',round>0);
        const now=sounding?spots.find(s=>p>=s.i && p<s.stop):null;
        if(now===lit) return;
        lit?.g.classList.remove('now'); now?.g.classList.add('now'); lit=now;
      }
      return {node,build,move};
    }
    // One note at a time, at your own pace. Play goes on from the note you choose.
    let at=-1;
    function pick(i) {
      if(session?.play===play && i>=first() && i<last()) return session.seek(i);
      stop();
      at=i;
      audition(list[i]);
      active?.classList.remove('now');
      active=columns[i];
      active.classList.add('now');
      neck?.point(i);
      if(i<first() || i>=last()) {scope.value='0';roll.build();}
      roll.move(i);
    }
    const step=by=>{
      const spots=list.flatMap((t,i)=>isNote(t) && i>=first() && i<last()?[i]:[]);
      if(!spots.length) return;
      const k=spots.indexOf(session?.play===play?attackAt(session.pos??first()):at);
      stop();
      pick(spots[k<0?(by>0?0:spots.length-1):(k+by+spots.length)%spots.length]);
    };
    const prev=button('‹ Note',()=>step(-1)), next=button('Note ›',()=>step(1));
    prev.setAttribute('aria-label','Play the previous note');
    next.setAttribute('aria-label','Play the next note');
    const pair=el('span','steps');
    pair.append(prev,next);
    speed.before(pair);
    const views=el('div','views');
    views.setAttribute('role','group');
    views.setAttribute('aria-label','What to show');
    const show=v=>{
      root.dataset.view=v;
      for(const b of views.children) pressed(b,b.value===v);
    };
    for(const [v,text] of [['both','Neck + tab'],['neck','Neck'],['tab','Tab']]) {
      const b=button(text,()=>{save('view',v);show(v);});
      b.value=v;
      views.append(b);
    }
    meta.prepend(views);
    show(neck?read('view','both'):'tab');
    root.replaceChildren(meta,dock,tabs,legend);
    let active;
    roll.build();
    function start() {
      const same=session?.play===play, chosen=at;
      stop();
      if (same) return;
      if (!list.some(isNote)) return;
      const audio=context();
      let gain=audio.createGain();
      gain.connect(audio.destination);
      const from=first(), end=last();
      let pos=chosen>=from && chosen<end?chosen:from, nextTime=audio.currentTime+.12, round=0;
      let queue=[], shown=null, heard=0;
      const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
      group.classList.add('playing');
      play.textContent='■  Stop';
      pressed(play,true);
      const box=dock.getBoundingClientRect();
      if(box.top<0 || box.bottom>innerHeight) dock.scrollIntoView({block:'start',behavior:calm?'auto':'smooth'});
      function schedule() {
        while (nextTime<audio.currentTime+(document.hidden?1.2:.12)) {
          if (pos===end) {
            if (loop.getAttribute('aria-pressed')!=='true') break;
            pos=from;
            round++;
          }
          const duration=60/(+tempo.value*beat);
          if (pos%beat===0 && click.getAttribute('aria-pressed')==='true')
            tone(gain,pos%bar===0?91:84,nextTime,.04,true);
          let attack=pos;
          if ((pos===from || !shown && !queue.length) && list[pos]==='.') while (attack>0 && list[attack]==='.') attack--;
          if (isNote(list[attack])) {
            let stop=pos+1;
            while(stop<end && list[stop]==='.') stop++;
            tone(gain,pitch(list[attack]),nextTime,(stop-pos)*duration);
          }
          queue.push({pos,time:nextTime,duration,round});
          pos++;
          nextTime+=duration;
        }
      }
      function follow() {
        // What is heard now left the computer a moment ago. That delay is known late, so never go back.
        const now=heard=Math.max(heard,audio.currentTime-(audio.outputLatency||0));
        let fresh=false;
        while(queue.length && queue[0].time<=now) {shown=queue.shift();session.pos=shown.pos;fresh=true;}
        if(fresh) {
          active?.classList.remove('now');
          active=columns[shown.pos];
          active.classList.add('now');
          neck?.point(attackAt(shown.pos));
        }
        if(shown) roll.move(shown.pos+(calm?0:Math.min(.999,Math.max(0,(now-shown.time)/shown.duration))),true,shown.round);
        if (pos===end && now>=nextTime && loop.getAttribute('aria-pressed')!=='true') return stop();
        session.frame=requestAnimationFrame(follow);
      }
      // Jump to another note without stopping.
      function seek(i) {
        // The notes already on their way fall silent.
        const old=gain;
        old.gain.setTargetAtTime(0,audio.currentTime,.01);
        setTimeout(()=>old.disconnect(),150);
        gain=session.gain=audio.createGain();
        gain.connect(audio.destination);
        pos=i;
        queue=[];
        nextTime=audio.currentTime+.06;
        schedule();
      }
      function reset() {
        active?.classList.remove('now');
        neck?.point(-1);
        at=-1;
        roll.move(from,false);
        group.classList.remove('playing');
        play.textContent='▶  Play';
        pressed(play,false);
      }
      session={play,gain,reset,seek,interval:setInterval(schedule,25)};
      schedule();
      follow();
    }
    if (!list.some(isNote)) play.disabled=true;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  document.addEventListener('keydown',e=>{if(e.key==='Escape') {stop(); library(false);}});

  // Keep the list small even when a search matches thousands of entries.
  const compact = matchMedia('(max-width: 860px)');
  function library(open) {
    $('catalog').classList.toggle('expanded',open);
    $('browse').setAttribute('aria-expanded',String(open));
    if (open && compact.matches) {
      $('browse').scrollIntoView({block:'start',behavior:'instant'});
      results();
    }
  }
  $('browse').onclick=()=>library(!$('catalog').classList.contains('expanded'));
  for (const style of [...new Set(catalog.map(t=>t.style))].sort())
    $('style').add(new Option(style,style));
  function matches() {
    const words=$('query').value.trim().split(/\s+/).map(normalize);
    const filters=['style','collection','level'].map(k=>[k,$(k).value]).filter(([,v])=>v);
    return catalog.filter(t=>(!onlySaved || saved.has(t.id)) &&
      filters.every(([k,v])=>t[k]===v) &&
      words.every(w=>t.search.includes(w)));
  }
  function results() {
    const list=$('results');
    const pages=Math.ceil(filtered.length/pageSize);
    page=Math.min(page,Math.max(0,pages-1));
    $('total').textContent=filtered.length.toLocaleString('en-US')+(filtered.length===1?' melody':' melodies');
    $('prev').disabled=page===0;
    $('next').disabled=page+1>=pages;
    $('pages').hidden=pages<=1;
    const jump=el('input');
    Object.assign(jump,{type:'number',min:1,max:Math.max(pages,1),value:page+1});
    jump.setAttribute('aria-label','Go to results page');
    const go=()=>{
      const dest=Math.floor(Number(jump.value));
      if(dest>=1 && dest<=pages && dest!==page+1) { page=dest-1;results(); }
      else jump.value=page+1;
    };
    jump.onchange=go;
    jump.onkeydown=e=>{if(e.key==='Enter')go();};
    $('pages').querySelector('span').replaceChildren('Page ',jump,' of '+pages);
    $('reset').hidden=!onlySaved&&!['query','style','level','collection'].some(k=>$(k).value);
    pressed($('saved'),onlySaved);
    list.replaceChildren();
    if (!filtered.length) list.append(el('p','empty',onlySaved && !saved.size?
      'Use ☆ Save on a melody to keep it here.':'No matches. Try a shorter search or clear the filters.'));
    let section;
    for(const t of filtered.slice(page*pageSize,(page+1)*pageSize)) {
      if(section!==t.collection) {
        section=t.collection;
        list.append(el('div','group-name',section));
      }
      const row=button('',()=>choose(t));
      row.className='track';
      if (current===t) row.setAttribute('aria-current','true');
      const detail=el('span');
      detail.append(el('strong','',t.title),el('small','',t.artist));
      row.append(detail,el('span','arrow',saved.has(t.id)?'★':'›'));
      list.append(row);
    }
    $('random').disabled=filtered.length===0;
    for (const id of ['back','forward']) $(id).disabled=filtered.length===0 || filtered.length===1 && current===filtered[0];
    list.scrollTop=0;
    const selected=list.querySelector('[aria-current]');
    if(selected && selected.offsetTop+selected.offsetHeight>list.clientHeight)
      list.scrollTop=selected.offsetTop-list.clientHeight/2;
  }
  function filter(keep=false) {
    filtered=matches();
    page=keep?Math.max(0,Math.floor(filtered.indexOf(current)/pageSize)):0;
    results();
  }
  function resetFilters() {
    for(const k of ['query','level','collection','style']) $(k).value='';
    onlySaved=false;
    filter();
  }
  for(const k of ['query','level','collection','style']) $(k).oninput=()=>filter();
  $('query').onkeydown=e=>{if(e.key==='Enter' && filtered.length)choose(filtered[0]);};
  $('prev').onclick=()=>{page--;results();};
  $('next').onclick=()=>{page++;results();};
  $('reset').onclick=resetFilters;
  $('saved').onclick=()=>{onlySaved=!onlySaved; filter();};
  function showSave() {
    const yes=saved.has(current.id);
    pressed($('save'),yes);
    $('save').textContent=yes?'★ Saved':'☆ Save';
  }
  $('save').onclick=()=>{
    if(saved.has(current.id))saved.delete(current.id);else saved.add(current.id);
    save('saved',[...saved]);
    showSave();
    filter(true);
  };
  function analysis(t) {
    const {list,bar}=grid(t);
    const notes=list.filter(isNote), midi=notes.map(pitch);
    const min=Math.min(...midi),max=Math.max(...midi);
    const first=notes[0],last=notes.at(-1), peak=notes[midi.indexOf(max)];
    const peakBar=1+Math.floor(list.indexOf(peak)/bar);
    const j=midi.findIndex((p,i)=> i && Math.abs(midi[i-1]-p)>=5);
    const anchor=notes.find((n,i)=>n===notes[i+1]);
    if (anchor) return ['Repeated notes','Listen for the repeated '+noteName(anchor)+' on string '+(strings.indexOf(anchor[0])+1)+'. Keep the picking hand moving as the fretting hand stays still.',
      'Replace one repeated '+noteName(anchor)+' with a rest. Can you still sing the rhythm?'];
    if(j>0)return ['Hear the leap','Find the jump from '+noteName(notes[j-1])+' to '+noteName(notes[j])+'. Play those two frets by themselves, then play the surrounding notes.',
      'Sing the jump first. Fill the space between the two pitches with a passing note on the way back.'];
    return ['Trace the shape','The line starts on '+noteName(first)+' and reaches its highest pitch, '+noteName(peak)+', in bar '+peakBar+'. The total range is '+(max-min)+' semitones.',
      first===last?'End one step above the opening pitch instead. Does the phrase feel finished?':'End on '+noteName(first)+' instead of '+noteName(last)+' and compare.'];
  }
  function showSong(t) {
    current=t;
    $('tags').replaceChildren(...[t.style,t.level,t.collection].map(v=>el('span','',v)));
    $('song').textContent=t.title;
    $('artist').textContent=t.artist;
    const [idea,listen,task]=t.listen?['Listen for the hook',t.listen,t.task]:analysis(t);
    $('idea').textContent=idea;
    $('listen').textContent=listen;
    $('try').textContent=task;
    const ref=t.ref || (t.collection==='Hit archive'?'https://picaxe.com/rtttl-ringtones-for-tune-command/':'');
    $('reference').hidden=!ref;
    $('reference').href=ref;
    $('origin').textContent=t.collection==='Hit archive'?'Simplified from a ringtone melody. The practice grid and suggested tempo may differ from the recording.':'Short arrangement · practice tempo';
    showSave();
    player($('song-player'),t);
    save('recent',t.id);
  }
  function choose(t) {
    stop();
    showSong(t);
    history.replaceState(null,'','#play/'+t.id);
    filter(true);
    library(false);
    if(compact.matches) {
      $('browse').scrollIntoView({block:'start',behavior:'instant'});
      $('song').focus({preventScroll:true});
    } else if ($('song').getBoundingClientRect().top<0) {
      document.querySelector('#play .sheet').scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function skip(by) {
    const i=filtered.indexOf(current);
    choose(filtered[(i<0?(by===1?0:filtered.length-1):i+by+filtered.length)%filtered.length]);
  }
  $('back').onclick=()=>skip(-1);
  $('forward').onclick=()=>skip(1);
  $('random').onclick=()=>{
    const options=filtered.length>1 ? filtered.filter(t=>t!==current):filtered;
    choose(options[Math.floor(Math.random()*options.length)]);
  };
  // Each lesson connects an audible example to a concrete writing exercise.
  const lessons=[
    ['Start with a rhythm','Play one note three times. Leave half a beat of silence and answer with two quicker strokes. Tap the whole thing on the guitar body. If you can recognise it without pitch, you have a useful rhythm.',
      'Under Pressure','Make a motif with just two different pitches. Change the gaps on the second pass.'],
    ['Choose a small pool of notes','Over C major, start with C, E and G. Use D to connect C to E and A to reach G from above. On the top two strings try B1, B3, e0, e3 and e5. Play the chord first, then sing your landing note.',
      'Ode to Joy','Start on E. Stay within those five notes and repeat each pitch where the line turns.'],
    ['Give the line a shape','Draw a hill with your finger. Let the melody follow it. Repeat a low pitch, leap once, then walk back down in small steps. Save the top note for the word or beat you want to emphasise.',
      'Seven Nation Army','Sing the outline, then use the lab to turn the climb into a fall.'],
    ['Make a question and an answer','Write a bar over Am. End on B and leave it hanging. Play the same opening again, this time holding A. The second version completes a thought that the first left open.',
      'Happy Birthday','Keep the first half of each bar identical. Change only the last two notes.'],
    ['Move with the chords','Play Dm for one bar and B♭ for the next. Land on D, F or A over Dm and B♭, D or F over B♭. Hold F through both bars, then try moving A up one fret to B♭ at the change. Listen to the difference between staying still and moving.',
      'Careless Whisper','Outline each chord from top to bottom. Keep the rhythm identical when the chord changes.'],
    ['Develop a hook over four bars','Try A, A, B, A′. Play your motif twice. In bar three, give the listener a break with a shorter reply. Bring the opening rhythm back in bar four with a new final note. Leave room for the first note of the next loop.',
      'Around the World','In the lab, compare a higher sequence with a backwards answer. Pick the version you can hum after a pause.']
  ];
  // Bar pairs illustrate the writing move without leaving the lesson.
  const demos = [
    ['G2G2G2-G2-G2-|G2G2G2-B1-G2-', 'Hear how the same taps turn into a hook when one pitch changes.'],
    ['e0.e0.e3.e5.|e0.e0.B3.B1.', 'Sing E twice. Compare climbing to A with falling to C.'],
    ['A3A3G0.D3D2D0A3|A3A3G2.D3D2D0A3', 'The second jump is two frets higher. Which peak is easier to sing?'],
    ['G2B1e0.B0...|G2B1e0.G2...', 'The same start lands first on B, then on A. Hum a low A underneath.'],
    ['D0D3G2.D3...|A1D0D3.G3...', 'Strum D minor under bar one and B♭ under bar two. Listen for F in both.'],
    ['A0A0-A3D2...|A0A0-A3D2...|D3.D2.----|A0A0-A3A0...', 'Count the empty beats before the opening rhythm comes back.']
  ];
  lessons.forEach(([title,copy,example,task],i)=>{
    const card=el('article','paper lesson');
    const t=catalog.find(t=>t.title===example);
    const link=el('a','',example+' →');
    link.href='#play/'+t.id;
    link.onclick=resetFilters;
    const demo=el('details','demo');
    const box=el('div');
    demo.append(el('summary','','Play the exercise'),el('p','',demos[i][1]),box);
    demo.ontoggle=()=>{
      if(demo.open) {
        stop();
        player(box,{tab:demos[i][0],steps:8,bpm:82,meter:'4/4'});
      } else if(session && box.contains(session.play)) stop();
    };
    card.append(el('span','step','0'+(i+1)),el('h3','',title),el('p','',copy),el('p','exercise',task),demo,link);
    $('lessons').append(card);
  });
  const initial=['B1','.','B3','e0','-','e3','e0','.'];
  let seed=fit(read('motif',initial)), variation='New ending';
  function position(n) {
    // Keep the new line on the first five frets whenever possible.
    const v=Math.max(tuning.at(-1),Math.min(tuning[0]+12,n));
    const i=tuning.findIndex(root=>root<=v);
    return strings[i]+(v-tuning[i]);
  }
  function change(fn) {
    return seed.map(t=>isNote(t)?position(fn(pitch(t))):t);
  }
  const transforms={
    'New ending':['Land on the opening pitch to close the phrase.',()=>{
      const answer=[...seed];
      const last=answer.findLastIndex(isNote);
      if(last>=0)answer[last]=seed.find(isNote);
      return answer;
    }],
    'Repeat':['Keep the notes and timing exactly the same.',()=>seed.slice()],
    'Sequence':['Repeat the shape two frets higher.',()=>change(n=>n+2)],
    'Mirror':['Reverse the direction of every interval around the opening pitch.',()=>{
      const pivot=seed.find(isNote);
      return pivot?change(n=>2*pitch(pivot)-n):seed.slice();
    }],
    'Backwards':['Reverse the order of the pitches, keeping the rhythm in place.',()=>{
      const notes=seed.filter(isNote);
      return seed.map(t=>isNote(t)?notes.pop():t);
    }],
    'Delay':['Leave the first eighth empty. Shift the phrase right by one slot and trim its tail.',()=>['-',...seed.slice(0,7)]],
    'Fragment':['Play just the first half, then repeat those four slots.',()=>[...seed.slice(0,4),...seed.slice(0,4)]]
  };
  function lab() {
    stop();
    $('editor').replaceChildren();
    seed.forEach((value,i)=>{
      const label=el('label','',i%2?'&':i/2+1);
      const input=el('select');
      input.setAttribute('aria-label','Step '+(i+1));
      input.add(new Option('Rest','-'));
      if (i && seed[i-1]!=='-') input.add(new Option('Hold','.'));
      else if(value==='.') value=seed[i]='-';
      for(let n=tuning.at(-1);n<=tuning[0]+12;n++) {
        const pos=position(n);
        input.add(new Option(names[0][n%12]+(Math.floor(n/12)-1),pos));
      }
      input.value=value;
      input.onchange=()=>{
        seed[i]=input.value;
        lab();
        $('editor').querySelectorAll('select')[i].focus();
        if(isNote(seed[i]))audition(seed[i]);
      };
      label.append(input);
      $('editor').append(label);
    });
    save('motif',seed);
    for(const b of $('transforms').children)pressed(b,b.textContent===variation);
    const [explain,fn]=transforms[variation];
    const answer=fn();
    $('explain').textContent=!seed.some(isNote)?'Choose a note in at least one step to start.':
      explain+(variation==='New ending'&&seed.join()===answer.join()?' Your motif already lands on that note.':'')+
      (variation==='Sequence'||variation==='Mirror'?(bass?' The range here is E1 to G3.':' The guitar range here is E2 to E5.')+' Notes outside it stop at the edge.':'');
    player($('lab-player'),{fitted:true,steps:8,tab:seed.join('')+answer.join(''),meter:'4/4',bpm:92});
  }
  for(const name in transforms)$('transforms').append(button(name,()=>{variation=name;lab();}));
  $('restore').onclick=()=>{seed=fit(initial);variation='New ending';$('seed').textContent='Your motif';lab();};
  $('remix').onclick=()=>{
    const {list,steps}=grid(current);
    const span=steps/8;
    const first=list.findIndex(isNote);
    const offset=Math.floor(first/(span*8))*span*8;
    seed=Array.from({length:8},(_,i)=>{
      const pair=list.slice(offset+i*span,offset+(i+1)*span);
      const note=pair.find(isNote);
      return note?position(pitch(note)):pair[0]||'-';
    });
    variation='Sequence';
    $('seed').textContent=current.title+' · eighth-note sketch';
  };
  function route() {
    stop();
    const [key,id]=location.hash.slice(1).split('/');
    const mode=['write','lab'].includes(key)?key:'play';
    for (const a of $('sections').children) {
      const area=a.hash.slice(1);
      $(area).hidden=area!==mode;
      if (area===mode)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    if(mode==='play') {
      const slug=id || current?.id || read('recent','');
      const tune=catalog.find(t=>t.id===slug)||catalog[0];
      if(tune!==current) {
        showSong(tune);
        if(!matches().includes(tune))resetFilters();
      }
      filter(true);
      library(false);
    }
    if(mode==='lab')lab();
  }
  window.addEventListener('hashchange',()=>{route();$('sections').scrollIntoView({block:'start',behavior:'instant'});});
  route();
})();
