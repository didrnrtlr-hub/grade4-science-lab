// 실험실 3: 물의 상태 변화 실험실 (관찰 확대 우선 + 선택형 분자 모형, 수증기 vs 김 구분)
window.WaterLab = (function () {
  let canvas, ctx;
  let temp = 20;            // -20 ~ 125°C
  let lidClosed = true;     // 뚜껑 닫힘 여부
  let showMolecule = false; // 기본: 관찰 확대경 / 선택: 분자 모형
  let currentGrams = 200.0; // 용기 안에 남은 물의 질량(g)
  let openHeatSec = 0;      // 뚜껑을 열고 가열한 경과 시간(초) — 학습지 꺾은선그래프용
  let timeSnapshots = {};   // { 0: 200, 3: 167, ... }

  const SCOPE_X = 545;
  const SCOPE_Y = 230;
  const SCOPE_R = 162;

  const MOLECULE_COUNT = 30;
  let molecules = [];
  let kimDrops = [];   // 공기 중에서 식어 응결한 하얀 김(작은 물방울)
  let lidDrops = [];   // 닫힌 뚜껑 안쪽에 맺히는 물방울

  function initMolecules() {
    molecules = [];
    const cols = 6;
    const rows = 5;
    const spacingX = 45;
    const spacingY = 39;
    const startX = SCOPE_X - ((cols - 1) * spacingX) / 2;
    const startY = SCOPE_Y - ((rows - 1) * spacingY) / 2 + 8;

    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const offsetX = r % 2 === 1 ? spacingX * 0.5 : 0;
        molecules.push({
          x: SCOPE_X + (Math.random() - 0.5) * 140,
          y: SCOPE_Y + 30 + (Math.random() - 0.5) * 85,
          vx: (Math.random() - 0.5) * 70,
          vy: (Math.random() - 0.5) * 70,
          angle: Math.random() * Math.PI * 2,
          vAngle: (Math.random() - 0.5) * 2,
          hexX: startX + c * spacingX + offsetX - 10,
          hexY: startY + r * spacingY,
          id: idx++
        });
      }
    }
    lidDrops = Array.from({ length: 10 }, (_, i) => ({
      x: 112 + i * 14,
      y: 136,
      r: 2 + (i % 3)
    }));
  }

  function getStateInfo() {
    const massRatio = currentGrams / 200;
    if (temp <= -3) {
      return {
        phase: 'ice',
        state: '고체 (얼음)',
        icon: '🧊',
        volumeMl: Math.round(218 * massRatio),
        concept: '물이 얼어 얼음이 되면 <strong>높이(부피)가 약 9% 늘어나지만</strong>, 용기 속 <strong>무게는 그대로</strong>예요! (200mL → 약 218mL)'
      };
    }
    if (temp <= 2) {
      return {
        phase: 'melting',
        state: '어는·녹는 중 (얼음+물)',
        icon: '💧🧊',
        volumeMl: Math.round((200 + (2 - temp) * 3.5) * massRatio),
        concept: '0°C 부근에서는 <strong>얼음과 물이 함께 존재</strong>하며 천천히 상태가 변합니다. 다 녹기 전까지 온도가 잠시 머물러요!'
      };
    }
    if (temp < 100) {
      const evapNote = temp >= 40
        ? (lidClosed
          ? '끓기 전에도 물 표면에서 조금씩 증발하지만 <strong>뚜껑이 닫혀 있어</strong> 무게가 유지되고 뚜껑 안쪽에 물방울이 맺혀요.'
          : '100°C가 안 되어도 물 표면에서 <strong>서서히 증발</strong>해 눈에 안 보이는 수증기로 날아가므로 무게가 조금씩 줄어듭니다!')
        : '액체 상태의 물은 얼음일 때보다 높이가 낮고, 용기 안에 남은 무게는 그대로 유지됩니다.';
      return {
        phase: 'liquid',
        state: temp >= 40 ? '액체 (서서히 증발 중)' : '액체 (물)',
        icon: '💧',
        volumeMl: Math.round(200 * massRatio),
        concept: evapNote
      };
    }
    // 100°C 이상: 끓음 (액체 물 + 투명 수증기 + 응결한 김)
    return {
      phase: 'boiling',
      state: lidClosed ? '끓는 물 + 수증기(밀폐)' : '보글보글 끓음 (기화)',
      icon: '🫧',
      volumeMl: Math.round(200 * massRatio),
      concept: lidClosed
        ? '<strong>투명한 수증기(기체)</strong>는 눈에 보이지 않아요! 뚜껑이 닫혀 있어 수증기가 빠져나가지 못하므로 저울 무게는 그대로이고, 뚜껑 안쪽에 <strong>작은 물방울</strong>이 맺혀요.'
        : '물속에서 기포가 올라와 끓으면서 투명한 수증기가 날아가 무게가 빠르게 줄어요! 위쪽에 보이는 <strong>하얀 김은 수증기가 식어서 생긴 작은 물방울</strong>이에요.'
    };
  }

  function updateUI() {
    const info = getStateInfo();
    document.getElementById('tempVal').textContent = `${temp}°C`;
    document.getElementById('waterStateBadge').textContent = `${info.icon} ${info.state} · ${temp}°C`;
    document.getElementById('waterMetrics').textContent =
      `높이(부피): 약 ${info.volumeMl} mL · 용기 속 무게: ${currentGrams.toFixed(1)} g`;
    document.getElementById('waterConceptText').innerHTML = info.concept;

    document.querySelectorAll('#waterPresets .pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.temp) === temp);
    });
  }

  function updatePhysics(dt) {
    // 뚜껑이 열려 있을 때: 40~99°C 서서히 증발, 100°C 이상 빠르게 끓어 감소 + 3초 스냅샷 기록
    if (!lidClosed && currentGrams > 25) {
      if (temp >= 100) {
        if (openHeatSec === 0 && !timeSnapshots[0]) {
          timeSnapshots[0] = Math.round(currentGrams);
        }
        openHeatSec += dt;
        currentGrams = Math.max(25, currentGrams - dt * 11);
        [3, 6, 9, 12, 15].forEach((sec) => {
          if (openHeatSec >= sec && timeSnapshots[sec] === undefined) {
            timeSnapshots[sec] = Math.round(currentGrams);
          }
        });
        updateUI();
      } else if (temp >= 40) {
        const rate = ((temp - 35) / 65) * 2.4;
        currentGrams = Math.max(25, currentGrams - dt * rate);
        updateUI();
      }
    }

    // 하얀 김(공기 중에서 식어 응결한 작은 물방울) — 뚜껑이 열리고 85°C 이상일 때 비커 위쪽 식은 공기에서 나타남
    if (!lidClosed && temp >= 85 && Math.random() < (temp - 78) / 55) {
      kimDrops.push({
        x: 175 + (Math.random() - 0.5) * 76,
        y: 122, // 비커 입구보다 위쪽(식은 공기 영역)에서 김으로 응결!
        vy: -(24 + Math.random() * 28),
        r: 5 + Math.random() * 7,
        alpha: 0.72
      });
    }
    for (let i = kimDrops.length - 1; i >= 0; i--) {
      const s = kimDrops[i];
      s.y += s.vy * dt;
      s.x += Math.sin(s.y * 0.06) * 12 * dt;
      s.alpha -= dt * 0.55;
      if (s.alpha <= 0) kimDrops.splice(i, 1);
    }

    // 분자 모형 물리 (선택 표시용)
    const activeCount = Math.max(4, Math.round((currentGrams / 200) * MOLECULE_COUNT));
    molecules.forEach((m, idx) => {
      const isGone = !lidClosed && idx >= activeCount;
      if (temp <= -3) {
        const jitter = 1.4 + (temp + 20) * 0.07;
        m.x += (m.hexX - m.x) * Math.min(1, dt * 6) + (Math.random() - 0.5) * jitter;
        m.y += (m.hexY - m.y) * Math.min(1, dt * 6) + (Math.random() - 0.5) * jitter;
        m.angle += (0 - m.angle) * dt * 4;
      } else if (temp <= 2) {
        // 얼음+물 혼합: 절반은 육각 정렬, 절반은 액체 이동
        if (idx % 2 === 0) {
          m.x += (m.hexX - m.x) * Math.min(1, dt * 4) + (Math.random() - 0.5) * 2.5;
          m.y += (m.hexY - m.y) * Math.min(1, dt * 4) + (Math.random() - 0.5) * 2.5;
        } else {
          moveLiquid(m, dt, 45);
        }
      } else if (temp < 100) {
        moveLiquid(m, dt, 38 + temp * 1.4);
      } else {
        // 끓음: 일부는 액체로 아래에 남고, 활발한 분자는 기체로 날아다님
        if (idx < activeCount * 0.45) {
          moveLiquid(m, dt, 150);
        } else {
          const speed = 185 + (temp - 100) * 3.5;
          const mag = Math.hypot(m.vx, m.vy) || 1;
          m.vx = (m.vx / mag) * speed;
          m.vy = (m.vy / mag) * speed;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.angle += m.vAngle * dt * 4;
          if (!isGone) keepInsideScope(m);
        }
      }
    });
  }

  function moveLiquid(m, dt, speed) {
    m.vx += (Math.random() - 0.5) * speed * dt * 4;
    m.vy += (Math.random() - 0.5) * speed * dt * 4 + 34 * dt;
    const mag = Math.hypot(m.vx, m.vy) || 1;
    if (mag > speed) {
      m.vx = (m.vx / mag) * speed;
      m.vy = (m.vy / mag) * speed;
    }
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.angle += m.vAngle * dt;
    const topLimit = SCOPE_Y - 22;
    if (m.y < topLimit) { m.y = topLimit; m.vy = Math.abs(m.vy) * 0.7; }
    keepInsideScope(m);
  }

  function keepInsideScope(m) {
    const dx = m.x - SCOPE_X;
    const dy = m.y - SCOPE_Y;
    const dist = Math.hypot(dx, dy);
    const maxR = SCOPE_R - 18;
    if (dist > maxR) {
      const nx = dx / dist;
      const ny = dy / dist;
      m.x = SCOPE_X + nx * maxR;
      m.y = SCOPE_Y + ny * maxR;
      const dot = m.vx * nx + m.vy * ny;
      m.vx -= 2 * dot * nx;
      m.vy -= 2 * dot * ny;
    }
  }

  function render(t, dt) {
    if (!ctx) return;
    updatePhysics(dt);

    const W = canvas.width;
    const H = canvas.height;

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#f0f9ff');
    bg.addColorStop(1, '#e0f2fe');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 392, W, 68);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 392, W, 5);

    drawBeakerAndScale(t);

    // 확대 연결선
    ctx.save();
    ctx.strokeStyle = 'rgba(13, 148, 136, 0.45)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(245, 220);
    ctx.lineTo(SCOPE_X - SCOPE_R + 12, SCOPE_Y - 75);
    ctx.moveTo(245, 285);
    ctx.lineTo(SCOPE_X - SCOPE_R + 12, SCOPE_Y + 75);
    ctx.stroke();
    ctx.restore();

    if (showMolecule) drawMoleculeScope();
    else drawObservationScope(t);

    // 뚜껑을 열고 100°C 이상 가열 중이거나 스냅샷이 있으면 학습지 꺾은선그래프용 경과 시간/측정값 바 표시
    if (openHeatSec > 0 || Object.keys(timeSnapshots).length > 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(14, 412, 342, 38, 10);
      ctx.fill();
      const isDone = timeSnapshots[15] !== undefined;
      ctx.fillStyle = isDone ? '#4ade80' : '#fde047';
      ctx.font = 'bold 11.5px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        isDone ? '✅ 15초 측정 완료! 학습지 꺾은선그래프에 그려 보세요' : `⏱️ 끓는 시간 ${openHeatSec.toFixed(1)}초 (0초=100°C 도달)`,
        24, 428
      );

      const snapLine = [0, 3, 6, 9, 12, 15]
        .filter((s) => timeSnapshots[s] !== undefined)
        .map((s) => `${s}초:${timeSnapshots[s]}g`)
        .join(' · ');
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 10.5px sans-serif';
      ctx.fillText(snapLine || '0초:200g', 24, 444);
    }
  }

  function drawBeakerAndScale(t) {
    const cx = 178;
    const beakerW = 148;
    const beakerH = 190;
    const bx = cx - beakerW / 2;
    const by = 132;
    const info = getStateInfo();

    // 전자저울 본체
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(cx - 95, 342, 190, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(cx - 82, 326, 164, 16);

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(cx - 68, 353, 136, 34, 6);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 19px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${currentGrams.toFixed(1)} g`, cx, 376);

    // 가열/냉각 표시
    if (temp >= 60) {
      const flick = Math.sin(t * 20) * 3;
      ctx.fillStyle = '#f97316';
      [-42, 0, 42].forEach((ox) => {
        ctx.beginPath();
        ctx.ellipse(cx + ox, 322, 11, 15 + flick, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#fde047';
      [-42, 0, 42].forEach((ox) => {
        ctx.beginPath();
        ctx.ellipse(cx + ox, 324, 5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (temp <= 0) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.beginPath();
      ctx.roundRect(bx - 10, by + beakerH - 12, beakerW + 20, 14, 7);
      ctx.fill();
    }

    const bottomY = by + beakerH - 4;
    const contentH = Math.max(8, (info.volumeMl / 250) * 165);
    const topY = bottomY - contentH;

    if (info.phase === 'ice') {
      const iceGrad = ctx.createLinearGradient(bx, topY, bx + beakerW, bottomY);
      iceGrad.addColorStop(0, '#bae6fd');
      iceGrad.addColorStop(1, '#7dd3fc');
      ctx.fillStyle = iceGrad;
      ctx.fillRect(bx + 4, topY, beakerW - 8, contentH);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const ix = bx + 26 + i * 32;
        const iy = topY + 26 + (i % 2) * 34;
        ctx.beginPath();
        ctx.moveTo(ix - 8, iy); ctx.lineTo(ix + 8, iy);
        ctx.moveTo(ix, iy - 8); ctx.lineTo(ix, iy + 8);
        ctx.stroke();
      }
    } else {
      // 액체 물 (얼음+물 혼합 또는 액체 또는 끓는 물)
      ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.beginPath();
      ctx.moveTo(bx + 4, bottomY);
      ctx.lineTo(bx + 4, topY);
      const waveAmp = temp >= 95 ? 4.5 : 1.6;
      for (let wx = 4; wx <= beakerW - 4; wx += 10) {
        const wy = topY + Math.sin(t * (3 + temp * 0.08) + wx * 0.08) * waveAmp;
        ctx.lineTo(bx + wx, wy);
      }
      ctx.lineTo(bx + beakerW - 4, bottomY);
      ctx.closePath();
      ctx.fill();

      // 0°C 부근: 물 위에 떠 있는 얼음 조각들
      if (info.phase === 'melting') {
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        [0, 1, 2].forEach((i) => {
          const ix = bx + 20 + i * 40;
          const iy = topY + 4 + Math.sin(t * 2 + i) * 3;
          ctx.beginPath();
          ctx.roundRect(ix, iy, 28, 22, 4);
          ctx.fill();
          ctx.stroke();
        });
      }

      // 끓는 기포 (95°C 이상)
      if (temp >= 95) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < 8; i++) {
          const bby = bottomY - ((t * 85 + i * 22) % Math.max(20, contentH - 6));
          const bbx = bx + 20 + ((i * 19) % (beakerW - 40));
          ctx.beginPath();
          ctx.arc(bbx, bby, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 비커 안쪽 위 공간은 '투명한 수증기'이므로 흰 구름으로 채우지 않음!
    // 대신 뚜껑 닫힘 + 45°C 이상일 때 뚜껑 안쪽에 응결 물방울 표시
    if (lidClosed && temp >= 45) {
      ctx.fillStyle = '#38bdf8';
      lidDrops.forEach((d) => {
        ctx.beginPath();
        ctx.arc(d.x, d.y + Math.sin(t * 2 + d.x) * 1.2, d.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 뚜껑 열림 + 85°C 이상: 비커 입구보다 위쪽 식은 공기에서 하얀 김(응결 물방울)
    kimDrops.forEach((s) => {
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, s.alpha)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    if (!lidClosed && temp >= 85) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☁️ 하얀 김 (식은 작은 물방울)', cx, 58);
      ctx.fillStyle = '#0284c7';
      ctx.fillText('↑ 투명한 수증기 (눈에 안 보임)', cx, 118);
    }

    // 비커 외곽선
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by + beakerH);
    ctx.lineTo(bx + beakerW, by + beakerH);
    ctx.lineTo(bx + beakerW, by);
    ctx.stroke();

    // 눈금
    ctx.strokeStyle = '#475569';
    ctx.fillStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'right';
    [50, 100, 150, 200, 250].forEach((ml) => {
      const gy = bottomY - (ml / 250) * 165;
      ctx.beginPath();
      ctx.moveTo(bx + beakerW - 18, gy);
      ctx.lineTo(bx + beakerW - 2, gy);
      ctx.stroke();
      ctx.fillText(`${ml}`, bx + beakerW - 22, gy + 4);
    });

    // 기준 200mL 점선
    const ref200Y = bottomY - (200 / 250) * 165;
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx - 12, ref200Y);
    ctx.lineTo(bx + beakerW + 8, ref200Y);
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('처음 200mL', bx - 72, ref200Y + 4);
    ctx.restore();

    // 비커 뚜껑
    if (lidClosed) {
      ctx.fillStyle = '#0d9488';
      ctx.beginPath();
      ctx.roundRect(bx - 8, by - 12, beakerW + 16, 13, 5);
      ctx.fill();
      ctx.fillStyle = '#115e59';
      ctx.fillRect(cx - 18, by - 22, 36, 10);
      ctx.fillStyle = '#0f766e';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒 밀폐 뚜껑 닫힘', cx, by - 30);
    } else {
      ctx.fillStyle = '#ea580c';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔓 뚜껑 열림', cx, by - 36);
    }

    drawThermometer(36, 74, 24, 240);
  }

  function drawThermometer(x, y, w, h) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();

    const frac = (temp + 20) / 145;
    const fillH = Math.max(12, Math.min(h - 16, frac * (h - 20)));
    const col = temp <= 0 ? '#0284c7' : temp < 100 ? '#10b981' : '#ef4444';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(x + 6, y + h - 8 - fillH, w - 12, fillH, 6);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x + w / 2, y + h + 4, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${temp}°C`, x + w / 2, y - 10);
  }

  // 기본 모드: 초등 4학년 교육과정 중심 — 눈으로 관찰하는 확대경!
  function drawObservationScope(t) {
    const info = getStateInfo();
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(SCOPE_X, SCOPE_Y, SCOPE_R + 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(SCOPE_X, SCOPE_Y, SCOPE_R, 0, Math.PI * 2);
    ctx.clip();

    // 배경
    const grad = ctx.createLinearGradient(SCOPE_X, SCOPE_Y - SCOPE_R, SCOPE_X, SCOPE_Y + SCOPE_R);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = grad;
    ctx.fillRect(SCOPE_X - SCOPE_R, SCOPE_Y - SCOPE_R, SCOPE_R * 2, SCOPE_R * 2);

    if (info.phase === 'ice') {
      // 얼음 결정 확대 + 처음 200mL 대비 올라간 눈금
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(SCOPE_X - SCOPE_R, SCOPE_Y - 40, SCOPE_R * 2, SCOPE_R + 50);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) {
        drawSnowflake(SCOPE_X + i * 75, SCOPE_Y + 35 + (i === 0 ? -25 : 10), 26);
      }
      // 눈금 비교선
      ctx.strokeStyle = '#ef4444';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(SCOPE_X - 140, SCOPE_Y - 12);
      ctx.lineTo(SCOPE_X + 140, SCOPE_Y - 12);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('← 처음 물 높이(200mL)보다 위로 올라옴!', SCOPE_X, SCOPE_Y - 52);
    } else if (info.phase === 'melting') {
      // 얼음과 물 공존
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(SCOPE_X - SCOPE_R, SCOPE_Y - 5, SCOPE_R * 2, SCOPE_R + 10);
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.5;
      [-55, 10, 62].forEach((ox, idx) => {
        ctx.beginPath();
        ctx.roundRect(SCOPE_X + ox - 24, SCOPE_Y - 26 + Math.sin(t * 2 + idx) * 5, 48, 38, 8);
        ctx.fill();
        ctx.stroke();
      });
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('얼음과 물이 함께 있어요 (0°C)', SCOPE_X, SCOPE_Y - 65);
    } else if (info.phase === 'liquid') {
      // 물 표면 + 서서히 증발
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(SCOPE_X - SCOPE_R, SCOPE_Y + 10, SCOPE_R * 2, SCOPE_R);
      if (temp >= 40) {
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 4]);
        [-70, 0, 70].forEach((ox, i) => {
          const offset = (t * 40 + i * 25) % 75;
          ctx.beginPath();
          ctx.moveTo(SCOPE_X + ox, SCOPE_Y + 4 - offset);
          ctx.lineTo(SCOPE_X + ox, SCOPE_Y - 26 - offset);
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.fillStyle = '#0369a1';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('끓기 전에도 표면에서 서서히 증발해요!', SCOPE_X, SCOPE_Y - 95);
        ctx.fillText('(수증기는 투명해서 눈에 보이지 않아요)', SCOPE_X, SCOPE_Y - 75);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('잔잔한 액체 상태의 물', SCOPE_X, SCOPE_Y - 55);
      }
    } else {
      // 100°C 끓음: 아래 보글보글 기포 + 중간 투명 수증기 + 위 응결 하얀 김
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(SCOPE_X - SCOPE_R, SCOPE_Y + 35, SCOPE_R * 2, SCOPE_R);
      // 큰 기포
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 8; i++) {
        const bx = SCOPE_X - 90 + i * 26;
        const by = SCOPE_Y + 135 - ((t * 95 + i * 27) % 105);
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      // 위쪽 식은 공기: 하얀 김(작은 물방울)
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      for (let i = 0; i < 12; i++) {
        const kx = SCOPE_X - 85 + (i % 6) * 34 + Math.sin(t * 2 + i) * 6;
        const ky = SCOPE_Y - 92 + Math.floor(i / 6) * 24;
        ctx.beginPath();
        ctx.arc(kx, ky, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☁️ 하얀 김 = 식어서 생긴 작은 물방울', SCOPE_X, SCOPE_Y - 115);
      ctx.fillStyle = '#0369a1';
      ctx.fillText('↑ 투명한 수증기 (기체 · 눈에 안 보임)', SCOPE_X, SCOPE_Y - 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('🫧 물속에서 보글보글 끓는 기포', SCOPE_X, SCOPE_Y + 92);
    }

    ctx.restore();

    ctx.strokeStyle = '#0d9488';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(SCOPE_X, SCOPE_Y, SCOPE_R + 4, 0, Math.PI * 2);
    ctx.stroke();

    drawScopeTitle('🔍 현상 관찰 돋보기 (실제 눈으로 보기)', '아래 [분자 모형 보기] 버튼으로 상상 그림도 볼 수 있어요');
  }

  function drawSnowflake(x, y, r) {
    for (let a = 0; a < 3; a++) {
      const rad = (a * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(rad) * r, y - Math.sin(rad) * r);
      ctx.lineTo(x + Math.cos(rad) * r, y + Math.sin(rad) * r);
      ctx.stroke();
    }
  }

  // 선택 모드: 분자 모형(상상 그림)
  function drawMoleculeScope() {
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(SCOPE_X, SCOPE_Y, SCOPE_R + 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(SCOPE_X, SCOPE_Y, SCOPE_R, 0, Math.PI * 2);
    ctx.clip();

    const innerGrad = ctx.createRadialGradient(SCOPE_X, SCOPE_Y, 20, SCOPE_X, SCOPE_Y, SCOPE_R);
    innerGrad.addColorStop(0, temp <= 0 ? '#0c4a6e' : temp < 100 ? '#0f3d5e' : '#3b1d2a');
    innerGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = innerGrad;
    ctx.fillRect(SCOPE_X - SCOPE_R, SCOPE_Y - SCOPE_R, SCOPE_R * 2, SCOPE_R * 2);

    if (temp <= -3) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      for (let i = 0; i < molecules.length; i++) {
        for (let j = i + 1; j < molecules.length; j++) {
          const d = Math.hypot(molecules[i].x - molecules[j].x, molecules[i].y - molecules[j].y);
          if (d < 55) {
            ctx.beginPath();
            ctx.moveTo(molecules[i].x, molecules[i].y);
            ctx.lineTo(molecules[j].x, molecules[j].y);
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);
    }

    const activeCount = Math.max(4, Math.round((currentGrams / 200) * MOLECULE_COUNT));
    molecules.forEach((m, idx) => {
      if (!lidClosed && temp >= 100 && idx >= activeCount && m.y < SCOPE_Y - SCOPE_R - 20) return;
      drawWaterMolecule(m.x, m.y, m.angle);
    });

    ctx.restore();

    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(SCOPE_X, SCOPE_Y, SCOPE_R + 4, 0, Math.PI * 2);
    ctx.stroke();

    const sub = temp <= -3
      ? '분자 모형: 규칙적 빈 공간 → 얼음이 되면 부피 증가'
      : temp < 100
      ? '분자 모형: 가까이 모여 자유롭게 미끄러짐'
      : '분자 모형: 빠르게 튀어 올라 기체로 퍼짐';
    drawScopeTitle('🔬 선택형 분자 모형 (상상 그림)', sub);
  }

  function drawScopeTitle(topText, bottomText) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(SCOPE_X - 140, 22, 280, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 12.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(topText, SCOPE_X, 42);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12.5px sans-serif';
    ctx.fillText(bottomText, SCOPE_X, 424);
  }

  function drawWaterMolecule(x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-8, -7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, -7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 1, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function recordLog() {
    const tbody = document.getElementById('waterLogBody');
    const empty = tbody.querySelector('.empty-row');
    if (empty) empty.remove();
    const info = getStateInfo();
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${temp}°C</strong></td>
      <td>${info.icon} ${info.state}</td>
      <td>약 ${info.volumeMl} mL</td>
      <td>${currentGrams.toFixed(1)}g (${lidClosed ? '닫힘' : '열림'})</td>
    `;
    tbody.prepend(tr);
    if (temp <= -3) {
      window.LabPredict.completeMission('water', 'freeze');
    }
    const rowCount = tbody.querySelectorAll('tr:not(.empty-row)').length;
    if (rowCount >= 2) {
      window.LabPredict.completeMission('water', 'logTwo');
    }
    window.LabSound.success();
  }

  function init() {
    canvas = document.getElementById('waterCanvas');
    ctx = canvas.getContext('2d');
    initMolecules();

    const tempSlider = document.getElementById('tempSlider');
    tempSlider.addEventListener('input', () => {
      temp = Number(tempSlider.value);
      updateUI();
      if (temp <= -3) {
        window.LabPredict.completeMission('water', 'freeze');
      }
    });

    document.querySelectorAll('#waterPresets .pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        temp = Number(btn.dataset.temp);
        tempSlider.value = temp;
        updateUI();
        if (temp <= -3) {
          window.LabPredict.completeMission('water', 'freeze');
        }
        window.LabSound.click();
      });
    });

    const lidBtn = document.getElementById('waterLidBtn');
    lidBtn.addEventListener('click', () => {
      lidClosed = !lidClosed;
      lidBtn.classList.toggle('active-toggle', lidClosed);
      lidBtn.textContent = lidClosed ? '🔒 비커 뚜껑: 닫힘' : '🔓 비커 뚜껑: 열림';
      updateUI();
      window.LabSound.click();
    });

    const viewBtn = document.getElementById('waterViewModeBtn');
    viewBtn.addEventListener('click', () => {
      showMolecule = !showMolecule;
      viewBtn.classList.toggle('active-toggle', showMolecule);
      viewBtn.textContent = showMolecule ? '🔍 관찰 돋보기로 돌아가기' : '🔬 분자 모형 보기 (선택)';
      window.LabSound.click();
    });

    document.getElementById('waterRecordBtn').addEventListener('click', recordLog);

    document.getElementById('waterResetBtn').addEventListener('click', () => {
      temp = 20;
      tempSlider.value = 20;
      currentGrams = 200.0;
      openHeatSec = 0;
      timeSnapshots = {};
      lidClosed = true;
      kimDrops = [];
      lidBtn.classList.add('active-toggle');
      lidBtn.textContent = '🔒 비커 뚜껑: 닫힘';
      initMolecules();
      updateUI();
      window.LabSound.click();
    });

    document.getElementById('waterClearLog').addEventListener('click', () => {
      document.getElementById('waterLogBody').innerHTML =
        '<tr class="empty-row"><td colspan="4">온도를 바꾼 뒤 [현재 상태 기록]을 눌러 비교해 보세요!</td></tr>';
      window.LabSound.click();
    });

    updateUI();
  }

  return { init, render };
})();
