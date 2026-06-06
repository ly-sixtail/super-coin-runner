// ══════════════════════════════════════════════════
//  Supabase 설정  ←  여기에 본인 값을 입력하세요
// ══════════════════════════════════════════════════
const SUPABASE_URL      = 'https://pnqpzvfadsftjdqkqgwj.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_rwB_A_6NYYSy92qAqZHDzQ_sTYXzR97';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ══════════════════════════════════════════════════
//  Supabase 프로필 동기화
// ══════════════════════════════════════════════════

/** DB에서 프로필 불러오기. 없으면 기본값 반환 */
async function loadProfileFromDB(nick) {
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .eq('nickname', nick)
    .single();
  if (error || !data) return null;
  return {
    coins:    data.coins,
    hiScore:  data.hi_score,
    charIdx:  data.char_idx,
    owned:    new Set(data.owned_items || []),
    eq:       data.equipped_items || defaultEq(),
  };
}

/** 현재 프로필을 DB에 저장/업데이트 */
async function saveProfileToDB(nick, prof) {
  const row = {
    nickname:       nick,
    coins:          prof.coins,
    hi_score:       prof.hiScore,
    char_idx:       prof.charIdx,
    owned_items:    [...prof.owned],
    equipped_items: prof.eq,
    updated_at:     new Date().toISOString(),
  };
  await sb.from('profiles').upsert(row, { onConflict: 'nickname' });
}

// ══════════════════════════════════════════════════
//  게임 코드 (수정 없음)
// ══════════════════════════════════════════════════

const canvas = document.getElementById('gc');
const ctx    = canvas.getContext('2d');
const W = canvas.width, H = canvas.height, GY = 440;
const FPS = 60;

// ── 배경 이미지 ──────────────────────────────────
const bgImg = new Image();
bgImg.src = 'field.jpg';
const bgImg2 = new Image();
bgImg2.src = 'field2.jpg';
const beachImg1 = new Image();
beachImg1.src = 'beach1.jpg';
const beachImg15 = new Image();
beachImg15.src = 'beach1-5.jpg';
const beachImg2 = new Image();
beachImg2.src = 'beach2.jpg';
const jungleImg = new Image(); jungleImg.src = 'jungle.jpg';
const arcticImg = new Image(); arcticImg.src = 'arctic.jpg';
const desertImg = new Image(); desertImg.src = 'desert.jpg';
const skyImg    = new Image(); skyImg.src    = 'sky.jpg';

// ── 프로필 저장소 ────────────────────────────────
const profiles = new Map();
let curNick = '', curProf = null;
let loginTime = 0; // 로그인 시각 (ms)
const TRIAL_MS = 10 * 60 * 1000; // 10분 무료 체험
function isTrialActive() { return loginTime > 0 && Date.now() - loginTime < TRIAL_MS; }
let running = false, score = 0, totalCoins = 0, sesCoins = 0, hiScore = 0;
let frame = 0, spd = 4, charIdx = 0, bgX = 0;
let obs = [], coins = [], parts = [], clouds = [], bgBirds = [], rainDrops = [], shootingStars = [];

// ── 월드 선택 ────────────────────────────────────
let worldMode = 'normal'; // 'normal' | 'beach'

// ── 배경 시간대 시스템 ───────────────────────────
const BG_THEMES = [
  {name:'낮',    sky0:'#5cf', sky1:'#aef', gnd:'#5a3', hill:'#3a8', dot:'#2c6', stars:false, sun:true,  moon:false, rain:false},
  {name:'🌅 아침', sky0:'#f74', sky1:'#fdb', gnd:'#4a3', hill:'#375', dot:'#264', stars:false, sun:true,  moon:false, rain:false},
  {name:'☀ 맑은낮',sky0:'#27f',sky1:'#5ce', gnd:'#5b4', hill:'#3b9', dot:'#2c7', stars:false, sun:true,  moon:false, rain:false},
  {name:'🌇 저녁', sky0:'#f83', sky1:'#fc9', gnd:'#3a2', hill:'#2a5', dot:'#193', stars:false, sun:true,  moon:false, rain:false},
  {name:'🌆 노을', sky0:'#b02', sky1:'#f52', gnd:'#2a1', hill:'#193', dot:'#082', stars:false, sun:false, moon:false, rain:false},
  {name:'🌙 밤',   sky0:'#001229',sky1:'#011a3a',gnd:'#112',hill:'#124',dot:'#0a2',stars:true, sun:false, moon:true,  rain:false},
  {name:'🌄 새벽', sky0:'#0a0420',sky1:'#322060',gnd:'#232',hill:'#1a4',dot:'#0a2',stars:true, sun:false, moon:true,  rain:false},
  {name:'🌧 비',   sky0:'#334',   sky1:'#557',   gnd:'#3a3',hill:'#2a5',dot:'#1a3',stars:false,sun:false, moon:false, rain:true},
];
const BEACH_THEMES = [
  {name:'🌊 맑은 해변',  sky0:'#5cf', sky1:'#8ef', beach:true, stars:false, sun:true,  moon:false, rain:false, oc0:'#1a9ad4', oc1:'#0066aa'},
  {name:'🌅 아침 해변',  sky0:'#f74', sky1:'#fca', beach:true, stars:false, sun:true,  moon:false, rain:false, oc0:'#e07010', oc1:'#903000'},
  {name:'☀ 한낮 해변',  sky0:'#28f', sky1:'#5cf', beach:true, stars:false, sun:true,  moon:false, rain:false, oc0:'#0090d0', oc1:'#004488'},
  {name:'🌇 저녁 해변',  sky0:'#f82', sky1:'#fc8', beach:true, stars:false, sun:true,  moon:false, rain:false, oc0:'#c04010', oc1:'#702000'},
  {name:'🌆 노을 해변',  sky0:'#b02', sky1:'#f52', beach:true, stars:false, sun:false, moon:false, rain:false, oc0:'#801020', oc1:'#400010'},
  {name:'🌙 밤 해변',   sky0:'#001229',sky1:'#011a3a',beach:true,stars:true,sun:false, moon:true,  rain:false, oc0:'#0a1a3a', oc1:'#000e20'},
  {name:'🌧 비 해변',   sky0:'#334',   sky1:'#557', beach:true, stars:false, sun:false, moon:false, rain:true,  oc0:'#334455', oc1:'#222233'},
];

const THEME_ORDER = [1,2,3,4,5,6,5,4,3,2];
const BEACH_ORDER = [1,2,3,4,5,6,1,2,3,4];
let curTheme = BG_THEMES[0];
let lastMilestone = 0;
let themeNotifText = '';
let themeNotifAlpha = 0;

const STARS = Array.from({length:22},(_,i)=>({
  x: (i*137.5)%W, y: 8+((i*53)%65), r: i%4===0?2:1.2
}));

const MILESTONES = [
  {at:20}, {at:40}, {at:60}, {at:80}, {at:100},
  {at:120}, {at:150}, {at:170}, {at:190}, {at:210},
  {at:230}, {at:250}, {at:280}, {at:300}, {at:320},
];
const NORM_THEMES_ORDER = [1,2,3,4,5,6,7,1,2,3,4,5,6,1,2];
const BEACH_THEMES_ORDER = [1,2,3,4,5,6,6,1,2,3,4,5,6,1,2];

function getThemeAtStep(step) {
  if (worldMode === 'beach') {
    const idx = BEACH_THEMES_ORDER[step % BEACH_THEMES_ORDER.length];
    return BEACH_THEMES[idx % BEACH_THEMES.length];
  } else {
    const idx = NORM_THEMES_ORDER[step % NORM_THEMES_ORDER.length];
    return BG_THEMES[idx % BG_THEMES.length];
  }
}

function checkThemeMilestone() {
  for (let i = 0; i < MILESTONES.length; i++) {
    const m = MILESTONES[i];
    if (sesCoins === m.at && m.at > lastMilestone) {
      lastMilestone = m.at;
      if (m.at >= 60 && Math.random() < 0.25) {
        curTheme = worldMode==='beach' ? BEACH_THEMES[6] : BG_THEMES[7];
      } else {
        curTheme = getThemeAtStep(i);
      }
      themeNotifText = curTheme.name + ' (' + sesCoins + '코인)';
      themeNotifAlpha = 1.0;
      return;
    }
  }
}

function updateRain() {
  if (!curTheme.rain) { if(rainDrops.length>0) rainDrops=[]; return; }
  if (rainDrops.length===0) {
    for(let i=0;i<80;i++) rainDrops.push({x:Math.random()*W, y:Math.random()*GY, sp:7+Math.random()*5});
  }
  rainDrops.forEach(d=>{d.y+=d.sp;d.x-=1.5;if(d.y>GY){d.y=-8;d.x=Math.random()*W;}if(d.x<0)d.x=W;});
}
function drawRain() {
  if (!curTheme.rain||!rainDrops.length) return;
  ctx.strokeStyle='rgba(160,200,255,0.45)';ctx.lineWidth=1.2;
  rainDrops.forEach(d=>{ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-2,d.y+11);ctx.stroke();});
  ctx.fillStyle='rgba(160,200,255,0.25)';
  rainDrops.filter((_,i)=>i%5===0).forEach(d=>{
    if(d.y>GY-12){ctx.beginPath();ctx.ellipse(d.x,GY+1,3,1,0,0,Math.PI*2);ctx.fill();}
  });
}
function drawStars() {
  // 성운 글로우
  const neb=ctx.createRadialGradient(W*0.35,25,0,W*0.35,25,130);
  neb.addColorStop(0,'rgba(50,25,90,0.13)');neb.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=neb;ctx.fillRect(0,0,W,GY);
  // 별 본체
  STARS.forEach((s,i)=>{
    const alpha=0.5+Math.sin(frame*0.04+i*0.9)*0.4;
    const sz=i%5===0?s.r*1.8:s.r;
    if(i%6===0){
      ctx.fillStyle=`rgba(255,255,220,${alpha*0.4})`;
      ctx.fillRect(s.x-sz*2.5,s.y-0.5,sz*5,1);
      ctx.fillRect(s.x-0.5,s.y-sz*2.5,1,sz*5);
    }
    ctx.fillStyle=`rgba(255,255,220,${alpha})`;
    ctx.beginPath();ctx.arc(s.x,s.y,sz,0,Math.PI*2);ctx.fill();
  });
  // 별똥별
  if(Math.random()<0.004&&shootingStars.length<3)
    shootingStars.push({x:Math.random()*W,y:Math.random()*55,vx:-11-Math.random()*7,vy:4+Math.random()*3,life:25+Math.random()*15});
  for(let i=shootingStars.length-1;i>=0;i--){
    const s=shootingStars[i];
    s.x+=s.vx;s.y+=s.vy;s.life--;
    if(s.life<=0){shootingStars.splice(i,1);continue;}
    const al=s.life/40;
    const tail=ctx.createLinearGradient(s.x,s.y,s.x-s.vx*4,s.y-s.vy*4);
    tail.addColorStop(0,`rgba(255,255,255,${al})`);tail.addColorStop(1,'rgba(255,255,255,0)');
    ctx.strokeStyle=tail;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.lineTo(s.x-s.vx*4,s.y-s.vy*4);ctx.stroke();
    ctx.fillStyle=`rgba(255,255,255,${al})`;
    ctx.beginPath();ctx.arc(s.x,s.y,2,0,Math.PI*2);ctx.fill();
  }
}
function drawSun() {
  const sx=((W*0.75-bgX*0.04+W*2)%(W*2))-W*0.5;
  if(sx<-70||sx>W+70)return;
  // 회전 광선
  ctx.save();ctx.translate(sx,38);
  const rot=frame*0.004;
  for(let i=0;i<16;i++){
    const a=rot+i*(Math.PI*2/16);
    const len=i%2===0?65:48;
    const al=0.06+Math.sin(frame*0.03+i*0.7)*0.025;
    ctx.strokeStyle=`rgba(255,240,80,${al})`;
    ctx.lineWidth=i%2===0?4:2.5;
    ctx.beginPath();ctx.moveTo(Math.cos(a)*20,Math.sin(a)*20);ctx.lineTo(Math.cos(a)*len,Math.sin(a)*len);ctx.stroke();
  }
  ctx.restore();
  // 글로우 레이어
  ctx.fillStyle='rgba(255,240,80,0.08)';ctx.beginPath();ctx.arc(sx,38,55,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(255,240,80,0.14)';ctx.beginPath();ctx.arc(sx,38,38,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fffaaa';ctx.beginPath();ctx.arc(sx,38,22,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ffe040';ctx.beginPath();ctx.arc(sx,38,14,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(255,255,210,0.85)';ctx.beginPath();ctx.arc(sx,38,7,0,Math.PI*2);ctx.fill();
}
function drawMoon() {
  const mx=((W*0.6-bgX*0.025+W*2)%(W*2))-W*0.5;
  if(mx<-55||mx>W+55)return;
  // 달 글로우
  ctx.fillStyle='rgba(220,220,160,0.07)';ctx.beginPath();ctx.arc(mx,32,30,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(220,220,160,0.05)';ctx.beginPath();ctx.arc(mx,32,23,0,Math.PI*2);ctx.fill();
  // 달 본체
  ctx.fillStyle='#ddddb0';ctx.beginPath();ctx.arc(mx,32,14,0,Math.PI*2);ctx.fill();
  // 초승달 그림자
  ctx.fillStyle=curTheme.sky0;ctx.beginPath();ctx.arc(mx+5,30,11,0,Math.PI*2);ctx.fill();
  // 크레이터 (그림자 밖에만)
  [{dx:-3,dy:4,r:2.2},{dx:5,dy:-3,r:1.5},{dx:-5,dy:-2,r:1.3},{dx:2,dy:6,r:1.8}].forEach(c=>{
    const cx2=mx+c.dx,cy2=32+c.dy;
    if(Math.hypot(cx2-(mx+5),cy2-30)<10.5)return;
    ctx.fillStyle='rgba(160,160,80,0.4)';ctx.beginPath();ctx.arc(cx2,cy2,c.r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(130,130,55,0.3)';ctx.lineWidth=0.8;ctx.beginPath();ctx.arc(cx2,cy2,c.r,0,Math.PI*2);ctx.stroke();
  });
}

// ── 소리 시스템 (Web Audio API) ──────────────────
let audioCtx = null;
let sndBirdTimer  = 700;
let sndWaveTimer  = 350;
let sndRainTimer  = 420;

function getAC() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){}
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playCoin() {
  const ac=getAC(); if(!ac) return;
  const osc=ac.createOscillator(), g=ac.createGain();
  osc.connect(g); g.connect(ac.destination);
  osc.type='sine';
  osc.frequency.setValueAtTime(880, ac.currentTime);
  osc.frequency.setValueAtTime(1320, ac.currentTime+0.06);
  g.gain.setValueAtTime(0.22, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime+0.22);
  osc.start(); osc.stop(ac.currentTime+0.22);
}

function playGameOver() {
  const ac=getAC(); if(!ac) return;
  [440,370,300,220].forEach((f,i)=>{
    const osc=ac.createOscillator(), g=ac.createGain();
    osc.connect(g); g.connect(ac.destination);
    osc.type='square'; osc.frequency.value=f;
    const t=ac.currentTime+i*0.18;
    g.gain.setValueAtTime(0.12,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.22);
    osc.start(t); osc.stop(t+0.22);
  });
}

function playBird() {
  const ac=getAC(); if(!ac) return;
  const osc=ac.createOscillator(), g=ac.createGain();
  osc.type='sine'; osc.connect(g); g.connect(ac.destination);
  const b=1800+Math.random()*600;
  osc.frequency.setValueAtTime(b, ac.currentTime);
  osc.frequency.setValueAtTime(b*1.35, ac.currentTime+0.07);
  osc.frequency.setValueAtTime(b*0.85, ac.currentTime+0.14);
  osc.frequency.setValueAtTime(b*1.2, ac.currentTime+0.2);
  g.gain.setValueAtTime(0.09, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime+0.3);
  osc.start(); osc.stop(ac.currentTime+0.3);
}

function playWave() {
  const ac=getAC(); if(!ac) return;
  const size=Math.floor(ac.sampleRate*1.4);
  const buf=ac.createBuffer(1,size,ac.sampleRate);
  const d=buf.getChannelData(0);
  for(let i=0;i<size;i++) d[i]=(Math.random()*2-1)*Math.sin(i/size*Math.PI*1.8);
  const src=ac.createBufferSource(), g=ac.createGain(), flt=ac.createBiquadFilter();
  flt.type='lowpass'; flt.frequency.value=320;
  src.buffer=buf; src.connect(flt); flt.connect(g); g.connect(ac.destination);
  g.gain.setValueAtTime(0.0,ac.currentTime);
  g.gain.linearRampToValueAtTime(0.2,ac.currentTime+0.3);
  g.gain.setValueAtTime(0.2,ac.currentTime+0.8);
  g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+1.5);
  src.start(); src.stop(ac.currentTime+1.5);
}

function playRainDrop() {
  const ac=getAC(); if(!ac) return;
  const osc=ac.createOscillator(), g=ac.createGain();
  osc.type='sine'; osc.connect(g); g.connect(ac.destination);
  const f=500+Math.random()*700;
  osc.frequency.setValueAtTime(f,ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(f*0.35,ac.currentTime+0.09);
  g.gain.setValueAtTime(0.06,ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.11);
  osc.start(); osc.stop(ac.currentTime+0.11);
}

function playJump() {
  const ac=getAC(); if(!ac) return;
  const osc=ac.createOscillator(), g=ac.createGain();
  osc.type='sine'; osc.connect(g); g.connect(ac.destination);
  osc.frequency.setValueAtTime(180,ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(380,ac.currentTime+0.1);
  g.gain.setValueAtTime(0.06,ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.13);
  osc.start(); osc.stop(ac.currentTime+0.13);
}

// ── 배경음악 (BGM) ────────────────────────────────
let bgmOn = false;
let bgmGain = null;
let bgmTime = 0;
let bgmBeat = 0;
const BEAT = 60/158;

const BGM_MEL = [
  [784,0.5],[659,0.5],[523,1],[587,0.5],[659,0.5],
  [784,0.5],[880,0.5],[784,1],[659,0.5],[523,0.5],
  [523,0.5],[659,0.5],[784,0.5],[659,0.5],[523,0.5],[440,0.5],[523,0.5],[0,0.5],
  [659,1],[784,1],[880,1],[0,1],
  [880,0.5],[784,0.5],[659,1],[784,0.5],[659,0.5],
  [523,0.5],[659,0.5],[784,0.5],[880,0.5],[784,0.5],[659,0.5],[523,0.5],[440,0.5],
  [523,0.5],[659,0.5],[784,0.5],[659,0.5],[523,0.5],[587,0.5],[659,0.5],[0,0.5],
  [784,1],[659,1],[523,1],[523,1],
  [659,0.5],[784,0.5],[880,0.5],[1047,0.5],[880,0.5],[784,0.5],[659,0.5],[523,0.5],
  [784,0.5],[0,0.5],[659,0.5],[0,0.5],[523,1],[587,0.5],[659,0.5],
  [784,2],[659,0.5],[523,0.5],[440,0.5],[523,0.5],
  [523,4],
];
const BGM_BASS = [
  [262,2],[196,2],[262,2],[330,2],
  [262,2],[196,2],[220,2],[262,2],
  [330,2],[262,2],[196,2],[262,2],
  [392,2],[330,2],[262,2],[196,2],
  [262,2],[330,2],[392,2],[330,2],
  [262,2],[196,2],[220,2],[262,2],
];

let bgmMelBeat = 0, bgmBassBeat = 0, bgmMelTime = 0, bgmBassTime = 0;

function startBgMusic() {
  const ac = getAC(); if(!ac || bgmOn) return;
  bgmOn = true;
  bgmGain = ac.createGain();
  bgmGain.gain.value = 0.055;
  bgmGain.connect(ac.destination);
  bgmMelBeat=0; bgmBassBeat=0;
  bgmMelTime = ac.currentTime+0.15;
  bgmBassTime = ac.currentTime+0.15;
  scheduleBGM();
}

function stopBgMusic() {
  bgmOn = false;
  if(bgmGain) { try{bgmGain.gain.setValueAtTime(0, getAC()?.currentTime||0); bgmGain.disconnect();}catch(e){} bgmGain=null; }
}

function scheduleBGM() {
  if(!bgmOn) return;
  const ac = getAC(); if(!ac) return;
  const ahead = 0.6;
  const now = ac.currentTime;

  while(bgmMelTime < now + ahead) {
    const [freq, dur] = BGM_MEL[bgmMelBeat % BGM_MEL.length];
    if(freq > 0 && bgmGain) {
      const osc=ac.createOscillator(), g=ac.createGain();
      osc.type='square'; osc.frequency.value=freq;
      osc.connect(g); g.connect(bgmGain);
      g.gain.setValueAtTime(0.55, bgmMelTime);
      g.gain.exponentialRampToValueAtTime(0.001, bgmMelTime+dur*BEAT*0.88);
      osc.start(bgmMelTime); osc.stop(bgmMelTime+dur*BEAT);
    }
    bgmMelTime += dur*BEAT;
    bgmMelBeat++;
  }

  while(bgmBassTime < now + ahead) {
    const [freq, dur] = BGM_BASS[bgmBassBeat % BGM_BASS.length];
    if(freq > 0 && bgmGain) {
      const osc=ac.createOscillator(), g=ac.createGain();
      osc.type='triangle'; osc.frequency.value=freq;
      osc.connect(g); g.connect(bgmGain);
      g.gain.setValueAtTime(0.35, bgmBassTime);
      g.gain.exponentialRampToValueAtTime(0.001, bgmBassTime+dur*BEAT*0.75);
      osc.start(bgmBassTime); osc.stop(bgmBassTime+dur*BEAT);
    }
    bgmBassTime += dur*BEAT;
    bgmBassBeat++;
  }

  setTimeout(scheduleBGM, 200);
}

function updateSounds() {
  if(!running) return;
  sndBirdTimer--; sndWaveTimer--; sndRainTimer--;
  if(sndBirdTimer<=0) {
    if(!curTheme.rain && !curTheme.beach && Math.random()<0.65) playBird();
    sndBirdTimer = 480+Math.floor(Math.random()*660);
  }
  if(sndWaveTimer<=0) {
    if(curTheme.beach) playWave();
    sndWaveTimer = 180+Math.floor(Math.random()*300);
  }
  if(sndRainTimer<=0) {
    if(curTheme.rain) playRainDrop();
    sndRainTimer = 180+Math.floor(Math.random()*360);
  }
}

// ── 바닷가 배경 그리기 (업그레이드) ──────────────
function drawBeach() {
  const oc0 = curTheme.oc0 || '#0a1a3a';
  const oc1 = curTheme.oc1 || '#000e20';
  // 바다 그라디언트
  const og=ctx.createLinearGradient(0,GY,0,H);
  og.addColorStop(0,oc0);og.addColorStop(0.55,oc1);og.addColorStop(1,'rgba(0,5,20,0.96)');
  ctx.fillStyle=og;ctx.fillRect(0,GY,W,H-GY);

  // 야자수 (느린 패럴랙스)
  [{ox:80,h:90},{ox:330,h:78},{ox:600,h:95},{ox:870,h:82},{ox:1130,h:88}].forEach((d,di)=>{
    const tx=((d.ox-bgX*0.16)%(W+500)+W+500)%(W+500)-250;
    if(tx<-80||tx>W+80)return;
    const isNight=curTheme.stars;
    const trunkCol=isNight?'#1a1000':'#4a3000';
    // 줄기 (곡선)
    ctx.strokeStyle=trunkCol;ctx.lineWidth=6;
    ctx.beginPath();ctx.moveTo(tx,GY+4);
    ctx.bezierCurveTo(tx+8,GY-d.h*0.38,tx+18,GY-d.h*0.7,tx+12,GY-d.h);
    ctx.stroke();
    // 코코넛
    ctx.fillStyle=isNight?'#2a1800':'#6a4000';
    ctx.beginPath();ctx.arc(tx+14,GY-d.h+4,4,0,Math.PI*2);ctx.fill();
    // 잎사귀
    const leafTx=tx+12, leafTy=GY-d.h;
    const leafPairs=[[-32,-18],[22,-14],[-22,-4],[18,-7],[-12,6],[28,3],[-4,-28]];
    leafPairs.forEach(([lx,ly],li)=>{
      const lc=isNight?(li%2===0?'#0a1e08':'#102808'):(curTheme.rain?(li%2===0?'#1a3218':'#253a20'):(li%2===0?'#2a5820':'#3a6828'));
      ctx.strokeStyle=lc;ctx.lineWidth=3.5;
      ctx.beginPath();ctx.moveTo(leafTx,leafTy);
      const ex=leafTx+lx,ey=leafTy+ly;
      ctx.bezierCurveTo(leafTx+lx*0.25,leafTy+ly*0.15,ex-lx*0.15,ey-ly*0.25,ex,ey);
      ctx.stroke();
      // 잎 가시
      ctx.strokeStyle=lc;ctx.lineWidth=1.5;
      for(let k=1;k<=3;k++){
        const t2=k/4;
        const mx2=leafTx+lx*t2*(1-0.1*t2),my2=leafTy+ly*t2;
        const nx=-(ey-leafTy)*(0.18-t2*0.04),ny=(ex-leafTx)*(0.18-t2*0.04);
        ctx.beginPath();ctx.moveTo(mx2,my2);ctx.lineTo(mx2+nx,my2+ny);ctx.stroke();
        ctx.beginPath();ctx.moveTo(mx2,my2);ctx.lineTo(mx2-nx,my2-ny);ctx.stroke();
      }
    });
  });

  // 빛 반짝임 (달/해)
  const lightX=curTheme.moon?((W*0.6-bgX*0.025+W*2)%(W*2))-W*0.5:((W*0.5-bgX*0.04+W*2)%(W*2))-W*0.5;
  if(lightX>-60&&lightX<W+60){
    for(let k=0;k<6;k++){
      const rw=32-k*4,ry=GY+5+k*11;
      const al=0.13+Math.sin(frame*0.07+k*0.6)*0.07;
      const col=curTheme.moon?`rgba(220,210,150,${Math.max(0,al)})`:`rgba(255,230,100,${Math.max(0,al)})`;
      ctx.fillStyle=col;ctx.fillRect(lightX-rw/2,ry,rw,3);
    }
  }

  const wo=(bgX*0.015)%(Math.PI*2);

  // 뒤 파도 레이어 (더 어둡고 멀리)
  const bwAlpha=curTheme.sun?0.22:0.17;
  ctx.fillStyle=`rgba(50,110,190,${bwAlpha})`;
  ctx.beginPath();ctx.moveTo(0,GY+14);
  for(let x=0;x<=W;x+=10){
    const wy=GY+14+Math.sin(x*0.017+wo*0.65)*4.5+Math.cos(x*0.028-wo)*2;
    ctx.lineTo(x,wy);
  }
  ctx.lineTo(W,GY);ctx.lineTo(0,GY);ctx.closePath();ctx.fill();

  // 앞 파도 레이어
  const waveCol=curTheme.sun?'rgba(65,150,230,0.48)':'rgba(40,85,150,0.42)';
  ctx.fillStyle=waveCol;
  ctx.beginPath();ctx.moveTo(0,GY);
  for(let x=0;x<=W;x+=6){
    const wy=GY+Math.sin(x*0.025+wo)*5+Math.sin(x*0.04-wo*1.4)*2.5;
    ctx.lineTo(x,wy);
  }
  ctx.lineTo(W,GY);ctx.closePath();ctx.fill();

  // 파도 거품선
  ctx.strokeStyle='rgba(200,235,255,0.55)';ctx.lineWidth=2.2;
  ctx.beginPath();
  for(let x=0;x<=W;x+=4){
    const wy=GY+Math.sin(x*0.025+wo)*5+Math.sin(x*0.04-wo*1.4)*2.5;
    x===0?ctx.moveTo(x,wy):ctx.lineTo(x,wy);
  }
  ctx.stroke();
  // 거품 방울
  ctx.fillStyle='rgba(255,255,255,0.3)';
  for(let x=0;x<W;x+=20){
    const wy=GY+Math.sin(x*0.025+wo)*5+Math.sin(x*0.04-wo*1.4)*2.5;
    const bub=Math.sin(x*0.09+wo*2)*0.5+0.5;
    if(bub>0.38){ctx.beginPath();ctx.arc(x+Math.sin(wo+x*0.05)*5,wy-1.5,bub*3+0.8,0,Math.PI*2);ctx.fill();}
  }

  // 모래 그라디언트
  const sg=ctx.createLinearGradient(0,GY,0,GY+16);
  sg.addColorStop(0,'#d4b878');sg.addColorStop(0.5,'#c8a870');sg.addColorStop(1,'#b09060');
  ctx.fillStyle=sg;ctx.fillRect(0,GY,W,16);
  // 모래 결
  ctx.strokeStyle='rgba(175,145,75,0.28)';ctx.lineWidth=1;
  const sandOff=bgX*0.35%16;
  for(let x=-16+sandOff;x<W+16;x+=16){ctx.beginPath();ctx.moveTo(x,GY);ctx.lineTo(x+6,GY+16);ctx.stroke();}
  // 모래 돌멩이
  ctx.fillStyle='rgba(140,110,70,0.38)';
  for(let x=0;x<W+20;x+=18){
    const dx=((x-bgX*0.3%18)+W*2)%W;
    ctx.beginPath();ctx.arc(dx,GY+8,1.2,0,Math.PI*2);ctx.fill();
  }
}

function drawThemeNotif() {
  if(themeNotifAlpha<=0)return;
  themeNotifAlpha=Math.max(0,themeNotifAlpha-0.012);
  ctx.save();ctx.globalAlpha=themeNotifAlpha;
  ctx.fillStyle='rgba(0,0,0,0.5)';ctx.fillRect(W/2-80,8,160,22);
  ctx.fillStyle='#fff';ctx.font='bold 13px Courier New';ctx.textAlign='center';
  ctx.fillText(themeNotifText,W/2,23);
  ctx.textAlign='left';ctx.restore();
}

// ── 파워업 상태 ──────────────────────────────────
let pup = {
  jump:   { active:false, framesLeft:0, boost:0 },
  shield: { active:false, framesLeft:0 },
  coin:   { active:false, framesLeft:0, mult:1 }
};

// ── 캐릭터 정의 ──────────────────────────────────
const CHARS = [
  { name:'남자1', gender:'m', skin:'#fca', hairColor:'#2a2010', hairType:'straight',      label:'직모'   },
  { name:'남자2', gender:'m', skin:'#fca', hairColor:'#3a2810', hairType:'curly',         label:'곱슬'   },
  { name:'여자1', gender:'f', skin:'#fdd', hairColor:'#1a1000', hairType:'long_straight', label:'긴직모' },
  { name:'여자2', gender:'f', skin:'#fdd', hairColor:'#5a3520', hairType:'curly_medium',  label:'곱슬'   },
];

// ── 상점 아이템 ───────────────────────────────────
const ITEMS = [
  { id:'tshirt', name:'흰 티셔츠', slot:'top',  price:0,   desc:'기본 티셔츠' },
  { id:'suit',   name:'양복',      slot:'top',  price:200, desc:'격식있는 정장' },
  { id:'hair_d', name:'기본 헤어', slot:'hair', price:0,   desc:'기본 헤어스타일' },
  { id:'hair_a', name:'헤어 변경', slot:'hair', price:30,  desc:'새로운 헤어스타일' },
  { id:'shoes_n',  name:'기본 신발',   slot:'shoes', price:0,   jumpBoost:0,  jumpSecs:0,  desc:'기본 신발' },
  { id:'shoes_3s', name:'로켓 부츠',   slot:'shoes', price:80,  jumpBoost:-6, jumpSecs:3,  desc:'3초 동안 초고점프!' },
  { id:'shoes_5s', name:'점프 부츠',   slot:'shoes', price:150, jumpBoost:-4, jumpSecs:5,  desc:'5초 동안 높은 점프' },
  { id:'shoes_10s',name:'스프링 슈즈', slot:'shoes', price:250, jumpBoost:-4, jumpSecs:10, desc:'10초 동안 높은 점프' },
  { id:'shield_n',  name:'없음',         slot:'shield', price:0,   shieldSecs:0,  desc:'방어막 없음' },
  { id:'shield_5s', name:'방어막 5초',   slot:'shield', price:200, shieldSecs:5,  desc:'5초 동안 무적!' },
  { id:'shield_7s', name:'황금 방어막',  slot:'shield', price:320, shieldSecs:7,  desc:'7초 동안 무적!' },
  { id:'shield_10s',name:'다이아 방어막',slot:'shield', price:500, shieldSecs:10, desc:'10초 동안 무적!' },
  { id:'coin_n',   name:'없음',       slot:'coinboost', price:0,   coinSecs:0,  coinMult:1, desc:'코인 부스트 없음' },
  { id:'coin_8s',  name:'코인 러시',  slot:'coinboost', price:150, coinSecs:8,  coinMult:2, desc:'8초 동안 코인 2배!' },
  { id:'coin_15s', name:'코인 피버',  slot:'coinboost', price:280, coinSecs:15, coinMult:3, desc:'15초 동안 코인 3배!' },
  // ── 배경 월드 ──
  { id:'bg_normal', name:'🌿 일반 월드',   slot:'bg', price:0,   world:'normal', desc:'기본 일반 월드 (무료)', bgIcon:'🌿' },
  { id:'bg_beach',  name:'🌊 바닷가 월드', slot:'bg', price:0,   world:'beach',  desc:'바닷가 월드 (무료)', bgIcon:'🌊' },
  { id:'bg_jungle', name:'🌴 정글 월드',   slot:'bg', price:300, world:'jungle', desc:'폭포와 신전이 있는 정글 월드', bgIcon:'🌴' },
  { id:'bg_arctic', name:'🧊 남극 월드',   slot:'bg', price:250, world:'arctic', desc:'펭귄이 사는 얼음 남극 월드', bgIcon:'🧊' },
  { id:'bg_desert', name:'🏜 사막 월드',   slot:'bg', price:200, world:'desert', desc:'피라미드가 있는 사막 월드', bgIcon:'🏜' },
  { id:'bg_sky',    name:'☁️ 하늘 위 월드',slot:'bg', price:400, world:'sky',    desc:'구름 위 떠다니는 섬 월드', bgIcon:'☁️' },
];

const SLOT_NAMES = {
  bg:'🌍 배경 월드', top:'👔 상의', hair:'💇 헤어',
  shoes:'👟 신발', shield:'🛡 방어막', coinboost:'🪙 코인부스트'
};
const PUP_SLOTS = ['shoes','shield','coinboost'];
let shopTab = 'bg';

// ── 프로필 관리 ───────────────────────────────────
function defaultEq() {
  return { top:'tshirt', hair:'hair_d', shoes:'shoes_n', shield:'shield_n', coinboost:'coin_n', bg:'bg_normal' };
}
function defaultOwned() {
  return new Set(['tshirt','hair_d','shoes_n','shield_n','coin_n','bg_normal','bg_beach']);
}
function getProfile(nick) {
  if (!profiles.has(nick)) {
    profiles.set(nick, { coins:0, hiScore:0, charIdx:0, owned:defaultOwned(), eq:defaultEq() });
  }
  return profiles.get(nick);
}
function saveProfile() {
  if (!curProf) return;
  curProf.coins = totalCoins; curProf.hiScore = hiScore; curProf.charIdx = charIdx;
  // Supabase에 비동기 저장 (게임 흐름에 영향 없음)
  saveProfileToDB(curNick, curProf).catch(console.warn);
}

// ── 로그인 (Supabase에서 불러오기) ────────────────
async function doLogin() {
  const nick = document.getElementById('nickInput').value.trim();
  if (nick.length < 2) { alert('닉네임은 2자 이상이어야 해요!'); return; }
  curNick = nick;

  // DB에서 기존 프로필 로드 시도
  const dbProf = await loadProfileFromDB(nick);
  if (dbProf) {
    profiles.set(nick, dbProf);
  }

  curProf = getProfile(nick);
  loginTime = Date.now(); // 10분 무료 체험 시작
  totalCoins = curProf.coins; hiScore = curProf.hiScore; charIdx = curProf.charIdx;
  document.getElementById('oLogin').style.display  = 'none';
  document.getElementById('oStart').style.display  = 'flex';
  document.getElementById('startNick').textContent = '👤 ' + curNick;
  document.getElementById('nickHud').innerHTML     = '👤 <b>' + curNick + '</b>';
  buildCharGrid(); buildWorldButtons(); updateHUD(); idleLoop();
}

function setWorld(mode) {
  worldMode = mode;
  // bg 슬롯도 동기화
  if (curProf) {
    const bgItem = ITEMS.find(it => it.slot==='bg' && it.world===mode);
    if (bgItem && (curProf.owned.has(bgItem.id) || isTrialActive())) curProf.eq.bg = bgItem.id;
  }
  buildWorldButtons();
}
function buildWorldButtons() {
  const container = document.getElementById('worldBtnRow');
  if (!container) return;
  container.innerHTML = '';
  const ownedBgs = ITEMS.filter(it => it.slot==='bg' && (curProf?.owned.has(it.id) || it.price===0 || isTrialActive()));
  ownedBgs.forEach(it => {
    const btn = document.createElement('button');
    const isActive = worldMode === it.world;
    btn.className = 'btn' + (isActive ? ' sel' : '');
    btn.textContent = it.name;
    btn.onclick = () => setWorld(it.world);
    container.appendChild(btn);
  });
}

function doLogout() {
  saveProfile(); running = false; curNick = ''; curProf = null;
  document.getElementById('oStart').style.display = 'none';
  document.getElementById('oLogin').style.display = 'flex';
  document.getElementById('nickInput').value = '';
}

// ── 조작 이벤트 ───────────────────────────────────
const pl = { x:80, y:GY, w:28, h:40, vy:0, grav:1.3, jp:-15, onG:true, dj:false };

function jump() {
  const jp = pup.jump.active ? pl.jp + pup.jump.boost : pl.jp;
  if (pl.onG)     { pl.vy = jp; pl.onG = false; pl.dj = true; if(Math.random()<0.4) playJump(); }
  else if (pl.dj) { pl.vy = jp * 0.82; pl.dj = false; }
}
document.addEventListener('keydown', e => {
  if (!running) return;
  if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); }
});
canvas.addEventListener('click',      () => { if (running) jump(); });
canvas.addEventListener('touchstart', e => { e.preventDefault(); if (running) jump(); }, { passive:false });
document.getElementById('nickInput').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });

// ── 물리 ─────────────────────────────────────────
function updatePlayer() {
  pl.vy += pl.grav; pl.y += pl.vy;
  if (pl.y >= GY) { pl.y = GY; pl.vy = 0; pl.onG = true; pl.dj = false; return; }
  let onC = false;
  for (const c of clouds) {
    if (pl.vy >= 0 && pl.x+4+pl.w-8 > c.x+4 && pl.x+4 < c.x+c.w-4 && pl.y >= c.y && pl.y <= c.y+14) {
      pl.y = c.y; pl.vy = 0; pl.onG = true; pl.dj = false; onC = true; break;
    }
  }
  if (!onC && pl.y < GY) pl.onG = false;
}

// ── 파워업 타이머 업데이트 ───────────────────────
let pupStarted = false; // 첫 장애물 등장 후부터 타이머 시작
function updatePowerUps() {
  // 장애물이 화면에 나타날 때부터 카운트다운 시작
  if (!pupStarted) {
    if (obs.length > 0) pupStarted = true;
    else return;
  }
  if (pup.jump.active)   { pup.jump.framesLeft--;   if (pup.jump.framesLeft   <= 0) pup.jump.active   = false; }
  if (pup.shield.active) { pup.shield.framesLeft--; if (pup.shield.framesLeft <= 0) pup.shield.active = false; }
  if (pup.coin.active)   { pup.coin.framesLeft--;   if (pup.coin.framesLeft   <= 0) pup.coin.active   = false; }
}

// ── 파워업 활성화 (게임 시작 시) ─────────────────
function activatePowerUps() {
  pup = { jump:{active:false,framesLeft:0,boost:0}, shield:{active:false,framesLeft:0}, coin:{active:false,framesLeft:0,mult:1} };
  if (!curProf) return;
  const eq = curProf.eq;

  const shoes = ITEMS.find(it => it.id === eq.shoes);
  if (shoes && shoes.jumpSecs > 0) pup.jump = { active:true, framesLeft:shoes.jumpSecs*FPS, boost:shoes.jumpBoost };

  const shield = ITEMS.find(it => it.id === eq.shield);
  if (shield && shield.shieldSecs > 0) pup.shield = { active:true, framesLeft:shield.shieldSecs*FPS };

  const coinb = ITEMS.find(it => it.id === eq.coinboost);
  if (coinb && coinb.coinSecs > 0) pup.coin = { active:true, framesLeft:coinb.coinSecs*FPS, mult:coinb.coinMult };
}

// ── 장애물 ───────────────────────────────────────
function spawnObs() {
  const r = Math.random();

  if (r < 0.40) {
    // 1. 두더지 하나
    obs.push({x:W+10, y:GY-20, w:28, h:28, type:'mole'});

  } else if (r < 0.75) {
    // 2. 돌 하나
    obs.push({x:W+10, y:GY-14, w:36, h:22, type:'stone'});

  } else {
    // 3. 높이 나는 새 (구름 위에서만 충돌)
    obs.push({x:W+10, y:GY-275-Math.random()*55, w:36, h:22, type:'bird_ob', wing:0, wd:1});
  }
}
function updateObs() {
  spd += 0.001;
  if (frame % Math.max(55, 110 - Math.floor(score/30)*3) === 0) spawnObs();
  for (let i = obs.length-1; i >= 0; i--) {
    const o = obs[i]; o.x -= spd;
    if (o.type === 'bird_ob') { o.wing += 0.2*o.wd; if (Math.abs(o.wing) > 1) o.wd *= -1; }
    if (o.x + o.w < 0) obs.splice(i, 1);
  }
}

// ── 구름 플랫폼 ───────────────────────────────────
let lastCloudFrame = -999;

function spawnCloudStairs(steps) {
  const sx = W+20, sy = GY-80, sX = 64, sY = 52;
  for (let k = 0; k < steps; k++) {
    const bx = sx+k*sX, by = sy-k*sY;
    if (by < 10) break;
    clouds.push({ x:bx, y:by, w:58, h:18 });
    coins.push({ x:bx+29, y:by-22, r:9, vy:0 });
  }
  lastCloudFrame = frame;
}
function updateClouds() {
  const cooldown = 130;
  if (frame - lastCloudFrame >= cooldown) {
    if (frame % 120 === 30) {
      spawnCloudStairs(3);
    } else if (frame % 120 === 70 && Math.random() < 0.4) {
      spawnCloudStairs(4);
    }
  }
  for (let i = clouds.length-1; i >= 0; i--) { clouds[i].x -= spd; if (clouds[i].x+clouds[i].w < 0) clouds.splice(i,1); }
}

// ── 배경 새 ───────────────────────────────────────
function updateBgBirds() {
  // 왼쪽에서 오른쪽으로 날아가고, 너무 낮지 않게 (y: 20~110)
  if (frame%380===0 && Math.random()<0.7) bgBirds.push({ x:-40, y:8+Math.random()*50, sp:1.4+Math.random()*1.8, wing:0, wd:1 });
  for (let i = bgBirds.length-1; i >= 0; i--) {
    const b = bgBirds[i]; b.x += b.sp;
    b.wing += 0.12*b.wd; if (Math.abs(b.wing)>1) b.wd*=-1;
    if (b.x > W+40) bgBirds.splice(i,1);
  }
}

// ── 코인 ─────────────────────────────────────────
function spawnCoin() {
  const extra = pup.coin.active ? pup.coin.mult - 1 : 0;
  for (let e = 0; e <= extra; e++) {
    const y = Math.random()<0.5 ? GY-22 : GY-60-Math.random()*60;
    coins.push({ x:W+10+e*20, y, r:9, vy:0 });
  }
}
function updateCoins() {
  if (frame % 80 === 0) spawnCoin();
  for (let i = coins.length-1; i >= 0; i--) {
    const c = coins[i]; c.x -= spd;
    if (c.vy) { c.vy+=0.4; c.y+=c.vy; if (c.vy>0&&c.y>GY-10) { coins.splice(i,1); continue; } }
    if (c.x < -20) { coins.splice(i,1); continue; }
    if (Math.hypot(c.x-(pl.x+14), c.y-(pl.y-35)) < c.r+18) {
      const mult = pup.coin.active ? pup.coin.mult : 1;
      sesCoins++; totalCoins++; score += 10 * mult;
      checkThemeMilestone();
      playCoin();
      addParts(c.x, c.y, pup.coin.active ? '#fa0' : '#ff0', 7);
      coins.splice(i,1);
    }
  }
}

// ── 충돌 판정 ─────────────────────────────────────
function checkCol() {
  if (pup.shield.active) return null;
  const pb = { x:pl.x+6, y:pl.y-pl.h+4, w:pl.w-10, h:pl.h-4 };
  for (const o of obs) {
    if (pb.x < o.x+o.w-3 && pb.x+pb.w > o.x+3 && pb.y < o.y+o.h && pb.y+pb.h > o.y)
      return o.type === 'bird_ob' ? '🐦 새에 부딧혔어요!' : '💀 장애물에 부딧혔어요!';
  }
  return null;
}

// ── 파티클 ───────────────────────────────────────
function addParts(x, y, col, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.PI*2*i/n;
    parts.push({ x, y, vx:Math.cos(a)*(1.5+Math.random()*3), vy:Math.sin(a)*(1.5+Math.random()*3)-2, col, life:28, max:28 });
  }
}
function updateParts() {
  for (let i = parts.length-1; i >= 0; i--) { const p=parts[i]; p.x+=p.vx; p.y+=p.vy; p.life--; if(p.life<=0) parts.splice(i,1); }
}

// ── 캐릭터 그리기 ────────────────────────────────
function getEq() { return curProf ? curProf.eq : defaultEq(); }

function drawHair(cx, px, fy, ch, hairStyle, s) {
  const hc = hairStyle === 'hair_color' ? '#e03080' : ch.hairColor;
  const alt = hairStyle === 'hair_a' || hairStyle === 'hair_color';
  cx.fillStyle = hc;
  if (ch.hairType === 'straight') {
    if (!alt) { cx.fillRect(px-10*s,fy-54*s,20*s,10*s); cx.fillRect(px-11*s,fy-50*s,5*s,8*s); cx.fillRect(px+6*s,fy-50*s,5*s,8*s); }
    else      { cx.fillRect(px-9*s,fy-56*s,18*s,6*s); cx.fillRect(px+4*s,fy-57*s,6*s,16*s); }
  } else if (ch.hairType === 'curly') {
    const r=alt?10:8, cnt=alt?8:6, sz=alt?6:5;
    for(let k=0;k<cnt;k++){const a=k/cnt*Math.PI*2;cx.beginPath();cx.arc(px+Math.cos(a)*r*s,fy-52*s+Math.sin(a)*(alt?5:3)*s,sz*s,0,Math.PI*2);cx.fill();}
  } else if (ch.hairType === 'long_straight') {
    cx.fillRect(px-11*s,fy-56*s,22*s,8*s);
    if (!alt) { cx.fillRect(px-12*s,fy-56*s,5*s,34*s); cx.fillRect(px+7*s,fy-56*s,5*s,34*s); }
    else      { cx.fillRect(px-12*s,fy-56*s,5*s,20*s); cx.fillRect(px+7*s,fy-56*s,8*s,32*s); cx.fillStyle='#f9c';cx.beginPath();cx.arc(px+11*s,fy-37*s,4*s,0,Math.PI*2);cx.fill();cx.fillStyle=hc; }
  } else if (ch.hairType === 'curly_medium') {
    cx.fillRect(px-11*s,fy-56*s,22*s,6*s);
    const cnt=alt?8:7,r=alt?10:9,sz=alt?6:5.5;
    for(let k=0;k<cnt;k++){const a=k/cnt*Math.PI*2;cx.beginPath();cx.arc(px+Math.cos(a)*r*s,fy-52*s+Math.sin(a)*(alt?5:4)*s,sz*s,0,Math.PI*2);cx.fill();}
    const side=alt?5:2;
    for(let k=0;k<side;k++){cx.beginPath();cx.arc(px-11*s,fy-(44-k*6)*s,4*s,0,Math.PI*2);cx.fill();cx.beginPath();cx.arc(px+11*s,fy-(44-k*6)*s,4*s,0,Math.PI*2);cx.fill();}
  }
}
function drawHat(cx, px, fy, hat, s) {
  if (hat==='redcap') {
    cx.fillStyle='#cc2200';cx.fillRect(px-13*s,fy-62*s,26*s,5*s);cx.fillRect(px-9*s,fy-72*s,18*s,12*s);
    cx.fillStyle='#fff';cx.fillRect(px-3*s,fy-65*s,6*s,3*s);
  }
}

function drawCharFull(cx, px, fy, cIdx, eq, s) {
  s = s||1;
  const hw=13*s, ch=CHARS[cIdx];
  const eqTop  = eq.top    || 'tshirt';
  const eqBot  = eq.bottom || 'jeans';
  const eqHat  = eq.hat    || 'nohat';
  const eqHair = eq.hair   || 'hair_d';
  const eqShoe = eq.shoes  || 'shoes_n';
  const topCol = {tshirt:'#eee',suit:'#2a3a5a'}[eqTop]||'#eee';
  const botCol = {jeans:'#3355aa',skirt:'#dd55aa',slacks:'#334455'}[eqBot]||'#3355aa';
  const shoeCol = eqShoe==='shoes_3s'?'#f60': eqShoe==='shoes_5s'?'#0af': eqShoe==='shoes_10s'?'#0f8': '#433';

  cx.fillStyle = shoeCol;
  cx.fillRect(px-hw,fy-8*s,hw-1,8*s); cx.fillRect(px+1,fy-8*s,hw-1,8*s);
  if (eqShoe !== 'shoes_n') {
    cx.fillStyle='rgba(255,255,255,0.4)';cx.fillRect(px-hw+2,fy-4*s,hw-3,4*s);cx.fillRect(px+3,fy-4*s,hw-3,4*s);
  }
  cx.fillStyle = botCol;
  if (eqBot==='skirt') {
    cx.beginPath();cx.moveTo(px-hw+2,fy-18*s);cx.lineTo(px-hw-5,fy-8*s);cx.lineTo(px+hw+5,fy-8*s);cx.lineTo(px+hw-2,fy-18*s);cx.closePath();cx.fill();
    cx.fillStyle=ch.skin;cx.fillRect(px-5*s,fy-12*s,10*s,5*s);
  } else { cx.fillRect(px-hw+2,fy-18*s,hw*2-4,10*s); }
  cx.fillStyle=topCol; cx.fillRect(px-hw+2,fy-32*s,hw*2-4,14*s);
  if (eqTop==='suit') { cx.fillStyle='#fff';cx.fillRect(px-3*s,fy-32*s,6*s,12*s);cx.fillStyle='#c00';cx.fillRect(px-1.5*s,fy-30*s,3*s,9*s); }
  cx.fillStyle=ch.skin; cx.beginPath();cx.arc(px,fy-44*s,11*s,0,Math.PI*2);cx.fill();
  cx.fillStyle='#000';cx.fillRect(px-6*s,fy-42*s,3*s,3*s);cx.fillRect(px+3*s,fy-42*s,3*s,3*s);
  if (ch.gender==='f') { cx.fillRect(px-7*s,fy-44*s,3*s,1.5*s);cx.fillRect(px+3*s,fy-44*s,4*s,1.5*s); }
  drawHair(cx,px,fy,ch,eqHair,s);
  if (eqHat&&eqHat!=='nohat') drawHat(cx,px,fy,eqHat,s);
}

// ── 파워업 이펙트 그리기 ─────────────────────────
function drawPlayerEffects() {
  const px=pl.x+14, fy=pl.y;
  if (pup.shield.active) {
    const alpha = 0.3 + Math.sin(frame*0.2)*0.2;
    ctx.strokeStyle=`rgba(255,220,0,${alpha+0.4})`;
    ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(px,fy-30,28,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle=`rgba(255,220,0,${alpha*0.3})`;
    ctx.beginPath();ctx.arc(px,fy-30,28,0,Math.PI*2);ctx.fill();
  }
  if (pup.jump.active && pl.onG) {
    ctx.fillStyle='rgba(0,200,255,0.6)';
    ctx.beginPath();ctx.ellipse(px,fy+2,16,6,0,0,Math.PI*2);ctx.fill();
  }
  if (pup.coin.active) {
    const t=frame*0.1;
    for(let k=0;k<4;k++){
      const a=t+k*Math.PI/2;
      ctx.fillStyle=`rgba(255,200,0,${0.5+Math.sin(t+k)*0.3})`;
      ctx.beginPath();ctx.arc(px+Math.cos(a)*22,fy-30+Math.sin(a)*18,3,0,Math.PI*2);ctx.fill();
    }
  }
}

// ── 파워업 HUD ────────────────────────────────────
function drawPupHUD() {
  ctx.font='bold 12px Courier New';
  let y=22;
  if (pup.jump.active) {
    const secs=Math.ceil(pup.jump.framesLeft/FPS);
    ctx.fillStyle='rgba(0,0,0,0.55)';ctx.fillRect(6,y-14,160,18);
    ctx.fillStyle='#0cf';ctx.fillText(`⚡ 점프부스트 ${secs}초 남음`,10,y);
    const ratio=pup.jump.framesLeft/(ITEMS.find(i=>i.id===getEq().shoes)?.jumpSecs*FPS||1);
    ctx.fillStyle='#048';ctx.fillRect(6,y+3,160,4);
    ctx.fillStyle='#0cf';ctx.fillRect(6,y+3,160*ratio,4);
    y+=28;
  }
  if (pup.shield.active) {
    const secs=Math.ceil(pup.shield.framesLeft/FPS);
    ctx.fillStyle='rgba(0,0,0,0.55)';ctx.fillRect(6,y-14,160,18);
    ctx.fillStyle='#ff0';ctx.fillText(`🛡 무적 ${secs}초 남음`,10,y);
    const item=ITEMS.find(i=>i.id===getEq().shield);
    const ratio=pup.shield.framesLeft/((item?.shieldSecs||1)*FPS);
    ctx.fillStyle='#640';ctx.fillRect(6,y+3,160,4);
    ctx.fillStyle='#ff0';ctx.fillRect(6,y+3,160*ratio,4);
    y+=28;
  }
  if (pup.coin.active) {
    const secs=Math.ceil(pup.coin.framesLeft/FPS);
    ctx.fillStyle='rgba(0,0,0,0.55)';ctx.fillRect(6,y-14,180,18);
    ctx.fillStyle='#fa0';ctx.fillText(`🪙 코인×${pup.coin.mult} ${secs}초 남음`,10,y);
    const item=ITEMS.find(i=>i.id===getEq().coinboost);
    const ratio=pup.coin.framesLeft/((item?.coinSecs||1)*FPS);
    ctx.fillStyle='#640';ctx.fillRect(6,y+3,180,4);
    ctx.fillStyle='#fa0';ctx.fillRect(6,y+3,180*ratio,4);
  }
}

// ── 배경 그리기 (업그레이드) ───────────────────────
function drawBg() {
  const t = curTheme;
  const imgOk = bgImg.complete && bgImg.naturalWidth > 0;
  // 바닷가 3단계: beach1(<20) → beach1-5(20~40) → beach2(40~)
  const curBeachImg = t.beach
    ? (sesCoins < 20 ? beachImg1 : sesCoins < 40 ? beachImg15 : beachImg2)
    : null;
  const isBeachStone = t.beach && sesCoins >= 20;
  const beachImgOk = t.beach && !t.stars && !t.rain &&
                     !!curBeachImg && curBeachImg.complete && curBeachImg.naturalWidth > 0;

  // 이미지 패럴랙스 헬퍼: 이미지가 캔버스보다 넓은 부분을 슬라이딩
  function drawScrollImg(img, destH) {
    const scrollRange = Math.max(1, img.naturalWidth - W);
    const sx = (bgX * 0.06) % scrollRange;
    ctx.drawImage(img, sx, 0, W, img.naturalHeight, 0, 0, W, destH);
  }

  // ── 새 월드 이미지 (정글/남극/사막/하늘) ──────────
  function drawWorldImg(img) {
    if (img.complete && img.naturalWidth > 0) { drawScrollImg(img, H); return true; }
    return false;
  }
  const isNewWorld = ['jungle','arctic','desert','sky'].includes(worldMode);

  if (isNewWorld) {
    const imgMap = { jungle:jungleImg, arctic:arcticImg, desert:desertImg, sky:skyImg };
    const ok = drawWorldImg(imgMap[worldMode]);
    if (!ok) {
      // 이미지 로딩 전 임시 배경색
      const fallbacks = { jungle:'#2d6a3f', arctic:'#a8d8ea', desert:'#e8b86d', sky:'#87ceeb' };
      ctx.fillStyle = fallbacks[worldMode];
      ctx.fillRect(0,0,W,H);
    }
  } else if (beachImgOk) {
    if (isBeachStone) {
      // 방파제 상단(이미지 52%)이 GY(440px)에 오도록 높이 조정
      drawScrollImg(curBeachImg, 846);
    } else {
      // beach1: 전체 화면
      drawScrollImg(curBeachImg, H);
    }
  } else if (imgOk && !t.stars && !t.rain && !t.beach) {
    // 일반 월드: field(<20코인) → field2(20코인~)
    const normImg = sesCoins < 20 ? bgImg : bgImg2;
    const useImg = (normImg.complete && normImg.naturalWidth > 0) ? normImg : bgImg;
    drawScrollImg(useImg, H);
    const tint = {
      '🌅 아침':'rgba(255,140,60,0.22)', '🌇 저녁':'rgba(255,100,30,0.28)',
      '🌆 노을':'rgba(180,30,10,0.38)',
    }[t.name];
    if (tint) { ctx.fillStyle=tint; ctx.fillRect(0,0,W,GY+8); }
  } else {
    // 밤/비: 기존 그라디언트
    const g=ctx.createLinearGradient(0,0,0,GY);
    g.addColorStop(0,t.sky0);g.addColorStop(0.55,t.sky1);g.addColorStop(1,t.sky1);
    ctx.fillStyle=g;ctx.fillRect(0,0,W,GY+8);
  }

  // 별/해/달: 이미지 배경에는 그리지 않음 (이미 이미지 안에 있음)
  if(t.stars && !isNewWorld) drawStars();
  if(t.sun  && !beachImgOk && !imgOk && !isNewWorld) drawSun();
  if(t.moon && !beachImgOk && !isNewWorld) drawMoon();

  // 구름: 이미지 배경에는 스킵
  if (!beachImgOk && !isNewWorld) {
  const cloudAlpha=(t.stars&&!t.rain)?0.30:t.rain?0.65:0.90;
  [60,270,500,740,1010].forEach((ox,i)=>{
    const cx2=((ox-bgX*0.12)%(W+350)+W+350)%(W+350)-120;
    const cy2=[28,45,33,52,38][i],sz=[55,72,48,67,60][i];
    const cBase=t.rain?`rgba(178,188,200,${cloudAlpha})`:`rgba(255,255,255,${cloudAlpha})`;
    const cShadow=`rgba(140,150,170,${cloudAlpha*0.18})`;
    ctx.fillStyle=cShadow;
    [[0,0],[sz*0.28,5],[sz*-0.22,8]].forEach(([dx,dy],j)=>{
      ctx.beginPath();ctx.arc(cx2+dx+5,cy2+dy+6,[sz*0.32,sz*0.25,sz*0.2][j],0,Math.PI*2);ctx.fill();
    });
    ctx.fillStyle=cBase;
    [[0,0],[sz*0.28,5],[sz*-0.22,8]].forEach(([dx,dy],j)=>{
      ctx.beginPath();ctx.arc(cx2+dx,cy2+dy,[sz*0.32,sz*0.25,sz*0.2][j],0,Math.PI*2);ctx.fill();
    });
    if(!t.rain&&!t.stars){
      ctx.fillStyle='rgba(255,255,255,0.55)';
      ctx.beginPath();ctx.arc(cx2-sz*0.06,cy2-sz*0.09,sz*0.14,0,Math.PI*2);ctx.fill();
    }
  });
  } // end !beachImgOk && !isNewWorld
  if(t.rain && !isNewWorld) drawRain();

  if(t.beach) {
    if (!beachImgOk) drawBeach();
  } else {
    // 언덕 + 나무 (이미지 배경일 때는 스킵)
    if ((!imgOk || t.stars || t.rain) && !isNewWorld) {
    [{ox:0,w:200},{ox:260,w:155},{ox:480,w:215},{ox:710,w:170},{ox:950,w:195}].forEach((d,di)=>{
      const hx=((d.ox-bgX*0.25)%(W+300)+W+300)%(W+300)-150;
      ctx.fillStyle=t.hill;ctx.beginPath();ctx.arc(hx+d.w/2,GY+18,d.w/2,Math.PI,0);ctx.fill();

      // 나무들
      const treeCount=2+(di%2);
      for(let k=0;k<treeCount;k++){
        const frac=(k+1)/(treeCount+1);
        const tx=hx+d.w*frac;
        const oy=Math.sqrt(Math.max(0,(d.w/2)**2-(tx-(hx+d.w/2))**2));
        const ty=GY+18-oy;
        if(ty>GY-10||ty<GY-72)continue;
        const tH=16+(k%3)*6;
        ctx.fillStyle=t.stars?'#1a1200':t.rain?'#2a1800':'#4a2800';
        ctx.fillRect(tx-2,ty,4,tH*0.55);
        ctx.fillStyle=t.dot;
        [[-tH*0.55,8],[-tH*0.38,10],[-tH*0.19,12]].forEach(([by,r])=>{
          ctx.beginPath();ctx.moveTo(tx,ty+by);ctx.lineTo(tx-r,ty+by+tH*0.2);ctx.lineTo(tx+r,ty+by+tH*0.2);ctx.closePath();ctx.fill();
        });
      }
    });
    }

    // 땅/풀잎/벽돌: 이미지 배경일 때 스킵
    if ((!imgOk || t.stars || t.rain) && !isNewWorld) {
      ctx.fillStyle=t.gnd;ctx.fillRect(0,GY+10,W,H-GY-10);
      const gGrad=ctx.createLinearGradient(0,GY,0,GY+14);
      gGrad.addColorStop(0,t.stars?'#243820':t.rain?'#2c4028':'#6d4');
      gGrad.addColorStop(1,t.stars?'#1a2c14':t.rain?'#223020':'#4a3');
      ctx.fillStyle=gGrad;ctx.fillRect(0,GY,W,14);
      const gao=t.stars?'rgba(24,54,18,0.62)':t.rain?'rgba(34,64,24,0.52)':'rgba(80,210,38,0.42)';
      ctx.fillStyle=gao;
      const goff=(bgX*0.95)%24;
      for(let x=-24+goff;x<W+24;x+=24){
        const gh=4+((x*13+17)%7);
        ctx.beginPath();
        ctx.moveTo(x,GY+2);ctx.quadraticCurveTo(x+2,GY-gh*0.5,x+4,GY-gh);
        ctx.quadraticCurveTo(x+6,GY-gh*0.5,x+8,GY+2);ctx.fill();
      }
      const bc=t.stars?'rgba(38,68,28,0.72)':t.rain?'rgba(46,76,34,0.62)':'rgba(88,228,50,0.52)';
      ctx.fillStyle=bc;const bw=40,bo=(bgX*0.8)%bw;
      for(let x=-bw+bo;x<W+bw;x+=bw)ctx.fillRect(x,GY,bw-2,3);
    }
  }
}
function drawBgBirds() {
  bgBirds.forEach((b,i)=>{
    const col = i%2===0 ? 'rgba(30,30,30,0.75)' : 'rgba(90,90,90,0.65)';
    ctx.fillStyle=col;
    ctx.beginPath();ctx.ellipse(b.x,b.y,8,4,0,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(b.x-8,b.y-b.wing*5,7,3,-0.3,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(b.x+8,b.y-b.wing*5,7,3,0.3,0,Math.PI*2);ctx.fill();
  });
}
function drawCloudPlatforms() {
  clouds.forEach(c=>{
    if (worldMode === 'jungle') {
      // 나무 판자
      ctx.fillStyle='#5c3210'; ctx.fillRect(c.x,c.y+2,c.w,c.h);
      ctx.fillStyle='#7a4a1e'; ctx.fillRect(c.x,c.y+2,c.w,5);
      ctx.fillStyle='rgba(0,0,0,0.25)'; ctx.fillRect(c.x,c.y+c.h-2,c.w,2);
      ctx.strokeStyle='#3d2008'; ctx.lineWidth=1.5;
      for(let sx=c.x+12; sx<c.x+c.w-4; sx+=16){
        ctx.beginPath(); ctx.moveTo(sx,c.y+2); ctx.lineTo(sx,c.y+c.h); ctx.stroke();
      }
      // 나사못
      ctx.fillStyle='#a0784a';
      [c.x+5, c.x+c.w-9].forEach(nx=>{
        ctx.beginPath(); ctx.arc(nx,c.y+c.h/2+2,3,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='#6b4f2a'; ctx.fillRect(nx-2.5,c.y+c.h/2+1,5,1); ctx.fillStyle='#a0784a';
      });
    } else if (worldMode === 'arctic') {
      // 얼음 블록
      ctx.fillStyle='#b8e8f8'; ctx.fillRect(c.x,c.y,c.w,c.h);
      ctx.fillStyle='rgba(255,255,255,0.7)'; ctx.fillRect(c.x+1,c.y+1,c.w-2,5);
      ctx.fillStyle='rgba(100,200,240,0.4)'; ctx.fillRect(c.x,c.y+c.h-3,c.w,3);
      ctx.strokeStyle='#7cc8e8'; ctx.lineWidth=1;
      ctx.strokeRect(c.x+0.5,c.y+0.5,c.w-1,c.h-1);
      // 반짝임
      [[8,3],[22,6],[40,2]].forEach(([dx,dy])=>{
        ctx.fillStyle='rgba(255,255,255,0.9)';
        ctx.fillRect(c.x+dx,c.y+dy,2,2);
      });
    } else if (worldMode === 'desert') {
      // 사막 사암 슬래브
      ctx.fillStyle='#c4914a'; ctx.fillRect(c.x,c.y,c.w,c.h);
      ctx.fillStyle='#daa860'; ctx.fillRect(c.x,c.y,c.w,4);
      ctx.fillStyle='#a87030'; ctx.fillRect(c.x,c.y+c.h-3,c.w,3);
      ctx.strokeStyle='#9a6828'; ctx.lineWidth=1;
      ctx.strokeRect(c.x+0.5,c.y+0.5,c.w-1,c.h-1);
      // 균열
      ctx.beginPath(); ctx.moveTo(c.x+18,c.y+4); ctx.lineTo(c.x+20,c.y+c.h-1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c.x+40,c.y+3); ctx.lineTo(c.x+38,c.y+c.h-1); ctx.stroke();
    } else if (worldMode === 'beach') {
      // 조개껍데기 플랫폼
      ctx.fillStyle='#f0d888'; ctx.fillRect(c.x,c.y,c.w,c.h);
      ctx.fillStyle='#e0c060'; ctx.fillRect(c.x,c.y,c.w,4);
      ctx.fillStyle='rgba(0,0,0,0.15)'; ctx.fillRect(c.x,c.y+c.h-2,c.w,2);
      // 조개 장식
      for(let sx=c.x+6; sx<c.x+c.w-6; sx+=14){
        const sc=['#ff99bb','#ffbbdd','#ff7799'][Math.floor((sx/14)%3)];
        ctx.fillStyle=sc;
        ctx.beginPath(); ctx.ellipse(sx,c.y+c.h/2+2,5,4,0,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle='rgba(0,0,0,0.2)'; ctx.lineWidth=0.8;
        ctx.beginPath(); ctx.moveTo(sx,c.y+c.h/2-2); ctx.lineTo(sx,c.y+c.h/2+6); ctx.stroke();
      }
    } else {
      // 일반/하늘 월드: 구름 플랫폼
      const cx = c.x + c.w/2;
      ctx.fillStyle='rgba(255,255,255,0.96)';
      ctx.beginPath();ctx.arc(cx-14,c.y+6,15,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(cx+14,c.y+6,15,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='rgba(240,248,255,0.92)';
      ctx.fillRect(c.x+2,c.y+8,c.w-4,10);
    }
  });
}
function drawCoin(c) {
  const p=Math.sin(frame*0.12+c.x*0.05)*1.5;
  const col = pup.coin.active ? '#fa0' : '#ff0';
  ctx.fillStyle=col;ctx.beginPath();ctx.arc(c.x,c.y,c.r+p*0.3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fa0';ctx.beginPath();ctx.arc(c.x-2,c.y-2,c.r*0.4,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a60';ctx.lineWidth=2;ctx.beginPath();ctx.arc(c.x,c.y,c.r+p*0.3,0,Math.PI*2);ctx.stroke();
  if (pup.coin.active && pup.coin.mult > 1) {
    ctx.fillStyle='#fff';ctx.font='bold 9px Courier New';ctx.fillText('×'+pup.coin.mult,c.x-4,c.y-12);
  }
}
function drawCrab(o) {
  const cx=o.x+14, cy=o.y+o.h;
  ctx.strokeStyle='#c03010';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(cx-14,cy-12);ctx.lineTo(cx-24,cy-20);ctx.stroke();
  ctx.fillStyle='#e04020';
  ctx.beginPath();ctx.ellipse(cx-27,cy-22,6,4,0.4,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(cx-23,cy-26,5,3,-0.3,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#c03010';
  ctx.beginPath();ctx.moveTo(cx+14,cy-12);ctx.lineTo(cx+24,cy-20);ctx.stroke();
  ctx.fillStyle='#e04020';
  ctx.beginPath();ctx.ellipse(cx+27,cy-22,6,4,-0.4,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(cx+23,cy-26,5,3,0.3,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#c03010';ctx.lineWidth=2;
  [-1,0,1].forEach(k=>{
    ctx.beginPath();ctx.moveTo(cx-10,cy-8);ctx.lineTo(cx-20+k*4,cy+2+k*2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(cx+10,cy-8);ctx.lineTo(cx+20-k*4,cy+2+k*2);ctx.stroke();
  });
  ctx.fillStyle='#e04020';
  ctx.beginPath();
  ctx.moveTo(cx-16,cy-6); ctx.lineTo(cx+16,cy-6);
  ctx.lineTo(cx+13,cy-22); ctx.lineTo(cx-13,cy-22);
  ctx.closePath();ctx.fill();
  ctx.strokeStyle='#c03010';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.ellipse(cx,cy-14,10,7,0,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.moveTo(cx,cy-22);ctx.lineTo(cx,cy-6);ctx.stroke();
  ctx.fillStyle='#c03010';
  ctx.fillRect(cx-7,cy-26,3,6); ctx.fillRect(cx+4,cy-26,3,6);
  ctx.fillStyle='#111';
  ctx.beginPath();ctx.arc(cx-5,cy-27,3,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(cx+6,cy-27,3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff';
  ctx.beginPath();ctx.arc(cx-4,cy-28,1,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(cx+7,cy-28,1,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,0.7)';
  ctx.beginPath();ctx.arc(cx-2,cy-8,2,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(cx+3,cy-7,1.5,0,Math.PI*2);ctx.fill();
}

function drawObs(o) {
  if (o.type==='mole') {
    if (worldMode==='beach') { drawCrab(o); return; }
    const mx=o.x+14,my=o.y+o.h;
    ctx.fillStyle='#654';ctx.beginPath();ctx.arc(mx,my-16,14,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#987';ctx.beginPath();ctx.ellipse(mx,my-10,8,5,0,0,Math.PI);ctx.fill();
    ctx.fillStyle='#f99';ctx.beginPath();ctx.arc(mx,my-16,5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#000';ctx.beginPath();ctx.arc(mx-4,my-18,2.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(mx+4,my-18,2.5,0,Math.PI*2);ctx.fill();
    ctx.fillRect(mx-6,my-9,3,8);ctx.fillRect(mx+3,my-9,3,8);
    ctx.fillStyle='#432';ctx.beginPath();ctx.ellipse(mx,my,15,5,0,0,Math.PI*2);ctx.fill();
  } else if (o.type==='stone') {
    ctx.fillStyle='#888';ctx.beginPath();ctx.moveTo(o.x+4,o.y+o.h);ctx.lineTo(o.x,o.y+o.h);ctx.lineTo(o.x+2,o.y+3);ctx.lineTo(o.x+o.w-2,o.y+1);ctx.lineTo(o.x+o.w,o.y+o.h);ctx.closePath();ctx.fill();
    ctx.fillStyle='#aaa';ctx.beginPath();ctx.arc(o.x+11,o.y+7,5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(o.x+22,o.y+10,3,0,Math.PI*2);ctx.fill();
  } else if (o.type==='spike') {
    // 바닥 기반
    const sc = worldMode==='beach' ? '#e07030' : '#c02020';
    const sh = worldMode==='beach' ? '#ff9955' : '#ff5555';
    ctx.fillStyle='#664';
    ctx.fillRect(o.x, o.y+o.h-6, o.w, 6);
    // 뾰족한 가시 3개
    const n=3, sw=o.w/n;
    for(let i=0;i<n;i++){
      ctx.fillStyle=sc;
      ctx.beginPath();
      ctx.moveTo(o.x+i*sw, o.y+o.h-4);
      ctx.lineTo(o.x+i*sw+sw/2, o.y);
      ctx.lineTo(o.x+i*sw+sw, o.y+o.h-4);
      ctx.closePath();ctx.fill();
      ctx.fillStyle=sh;
      ctx.beginPath();
      ctx.moveTo(o.x+i*sw+sw*0.28, o.y+o.h-4);
      ctx.lineTo(o.x+i*sw+sw/2, o.y+o.h*0.28);
      ctx.lineTo(o.x+i*sw+sw*0.72, o.y+o.h-4);
      ctx.closePath();ctx.fill();
    }
  } else {
    // bird_ob
    const bx=o.x+18,by=o.y+11;
    ctx.fillStyle='#333';ctx.beginPath();ctx.ellipse(bx,by,13,7,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#222';
    ctx.beginPath();ctx.ellipse(bx-12,by-o.wing*7,11,5,-0.3,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(bx+12,by-o.wing*7,11,5,0.3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(bx-9,by-2,3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#000';ctx.beginPath();ctx.arc(bx-10,by-2,1.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fa0';ctx.beginPath();ctx.moveTo(bx-22,by);ctx.lineTo(bx-17,by-2);ctx.lineTo(bx-17,by+2);ctx.fill();
  }
}

// ── HUD & 루프 ────────────────────────────────────
function updateHUD() {
  document.getElementById('sS').textContent = score;
  document.getElementById('sC').textContent = sesCoins;
  document.getElementById('sT').textContent = totalCoins;
  document.getElementById('sH').textContent = hiScore;
}
function update() {
  bgX+=spd; frame++;
  updatePlayer(); updatePowerUps(); updateObs(); updateClouds(); updateBgBirds(); updateCoins(); updateParts(); updateRain(); updateSounds();
  const hit = checkCol(); if(hit){ endGame(hit); return; }
  updateHUD();
}
function draw() {
  ctx.clearRect(0,0,W,H); drawBg(); drawBgBirds(); drawCloudPlatforms();
  obs.forEach(drawObs); coins.forEach(drawCoin);
  parts.forEach(p=>{ctx.globalAlpha=p.life/p.max;ctx.fillStyle=p.col;ctx.fillRect(p.x-3,p.y-3,6,6);});
  ctx.globalAlpha=1;
  drawPlayerEffects();
  const eq=getEq(), by2=pl.onG?Math.sin(frame*0.22)*2:0;
  drawCharFull(ctx,pl.x+14,pl.y+by2,charIdx,eq,1);
  drawPupHUD();
  drawThemeNotif();
}
function gameLoop() { if(!running)return; update(); draw(); requestAnimationFrame(gameLoop); }
function idleLoop() {
  if(running)return;
  ctx.clearRect(0,0,W,H); bgX+=0.8; drawBg(); drawBgBirds();
  drawCharFull(ctx,pl.x+14,GY+Math.sin(Date.now()*0.004)*3,charIdx,getEq(),1);
  requestAnimationFrame(idleLoop);
}

// ── 게임 흐름 ────────────────────────────────────
function startGame() {
  score=0;sesCoins=0;frame=0;spd=4;obs=[];coins=[];parts=[];clouds=[];bgBirds=[];
  pl.x=80;pl.y=GY;pl.vy=0;pl.onG=true;pl.dj=false;
  pupStarted=false;
  // 장착된 배경 슬롯에서 worldMode 결정 (체험 만료 시 미소유 월드 → 기본)
  const bgItem = ITEMS.find(it => it.id === getEq().bg);
  const bgOwned = bgItem && (curProf?.owned.has(bgItem.id) || bgItem.price===0 || isTrialActive());
  worldMode = bgOwned ? (bgItem.world || 'normal') : 'normal';
  activatePowerUps();
  curTheme = worldMode==='beach' ? BEACH_THEMES[0] : BG_THEMES[0];
  lastMilestone=0; themeNotifText=''; themeNotifAlpha=0; rainDrops=[];
  sndBirdTimer=700; sndWaveTimer=350; sndRainTimer=420;
  stopBgMusic(); startBgMusic();
  ['oStart','oOver','oShop'].forEach(id=>document.getElementById(id).style.display='none');
  updateHUD(); running=true; gameLoop();
}
function endGame(reason) {
  running=false; addParts(pl.x+14,pl.y-20,'#f44',14); stopBgMusic(); playGameOver();
  if(score>hiScore) hiScore=score; saveProfile();
  document.getElementById('overTitle').textContent = reason;
  document.getElementById('overScore').textContent = `점수: ${score} | 코인: ${sesCoins} | 총: ${totalCoins}`;
  document.getElementById('overHigh').textContent  = score===hiScore?'🏆 최고 기록 갱신!':`최고 기록: ${hiScore}`;
  document.getElementById('oOver').style.display='flex'; updateHUD(); idleLoop();
}
function goMain() {
  running=false; stopBgMusic(); saveProfile();
  ['oOver','oShop'].forEach(id=>document.getElementById(id).style.display='none');
  document.getElementById('oStart').style.display='flex'; buildCharGrid(); buildWorldButtons(); idleLoop();
}

// ── 옷장 ─────────────────────────────────────────
function openWardrobe() {
  ['oOver','oStart'].forEach(id=>document.getElementById(id).style.display='none');
  document.getElementById('oWardrobe').style.display='flex';
  buildWardrobe();
}
function closeWardrobe() {
  document.getElementById('oWardrobe').style.display='none';
  document.getElementById('oStart').style.display='flex';
}
function buildWardrobe() {
  if (!curProf) return;
  document.getElementById('wardrobeNick').textContent='👤 '+curNick+'의 옷장';
  const grid=document.getElementById('wardrobeGrid'); grid.innerHTML='';
  let hasItem=false;
  Object.keys(SLOT_NAMES).forEach(slot=>{
    const ownedInSlot=ITEMS.filter(it=>it.slot===slot&&curProf.owned.has(it.id));
    if(ownedInSlot.length===0)return;
    hasItem=true;
    const cap=document.createElement('div');cap.className='wcap';cap.textContent=SLOT_NAMES[slot];grid.appendChild(cap);
    ownedInSlot.forEach(it=>{
      const ac=curProf.eq[slot]===it.id;
      const div=document.createElement('div');div.className='wi'+(ac?' eq':'');
      const pc=document.createElement('canvas');pc.width=42;pc.height=56;
      drawCharFull(pc.getContext('2d'),21,53,charIdx,{...curProf.eq,[slot]:it.id},0.72);div.appendChild(pc);
      const nm=document.createElement('p');nm.textContent=it.name;div.appendChild(nm);
      if(it.jumpSecs)  {const d=document.createElement('p');d.textContent='⚡'+it.jumpSecs+'초';d.style.color='#0cf';div.appendChild(d);}
      if(it.shieldSecs){const d=document.createElement('p');d.textContent='🛡'+it.shieldSecs+'초';d.style.color='#ff0';div.appendChild(d);}
      if(it.coinSecs)  {const d=document.createElement('p');d.textContent='🪙×'+it.coinMult+' '+it.coinSecs+'초';d.style.color='#fa0';div.appendChild(d);}
      const st=document.createElement('p');st.className='ws';st.textContent=ac?'✅착용중':'착용하기';div.appendChild(st);
      div.onclick=()=>{curProf.eq[slot]=it.id;saveProfile();buildWardrobe();};
      grid.appendChild(div);
    });
  });
  if(!hasItem){const p=document.createElement('p');p.textContent='아직 아이템이 없어요. 상점에서 구매하세요!';p.style.color='#888';grid.appendChild(p);}
}

// ── 상점 ─────────────────────────────────────────
function openShop() {
  ['oOver','oStart'].forEach(id=>document.getElementById(id).style.display='none');
  document.getElementById('oShop').style.display='flex'; shopTab='bg'; buildShop();
}
function closeShop() {
  document.getElementById('oShop').style.display='none';
  document.getElementById('oStart').style.display='flex';
}
function buildShop() {
  if (!curProf) return;
  document.getElementById('shopCoins').textContent = `보유 코인: ${totalCoins} 개`;
  const ch = CHARS[charIdx];
  const tabs = document.getElementById('shopTabs'); tabs.innerHTML='';
  Object.keys(SLOT_NAMES).forEach(sl=>{
    const isPup = PUP_SLOTS.includes(sl);
    const t = document.createElement('div');
    t.className = 'stab'+(isPup?' pup':'')+(sl===shopTab?' on':'');
    t.textContent = SLOT_NAMES[sl];
    t.onclick=()=>{ shopTab=sl; buildShop(); };
    tabs.appendChild(t);
  });
  const grid = document.getElementById('shopGrid'); grid.innerHTML='';
  document.getElementById('shopDesc').textContent='';
  const isPupTab = PUP_SLOTS.includes(shopTab);
  const items = ITEMS.filter(it => it.slot===shopTab && (!it.gender||it.gender===ch.gender));
  items.forEach(it=>{
    const trialOw = it.slot==='bg' && isTrialActive(); // 체험 기간 중 bg 아이템 무료
    const ow = curProf.owned.has(it.id)||it.price===0||trialOw, ac = curProf.eq[it.slot]===it.id;
    const div = document.createElement('div');
    div.className='si'+(isPupTab?' pup-item':'')+(ow?' owned':'')+(ac?' eq':'');
    if (it.slot === 'bg') {
      // 배경 월드 아이템: 이모지 아이콘으로 표시
      const ic = document.createElement('div');
      ic.style.cssText='font-size:32px;line-height:44px;text-align:center;height:44px;';
      ic.textContent = it.bgIcon || '🌍';
      div.appendChild(ic);
    } else {
      const pc=document.createElement('canvas'); pc.width=44; pc.height=60;
      const previewEq={...curProf.eq,[it.slot]:it.id};
      drawCharFull(pc.getContext('2d'),22,57,charIdx,previewEq,0.75); div.appendChild(pc);
    }
    const nm=document.createElement('p'); nm.textContent=it.name; div.appendChild(nm);
    if (isPupTab && (it.jumpSecs||it.shieldSecs||it.coinSecs)) {
      const dur=document.createElement('p'); dur.className='dur';
      if(it.jumpSecs)   dur.textContent=`⚡ ${it.jumpSecs}초`;
      if(it.shieldSecs) dur.textContent=`🛡 ${it.shieldSecs}초`;
      if(it.coinSecs)   dur.textContent=`🪙 ×${it.coinMult} ${it.coinSecs}초`;
      div.appendChild(dur);
    }
    const pr=document.createElement('p'); pr.className='pr';
    pr.textContent = ac?'✅ 착용중' : trialOw?'🎁 체험중' : ow?'착용하기' : `💰 ${it.price}`;
    div.appendChild(pr);
    div.onmouseenter=()=>{ document.getElementById('shopDesc').textContent=it.desc; };
    div.onclick=()=>{
      if(!ow){
        if(totalCoins>=it.price){
          totalCoins-=it.price; curProf.owned.add(it.id); curProf.eq[it.slot]=it.id;
          // bg 구매 시 월드 버튼도 갱신
          if(it.slot==='bg') { worldMode=it.world; buildWorldButtons(); }
          saveProfile(); buildShop(); updateHUD();
        } else alert(`코인 부족! (필요: ${it.price}, 보유: ${totalCoins})`);
      } else {
        curProf.eq[it.slot]=it.id;
        if(it.slot==='bg') { worldMode=it.world; buildWorldButtons(); }
        buildShop();
      }
    };
    grid.appendChild(div);
  });
}

// ── 캐릭터 선택 ──────────────────────────────────
function buildCharGrid() {
  const grid=document.getElementById('charGrid'); grid.innerHTML='';
  CHARS.forEach((ch,i)=>{
    const div=document.createElement('div'); div.className='cc'+(i===charIdx?' on':'');
    const pc=document.createElement('canvas'); pc.width=44; pc.height=60;
    drawCharFull(pc.getContext('2d'),22,57,i,getEq(),0.75); div.appendChild(pc);
    const nm=document.createElement('p'); nm.textContent=ch.name; div.appendChild(nm);
    const lb=document.createElement('p'); lb.textContent=ch.label; lb.style.color='#aaa'; div.appendChild(lb);
    div.onclick=()=>{ charIdx=i; if(curProf) curProf.charIdx=i; document.querySelectorAll('.cc').forEach((el,j)=>el.classList.toggle('on',j===i)); buildCharGrid(); };
    grid.appendChild(div);
  });
}
updateHUD();
