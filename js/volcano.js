// 실험실 2: 화산 분출 실험실 (땅의 변화 · 변인 통제 비교 & 현무암/화강암)
window.VolcanoLab = (function () {
  let canvas, ctx;
  let viscosity = 50; // 10 ~ 100
  let gas = 50;       // 10 ~ 100

  let erupting = false;
  let eruptTimer = 0;
  let cooledLavaProgress = 0;
  let shakeMag = 0;
  let lastRunCount = 0;

  let particles = [];
  let lavaLeft = [];
  let lavaRight = [];
  let bubbles = [];
  let seismograph = new Array(80).fill(0);

  function getVolcanoProfile() {
    const vNorm = (viscosity - 10) / 90;
    const gNorm = (gas - 10) / 90;
    const explosive = Math.min(1, vNorm * 0.45 + gNorm * 0.55);

    // 모형 기준 용암 흐른 거리 (m) — 묽을수록 멀리 흐름
    const lavaDistM = Math.round(90 + (1 - vNorm) * 330);
    // 화산재 높이·퍼짐 수준 (학습지와 용어 통일)
    const ashSpread = explosive > 0.68 ? '높고 넓게'
      : explosive > 0.38 ? '중간' : '낮고 좁게';
    // 관찰 가능한 흔들림 정도 (임의 소수점 규모 숫자 배제)
    const shakeLabel = explosive > 0.68 ? '강한 흔들림'
      : explosive > 0.38 ? '보통 흔들림' : '약한 흔들림';

    if (viscosity <= 35 && gas <= 55) {
      return {
        type: '용암이 멀리 흐르는 분출',
        shortType: '흐르는 용암형',
        shakeLabel,
        lavaDistM,
        ashSpread,
        shape: '경사가 완만하고 넓은 화산',
        explosive
      };
    }
    if (explosive >= 0.68) {
      return {
        type: '화산재가 높이 솟는 폭발 분출',
        shortType: '강력 폭발형',
        shakeLabel,
        lavaDistM,
        ashSpread,
        shape: '경사가 가파르고 뾰족한 화산',
        explosive
      };
    }
    return {
      type: '용암과 화산재가 함께 나오는 분출',
      shortType: '혼합 분출형',
      shakeLabel,
      lavaDistM,
      ashSpread,
      shape: '용암과 화산재가 번갈아 쌓인 화산',
      explosive
    };
  }

  function mountainGeometry() {
    const vNorm = (viscosity - 10) / 90;
    const baseY = 365;
    const cx = 370;
    const peakY = 232 - vNorm * 62;
    const halfW = 228 - vNorm * 64;
    const craterHalf = 21 - vNorm * 5;
    return { cx, baseY, peakY, halfW, craterHalf };
  }

  function slopeYAt(x) {
    const g = mountainGeometry();
    const dx = Math.abs(x - g.cx);
    if (dx <= g.craterHalf) return g.peakY;
    if (dx >= g.halfW) return g.baseY - 4;
    const t = (dx - g.craterHalf) / (g.halfW - g.craterHalf);
    return g.peakY + t * (g.baseY - 4 - g.peakY);
  }

  function updateLabels() {
    const visText = viscosity < 35 ? '묽음' : viscosity < 70 ? '보통' : '매우 끈적함';
    const gasText = gas < 35 ? '약함' : gas < 70 ? '보통' : '매우 강함';
    document.getElementById('viscosityVal').textContent = `${visText} (${viscosity}%)`;
    document.getElementById('gasVal').textContent = `${gasText} (${gas}%)`;

    const prof = getVolcanoProfile();
    document.getElementById('volcanoTypeBadge').textContent = `예상 분출: ${prof.shortType}`;
    document.getElementById('volcanoRockInfo').innerHTML =
      `현재 조건: <strong>${prof.shape}</strong> · 예상 용암 거리 약 ${prof.lavaDistM}m`;
  }

  function startEruption() {
    erupting = true;
    eruptTimer = 4.4;
    cooledLavaProgress = 0;
    lavaLeft = [];
    lavaRight = [];
    lastRunCount += 1;

    const prof = getVolcanoProfile();
    shakeMag = prof.explosive * 8;
    document.getElementById('volcanoStatusChip').textContent = `🔥 분출 중! · ${prof.type}`;
    window.LabSound.rumble(prof.explosive > 0.62);

    const tbody = document.getElementById('volcanoLogBody');
    const empty = tbody.querySelector('.empty-row');
    if (empty) empty.remove();
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${viscosity}% / ${gas}%</td>
      <td><strong>약 ${prof.lavaDistM} m</strong></td>
      <td>${prof.ashSpread}</td>
      <td>${prof.shakeLabel}</td>
    `;
    tbody.prepend(tr);

    if (viscosity <= 40) {
      window.LabPredict.completeMission('volcano', 'mildErupt');
    }
    if (viscosity >= 70) {
      window.LabPredict.completeMission('volcano', 'thickErupt');
    }
  }

  function resetVolcano() {
    erupting = false;
    eruptTimer = 0;
    cooledLavaProgress = 0;
    shakeMag = 0;
    particles = [];
    lavaLeft = [];
    lavaRight = [];
    seismograph.fill(0);
    document.getElementById('volcanoStatusChip').textContent = '대기 중 · 조건 하나씩 바꿔 비교해 보세요';
  }

  function initBubbles() {
    bubbles = Array.from({ length: 18 }, () => ({
      x: 370 + (Math.random() - 0.5) * 90,
      y: 410 + Math.random() * 40,
      r: 3 + Math.random() * 4,
      speed: 20 + Math.random() * 40
    }));
  }

  function spawnEruptionParticles(dt) {
    const g = mountainGeometry();
    const prof = getVolcanoProfile();
    const gasNorm = gas / 100;
    const visNorm = (viscosity - 10) / 90;

    // 1. 화산재/연기
    const ashCount = Math.ceil((2 + prof.explosive * 7) * (dt * 60));
    for (let i = 0; i < ashCount; i++) {
      const dark = Math.floor(60 + (1 - prof.explosive) * 105 + Math.random() * 30);
      particles.push({
        kind: 'ash',
        x: g.cx + (Math.random() - 0.5) * g.craterHalf * 1.4,
        y: g.peakY,
        vx: (Math.random() - 0.5) * (35 + prof.explosive * 145),
        vy: -(75 + gasNorm * 175 + Math.random() * 65),
        r: 9 + Math.random() * (11 + prof.explosive * 14),
        life: 1.0,
        decay: 0.25 + Math.random() * 0.2,
        color: `rgb(${dark},${dark},${dark + 5})`
      });
    }

    // 2. 불꽃 & 화산탄
    if (Math.random() < 0.3 + prof.explosive * 0.65) {
      const bombCount = prof.explosive > 0.65 ? 3 : 1;
      for (let i = 0; i < bombCount; i++) {
        particles.push({
          kind: 'bomb',
          x: g.cx + (Math.random() - 0.5) * 18,
          y: g.peakY + 4,
          vx: (Math.random() - 0.5) * (110 + prof.explosive * 240),
          vy: -(150 + gasNorm * 210 + Math.random() * 75),
          r: 3 + Math.random() * 4,
          life: 1.0,
          decay: 0.35
        });
      }
    }

    // 3. 용암 흐름 (묽으면 평지 265px까지, 끈적하면 75px 근처에서 멈춤)
    if (Math.random() < 0.68) {
      const flowSpeed = (1.28 - visNorm * 0.92) * 92;
      const maxReachPx = 75 + (1 - visNorm) * 190; // 75px ~ 265px (마을 앞 안전거리까지 시각 비교)
      lavaLeft.push({
        dist: g.craterHalf * 0.7,
        speed: flowSpeed * (0.85 + Math.random() * 0.3),
        maxDist: maxReachPx,
        size: 6.5 + visNorm * 5
      });
      lavaRight.push({
        dist: g.craterHalf * 0.7,
        speed: flowSpeed * (0.85 + Math.random() * 0.3),
        maxDist: maxReachPx,
        size: 6.5 + visNorm * 5
      });
    }
  }

  function update(dt) {
    const prof = getVolcanoProfile();

    const gasSpeedMul = 0.5 + (gas / 100) * 1.8;
    bubbles.forEach((b) => {
      b.y -= b.speed * gasSpeedMul * dt;
      if (b.y < 388) {
        b.y = 448;
        b.x = 370 + (Math.random() - 0.5) * 110;
      }
    });

    if (erupting) {
      eruptTimer -= dt;
      spawnEruptionParticles(dt);
      shakeMag = prof.explosive * 6.5 * Math.min(1, eruptTimer / 1.5);
      if (eruptTimer <= 0) {
        erupting = false;
        shakeMag = 0;
        document.getElementById('volcanoStatusChip').textContent = `🪨 분출 완료! · 용암 도달 거리 약 ${prof.lavaDistM}m`;
      }
    } else if (lavaLeft.length > 0 && cooledLavaProgress < 1) {
      cooledLavaProgress = Math.min(1, cooledLavaProgress + dt * 0.35);
    }

    const seismicAmp = erupting
      ? (prof.explosive * 22 + 3) * (Math.random() * 2 - 1)
      : (gas > 75 ? (Math.random() * 2 - 1) * 2.2 : (Math.random() * 2 - 1) * 0.5);
    seismograph.push(seismicAmp);
    if (seismograph.length > 80) seismograph.shift();

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (p.kind === 'ash') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy *= 0.985;
        p.vx += (Math.random() - 0.5) * 24 * dt;
        p.r += 13 * dt;
        p.life -= p.decay * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= p.decay * dt;
      }
      if (p.life <= 0 || p.y > 400) particles.splice(i, 1);
    }

    [lavaLeft, lavaRight].forEach((list) => {
      list.forEach((l) => {
        if (l.dist < l.maxDist && (erupting || cooledLavaProgress < 0.45)) {
          l.dist += l.speed * dt;
        }
      });
      if (list.length > 90) list.splice(0, list.length - 90);
    });
  }

  function render(t, dt) {
    if (!ctx) return;
    update(dt);

    const W = canvas.width;
    const H = canvas.height;
    const g = mountainGeometry();
    const prof = getVolcanoProfile();

    ctx.save();
    if (shakeMag > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    // 하늘
    const sky = ctx.createLinearGradient(0, 0, 0, g.baseY);
    if (erupting && prof.explosive > 0.62) {
      sky.addColorStop(0, '#334155');
      sky.addColorStop(1, '#fb923c');
    } else {
      sky.addColorStop(0, '#60a5fa');
      sky.addColorStop(1, '#fef3c7');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(-10, -10, W + 20, g.baseY + 15);

    // 대칭 거리 관측소(작은 집) — 분화구 cx=370 기준 좌우 대칭 290px 위치
    drawVillage(g.cx - 325, g.baseY);
    drawVillage(g.cx + 265, g.baseY);

    // 화산재 파티클
    particles.forEach((p) => {
      if (p.kind === 'ash') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life * 0.78);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;

    // 지표면
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, g.baseY - 6, W, 14);

    // 화산 산체
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.moveTo(g.cx - g.halfW, g.baseY);
    ctx.lineTo(g.cx - g.craterHalf, g.peakY);
    ctx.lineTo(g.cx + g.craterHalf, g.peakY);
    ctx.lineTo(g.cx + g.halfW, g.baseY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.moveTo(g.cx, g.peakY);
    ctx.lineTo(g.cx + g.craterHalf, g.peakY);
    ctx.lineTo(g.cx + g.halfW, g.baseY);
    ctx.lineTo(g.cx + 25, g.baseY);
    ctx.closePath();
    ctx.fill();

    // 지하 단면
    ctx.fillStyle = '#44403c';
    ctx.fillRect(0, g.baseY, W, H - g.baseY);
    ctx.fillStyle = '#292524';
    ctx.fillRect(0, g.baseY + 38, W, H - g.baseY - 38);

    // 마그마방 & 화도
    const glow = 0.8 + 0.2 * Math.sin(t * 5);
    const magmaGrad = ctx.createLinearGradient(g.cx, g.peakY, g.cx, H);
    magmaGrad.addColorStop(0, `rgba(251, 146, 60, ${glow})`);
    magmaGrad.addColorStop(0.5, '#ef4444');
    magmaGrad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = magmaGrad;

    ctx.beginPath();
    ctx.ellipse(g.cx, 428, 105, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    const pipeW = erupting ? 22 : 14;
    ctx.fillRect(g.cx - pipeW / 2, g.peakY + 2, pipeW, 415 - g.peakY);

    ctx.fillStyle = '#fef08a';
    bubbles.forEach((b) => {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (0.6 + (gas / 100) * 0.7), 0, Math.PI * 2);
      ctx.fill();
    });

    // 용암 흐름
    const lavaColor = cooledLavaProgress > 0.2 ? mixLavaColor(cooledLavaProgress) : '#f97316';
    const lavaCore = cooledLavaProgress > 0.4 ? '#44403c' : '#fde047';
    drawLavaFlow(lavaLeft, -1, lavaColor, lavaCore);
    drawLavaFlow(lavaRight, 1, lavaColor, lavaCore);

    // 화산탄
    particles.forEach((p) => {
      if (p.kind === 'bomb') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 용암 거리 눈금선 (분화구 중심에서 오른쪽으로 100m, 200m, 300m, 400m)
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    [100, 200, 300, 400].forEach((m) => {
      const dx = (m / 420) * 265;
      ctx.fillRect(g.cx + dx, g.baseY + 2, 2, 8);
      ctx.fillText(`${m}m`, g.cx + dx, g.baseY + 22);
    });

    // 단면 라벨 (지표 빨리 식음 vs 지하 천천히 식음)
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('분화구 (지표에서 빨리 식음 → 현무암 등)', g.cx, g.peakY - 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('지하 마그마방 (깊은 곳에서 천천히 식음 → 화강암)', g.cx, 434);

    // 우측 상단 모형 흔들림 모니터
    drawSeismograph(W - 198, 16, 182, 86, prof.shakeLabel);

    ctx.restore();
  }

  function mixLavaColor(p) {
    const r = Math.round(249 - p * 185);
    const g = Math.round(115 - p * 55);
    const b = Math.round(22 + p * 38);
    return `rgb(${r},${g},${b})`;
  }

  function drawLavaFlow(list, dir, outerCol, innerCol) {
    const g = mountainGeometry();
    list.forEach((l) => {
      const x = g.cx + dir * l.dist;
      const y = slopeYAt(x);
      ctx.fillStyle = outerCol;
      ctx.beginPath();
      ctx.arc(x, y, l.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = innerCol;
      ctx.beginPath();
      ctx.arc(x, y - 1, l.size * 0.42, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawVillage(x, baseY) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(x, baseY - 22, 24, 18);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(x - 3, baseY - 22);
    ctx.lineTo(x + 12, baseY - 34);
    ctx.lineTo(x + 27, baseY - 22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#78350f';
    ctx.fillRect(x + 36, baseY - 16, 4, 12);
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(x + 38, baseY - 21, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSeismograph(x, y, w, h, shakeLabel) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`📈 모형 흔들림: ${erupting ? shakeLabel : '고요함'}`, x + 10, y + 18);

    const midY = y + 54;
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 10, midY);
    ctx.lineTo(x + w - 10, midY);
    ctx.stroke();

    ctx.strokeStyle = erupting ? '#f97316' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    seismograph.forEach((val, idx) => {
      const px = x + 10 + (idx / (seismograph.length - 1)) * (w - 20);
      const py = midY + Math.max(-24, Math.min(24, val));
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  function init() {
    canvas = document.getElementById('volcanoCanvas');
    ctx = canvas.getContext('2d');
    initBubbles();

    const visSlider = document.getElementById('viscositySlider');
    const gasSlider = document.getElementById('gasSlider');

    visSlider.addEventListener('input', () => {
      viscosity = Number(visSlider.value);
      updateLabels();
    });
    gasSlider.addEventListener('input', () => {
      gas = Number(gasSlider.value);
      updateLabels();
    });

    document.getElementById('volcanoEruptBtn').addEventListener('click', startEruption);
    document.getElementById('volcanoResetBtn').addEventListener('click', () => {
      resetVolcano();
      window.LabSound.click();
    });

    // 공정한 변인 통제 비교: 가스 50% 고정, 끈적임만 20% vs 90% 비교!
    document.getElementById('volcanoPresetMild').addEventListener('click', () => {
      viscosity = 20;
      gas = 50;
      visSlider.value = 20;
      gasSlider.value = 50;
      resetVolcano();
      updateLabels();
      startEruption();
    });

    document.getElementById('volcanoPresetExplosive').addEventListener('click', () => {
      viscosity = 90;
      gas = 50;
      visSlider.value = 90;
      gasSlider.value = 50;
      resetVolcano();
      updateLabels();
      startEruption();
    });

    document.getElementById('volcanoClearLog').addEventListener('click', () => {
      document.getElementById('volcanoLogBody').innerHTML =
        '<tr class="empty-row"><td colspan="4">조건을 바꿔 두 번 이상 분출해 비교해 보세요!</td></tr>';
      window.LabSound.click();
    });

    updateLabels();
  }

  return { init, render };
})();
