// 실험실 1: 행성별 중력·무게 실험실 (질량 vs 무게 구분, NASA 미세중력 반영)
window.GravityLab = (function () {
  const PLANETS = {
    earth: {
      name: '지구', icon: '🌍', g: 9.8, ratio: 1.0, freefall: false,
      skyTop: '#38bdf8', skyBot: '#bae6fd', ground: '#22c55e', groundDark: '#15803d',
      desc: '지구에서 용수철저울 눈금(g, kg)으로 물체의 무게를 재어 기준(1배)으로 삼아요.'
    },
    moon: {
      name: '달', icon: '🌕', g: 1.62, ratio: 0.165, freefall: false,
      skyTop: '#020617', skyBot: '#0f172a', ground: '#94a3b8', groundDark: '#64748b',
      desc: '달이 당기는 힘(중력)은 지구의 약 0.17배(약 1/6)예요. 물체의 질량은 같지만 저울 눈금은 훨씬 작아집니다.'
    },
    mars: {
      name: '화성', icon: '🔴', g: 3.72, ratio: 0.38, freefall: false,
      skyTop: '#7c2d12', skyBot: '#fdba74', ground: '#c2410c', groundDark: '#9a3412',
      desc: '화성의 중력은 지구의 약 0.38배예요. 같은 물체도 지구보다 두 배 넘게 가벼워집니다.'
    },
    jupiter: {
      name: '목성', icon: '🟠', g: 24.79, ratio: 2.53, freefall: false,
      skyTop: '#78350f', skyBot: '#f59e0b', ground: '#d97706', groundDark: '#92400e',
      desc: '목성의 중력은 지구의 약 2.53배나 돼요! 용수철이 아주 길게 늘어납니다.'
    },
    iss: {
      name: '우주정거장', icon: '🛰️', g: 0.0, ratio: 0.0, freefall: true,
      skyTop: '#020617', skyBot: '#1e293b', ground: '#334155', groundDark: '#1e293b',
      desc: '우주정거장에도 지구 중력이 약 90% 작용하지만, 정거장과 물체가 지구 둘레를 <strong>함께 계속 떨어지고 있어</strong> 안에서 둥둥 떠 보이고 저울 눈금이 0이 돼요!'
    }
  };

  // 물체별 적절한 용수철저울 최대 측정 범위(scaleMaxGrams) 설정 — 클램핑 오해 방지!
  const OBJECTS = {
    apple:      { name: '사과',   icon: '🍎', grams: 200,   unit: 'g',  radius: 24, scaleMax: 600 },
    pencilcase: { name: '필통',   icon: '🎒', grams: 500,   unit: 'g',  radius: 27, scaleMax: 1500 },
    backpack:   { name: '책가방', icon: '📚', grams: 1200,  unit: 'kg', radius: 30, scaleMax: 3500 },
    kid:        { name: '어린이', icon: '🧑‍🚀', grams: 36000, unit: 'kg', radius: 34, scaleMax: 100000 }
  };

  let canvas, ctx;
  let mode = 'scale';
  let currentPlanet = 'earth';
  let currentObj = 'apple';
  let dropPlanetA = 'earth';
  let dropPlanetB = 'moon';

  let springStretch = 46;
  let springVel = 0;

  const DROP_HEIGHT_M = 20;
  let dropRunning = false;
  let dropStartTime = 0;
  let dropStateA = { y: 0, v: 0, landed: false, time: 0, dust: 0 };
  let dropStateB = { y: 0, v: 0, landed: false, time: 0, dust: 0 };

  const stars = Array.from({ length: 48 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.72,
    r: Math.random() * 1.6 + 0.6,
    twinkle: Math.random() * Math.PI * 2
  }));

  function formatMass(obj) {
    if (obj.grams >= 1000) return (obj.grams / 1000).toFixed(1) + ' kg';
    return obj.grams.toLocaleString() + ' g';
  }

  function formatScaleReading(obj, planet) {
    if (planet.freefall) return '0 (함께 낙하)';
    const val = obj.grams * planet.ratio;
    if (planet.name === '지구') {
      return obj.grams >= 1000 ? (val / 1000).toFixed(1) + ' kg' : Math.round(val) + ' g';
    }
    const equiv = obj.grams >= 1000
      ? (val / 1000).toFixed(2) + ' kg'
      : Math.round(val).toLocaleString() + ' g';
    return `지구의 ${planet.ratio.toFixed(2)}배 (약 ${equiv} 눈금)`;
  }

  function formatShortReading(obj, planet) {
    if (planet.freefall) return '0 (둥둥 뜸)';
    const val = obj.grams * planet.ratio;
    return obj.grams >= 1000
      ? (val / 1000).toFixed(2) + ' kg 눈금'
      : Math.round(val).toLocaleString() + ' g 눈금';
  }

  function targetStretchInfo() {
    const p = PLANETS[currentPlanet];
    const obj = OBJECTS[currentObj];
    if (p.freefall) return { px: 0, overMax: false, frac: 0 };
    const apparentGrams = obj.grams * p.ratio;
    const rawFrac = apparentGrams / obj.scaleMax;
    const clamped = Math.min(1.0, rawFrac);
    return { px: clamped * 135, overMax: rawFrac > 0.99, frac: clamped };
  }

  function triggerBounce() {
    springVel += 10;
  }

  function resetDrop() {
    dropRunning = false;
    dropStateA = { y: 0, v: 0, landed: false, time: 0, dust: 0 };
    dropStateB = { y: 0, v: 0, landed: false, time: 0, dust: 0 };
  }

  function startDrop() {
    resetDrop();
    dropRunning = true;
    dropStartTime = performance.now();
    window.LabSound.pop();
  }

  function updateUI() {
    const readout = document.getElementById('gravityReadout');
    const concept = document.getElementById('gravityConceptText');
    const p = PLANETS[currentPlanet];
    if (mode === 'scale') {
      readout.textContent = p.freefall
        ? `${p.icon} ${p.name} · 지구 둘레 함께 자유 낙하 중`
        : `${p.icon} ${p.name} · 지구 중력의 ${p.ratio.toFixed(2)}배`;
      concept.innerHTML = `<strong>${p.name}:</strong> ${p.desc}`;
    } else {
      const pa = PLANETS[dropPlanetA];
      const pb = PLANETS[dropPlanetB];
      readout.textContent = `${pa.icon} ${pa.name} vs ${pb.icon} ${pb.name}`;
      concept.innerHTML = `공기 저항이 없다고 가정하고 20m 높이에서 동시에 떨어뜨립니다. <strong>중력이 큰 천체일수록</strong> 더 빨리 바닥에 닿아요!`;
    }
  }

  function addLog() {
    const tbody = document.getElementById('gravityLogBody');
    const empty = tbody.querySelector('.empty-row');
    if (empty) empty.remove();

    const obj = OBJECTS[currentObj];
    if (mode === 'scale') {
      const p = PLANETS[currentPlanet];
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.icon} ${p.name}</td>
        <td>${obj.icon} ${formatMass(obj)}</td>
        <td>${p.freefall ? '함께 낙하' : p.ratio.toFixed(2) + '배'}</td>
        <td><strong>${formatShortReading(obj, p)}</strong></td>
      `;
      tbody.prepend(tr);
    } else {
      const pa = PLANETS[dropPlanetA];
      const pb = PLANETS[dropPlanetB];
      const tA = pa.freefall ? '함께 낙하' : Math.sqrt((2 * DROP_HEIGHT_M) / pa.g).toFixed(2) + '초';
      const tB = pb.freefall ? '함께 낙하' : Math.sqrt((2 * DROP_HEIGHT_M) / pb.g).toFixed(2) + '초';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${pa.icon} vs ${pb.icon}</td>
        <td>${obj.icon} ${formatMass(obj)}</td>
        <td>20m 비교</td>
        <td><strong>${tA} / ${tB}</strong></td>
      `;
      tbody.prepend(tr);
    }
    window.LabSound.success();
    const rowCount = tbody.querySelectorAll('tr:not(.empty-row)').length;
    if (rowCount >= 2) {
      window.LabPredict.completeMission('gravity', 'logTwo');
    }
  }

  function drawPlanetBackdrop(planetKey, x, y, w, h, t) {
    const p = PLANETS[planetKey];
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, p.skyTop);
    grad.addColorStop(1, p.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    if (planetKey === 'moon' || planetKey === 'iss') {
      stars.forEach((s) => {
        const alpha = 0.45 + 0.55 * Math.sin(t * 2 + s.twinkle);
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x + s.x * w, y + s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    if (planetKey === 'earth') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      const cx1 = x + ((t * 14) % (w + 120)) - 60;
      const cx2 = x + ((t * 9 + w * 0.5) % (w + 120)) - 60;
      drawCloud(cx1, y + 68, 1);
      drawCloud(cx2, y + 115, 0.8);
    }

    if (planetKey === 'moon') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(x + w - 74, y + 72, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(x + w - 80, y + 67, 10, 0, Math.PI * 2);
      ctx.arc(x + w - 66, y + 78, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    if (planetKey === 'jupiter') {
      [
        { oy: 0.18, bh: 0.1, col: 'rgba(254,215,170,0.28)' },
        { oy: 0.36, bh: 0.12, col: 'rgba(180,83,9,0.3)' },
        { oy: 0.56, bh: 0.09, col: 'rgba(253,186,116,0.28)' }
      ].forEach((b) => {
        ctx.fillStyle = b.col;
        ctx.fillRect(x, y + h * b.oy, w, h * b.bh);
      });
      ctx.fillStyle = 'rgba(194,65,12,0.45)';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.78, y + h * 0.42, 42, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (planetKey === 'iss') {
      // 지구 곡선 & 궤도 자유 낙하 안내
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h + 180, 265, Math.PI * 1.1, Math.PI * 1.9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 2;
      for (let gx = x + 40; gx < x + w; gx += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + h);
        ctx.stroke();
      }
      // 궤도 이동 화살표
      ctx.strokeStyle = 'rgba(253,224,71,0.55)';
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h + 180, 286, Math.PI * 1.25, Math.PI * 1.75);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🌍 지구 중력으로 정거장과 물체가 함께 떨어지며 공전 중!', x + w * 0.5, y + h - 18);
      ctx.restore();
      return;
    }

    const groundY = y + h - 54;
    ctx.fillStyle = p.ground;
    ctx.fillRect(x, groundY, w, 54);
    ctx.fillStyle = p.groundDark;
    ctx.fillRect(x, groundY, w, 6);

    if (planetKey === 'moon' || planetKey === 'mars') {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      [0.18, 0.44, 0.72, 0.88].forEach((rx, idx) => {
        ctx.beginPath();
        ctx.ellipse(x + w * rx, groundY + 26 + (idx % 2) * 8, 22 + (idx % 2) * 8, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();
  }

  function drawCloud(cx, cy, s) {
    ctx.beginPath();
    ctx.arc(cx, cy, 20 * s, 0, Math.PI * 2);
    ctx.arc(cx + 22 * s, cy - 6 * s, 24 * s, 0, Math.PI * 2);
    ctx.arc(cx + 46 * s, cy, 18 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScaleMode(t) {
    const W = canvas.width;
    const H = canvas.height;
    const p = PLANETS[currentPlanet];
    const obj = OBJECTS[currentObj];

    drawPlanetBackdrop(currentPlanet, 0, 0, W, H, t);

    const targetInfo = targetStretchInfo();
    const force = (targetInfo.px - springStretch) * 0.14;
    springVel = (springVel + force) * 0.82;
    springStretch = Math.max(0, springStretch + springVel);

    // 스탠드
    const standX = 215;
    const topY = 50;
    ctx.fillStyle = '#334155';
    ctx.fillRect(standX - 110, topY, 125, 12);
    ctx.fillRect(standX - 110, topY, 14, H - topY - 54);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(standX - 140, H - 64, 78, 14);

    // 용수철저울 본체
    const bodyX = standX - 28;
    const bodyY = topY + 12;
    const bodyW = 56;
    const bodyH = 190;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    roundRect(ctx, bodyX, bodyY, bodyW, bodyH, 10, true, true);

    // 최대 측정 눈금 표기
    const maxLabel = obj.scaleMax >= 1000 ? `최대 ${obj.scaleMax / 1000}kg` : `최대 ${obj.scaleMax}g`;
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(maxLabel, standX, bodyY + 13);

    // 저울 창 & 눈금
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(standX - 10, bodyY + 20, 20, bodyH - 34);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.4;
    for (let i = 0; i <= 10; i++) {
      const ty = bodyY + 24 + i * 14;
      ctx.beginPath();
      ctx.moveTo(standX - 20, ty);
      ctx.lineTo(standX - 11, ty);
      ctx.moveTo(standX + 11, ty);
      ctx.lineTo(standX + 20, ty);
      ctx.stroke();
    }

    // 내부 용수철 코일
    const coilTop = bodyY + 24;
    const visualSpringLen = Math.min(140, 12 + springStretch * 0.94);
    ctx.strokeStyle = targetInfo.overMax ? '#dc2626' : '#2563eb';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const turns = 9;
    ctx.moveTo(standX, coilTop);
    for (let i = 1; i <= turns; i++) {
      const cy = coilTop + (visualSpringLen / turns) * i;
      const cx = standX + (i % 2 === 0 ? -7 : 7);
      ctx.lineTo(cx, cy);
    }
    ctx.lineTo(standX, coilTop + visualSpringLen);
    ctx.stroke();

    // 빨간 지시 바늘
    const pointerY = coilTop + visualSpringLen;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(standX - 16, pointerY - 2.5, 32, 5);

    // 고리 & 물체
    const hookY = bodyY + bodyH + Math.min(82, springStretch * 0.55);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(standX, pointerY);
    ctx.lineTo(standX, hookY);
    ctx.stroke();

    let objX = standX;
    let objY = hookY + obj.radius + 6;
    let objRot = 0;
    if (p.freefall) {
      objX = standX + Math.sin(t * 1.8) * 24 + 34;
      objY = hookY + 20 + Math.cos(t * 1.4) * 16;
      objRot = Math.sin(t * 1.2) * 0.22;
    }

    ctx.save();
    ctx.translate(objX, objY);
    ctx.rotate(objRot);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, obj.radius + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = `${Math.round(obj.radius * 1.4)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(obj.icon, 0, 2);
    ctx.restore();

    if (!p.freefall) {
      const arrowLen = Math.min(64, 16 + p.ratio * 22);
      const ay1 = objY + obj.radius + 12;
      const ay2 = Math.min(H - 60, ay1 + arrowLen);
      drawArrow(ctx, objX, ay1, objX, ay2, '#ef4444', 5);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('당기는 힘(중력)', objX + 12, (ay1 + ay2) / 2 + 4);
    } else {
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✨ 정거장과 함께 낙하 중!', objX, objY + obj.radius + 24);
    }

    // 오른쪽 디지털 계기판 카드
    const cardX = 396;
    const cardY = 46;
    const cardW = 338;
    const cardH = 338;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    roundRect(ctx, cardX, cardY, cardW, cardH, 16, true, true);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('실시간 측정 결과', cardX + 18, cardY + 28);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(`${p.icon} ${p.name}`, cardX + 18, cardY + 58);

    // 질량 (불변) 박스
    ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.5;
    roundRect(ctx, cardX + 18, cardY + 74, cardW - 36, 48, 10, true, true);
    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText(`물체의 양 (질량) — 어디서나 똑같아요!`, cardX + 30, cardY + 93);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`${obj.icon} ${obj.name} ${formatMass(obj)}`, cardX + 30, cardY + 114);

    // 무게 (변함) 박스
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    roundRect(ctx, cardX + 18, cardY + 132, cardW - 36, 74, 12, true, true);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText('천체가 끌어당기는 힘 (용수철저울 눈금)', cardX + 30, cardY + 153);
    ctx.fillStyle = '#38bdf8';
    ctx.font = p.name === '지구' ? 'bold 30px sans-serif' : 'bold 19px sans-serif';
    ctx.fillText(formatScaleReading(obj, p), cardX + 30, cardY + 188);

    // 비교 막대
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('지구 중력(1배)과 비교', cardX + 18, cardY + 230);

    drawCompareBar(ctx, cardX + 18, cardY + 242, cardW - 36, '지구 (기준)', 1 / 2.6, '#22c55e', '1.00배');
    drawCompareBar(
      ctx, cardX + 18, cardY + 276, cardW - 36, p.name,
      p.ratio / 2.6, '#38bdf8',
      p.freefall ? '체감 0 (함께 낙하)' : `${p.ratio.toFixed(2)}배`
    );

    if (targetInfo.overMax) {
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('⚠️ 저울 최대 눈금에 도달했어요!', cardX + 18, cardY + 322);
    } else {
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(
        p.freefall ? '※ 중력이 0이 아니라 정거장과 함께 떨어지는 중!' : '※ 질량은 그대로, 무게(중력)만 달라져요!',
        cardX + 18, cardY + 322
      );
    }
  }

  function drawCompareBar(c, x, y, w, label, frac, color, valText) {
    c.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(c, x, y, w, 24, 6, true, false);
    const barW = Math.max(4, Math.min(w, w * frac));
    c.fillStyle = color;
    roundRect(c, x, y, barW, 24, 6, true, false);
    c.fillStyle = '#ffffff';
    c.font = 'bold 12px sans-serif';
    c.textAlign = 'left';
    c.fillText(label, x + 8, y + 16);
    c.textAlign = 'right';
    c.fillText(valText, x + w - 8, y + 16);
    c.textAlign = 'left';
  }

  function drawDropMode(t, dt) {
    const W = canvas.width;
    const H = canvas.height;
    const half = W / 2;
    const obj = OBJECTS[currentObj];
    const pa = PLANETS[dropPlanetA];
    const pb = PLANETS[dropPlanetB];

    if (dropRunning) {
      const elapsed = (performance.now() - dropStartTime) / 1000;
      updateSingleDrop(dropStateA, pa, elapsed, dt);
      updateSingleDrop(dropStateB, pb, elapsed, dt);
    }

    drawPlanetBackdrop(dropPlanetA, 0, 0, half, H, t);
    drawPlanetBackdrop(dropPlanetB, half, 0, half, H, t);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(half - 3, 0, 6, H);

    const startY = 82;
    const groundY = H - 54;
    const travelPx = groundY - startY - obj.radius;

    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    roundRect(ctx, half - 26, startY - 12, 52, travelPx + 24, 8, true, false);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    for (let m = 0; m <= 20; m += 5) {
      const gy = groundY - (m / DROP_HEIGHT_M) * travelPx;
      ctx.fillText(`${m}m`, half, gy + 4);
    }

    drawDropSide(0, half, pa, dropStateA, obj, startY, travelPx, t);
    drawDropSide(half, half, pb, dropStateB, obj, startY, travelPx, t);
  }

  function updateSingleDrop(state, planet, elapsed, dt) {
    if (planet.freefall) {
      state.time = elapsed;
      return;
    }
    if (!state.landed) {
      const dist = 0.5 * planet.g * elapsed * elapsed;
      state.v = planet.g * elapsed;
      if (dist >= DROP_HEIGHT_M) {
        state.y = DROP_HEIGHT_M;
        state.landed = true;
        state.time = Math.sqrt((2 * DROP_HEIGHT_M) / planet.g);
        state.dust = 1.0;
        window.LabSound.thud();
      } else {
        state.y = dist;
        state.time = elapsed;
      }
    } else if (state.dust > 0) {
      state.dust = Math.max(0, state.dust - dt * 1.8);
    }
  }

  function drawDropSide(ox, w, planet, state, obj, startY, travelPx, t) {
    const cx = ox + w / 2;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    roundRect(ctx, ox + 16, 14, w - 32, 46, 10, true, false);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    const sub = planet.freefall ? '함께 낙하' : `${planet.ratio}배`;
    ctx.fillText(`${planet.icon} ${planet.name} (${sub})`, ox + 26, 42);

    ctx.fillStyle = state.landed ? '#4ade80' : '#38bdf8';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'right';
    const timeText = planet.freefall
      ? (dropRunning ? '둥둥 뜸' : '대기')
      : (state.time.toFixed(2) + '초');
    ctx.fillText(timeText, ox + w - 26, 42);

    let py = startY + (state.y / DROP_HEIGHT_M) * travelPx;
    let px = cx;
    if (planet.freefall) {
      py = startY + 26 + Math.sin(t * 2) * 12;
      px = cx + Math.cos(t * 1.4) * 14;
    }

    if (state.dust > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(state.dust * 0.7).toFixed(2)})`;
      const spread = (1 - state.dust) * 45 + 10;
      ctx.beginPath();
      ctx.arc(cx - spread, startY + travelPx + obj.radius - 4, 12 * state.dust, 0, Math.PI * 2);
      ctx.arc(cx + spread, startY + travelPx + obj.radius - 4, 12 * state.dust, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, obj.radius + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = `${Math.round(obj.radius * 1.4)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(obj.icon, px, py + 2);

    if (state.landed) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
      roundRect(ctx, cx - 70, startY + travelPx - 54, 140, 28, 8, true, false);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`도착! ${state.time.toFixed(2)}초`, cx, startY + travelPx - 40);
    }
  }

  function drawArrow(c, x1, y1, x2, y2, color, width) {
    c.save();
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
    c.beginPath();
    c.moveTo(x2, y2 + 6);
    c.lineTo(x2 - 8, y2 - 6);
    c.lineTo(x2 + 8, y2 - 6);
    c.closePath();
    c.fill();
    c.restore();
  }

  function roundRect(c, x, y, w, h, r, fill, stroke) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
    if (fill) c.fill();
    if (stroke) c.stroke();
  }

  function init() {
    canvas = document.getElementById('gravityCanvas');
    ctx = canvas.getContext('2d');

    document.querySelectorAll('#gravityModeSwitch .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#gravityModeSwitch .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        mode = btn.dataset.mode;
        const isDrop = mode === 'drop';
        document.getElementById('gravitySinglePlanetGroup').classList.toggle('hidden', isDrop);
        document.getElementById('gravityComparePlanetGroup').classList.toggle('hidden', !isDrop);
        document.getElementById('gravityDropBtn').classList.toggle('hidden', !isDrop);
        document.getElementById('gravityActionBtn').textContent = isDrop ? '📋 낙하 결과 기록' : '📋 실험 결과 기록';
        resetDrop();
        triggerBounce();
        updateUI();
        window.LabSound.click();
      });
    });

    document.querySelectorAll('#planetSelect .pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#planetSelect .pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentPlanet = btn.dataset.planet;
        triggerBounce();
        updateUI();
        if (currentPlanet === 'moon') {
          window.LabPredict.completeMission('gravity', 'visitMoon');
        }
        window.LabSound.click();
      });
    });

    document.getElementById('dropPlanetA').addEventListener('change', (e) => {
      dropPlanetA = e.target.value;
      resetDrop();
      updateUI();
      window.LabSound.click();
    });
    document.getElementById('dropPlanetB').addEventListener('change', (e) => {
      dropPlanetB = e.target.value;
      resetDrop();
      updateUI();
      window.LabSound.click();
    });

    document.querySelectorAll('#objectSelect .pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#objectSelect .pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentObj = btn.dataset.obj;
        triggerBounce();
        resetDrop();
        window.LabSound.click();
      });
    });

    document.getElementById('gravityActionBtn').addEventListener('click', addLog);
    document.getElementById('gravityDropBtn').addEventListener('click', startDrop);
    document.getElementById('gravityResetBtn').addEventListener('click', () => {
      resetDrop();
      triggerBounce();
      window.LabSound.click();
    });
    document.getElementById('gravityClearLog').addEventListener('click', () => {
      document.getElementById('gravityLogBody').innerHTML =
        '<tr class="empty-row"><td colspan="4">실험 후 [실험 결과 기록]을 눌러 비교해 보세요!</td></tr>';
      window.LabSound.click();
    });

    updateUI();
  }

  function render(t, dt) {
    if (!ctx) return;
    if (mode === 'scale') drawScaleMode(t);
    else drawDropMode(t, dt);
  }

  return { init, render };
})();
