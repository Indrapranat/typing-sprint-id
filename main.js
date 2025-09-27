// ===== Korpus kalimat =====
const SENTENCES = [
  "Sistem informasi membantu pengambilan keputusan dengan data yang terstruktur.",
  "Mahasiswa sering memadukan riset, desain antarmuka, dan pengembangan aplikasi.",
  "Algoritma yang efisien mengurangi waktu proses dan biaya komputasi.",
  "Aplikasi web modern harus responsif, aman, dan mudah dipelihara.",
  "Kolaborasi tim yang baik dimulai dari dokumentasi yang jelas.",
  "Pengujian otomatis meningkatkan kepercayaan saat merilis fitur.",
  "Basis data relasional memerlukan perancangan tabel dan relasi yang konsisten.",
  "Strategi produk ditentukan oleh umpan balik pengguna dan metrik kinerja.",
  "Keamanan aplikasi mencakup autentikasi, otorisasi, dan proteksi data.",
  "Optimalisasi query sering berdampak besar pada performa sistem."
];

// ===== State =====
const state = {
  seconds: 60, timeLeft: 60,
  started: false, finished: false,
  stream: "", pos: 0,
  typed: 0, correct: 0, wordCorrect: 0
};
const marks = new Map();

// ===== DOM =====
const timeEl   = document.getElementById("time");
const wpmEl    = document.getElementById("wpm");
const accEl    = document.getElementById("acc");
const hiEl     = document.getElementById("hi");
const streamEl = document.getElementById("textStream");
const hiddenInput = document.getElementById("hiddenInput");
const startBtn = document.getElementById("startBtn");
const resetBtn = document.getElementById("resetBtn");
const mWpm = document.getElementById("mWpm");
const mAcc = document.getElementById("mAcc");
const mWords = document.getElementById("mWords");
const resultModalEl = document.getElementById("resultModal");
const confettiCanvas = document.getElementById("confetti");
const bigTimerEl = document.getElementById("bigTimer");

// ===== Helper UI tombol =====
function setRunningUI(running){
  if(running){
    startBtn.classList.add("d-none");      // sembunyikan Mulai
    resetBtn.classList.remove("flex-fill");
    resetBtn.classList.add("mx-auto");     // pusatkan Reset
  } else {
    startBtn.classList.remove("d-none");   // tampilkan Mulai
    resetBtn.classList.add("flex-fill");
    resetBtn.classList.remove("mx-auto");
  }
}

// ===== Util =====
function joinSentences(n = 8){
  const pool = [...SENTENCES], out = [];
  for(let i=0;i<n;i++){
    if(pool.length===0) pool.push(...SENTENCES);
    const idx = Math.floor(Math.random()*pool.length);
    out.push(pool.splice(idx,1)[0]);
  }
  return out.join(" ");
}
function fmtMMSS(s){
  const m = Math.floor(s/60);
  const ss = s % 60;
  return `${String(m).padStart(2,"0")}:${String(ss).padStart(2,"0")}`;
}

function renderStream(){
  const s = state.stream, cur = state.pos;
  let html = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    let cls = "";
    if (i < cur) {
      const m = marks.get(i) || 0;
      cls = m === 1 ? "c-ok" : (m === -1 ? "c-bad" : "");
    } else if (i === cur) {
      cls = "c-cur";
    }
    const safe = ch === " " ? " " : ch.replace(/</g,"&lt;").replace(/>/g,"&gt;");
    html += `<span class="${cls}">${safe}</span>`;
  }
  streamEl.innerHTML = html;
}

function computeWPM(){
  const minutes = (state.seconds - state.timeLeft) / 60 || 1/60;
  return Math.max(0, Math.round((state.correct/5) / minutes));
}
function computeAcc(){
  if(state.typed===0) return 0;
  return Math.round((state.correct/state.typed)*100);
}
function updateHUD(){
  const tStr = fmtMMSS(state.timeLeft);
  timeEl.textContent = tStr;
  bigTimerEl.textContent = tStr;
  if(state.timeLeft <= 10) bigTimerEl.classList.add("danger");
  else bigTimerEl.classList.remove("danger");

  wpmEl.textContent = computeWPM();
  accEl.textContent = computeAcc() + "%";
  hiEl.textContent  = Number(localStorage.getItem("tsid_high")||0);
}

// ===== Timer =====
let timerId=null;
function startTimer(){
  clearInterval(timerId);
  timerId = setInterval(()=>{
    if(!state.started || state.finished) return;
    state.timeLeft--;
    if(state.timeLeft<=0){
      state.timeLeft = 0;
      finishRun();
    }
    updateHUD();
  },1000);
}

// ===== Phaser background (kosmetik) =====
class BgScene extends Phaser.Scene{
  constructor(){ super("bg"); }
  create(){
    const w=this.scale.width,h=this.scale.height;
    const g=this.add.graphics();
    for(let i=0;i<60;i++){
      g.fillStyle(0xffffff, 0.15);
      g.fillCircle(Math.random()*w, Math.random()*h, Math.random()*1.8+0.6);
    }
    this.tweens.add({targets:g,alpha:{from:0.95,to:0.4},yoyo:true,repeat:-1,duration:2000});
  }
}
function bootPhaser(){
  new Phaser.Game({
    type: Phaser.CANVAS, parent:"game", width:800, height:150,
    backgroundColor:"rgba(0,0,0,0)", transparent:true, scene:[BgScene]
  });
}

// ===== Input =====
function handleKey(k){
  if(!state.started || state.finished) return;
  const expected = state.stream[state.pos];
  if(expected == null) return;
  state.typed++;

  if(k === expected){
    marks.set(state.pos,1);
    state.correct++;
    if(expected === " "){
      const left = state.stream.lastIndexOf(" ", state.pos-1) + 1;
      const right = state.pos-1;
      let ok = left<=right;
      for(let i=left;i<=right;i++){ if(marks.get(i)!==1){ ok=false; break; } }
      if(ok) state.wordCorrect++;
    }
    state.pos++;
  } else {
    marks.set(state.pos,-1);
    state.pos++;
  }
  renderStream();
  updateHUD();
}

// ===== Control =====
function startRun(){
  if(state.started && !state.finished) return;
  Object.assign(state,{timeLeft:state.seconds, started:true, finished:false, pos:0, typed:0, correct:0, wordCorrect:0});
  marks.clear();
  state.stream = joinSentences(8);
  renderStream();
  hiddenInput.value = "";
  hiddenInput.focus();
  updateHUD();
  setRunningUI(true);       // Mulai hilang, Reset ke tengah
  startTimer();
}
function resetRun(){
  state.started=false; state.finished=false; state.timeLeft=state.seconds;
  marks.clear(); state.pos=0; state.typed=0; state.correct=0; state.wordCorrect=0;
  state.stream = joinSentences(6);
  renderStream(); updateHUD();
  setRunningUI(false);      // tampilkan Mulai kembali
}

// ===== Konfeti =====
let confettiCtx, particles=[];
function launchConfetti(durationMs=2000, count=160){
  const c = confettiCanvas, dpr = window.devicePixelRatio||1;
  c.width = innerWidth*dpr; c.height = innerHeight*dpr;
  c.style.display = "block";
  confettiCtx = c.getContext("2d"); confettiCtx.scale(dpr,dpr);

  particles = Array.from({length:count}, ()=>({
    x: Math.random()*innerWidth,
    y: -20 - Math.random()*innerHeight*0.3,
    vx: (Math.random()-0.5)*3,
    vy: Math.random()*2 + 2,
    size: Math.random()*6 + 4,
    rot: Math.random()*360,
    vr: (Math.random()-0.5)*10,
    color: `hsl(${Math.floor(Math.random()*360)},90%,60%)`
  }));

  const start = performance.now();
  function tick(now){
    const t = now - start;
    confettiCtx.clearRect(0,0,innerWidth,innerHeight);
    for(const p of particles){
      p.x+=p.vx; p.y+=p.vy; p.rot+=p.vr;
      confettiCtx.save(); confettiCtx.translate(p.x,p.y); confettiCtx.rotate(p.rot*Math.PI/180);
      confettiCtx.fillStyle=p.color; confettiCtx.fillRect(-p.size/2,-p.size/2,p.size,p.size);
      confettiCtx.restore();
    }
    if(t<durationMs) requestAnimationFrame(tick);
    else c.style.display="none";
  }
  requestAnimationFrame(tick);
}

// ===== Finish =====
function finishRun(){
  state.finished=true; state.started=false; clearInterval(timerId);
  const wpm = computeWPM(), acc = computeAcc();
  const hi = Number(localStorage.getItem("tsid_high") || 0);
  if(wpm>hi) localStorage.setItem("tsid_high", String(wpm));

  mWpm.textContent = wpm;
  mAcc.textContent = acc + "%";
  mWords.textContent = state.wordCorrect;

  launchConfetti(2400, 160);
  new bootstrap.Modal(resultModalEl).show();
  setRunningUI(false);      // waktu habis: tampilkan Mulai lagi
}

// ===== Init =====
window.addEventListener("DOMContentLoaded", ()=>{
  bootPhaser();
  state.stream = joinSentences(6);
  renderStream(); updateHUD();

  document.getElementById("typingArea").addEventListener("click", ()=> hiddenInput.focus());
  hiddenInput.addEventListener("keydown", (e)=>{
    if(e.key.length===1){ handleKey(e.key); e.preventDefault(); }
    else if(e.key===" " || e.code==="Space"){ handleKey(" "); e.preventDefault(); }
    else if(e.key==="Enter"){ handleKey("\n"); e.preventDefault(); }
    else if(e.key==="Backspace"){ e.preventDefault(); }
  });

  startBtn.onclick = startRun;
  resetBtn.onclick = resetRun;
  setRunningUI(false); // kondisi awal: Mulai terlihat
});
