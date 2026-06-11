const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");

const intro = document.getElementById("intro");
const startButton = document.getElementById("startButton");
const letter = document.getElementById("letter");
const music = document.getElementById("music");
const musicButton = document.getElementById("musicButton");

let W = 0;
let H = 0;
let DPR = Math.min(window.devicePixelRatio || 1, 2);

const isMobile = window.innerWidth < 640;
const PARTICLE_COUNT = isMobile ? 900 : 1450;
const ORBIT_COUNT = isMobile ? 120 : 180;
const FRAME_COUNT = isMobile ? 360 : 520;

let particles = [];
let orbiters = [];
let frameTargets = [];
let heartTargets = [];
let running = false;
let phase = "idle";
let phaseStart = performance.now();

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function easeInOutCubic(t) {
  t = clamp(t, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutExpo(t) {
  t = clamp(t, 0, 1);
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * DPR);
  canvas.height = Math.floor(H * DPR);
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildTargets();
  assignTargets();
}

window.addEventListener("resize", resize);

function heartCoordinate(t, scale) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
  return {
    x: W / 2 + x * scale,
    y: H / 2 + y * scale - H * 0.035
  };
}

function buildHeartTargets() {
  heartTargets = [];
  const scale = Math.min(W, H) / (isMobile ? 31 : 27);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const t = (i / PARTICLE_COUNT) * Math.PI * 2;

    const layer = Math.random();
    const base = heartCoordinate(t, scale);
    const center = { x: W / 2, y: H / 2 - H * 0.035 };

    let x = base.x;
    let y = base.y;

    if (layer < 0.72) {
      const shrink = rand(0.18, 1.0);
      x = center.x + (base.x - center.x) * shrink + rand(-2.4, 2.4);
      y = center.y + (base.y - center.y) * shrink + rand(-2.4, 2.4);
    } else {
      x += rand(-4.5, 4.5);
      y += rand(-4.5, 4.5);
    }

    heartTargets.push({ x, y });
  }
}

function roundedRectPoint(i, n) {
  const w = Math.min(W * .78, 700);
  const h = Math.min(H * .56, 470);
  const cx = W / 2;
  const cy = H / 2 + H * .035;
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  const r = 44;

  const p = i / n;
  let x, y;

  if (p < .25) {
    const q = p / .25;
    x = x0 + r + q * (w - 2 * r);
    y = y0;
  } else if (p < .5) {
    const q = (p - .25) / .25;
    x = x0 + w;
    y = y0 + r + q * (h - 2 * r);
  } else if (p < .75) {
    const q = (p - .5) / .25;
    x = x0 + w - r - q * (w - 2 * r);
    y = y0 + h;
  } else {
    const q = (p - .75) / .25;
    x = x0;
    y = y0 + h - r - q * (h - 2 * r);
  }

  return { x, y };
}

function buildFrameTargets() {
  frameTargets = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const edge = i % FRAME_COUNT;
    const p = roundedRectPoint(edge, FRAME_COUNT);
    const noise = (i / FRAME_COUNT) | 0;
    frameTargets.push({
      x: p.x + rand(-1.8, 1.8) + Math.sin(noise) * rand(-2, 2),
      y: p.y + rand(-1.8, 1.8) + Math.cos(noise) * rand(-2, 2)
    });
  }
}

function buildTargets() {
  buildHeartTargets();
  buildFrameTargets();
}

function assignTargets() {
  if (!particles.length || !heartTargets.length || !frameTargets.length) return;
  particles.forEach((p, i) => {
    p.heart = heartTargets[i % heartTargets.length];
    p.frame = frameTargets[i % frameTargets.length];
  });
}

function createParticles() {
  particles = [];
  orbiters = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push({
      x: rand(0, W),
      y: rand(0, H),
      vx: rand(-0.16, 0.16),
      vy: rand(-0.12, 0.12),
      size: rand(0.65, 2.05),
      alpha: rand(0.35, 0.94),
      phase: rand(0, Math.PI * 2),
      delay: rand(0, 0.95),
      heart: { x: 0, y: 0 },
      frame: { x: 0, y: 0 },
      burstAngle: rand(0, Math.PI * 2),
      burstPower: rand(2.2, 8.4)
    });
  }

  for (let i = 0; i < ORBIT_COUNT; i++) {
    orbiters.push({
      angle: rand(0, Math.PI * 2),
      radius: rand(80, Math.min(W, H) * .42),
      speed: rand(.0007, .0024),
      size: rand(.7, 2.1),
      alpha: rand(.25, .75)
    });
  }

  assignTargets();
}

function setPhase(name) {
  phase = name;
  phaseStart = performance.now();
}

function startMusic() {
  music.volume = 0;
  music.play().then(() => {
    musicButton.classList.add("playing");
    let v = 0;
    const fade = setInterval(() => {
      v += 0.035;
      music.volume = Math.min(v, 0.75);
      if (v >= 0.75) clearInterval(fade);
    }, 120);
  }).catch(() => {});
}

function startExperience() {
  if (running) return;
  running = true;

  intro.classList.add("hidden");
  startMusic();

  setPhase("forming");

  setTimeout(() => setPhase("heartPulse"), 4200);
  setTimeout(() => setPhase("explosion"), 6500);
  setTimeout(() => setPhase("frame"), 8500);
  setTimeout(() => {
    letter.classList.add("visible");
    letter.setAttribute("aria-hidden", "false");
  }, 11200);
}

startButton.addEventListener("click", startExperience);
canvas.addEventListener("click", () => {
  if (!running) startExperience();
});

musicButton.addEventListener("click", () => {
  if (music.paused) {
    music.play().then(() => musicButton.classList.add("playing")).catch(() => {});
  } else {
    music.pause();
    musicButton.classList.remove("playing");
  }
});

function drawBackground(now) {
  const glow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * .7);
  glow.addColorStop(0, "rgba(255, 112, 176, 0.13)");
  glow.addColorStop(.42, "rgba(255, 92, 160, 0.045)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const o of orbiters) {
    o.angle += o.speed;
    const x = W / 2 + Math.cos(o.angle) * o.radius * 1.2;
    const y = H / 2 + Math.sin(o.angle * 1.35) * o.radius * .72;
    const a = o.alpha * (.55 + .45 * Math.sin(now * .001 + o.angle));
    ctx.beginPath();
    ctx.fillStyle = `rgba(255, 194, 220, ${a})`;
    ctx.shadowBlur = 12;
    ctx.shadowColor = "rgba(255, 137, 190, .8)";
    ctx.arc(x, y, o.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function moveParticles(now) {
  const t = (now - phaseStart) / 1000;

  for (const p of particles) {
    let targetX = p.x;
    let targetY = p.y;
    let force = 0.012;

    if (phase === "idle") {
      p.x += Math.sin(now * .00033 + p.phase) * .17 + p.vx;
      p.y += Math.cos(now * .00027 + p.phase) * .13 + p.vy - 0.035;

      if (p.x < -30) p.x = W + 30;
      if (p.x > W + 30) p.x = -30;
      if (p.y < -30) p.y = H + 30;
      if (p.y > H + 30) p.y = -30;
      continue;
    }

    if (phase === "forming") {
      const local = clamp((t / 3.8 - p.delay * .18), 0, 1);
      const e = easeInOutCubic(local);
      targetX = p.heart.x;
      targetY = p.heart.y;
      force = 0.010 + e * 0.045;
    }

    if (phase === "heartPulse") {
      const pulse = 1 + Math.sin(t * Math.PI * 2.1) * 0.045;
      const cx = W / 2;
      const cy = H / 2 - H * .035;
      targetX = cx + (p.heart.x - cx) * pulse;
      targetY = cy + (p.heart.y - cy) * pulse;
      force = 0.075;
    }

    if (phase === "explosion") {
      const outward = easeOutExpo(clamp(t / 1.7, 0, 1));
      const cx = W / 2;
      const cy = H / 2 - H * .035;
      targetX = cx + Math.cos(p.burstAngle) * p.burstPower * 78 * outward;
      targetY = cy + Math.sin(p.burstAngle) * p.burstPower * 54 * outward;
      force = 0.055;
    }

    if (phase === "frame") {
      const local = clamp((t / 3.1 - p.delay * .12), 0, 1);
      const e = easeInOutCubic(local);
      targetX = p.frame.x;
      targetY = p.frame.y;
      force = 0.014 + e * 0.06;
    }

    p.x += (targetX - p.x) * force;
    p.y += (targetY - p.y) * force;
  }
}

function drawParticles(now) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const phaseBoost =
    phase === "heartPulse" ? 1.6 :
    phase === "explosion" ? 1.85 :
    phase === "frame" ? 1.45 : 1;

  for (const p of particles) {
    const shimmer = .62 + .38 * Math.sin(now * .0042 + p.phase);
    const alpha = clamp(p.alpha * shimmer * phaseBoost, 0, 1);
    const size = p.size * (phase === "heartPulse" ? 1.28 : phase === "explosion" ? 1.5 : 1);

    const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 5.5);
    grd.addColorStop(0, `rgba(255, 245, 251, ${alpha})`);
    grd.addColorStop(.35, `rgba(255, 148, 195, ${alpha * .62})`);
    grd.addColorStop(1, `rgba(255, 90, 168, 0)`);

    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size * 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 245, 250, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawFrameGlow(now) {
  if (phase !== "frame" && !letter.classList.contains("visible")) return;

  const t = phase === "frame" ? clamp((now - phaseStart) / 3200, 0, 1) : 1;
  const e = easeInOutCubic(t);
  const w = Math.min(W * .78, 700);
  const h = Math.min(H * .56, 470);
  const x = W / 2 - w / 2;
  const y = H / 2 + H * .035 - h / 2;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = `rgba(255, 210, 232, ${0.36 * e})`;
  ctx.lineWidth = 1.2;
  ctx.shadowBlur = 24;
  ctx.shadowColor = "rgba(255, 138, 190, .9)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 44);
  ctx.stroke();
  ctx.restore();
}

function animate(now) {
  ctx.clearRect(0, 0, W, H);
  drawBackground(now);
  moveParticles(now);
  drawParticles(now);
  drawFrameGlow(now);
  requestAnimationFrame(animate);
}

resize();
createParticles();
requestAnimationFrame(animate);
