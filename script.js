// เกมบวก-ลบง่าย ๆ สำหรับเด็ก
// - แสดงตัวเลข 1..10
// - สุ่มโจทย์ (a +/- b) โดยผลลัพธ์อยู่ใน 1..10
// - ไฮไลต์เลขเริ่มต้น (ตัวตั้ง) และให้ลูกศรซ้าย/ขวา ย้ายไฮไลต์ทีละ 1
// - เมื่อไฮไลต์ไปถึงผลลัพธ์ จะแสดงถูกต้องและเล่นจุดพุ (animation)

const numbersContainer = document.getElementById('NumbersContainer');
const problemEl = document.getElementById('Problem');
const messageEl = document.getElementById('Message');
const nextBtn = document.getElementById('NextButton');
const stepCountEl = document.getElementById('StepCount');

// เสียงประกอบ (ใช้ Web Audio API - ไม่ต้องใช้ไฟล์ภายนอก)
const soundToggleBtn = document.getElementById('SoundToggle');
let soundEnabled = true;
let audioContext = null;

// สร้าง AudioContext เมื่อมี user interaction ครั้งแรก
function initAudio(){
  if(!audioContext){
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioContext;
}

soundToggleBtn.addEventListener('click', ()=>{
  initAudio(); // สร้าง context เมื่อคลิกครั้งแรก
  soundEnabled = !soundEnabled;
  soundToggleBtn.setAttribute('aria-pressed', String(soundEnabled));
  soundToggleBtn.textContent = `เสียง: ${soundEnabled? 'เปิด 🔊' : 'ปิด 🔇'}`;
});

// สร้างเสียง "ปิ๊ก" สั้น ๆ เมื่อเลื่อน
function playMoveSound(){
  if(!soundEnabled) return;
  const ctx = initAudio();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.frequency.value = 800; // เสียงสูง
  osc.type = 'sine';
  
  gain.gain.setValueAtTime(0.3, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
  
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 0.1);
}

// สร้างเสียงตบมือ (เมื่อตอบถูก)
function playCorrectSound(){
  if(!soundEnabled) return;
  const ctx = initAudio();
  
  // สร้างเสียงตบมือ 3 ครั้ง
  const clapTimes = [0, 0.15, 0.3];
  
  clapTimes.forEach((time) => {
    // เสียง clap = white noise + filter
    const bufferSize = ctx.sampleRate * 0.1; // 0.1 วินาที
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // สร้าง white noise
    for(let i = 0; i < bufferSize; i++){
      data[i] = Math.random() * 2 - 1;
    }
    
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1;
    
    const gain = ctx.createGain();
    const startTime = ctx.currentTime + time;
    
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    
    gain.gain.setValueAtTime(0.5, startTime);
    gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.1);
    
    noise.start(startTime);
    noise.stop(startTime + 0.1);
  });
}

function playSound(name){
  if(name === 'move'){
    playMoveSound();
  } else if(name === 'correct'){
    playCorrectSound();
  }
}

let currentHighlight = 0; // index 0..9
let currentAnswerIndex = 0;
let currentProblem = null;
let allowInput = true;
let startPosition = 0; // ตำแหน่งเริ่มต้น
let keyPressed = {}; // ป้องกันการกดค้าง

function createNumbers(){
  numbersContainer.innerHTML = '';
  for(let i=1;i<=10;i++){
    const d = document.createElement('div');
    d.className = 'number';
    d.dataset.value = i;
    d.textContent = i;
    numbersContainer.appendChild(d);
  }
}

function randomProblem(){
  // สร้างโจทย์ a op b = result, โดย a และ result อยู่ใน 1..10
  const op = Math.random() < 0.5 ? '+' : '-';
  let a, b, result;
  // เพื่อให้ผลลัพธ์ใน 1..10
  if(op === '+'){
    a = randInt(1,9);
    b = randInt(1, 10 - a);
    result = a + b;
  } else {
    a = randInt(2,10);
    b = randInt(1, a-1);
    result = a - b;
  }
  return {a, b, op, result};
}

function randInt(min,max){return Math.floor(Math.random()*(max-min+1))+min}

function renderProblem(prob){
  problemEl.textContent = `${prob.a} ${prob.op} ${prob.b} = ?`;
  messageEl.textContent = '';
  // ไฮไลต์ตัวตั้ง
  const nodes = Array.from(numbersContainer.children);
  nodes.forEach(n=>n.classList.remove('highlight', 'add', 'subtract'));
  const startIndex = prob.a - 1;
  currentHighlight = startIndex;
  startPosition = startIndex; // เก็บตำแหน่งเริ่มต้น
  stepCountEl.textContent = prob.a.toString(); // แสดงตัวเลขเริ่มต้น
  nodes[currentHighlight].classList.add('highlight');
  currentAnswerIndex = prob.result - 1;
  currentProblem = prob;
  allowInput = true;
  nextBtn.classList.add('hidden');
}

function moveLeft(){
  if(!allowInput) return;
  if(currentHighlight > 0){
    updateHighlight(currentHighlight-1, 'subtract');
  }
}
function moveRight(){
  if(!allowInput) return;
  if(currentHighlight < 9){
    updateHighlight(currentHighlight+1, 'add');
  }
}

function updateHighlight(newIndex, direction){
  const nodes = Array.from(numbersContainer.children);
  nodes[currentHighlight].classList.remove('highlight', 'add', 'subtract');
  
  currentHighlight = newIndex;
  
  // คำนวณตำแหน่งสัมพัทธ์จากจุดเริ่มต้น
  const relativePosition = currentHighlight - startPosition;
  const startValue = startPosition + 1; // แปลง index เป็นค่าตัวเลข (1-10)
  
  if(relativePosition > 0){
    stepCountEl.textContent = `${startValue} + ${relativePosition}`;
  } else if(relativePosition < 0){
    stepCountEl.textContent = `${startValue} - ${Math.abs(relativePosition)}`;
  } else {
    stepCountEl.textContent = startValue.toString();
  }
  
  nodes[currentHighlight].classList.add('highlight');
  
  // เพิ่ม class สีตามทิศทาง
  if(direction === 'add'){
    nodes[currentHighlight].classList.add('add');
  } else if(direction === 'subtract'){
    nodes[currentHighlight].classList.add('subtract');
  }

  playSound('move');

  // ถ้าไปถึงคำตอบ
  if(currentHighlight === currentAnswerIndex){
    onCorrect();
  }
}

function onCorrect(){
  allowInput = false;
  messageEl.textContent = 'ถูกต้อง! 🎉';
  playSound('correct');
  
  // เล่นจุดพุ (confetti animation)
  const correctNode = numbersContainer.children[currentHighlight];
  correctNode.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(1.3)' },
    { transform: 'scale(1)' }
  ], { duration: 400, easing: 'ease-out' });
  
  // สร้างจุดพุ confetti
  createConfetti(correctNode);

  nextBtn.classList.remove('hidden');
}

// สร้าง confetti effect
function createConfetti(element){
  const rect = element.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  
  const colors = ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff', '#00d2d3', '#1dd1a1', '#ffeaa7'];
  const particleCount = 30;
  
  for(let i = 0; i < particleCount; i++){
    const confetti = document.createElement('div');
    confetti.className = 'confetti';
    confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
    confetti.style.left = centerX + 'px';
    confetti.style.top = centerY + 'px';
    
    document.body.appendChild(confetti);
    
    const angle = (Math.PI * 2 * i) / particleCount;
    const velocity = 3 + Math.random() * 2;
    const tx = Math.cos(angle) * velocity * 50;
    const ty = Math.sin(angle) * velocity * 50;
    
    confetti.animate([
      { transform: `translate(0, 0) rotate(0deg)`, opacity: 1 },
      { transform: `translate(${tx}px, ${ty}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }
    ], {
      duration: 1000 + Math.random() * 500,
      easing: 'cubic-bezier(0, .9, .57, 1)'
    });
    
    setTimeout(() => confetti.remove(), 1500);
  }
}

// keyboard handling
window.addEventListener('keydown', (e)=>{
  // ป้องกันการกดค้าง - ต้องกดแล้วยกทุกครั้ง
  if(keyPressed[e.key]) return;
  
  if(e.key === 'ArrowLeft'){
    e.preventDefault();
    keyPressed[e.key] = true;
    moveLeft();
  } else if(e.key === 'ArrowRight'){
    e.preventDefault();
    keyPressed[e.key] = true;
    moveRight();
  } else if(e.key === 'Enter'){
    if(!allowInput){
      keyPressed[e.key] = true;
      nextProblem();
    }
  }
});

window.addEventListener('keyup', (e)=>{
  // รีเซ็ตสถานะเมื่อยกปุ่ม
  keyPressed[e.key] = false;
});

nextBtn.addEventListener('click', nextProblem);

function nextProblem(){
  const p = randomProblem();
  renderProblem(p);
}

// init
createNumbers();
nextProblem();

// ให้ container focus เพื่อรับคีย์บอร์ดในมือถือ
numbersContainer.addEventListener('click', ()=>numbersContainer.focus());

// small accessibility: allow clicking numbers to move highlight
numbersContainer.addEventListener('click', (ev)=>{
  const t = ev.target.closest('.number');
  if(!t) return;
  const idx = Number(t.dataset.value)-1;
  const direction = idx > currentHighlight ? 'add' : 'subtract';
  updateHighlight(idx, direction);
});
