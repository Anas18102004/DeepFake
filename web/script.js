const $ = (sel) => document.querySelector(sel);

const dropzone = $('#dropzone');
const fileInput = $('#file-input');
const previewSection = $('#preview-section');
const previewImg = $('#preview-img');
const resultEl = $('#result');
const particlesCanvas = document.getElementById('particles');
const resultIcon = $('#result-icon');
const confidenceCircle = $('#confidence-circle');
const confidenceText = $('#confidence-text');

// Simple particles animation (subtle)
(function particles() {
  const ctx = particlesCanvas.getContext('2d');
  const DPR = window.devicePixelRatio || 1;
  let w, h;
  const nodes = Array.from({ length: 60 }).map(() => ({
    x: Math.random(), y: Math.random(),
    vx: (Math.random() - 0.5) * 0.0006,
    vy: (Math.random() - 0.5) * 0.0006,
    r: 1 + Math.random() * 1.5,
  }));
  function resize() {
    w = particlesCanvas.clientWidth = window.innerWidth;
    h = particlesCanvas.clientHeight = window.innerHeight;
    particlesCanvas.width = w * DPR; particlesCanvas.height = h * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize); resize();
  function step() {
    ctx.clearRect(0, 0, w, h);
    nodes.forEach(n => {
      n.x += n.vx; n.y += n.vy;
      if (n.x < 0 || n.x > 1) n.vx *= -1;
      if (n.y < 0 || n.y > 1) n.vy *= -1;
      const px = n.x * w, py = n.y * h;
      const grd = ctx.createRadialGradient(px, py, 0, px, py, 60);
      grd.addColorStop(0, 'rgba(0,187,249,0.16)');
      grd.addColorStop(1, 'rgba(155,93,229,0.0)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(px, py, 60, 0, Math.PI*2); ctx.fill();
    });
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
})();

function setDragOver(isOver) {
  dropzone.classList.toggle('dragover', isOver);
}

function previewFile(file) {
  const url = URL.createObjectURL(file);
  previewImg.src = url; previewSection.classList.remove('hidden');
}

function setConfidence(percent) {
  const val = Math.max(0, Math.min(100, percent));
  if (confidenceCircle) confidenceCircle.style.setProperty('--val', String(val));
  if (confidenceText) confidenceText.textContent = `${val.toFixed(0)}%`;
}

async function uploadAndPredict(file) {
  resultEl.innerHTML = 'Processing…';
  resultIcon?.classList.remove('icon-real', 'icon-fake');
  setConfidence(0);
  const form = new FormData();
  form.append('image', file);
  const resp = await fetch('/api/predict', { method: 'POST', body: form });
  const data = await resp.json();
  if (!resp.ok) {
    resultEl.innerHTML = `<span class="fake glow">❌ Error: ${data.error || 'Prediction failed'}</span>`;
    resultIcon?.classList.add('icon-fake');
    return;
  }
  const label = data.label;
  const conf = (data.confidence * 100).toFixed(1);
  if (label === 'REAL') {
    resultEl.innerHTML = `<span class="real glow">✔️ REAL</span> <span style="opacity:.8">(${conf}% confidence)</span>`;
    resultIcon?.classList.add('icon-real');
  } else {
    resultEl.innerHTML = `<span class="fake glow">❌ FAKE</span> <span style="opacity:.8">(${conf}% confidence)</span>`;
    resultIcon?.classList.add('icon-fake');
  }
  setConfidence(parseFloat(conf));
}

// Drag & Drop events
['dragenter','dragover'].forEach(evt => dropzone.addEventListener(evt, e => { e.preventDefault(); setDragOver(true); }));
['dragleave','drop'].forEach(evt => dropzone.addEventListener(evt, e => { e.preventDefault(); setDragOver(false); }));

dropzone.addEventListener('drop', (e) => {
  const file = e.dataTransfer.files?.[0];
  if (file) { previewFile(file); uploadAndPredict(file); }
});

dropzone.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) { previewFile(file); uploadAndPredict(file); }
});

// Accordion interactions
document.querySelectorAll('.acc-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const panel = btn.nextElementSibling;
    if (!(panel instanceof HTMLElement)) return;
    const open = panel.style.maxHeight && panel.style.maxHeight !== '0px';
    document.querySelectorAll('.acc-panel').forEach(p => { if (p instanceof HTMLElement) { p.style.maxHeight = '0px'; p.classList.remove('open'); }});
    if (!open) { panel.style.maxHeight = panel.scrollHeight + 'px'; panel.classList.add('open'); }
  });
});

// Tilt effect for tech cards
document.querySelectorAll('.tilt').forEach(card => {
  const el = card;
  let rect;
  function onMove(e) {
    rect = rect || el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - y) * 10;
    const ry = (x - 0.5) * 10;
    el.style.transform = `perspective(600px) rotateX(${rx}deg) rotateY(${ry}deg)`;
  }
  function onLeave() { el.style.transform = 'perspective(600px) rotateX(0deg) rotateY(0deg)'; rect = undefined; }
  el.addEventListener('mousemove', onMove);
  el.addEventListener('mouseleave', onLeave);
});
