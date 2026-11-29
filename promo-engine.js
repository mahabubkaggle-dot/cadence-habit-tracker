(() => {
  'use strict';

  const W = 1920;
  const H = 1080;
  const DURATION = 22.0;
  const SCENES = [
    { start: 0, label: '1. Hook' },
    { start: 3.4, label: '2. Reveal' },
    { start: 6.2, label: '3. Daily Flow' },
    { start: 11.4, label: '4. Rhythm' },
    { start: 15.4, label: '5. Share Card' },
    { start: 19.2, label: '6. Outro' },
  ];

  // Easing functions (Zelios / Apple-grade motion physics)
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, t0, t1) => clamp01((t - t0) / (t1 - t0));
  const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
  const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const easeOutBack = (x) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  // Subtle procedural film grain (shared & cached once)
  let cachedGrainCanvas = null;
  function getGrainCanvas() {
    if (cachedGrainCanvas) return cachedGrainCanvas;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const g = c.getContext('2d');
    const img = g.createImageData(160, 160);
    let s = 4242;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 16807) % 2147483647;
      const v = s & 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    cachedGrainCanvas = c;
    return c;
  }

  // Preload profile avatar for Scene 5
  const avatarImg = new Image();
  avatarImg.src = '/assets/promo-avatar.jpg';

  function formatTime(sec) {
    const s = Math.floor(sec);
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function createPlayer(canvas, options = {}) {
    const ctx = canvas.getContext('2d');
    const onFrame = typeof options.onFrame === 'function' ? options.onFrame : null;
    const onStateChange = typeof options.onStateChange === 'function' ? options.onStateChange : null;

    let currentTime = 0;
    let playing = true;
    let running = false;
    let stopAtEnd = false;
    let rafId = null;
    let lastTs = null;

    function rr(x, y, w, h, r) {
      const rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    function drawBackdrop(t, mode = 'dark') {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      if (mode === 'editorial') {
        grad.addColorStop(0, '#faf8f3');
        grad.addColorStop(0.55, '#f0ece1');
        grad.addColorStop(1, '#e5eee9');
      } else if (mode === 'sunset') {
        grad.addColorStop(0, '#1e1022');
        grad.addColorStop(0.55, '#431a2f');
        grad.addColorStop(1, '#1d1226');
      } else {
        grad.addColorStop(0, '#0a0d12');
        grad.addColorStop(0.55, '#111620');
        grad.addColorStop(1, '#0b1617');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Moving atmospheric aurora orbs
      const ox1 = W * (0.78 + Math.sin(t * 0.45) * 0.06);
      const oy1 = H * (0.22 + Math.cos(t * 0.35) * 0.05);
      const g1 = ctx.createRadialGradient(ox1, oy1, 20, ox1, oy1, 680);
      g1.addColorStop(0, mode === 'sunset' ? 'rgba(251,146,60,0.34)' : mode === 'editorial' ? 'rgba(15,118,110,0.16)' : 'rgba(45,212,191,0.24)');
      g1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      const ox2 = W * (0.20 + Math.cos(t * 0.4) * 0.06);
      const oy2 = H * (0.82 + Math.sin(t * 0.3) * 0.05);
      const g2 = ctx.createRadialGradient(ox2, oy2, 20, ox2, oy2, 720);
      g2.addColorStop(0, mode === 'sunset' ? 'rgba(244,63,94,0.26)' : mode === 'editorial' ? 'rgba(217,119,6,0.14)' : 'rgba(99,102,241,0.22)');
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);

      // Slowly rotating orbital rings
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(t * 0.05);
      ctx.strokeStyle = mode === 'editorial' ? 'rgba(15,118,110,0.09)' : 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1.5;
      [380, 560, 760].forEach((r, idx) => {
        ctx.beginPath();
        ctx.setLineDash(idx === 1 ? [12, 16] : []);
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.restore();

      // Film grain
      ctx.save();
      ctx.globalAlpha = 0.035;
      ctx.fillStyle = ctx.createPattern(getGrainCanvas(), 'repeat');
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    function drawCursor(x, y, clickP = 0) {
      ctx.save();
      ctx.translate(x, y);
      if (clickP > 0 && clickP < 1) {
        ctx.beginPath();
        ctx.arc(0, 0, lerp(10, 58, easeOutExpo(clickP)), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(45, 212, 191, ${(1 - clickP) * 0.9})`;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      const pressScale = clickP > 0 && clickP < 0.35 ? 0.84 : 1;
      ctx.scale(pressScale, pressScale);
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(30, 19);
      ctx.lineTo(16, 23);
      ctx.lineTo(9, 36);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#0b0d11';
      ctx.stroke();
      ctx.restore();
    }

    function drawSparks(x, y, p) {
      if (p <= 0 || p >= 1) return;
      const colors = ['#2dd4bf', '#fbbf24', '#60a5fa', '#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#60a5fa'];
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + 0.3;
        const dist = lerp(8, 72, easeOutExpo(p));
        const px = Math.cos(angle) * dist;
        const py = Math.sin(angle) * dist;
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.arc(px, py, lerp(6, 2, p), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // SCENE 1 (0.0s – 3.4s): Kinetic Typography Hook
    function drawScene1(t) {
      drawBackdrop(t, 'dark');
      const p1 = easeOutExpo(seg(t, 0.15, 0.9));
      const p2 = easeOutExpo(seg(t, 1.05, 1.85));
      const exitP = easeInOutCubic(seg(t, 2.85, 3.4));

      ctx.save();
      ctx.translate(W / 2, H / 2);
      const s = lerp(1, 1.18, exitP);
      ctx.scale(s, s);
      ctx.globalAlpha = 1 - exitP;

      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(244, 243, 239, 0.72)';
      ctx.font = '500 66px Inter, sans-serif';
      ctx.save();
      ctx.globalAlpha *= p1;
      ctx.fillText("Habits don't build in one day.", 0, lerp(30, -34, p1));
      ctx.restore();

      if (t > 0.95) {
        ctx.save();
        ctx.globalAlpha *= p2;
        const y2 = lerp(120, 68, p2);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 94px Newsreader, Georgia, serif';
        ctx.fillText('Consistency builds them.', 0, y2);

        const ulP = easeOutExpo(seg(t, 1.5, 2.35));
        const ulW = 470 * ulP;
        rr(-485, y2 + 18, ulW, 8, 4);
        ctx.fillStyle = '#2dd4bf';
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    // SCENE 2 (3.4s – 6.2s): Brand Reveal ("Cadence")
    function drawScene2(t) {
      drawBackdrop(t, 'editorial');
      const lt = t - 3.4;
      const logoPop = easeOutBack(seg(lt, 0.08, 0.75));
      const textP = easeOutExpo(seg(lt, 0.55, 1.25));
      const subP = easeOutExpo(seg(lt, 1.0, 1.65));
      const exitP = easeInOutCubic(seg(lt, 2.3, 2.8));

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(lerp(1, 0.9, exitP), lerp(1, 0.9, exitP));
      ctx.globalAlpha = 1 - exitP;

      const ringP = easeOutExpo(seg(lt, 0.2, 1.6));
      ctx.beginPath();
      ctx.arc(0, -86, lerp(60, 210, ringP), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(15, 118, 110, ${(1 - ringP) * 0.45})`;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.save();
      ctx.translate(0, -86);
      ctx.scale(logoPop, logoPop);
      ctx.shadowColor = 'rgba(15, 118, 110, 0.35)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 14;
      rr(-64, -64, 128, 128, 32);
      ctx.fillStyle = '#0f766e';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 34, -Math.PI / 2, Math.PI * 1.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.lineTo(-2, 14);
      ctx.lineTo(22, -12);
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.save();
      ctx.globalAlpha *= textP;
      ctx.fillStyle = '#1c1b18';
      ctx.font = '700 108px Newsreader, Georgia, serif';
      ctx.fillText('Cadence', 0, lerp(110, 74, textP));
      ctx.restore();

      ctx.save();
      ctx.globalAlpha *= subP;
      ctx.fillStyle = '#5f5b52';
      ctx.font = '500 32px Inter, sans-serif';
      ctx.fillText('Your calm daily habit & progress journal', 0, lerp(170, 140, subP));
      ctx.restore();

      ctx.restore();
    }

    // SCENE 3 (6.2s – 11.4s): Act 1 — Daily Check-ins & Multi-Time Stepper
    function drawScene3(t) {
      drawBackdrop(t, 'editorial');
      const lt = t - 6.2;
      const enterP = easeOutExpo(seg(lt, 0, 0.75));
      const exitP = easeInOutCubic(seg(lt, 4.7, 5.2));

      const camScale = lerp(0.92, 1.06, easeInOutCubic(seg(lt, 0, 4.7)));

      ctx.save();
      ctx.globalAlpha = enterP * (1 - exitP);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f766e';
      ctx.font = '700 22px Inter, sans-serif';
      ctx.fillText('01 · EFFORTLESS DAILY TRACKING', W / 2, 108);
      ctx.fillStyle = '#1c1b18';
      ctx.font = '700 54px Newsreader, Georgia, serif';
      ctx.fillText('Check off routines & count multi-time habits', W / 2, 172);

      ctx.translate(W / 2, 595);
      ctx.scale(camScale, camScale);
      const winW = 1140;
      const winH = 620;
      const wx = -winW / 2;
      const wy = -winH / 2 + lerp(40, 0, enterP);

      ctx.shadowColor = 'rgba(28, 27, 24, 0.14)';
      ctx.shadowBlur = 55;
      ctx.shadowOffsetY = 24;
      rr(wx, wy, winW, winH, 28);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#e5e2d9';
      ctx.lineWidth = 2;
      ctx.stroke();

      const habit1Checked = lt >= 1.5;
      const waterCount = lt < 2.75 ? 6 : lt < 3.65 ? 7 : 8;
      const pct = habit1Checked ? (waterCount === 8 ? 100 : 67) : 33;

      rr(wx + 44, wy + 40, winW - 88, 124, 20);
      ctx.fillStyle = '#f6f5f1';
      ctx.fill();

      const rcx = wx + 124;
      const rcy = wy + 102;
      ctx.beginPath();
      ctx.arc(rcx, rcy, 40, 0, Math.PI * 2);
      ctx.strokeStyle = '#e4e0d5';
      ctx.lineWidth = 10;
      ctx.stroke();

      const ringAngle = (Math.PI * 2 * pct) / 100;
      ctx.beginPath();
      ctx.arc(rcx, rcy, 40, -Math.PI / 2, -Math.PI / 2 + ringAngle);
      ctx.strokeStyle = '#0f766e';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.fillStyle = '#1c1b18';
      ctx.font = '700 24px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${pct}%`, rcx, rcy + 8);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#1c1b18';
      ctx.font = '700 30px Inter, sans-serif';
      ctx.fillText(pct === 100 ? 'All 3 habits complete' : `${habit1Checked ? 2 : 1} of 3 completed`, wx + 190, wy + 96);
      ctx.fillStyle = '#656158';
      ctx.font = '500 20px Inter, sans-serif';
      ctx.fillText(habit1Checked ? 'Best active streak: 14 days' : 'Best active streak: 13 days', wx + 190, wy + 130);

      // Habit Row 1: Morning Movement
      const h1Y = wy + 196;
      const h1Pop = habit1Checked ? lerp(1.025, 1, easeOutExpo(seg(lt, 1.5, 1.9))) : 1;
      ctx.save();
      ctx.translate(wx + winW / 2, h1Y + 54);
      ctx.scale(h1Pop, h1Pop);
      rr(-winW / 2 + 44, -54, winW - 88, 108, 20);
      ctx.fillStyle = habit1Checked ? 'rgba(15, 118, 110, 0.06)' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = habit1Checked ? 'rgba(15, 118, 110, 0.4)' : '#e5e2d9';
      ctx.lineWidth = 2;
      ctx.stroke();

      rr(-winW / 2 + 74, -22, 44, 44, 12);
      ctx.fillStyle = habit1Checked ? '#0f766e' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = habit1Checked ? '#0f766e' : '#cbc6ba';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (habit1Checked) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-winW / 2 + 86, 0);
        ctx.lineTo(-winW / 2 + 94, 8);
        ctx.lineTo(-winW / 2 + 108, -8);
        ctx.stroke();
      }

      ctx.fillStyle = '#1c1b18';
      ctx.font = '600 28px Inter, sans-serif';
      ctx.fillText('Morning Movement', -winW / 2 + 144, -4);
      ctx.fillStyle = '#656158';
      ctx.font = '500 20px Inter, sans-serif';
      ctx.fillText(habit1Checked ? '25 mins · 14d streak' : '25 mins · 13d streak', -winW / 2 + 144, 28);

      if (habit1Checked) {
        const badgeP = easeOutBack(seg(lt, 1.5, 1.95));
        ctx.save();
        ctx.translate(winW / 2 - 140, 0);
        ctx.scale(badgeP, badgeP);
        rr(-68, -20, 136, 40, 20);
        ctx.fillStyle = 'rgba(15, 118, 110, 0.14)';
        ctx.fill();
        ctx.fillStyle = '#0f766e';
        ctx.font = '700 18px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('+14d Streak', 0, 6);
        ctx.textAlign = 'left';
        ctx.restore();
      }
      ctx.restore();

      // Habit Row 2: Drink Water
      const h2Y = wy + 332;
      const wDone = waterCount >= 8;
      rr(wx + 44, h2Y, winW - 88, 224, 20);
      ctx.fillStyle = wDone ? 'rgba(8, 145, 178, 0.06)' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = wDone ? 'rgba(8, 145, 178, 0.4)' : '#e5e2d9';
      ctx.lineWidth = 2;
      ctx.stroke();

      rr(wx + 74, h2Y + 32, 44, 44, 12);
      ctx.fillStyle = wDone ? '#0891b2' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = wDone ? '#0891b2' : '#cbc6ba';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (wDone) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(wx + 86, h2Y + 54);
        ctx.lineTo(wx + 94, h2Y + 62);
        ctx.lineTo(wx + 108, h2Y + 46);
        ctx.stroke();
      }

      ctx.fillStyle = '#1c1b18';
      ctx.font = '600 28px Inter, sans-serif';
      ctx.fillText('Drink Water', wx + 144, h2Y + 52);
      ctx.fillStyle = '#656158';
      ctx.font = '500 20px Inter, sans-serif';
      ctx.fillText('8× per day · 250ml glass', wx + 144, h2Y + 84);

      rr(wx + 74, h2Y + 114, winW - 148, 84, 16);
      ctx.fillStyle = '#f3f1eb';
      ctx.fill();

      const wPct = Math.round((waterCount / 8) * 100);
      ctx.fillStyle = '#5f5b52';
      ctx.font = '600 18px Inter, sans-serif';
      ctx.fillText(wDone ? 'Goal reached (8 of 8)' : `${waterCount} of 8 completed`, wx + 100, h2Y + 148);
      ctx.textAlign = 'right';
      ctx.fillText(`${wPct}%`, wx + winW - 290, h2Y + 148);
      ctx.textAlign = 'left';

      const barW = winW - 390;
      rr(wx + 100, h2Y + 164, barW, 12, 6);
      ctx.fillStyle = '#e2dfd5';
      ctx.fill();
      rr(wx + 100, h2Y + 164, (barW * wPct) / 100, 12, 6);
      ctx.fillStyle = '#0891b2';
      ctx.fill();

      const stX = wx + winW - 266;
      const stY = h2Y + 130;
      rr(stX, stY, 166, 52, 26);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#e2dfd5';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#1c1b18';
      ctx.font = '700 22px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('−', stX + 28, stY + 34);
      ctx.fillText(`${waterCount} / 8`, stX + 83, stY + 34);

      const plusX = stX + 138;
      const plusY = stY + 26;
      ctx.beginPath();
      ctx.arc(plusX, plusY, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#0891b2';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText('+', plusX, plusY + 8);
      ctx.textAlign = 'left';

      const c1x = wx + 96;
      const c1y = h1Y + 54;
      const c2x = plusX;
      const c2y = plusY;

      let curX = wx + 520;
      let curY = wy + 480;
      if (lt < 1.5) {
        const mp = easeInOutCubic(seg(lt, 0.55, 1.4));
        curX = lerp(wx + 420, c1x, mp);
        curY = lerp(wy + 380, c1y, mp);
      } else if (lt < 2.75) {
        const mp = easeInOutCubic(seg(lt, 1.85, 2.65));
        curX = lerp(c1x, c2x, mp);
        curY = lerp(c1y, c2y, mp);
      } else {
        curX = c2x;
        curY = c2y;
      }

      const click1 = seg(lt, 1.5, 2.0);
      const click2 = seg(lt, 2.75, 3.25);
      const click3 = seg(lt, 3.65, 4.15);
      const activeClick = click3 > 0 && click3 < 1 ? click3 : click2 > 0 && click2 < 1 ? click2 : click1;

      if (lt >= 0.45 && lt <= 4.5) {
        drawCursor(curX, curY, activeClick);
      }
      drawSparks(c1x, c1y, seg(lt, 1.5, 2.15));
      drawSparks(c2x, c2y, seg(lt, 3.65, 4.35));

      ctx.restore();
    }

    // SCENE 4 (11.4s – 15.4s): Act 2 — 14-Day Rhythm & Reflection
    function drawScene4(t) {
      drawBackdrop(t, 'dark');
      const lt = t - 11.4;
      const enterP = easeOutExpo(seg(lt, 0, 0.7));
      const exitP = easeInOutCubic(seg(lt, 3.5, 4.0));

      ctx.save();
      ctx.globalAlpha = enterP * (1 - exitP);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#2dd4bf';
      ctx.font = '700 22px Inter, sans-serif';
      ctx.fillText('02 · CONSISTENCY OVER TIME', W / 2, 112);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 54px Newsreader, Georgia, serif';
      ctx.fillText('See your 14-day rhythm & reflect daily', W / 2, 176);

      const cardX = 220;
      const cardY = 236 + lerp(36, 0, enterP);
      const cardW = 1480;
      const cardH = 440;
      rr(cardX, cardY, cardW, cardH, 28);
      ctx.fillStyle = 'rgba(26, 30, 38, 0.88)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const rows = [
        { name: 'Morning Movement', color: '#2dd4bf', pattern: [1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1] },
        { name: 'Drink Water (8×)', color: '#60a5fa', pattern: [0.7, 1, 1, 0.8, 1, 1, 0.75, 1, 1, 1, 0.85, 1, 1, 1] },
        { name: 'Deep Reading', color: '#a78bfa', pattern: [1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1] },
        { name: 'Evening Unwind', color: '#fbbf24', pattern: [0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1] },
      ];

      rows.forEach((row, rIdx) => {
        const ry = cardY + 62 + rIdx * 88;
        ctx.fillStyle = '#e5e7eb';
        ctx.font = '600 24px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(row.name, cardX + 48, ry + 34);

        row.pattern.forEach((val, cIdx) => {
          const delay = 0.2 + cIdx * 0.08 + rIdx * 0.06;
          const cellP = easeOutBack(seg(lt, delay, delay + 0.35));
          const cx = cardX + 356 + cIdx * 76;
          const cy = ry + 26;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(cellP, cellP);
          rr(-26, -26, 52, 52, 12);
          if (val >= 1) {
            ctx.fillStyle = row.color;
          } else if (val > 0) {
            ctx.fillStyle = row.color;
            ctx.globalAlpha = 0.35;
          } else {
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
          }
          ctx.fill();
          ctx.restore();
        });
      });

      const refP = easeOutExpo(seg(lt, 1.3, 2.0));
      const refY = 716 + lerp(44, 0, refP);
      ctx.save();
      ctx.globalAlpha *= refP;
      rr(cardX, refY, cardW, 210, 26);
      ctx.fillStyle = 'rgba(26, 30, 38, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#2dd4bf';
      ctx.font = '700 18px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('DAILY REFLECTION  ·  ENERGY: GOOD', cardX + 48, refY + 62);

      const fullQuote = '“Showing up every morning turned effort into automatic rhythm.”';
      const chars = Math.floor(fullQuote.length * clamp01(seg(lt, 1.65, 3.1)));
      ctx.fillStyle = '#f4f3ef';
      ctx.font = 'italic 500 34px Newsreader, Georgia, serif';
      ctx.fillText(fullQuote.slice(0, chars), cardX + 48, refY + 134);
      ctx.restore();

      ctx.restore();
    }

    // SCENE 5 (15.4s – 19.2s): Act 3 — Level Up & Share Progress Card
    function drawScene5(t) {
      drawBackdrop(t, 'sunset');
      const lt = t - 15.4;
      const enterP = easeOutBack(seg(lt, 0, 0.85));
      const exitP = easeInOutCubic(seg(lt, 3.3, 3.8));

      ctx.save();
      ctx.globalAlpha = clamp01(enterP) * (1 - exitP);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 22px Inter, sans-serif';
      ctx.fillText('03 · LEVEL UP & SHARE', W / 2, 108);
      ctx.fillStyle = '#fffaf5';
      ctx.font = '700 54px Newsreader, Georgia, serif';
      ctx.fillText('Weekly, Monthly & Yearly Progress Cards', W / 2, 172);

      ctx.translate(W / 2, 595);
      const s = lerp(0.88, 1.0, clamp01(enterP));
      ctx.scale(s, s);
      const cw = 1320;
      const ch = 640;
      const cx = -cw / 2;
      const cy = -ch / 2;

      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 70;
      ctx.shadowOffsetY = 26;
      rr(cx, cy, cw, ch, 34);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const avX = cx + 104;
      const avY = cy + 104;
      const avR = 52;
      if (avatarImg.complete && avatarImg.naturalWidth > 0) {
        const iw = avatarImg.naturalWidth;
        const ih = avatarImg.naturalHeight;
        const cropSize = Math.min(iw, ih);
        const sx = (iw - cropSize) / 2;
        const sy = Math.max(0, Math.min(ih - cropSize, ih * 0.04));
        ctx.save();
        ctx.beginPath();
        ctx.arc(avX, avY, avR, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(avatarImg, sx, sy, cropSize, cropSize, avX - avR, avY - avR, avR * 2, avR * 2);
        ctx.restore();
        ctx.beginPath();
        ctx.arc(avX, avY, avR, 0, Math.PI * 2);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(avX, avY, avR, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.fillStyle = '#1f121f';
        ctx.font = '800 34px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('AM', avX, avY + 12);
      }
      ctx.textAlign = 'left';

      ctx.fillStyle = '#fffaf5';
      ctx.font = '700 52px Newsreader, Georgia, serif';
      ctx.fillText('Alex Martin', cx + 184, cy + 102);
      const nameW = ctx.measureText('Alex Martin').width;

      const lvlP = easeOutBack(seg(lt, 0.45, 1.0));
      ctx.save();
      ctx.translate(cx + 184 + nameW + 148, cy + 84);
      ctx.scale(lvlP, lvlP);
      rr(-120, -24, 240, 48, 24);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 18px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LVL 5 · COMMITTED', 0, 6);
      ctx.textAlign = 'left';
      ctx.restore();

      ctx.fillStyle = 'rgba(255, 240, 228, 0.78)';
      ctx.font = '500 22px Inter, sans-serif';
      ctx.fillText('Monthly Habit Progress · Strong daily discipline', cx + 184, cy + 140);

      const ringP = easeOutExpo(seg(lt, 0.35, 1.8));
      const displayPct = Math.round(86 * ringP);
      const rx = cx + 220;
      const ry = cy + 385;
      ctx.beginPath();
      ctx.arc(rx, ry, 126, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 24;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(rx, ry, 126, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.86 * ringP);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 62px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${displayPct}%`, rx, ry + 20);
      ctx.textAlign = 'left';

      const bars = [
        { name: 'Morning Movement', label: '27/30d · 90%', pct: 0.9, color: '#2dd4bf' },
        { name: 'Drink Water', label: 'avg 7.1/8 · 89%', pct: 0.89, color: '#60a5fa' },
        { name: 'Deep Reading', label: '24/30d · 80%', pct: 0.8, color: '#a78bfa' },
        { name: 'Evening Unwind', label: '25/30d · 83%', pct: 0.83, color: '#fbbf24' },
      ];
      bars.forEach((b, idx) => {
        const by = cy + 230 + idx * 92;
        const bx = cx + 440;
        const bw = 810;
        const bp = easeOutExpo(seg(lt, 0.45 + idx * 0.14, 1.55 + idx * 0.14));

        ctx.fillStyle = '#fffaf5';
        ctx.font = '600 24px Inter, sans-serif';
        ctx.fillText(b.name, bx, by);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(255,240,228,0.82)';
        ctx.font = '600 21px Inter, sans-serif';
        ctx.fillText(b.label, bx + bw, by);
        ctx.textAlign = 'left';

        rr(bx, by + 18, bw, 16, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fill();
        rr(bx, by + 18, Math.max(16, bw * b.pct * bp), 16, 8);
        ctx.fillStyle = b.color;
        ctx.fill();
      });

      drawSparks(rx, ry - 126, seg(lt, 1.2, 1.9));
      ctx.restore();
    }

    // SCENE 6 (19.2s – 22.0s): Closing CTA
    function drawScene6(t) {
      drawBackdrop(t, 'dark');
      const lt = t - 19.2;
      const p1 = easeOutExpo(seg(lt, 0, 0.75));
      const p2 = easeOutBack(seg(lt, 0.5, 1.2));

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.textAlign = 'center';

      ctx.save();
      ctx.globalAlpha = p1;
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 88px Newsreader, Georgia, serif';
      ctx.fillText('Build habits that stick.', 0, lerp(20, -40, p1));
      ctx.fillStyle = '#a6acb8';
      ctx.font = '500 30px Inter, sans-serif';
      ctx.fillText('Cadence — Daily Habit & Progress Journal', 0, lerp(70, 26, p1));
      ctx.restore();

      ctx.save();
      ctx.translate(0, 128);
      ctx.scale(p2, p2);
      rr(-190, -36, 380, 72, 36);
      ctx.fillStyle = '#2dd4bf';
      ctx.fill();
      ctx.fillStyle = '#081917';
      ctx.font = '700 26px Inter, sans-serif';
      ctx.fillText('Start Tracking Today →', 0, 9);
      ctx.restore();

      ctx.restore();
    }

    function renderFrame(t) {
      if (t < 3.4) drawScene1(t);
      else if (t < 6.2) drawScene2(t);
      else if (t < 11.4) drawScene3(t);
      else if (t < 15.4) drawScene4(t);
      else if (t < 19.2) drawScene5(t);
      else drawScene6(t);
    }

    function getActiveSceneIndex(t) {
      let idx = 0;
      for (let i = 0; i < SCENES.length; i++) {
        if (t >= SCENES[i].start) idx = i;
      }
      return idx;
    }

    function emitFrame() {
      if (onFrame) {
        onFrame({
          time: currentTime,
          duration: DURATION,
          sceneIndex: getActiveSceneIndex(currentTime),
          formatted: `${formatTime(currentTime)} / ${formatTime(DURATION)}`,
          playing,
        });
      }
    }

    function tick(ts) {
      if (!running) return;
      if (lastTs === null) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (playing) {
        currentTime += dt;
        if (currentTime >= DURATION) {
          if (stopAtEnd) {
            currentTime = DURATION;
            playing = false;
            if (onStateChange) onStateChange(playing);
          } else {
            currentTime = 0;
          }
        }
      }

      renderFrame(currentTime);
      emitFrame();
      rafId = requestAnimationFrame(tick);
    }

    function start(resetToZero = false) {
      if (resetToZero) currentTime = 0;
      playing = true;
      lastTs = null;
      if (onStateChange) onStateChange(playing);
      if (!running) {
        running = true;
        renderFrame(currentTime);
        emitFrame();
        rafId = requestAnimationFrame(tick);
      }
    }

    function stop() {
      running = false;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = null;
    }

    function setPlaying(nextPlaying) {
      playing = Boolean(nextPlaying);
      lastTs = null;
      if (onStateChange) onStateChange(playing);
      if (!running) {
        renderFrame(currentTime);
        emitFrame();
      }
    }

    function togglePlay() {
      setPlaying(!playing);
      return playing;
    }

    function seek(t, autoPlay = null) {
      currentTime = Math.max(0, Math.min(DURATION, Number(t) || 0));
      if (autoPlay !== null) {
        playing = Boolean(autoPlay);
        if (onStateChange) onStateChange(playing);
      }
      lastTs = null;
      renderFrame(currentTime);
      emitFrame();
    }

    function replay() {
      stopAtEnd = false;
      seek(0, true);
      if (!running) start(false);
    }

    function setStopAtEnd(flag) {
      stopAtEnd = Boolean(flag);
    }

    return {
      start,
      stop,
      setPlaying,
      togglePlay,
      seek,
      replay,
      setStopAtEnd,
      getTime: () => currentTime,
      isPlaying: () => playing,
      duration: DURATION,
      scenes: SCENES,
    };
  }

  window.CadencePromoEngine = {
    createPlayer,
    DURATION,
    SCENES,
    formatTime,
  };
})();
