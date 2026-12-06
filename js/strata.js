// 실험실 4: 지층과 화석 타임머신 (서식 환경 일치, 다층 퇴적, 단층/습곡 좌표 완전 동기화)
window.StrataLab = (function () {
  const FOSSILS = {
    ammonite: {
      name: '암모나이트', icon: '🐚', env: 'sea',
      era: '옛날 바다', clue: '이 지층이 옛날에 바다였음을 알려 줘요!'
    },
    dino: {
      name: '공룡 뼈', icon: '🦕', env: 'river',
      era: '옛날 강가·숲', clue: '옛날 강가와 육지에 공룡이 살았음을 알려 줘요!'
    },
    trilobite: {
      name: '삼엽충', icon: '🪲', env: 'sea',
      era: '아주 옛날 바다', clue: '아주 오래전 깊은 바다 환경이었음을 알려 줘요!'
    },
    fern: {
      name: '고사리 잎', icon: '🌿', env: 'river',
      era: '따뜻한 강가 숲', clue: '옛날 이곳이 따뜻하고 습한 숲이었음을 알려 줘요!'
    }
  };

  const STAGES = [
    {
      badge: '1단계 · 여러 시대에 걸쳐 지층 쌓이기',
      time: '약 1억 년 전',
      concept: '오랜 세월 강물의 세기가 달라지며 모래·진흙·자갈이 여러 차례 쌓여 줄무늬 지층이 됩니다. <strong>가장 아래층이 가장 먼저 쌓인 오래된 층</strong>이에요!'
    },
    {
      badge: '2단계 · 옛날 생물 묻히기',
      time: '약 9,500만 년 전',
      concept: '생물이 살던 환경(바다 또는 강가)에서 죽은 뒤 <strong>빠르게 퇴적물에 덮여야</strong> 썩지 않고 화석으로 남을 수 있어요!'
    },
    {
      badge: '3단계 · 눌리고 단단하게 굳기',
      time: '약 5,000만 년 전',
      concept: '위에서 계속 퇴적물이 쌓여 꾹꾹 눌리면서 알갱이들이 단단한 암석(지층)으로 굳고, 생물의 단단한 부분이 화석이 됩니다.'
    },
    {
      badge: '4단계 · 지층 모양 변형 관찰',
      time: '약 1,000만 년 전',
      concept: '땅속에서 강한 힘을 받으면 수평이던 지층이 물결처럼 <strong>휘어지거나</strong>, 뚝 끊어져 <strong>어긋난 모습</strong>으로 변하기도 해요!'
    },
    {
      badge: '5단계 · 화석 발굴 체험!',
      time: '현재 (깎여 드러난 지층)',
      concept: '땅이 솟아오르고 비바람에 깎여 지층이 드러났습니다! <strong>가운데 화석이 숨겨진 바위를 마우스나 손가락으로 문질러 발굴해 보세요!</strong>'
    }
  ];

  // 항상 자갈→모래→진흙 고정 순서를 피하고, 시대별로 다양한 퇴적물이 쌓이는 4개 층
  const LAYERS = [
    { order: '1번 (가장 오래됨)', name: '1층 모래층', color: '#d9a45b', dotColor: '#a16207', thickness: 64, kind: 'sand' },
    { order: '2번', name: '2층 진흙층', color: '#9a7b66', dotColor: '#6b4f3d', thickness: 58, kind: 'mud' },
    { order: '3번', name: '3층 자갈층', color: '#78716c', dotColor: '#44403c', thickness: 62, kind: 'gravel' },
    { order: '4번 (가장 나중)', name: '4층 상부 모래층', color: '#c9935a', dotColor: '#854d0e', thickness: 54, kind: 'sand' }
  ];

  let canvas, ctx;
  let step = 0;
  let selectedFossil = 'ammonite';
  let tectonic = 'flat'; // 'flat' | 'fold' | 'fault'

  let depositedLayers = 1; // 1단계에서 버튼을 누를 때마다 1 → 2 → 3층 차례로 쌓임!
  let fallingGrains = [];
  let stageAnim = 0;

  // 발굴 미니게임 (화석 중심과 덮개 돌 모두 deformY 공유!)
  const FOSSIL_BASE_X = 320;
  const FOSSIL_BASE_Y = 278;
  let coverRocks = [];
  let fossilFoundNow = false;
  let isPointerDown = false;
  const collected = new Set();

  function deformY(baseY, x, amt) {
    if (step < 3 || tectonic === 'flat') return baseY;
    if (tectonic === 'fold') {
      return baseY + Math.sin((x / 760) * Math.PI * 2.5 - 0.5) * 24 * amt;
    }
    if (tectonic === 'fault') {
      // 단층선을 화석(x=320) 오른쪽인 x=455 부근에 두어 화석이 깔끔하게 보존되면서 오른쪽 블록이 위로 어긋남!
      const faultX = 455 + (baseY - 260) * 0.32;
      return x > faultX ? baseY - 36 * amt : baseY + 10 * amt;
    }
    return baseY;
  }

  function getFossilCenter(amtOverride) {
    const amt = typeof amtOverride === 'number'
      ? amtOverride
      : (step === 3 ? stageAnim : step === 4 ? 1 : 0);
    return {
      x: FOSSIL_BASE_X,
      y: deformY(FOSSIL_BASE_Y, FOSSIL_BASE_X, amt)
    };
  }

  function pourNextLayer(isInitial = false) {
    if (!isInitial) {
      window.LabSound.splash();
      if (step === 0 && depositedLayers < 3) {
        depositedLayers += 1;
      }
      if (depositedLayers >= 3) {
        window.LabPredict.completeMission('strata', 'stackThree');
      }
    }
    const layerIdx = Math.min(LAYERS.length - 1, step === 0 ? depositedLayers - 1 : 3);
    const kind = LAYERS[layerIdx].kind;
    const grainCfg = kind === 'gravel'
      ? { r: 6, color: '#57534e', speed: 170 }
      : kind === 'sand'
      ? { r: 3.4, color: '#eab308', speed: 120 }
      : { r: 2.3, color: '#7c5c49', speed: 80 };

    for (let i = 0; i < 60; i++) {
      fallingGrains.push({
        x: 60 + Math.random() * 640,
        y: 88 + Math.random() * 60,
        vx: (Math.random() - 0.5) * 35,
        vy: grainCfg.speed * (0.85 + Math.random() * 0.3),
        r: grainCfg.r,
        color: grainCfg.color
      });
    }
  }

  function setupDigRocks() {
    coverRocks = [];
    fossilFoundNow = false;
    // 상대 좌표(ox, oy)로 저장해 렌더링·클릭 판정 모두 getFossilCenter(1)과 완전 일치!
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + (i % 2) * 0.18;
      const dist = (i % 3) * 16 + 5;
      coverRocks.push({
        ox: Math.cos(ang) * dist,
        oy: Math.sin(ang) * dist * 0.78,
        r: 18 + (i % 3) * 4.5,
        hp: 1.0,
        shade: i % 2 === 0 ? '#78716c' : '#8d8178'
      });
    }
  }

  function setStep(newStep) {
    step = Math.max(0, Math.min(4, newStep));
    stageAnim = 0;
    if (step === 0) {
      pourNextLayer();
    } else if (step === 1) {
      depositedLayers = 3;
      pourNextLayer(false);
    } else if (step === 2 || step === 3) {
      depositedLayers = 3;
      window.LabPredict.completeMission('strata', 'stackThree');
      window.LabSound.rumble(false);
    } else if (step === 4) {
      depositedLayers = 3;
      setupDigRocks();
      window.LabPredict.completeMission('strata', 'stackThree');
      window.LabSound.pop();
    }
    updateUI();
  }

  function updateUI() {
    const info = STAGES[step];
    const f = FOSSILS[selectedFossil];
    document.getElementById('strataStageBadge').textContent = info.badge;
    document.getElementById('strataTimeBadge').textContent =
      step < 4 ? `시간: ${info.time} (${f.era})` : `시간: ${info.time}`;
    document.getElementById('strataConceptText').innerHTML = info.concept;

    document.querySelectorAll('#strataTimeline .step-pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.step) === step);
    });

    const pourBtn = document.getElementById('strataPourBtn');
    pourBtn.classList.toggle('hidden', step >= 2);
    pourBtn.textContent = step === 0
      ? (depositedLayers < 3 ? `🌊 다음 시대 퇴적물 쌓기 (${depositedLayers}/3층)` : '🌊 퇴적물 더 흘려보내기')
      : '🌊 생물 위로 퇴적물 덮기';

    const nextBtn = document.getElementById('strataNextBtn');
    nextBtn.textContent = step < 4 ? '⏩ 다음 시대로 이동' : '🔄 다른 생물로 다시 만들기';
  }

  function updateCollectionUI() {
    document.getElementById('fossilCount').textContent = `${collected.size} / 4 발굴`;
    document.querySelectorAll('#fossilCollection .fossil-slot').forEach((slot) => {
      const key = slot.dataset.slot;
      if (collected.has(key)) {
        slot.classList.add('found');
        slot.querySelector('span').textContent = FOSSILS[key].icon;
      } else {
        slot.classList.remove('found');
        slot.querySelector('span').textContent = '❓';
      }
    });
  }

  function update(dt) {
    stageAnim = Math.min(1, stageAnim + dt * 1.4);
    for (let i = fallingGrains.length - 1; i >= 0; i--) {
      const g = fallingGrains[i];
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (g.y >= 340) fallingGrains.splice(i, 1);
    }
  }

  function render(t, dt) {
    if (!ctx) return;
    update(dt);

    const W = canvas.width;
    const H = canvas.height;
    const fossil = FOSSILS[selectedFossil];

    // 1. 생물 서식 환경에 맞는 배경 (바다 vs 강가·숲)
    if (step < 4) {
      if (fossil.env === 'sea') {
        const sky = ctx.createLinearGradient(0, 0, 0, 100);
        sky.addColorStop(0, '#7dd3fc');
        sky.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, 104);

        const water = ctx.createLinearGradient(0, 100, 0, H);
        water.addColorStop(0, '#0284c7');
        water.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = water;
        ctx.fillRect(0, 100, W, H - 100);

        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let wx = 0; wx <= W; wx += 20) {
          const wy = 102 + Math.sin(t * 3 + wx * 0.04) * 3;
          if (wx === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      } else {
        // 강가·호숫가와 숲 (공룡·고사리)
        const sky = ctx.createLinearGradient(0, 0, 0, 130);
        sky.addColorStop(0, '#38bdf8');
        sky.addColorStop(1, '#fef9c3');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, 135);

        // 멀리 숲과 강둑
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(0, 100, W, 32);
        [75, 130, 620, 685].forEach((tx) => {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(tx - 4, 82, 8, 22);
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(tx, 76, 18, 0, Math.PI * 2);
          ctx.fill();
        });

        // 얕고 잔잔한 강물/범람원
        const river = ctx.createLinearGradient(0, 128, 0, H);
        river.addColorStop(0, '#38bdf8');
        river.addColorStop(1, '#0e7490');
        ctx.fillStyle = river;
        ctx.fillRect(0, 128, W, H - 128);
      }
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, 170);
      sky.addColorStop(0, '#38bdf8');
      sky.addColorStop(1, '#fef3c7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. 쌓인 지층 그리기
    const deformAmt = step === 3 ? stageAnim : step === 4 ? 1 : 0;
    const visibleLayerCount = step === 0 ? depositedLayers : 4;
    let currentBottom = H;
    const layerMidYs = [];

    for (let i = 0; i < visibleLayerCount; i++) {
      const layer = LAYERS[i];
      let thick = layer.thickness;
      if (step === 1 && i === 3) {
        thick = layer.thickness * stageAnim;
      } else if (step >= 2) {
        thick = layer.thickness * (step === 2 ? (1 - stageAnim * 0.12) : 0.88);
      }
      const topY = currentBottom - thick;
      layerMidYs.push((topY + currentBottom) / 2);
      drawStratumBand(topY, currentBottom, layer, deformAmt, i);
      currentBottom = topY;
    }

    // 5단계 육지 잔디
    if (step === 4) {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(0, deformY(currentBottom - 10, 0, 1));
      for (let x = 0; x <= W; x += 24) {
        ctx.lineTo(x, deformY(currentBottom - 10, x, 1));
      }
      for (let x = W; x >= 0; x -= 24) {
        ctx.lineTo(x, deformY(currentBottom + 4, x, 1));
      }
      ctx.closePath();
      ctx.fill();
    }

    // 단층선 (화석 오른쪽 x=455 통과)
    if (step >= 3 && tectonic === 'fault') {
      ctx.save();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(422, 165);
      ctx.lineTo(508, H);
      ctx.stroke();
      ctx.restore();
    }

    // 떨어지는 퇴적물
    fallingGrains.forEach((g) => {
      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3. 옛날 생물 / 화석
    if (step >= 1) {
      const fc = getFossilCenter(deformAmt);
      let fy = fc.y;
      if (step === 1) {
        fy = 155 + (fc.y - 155) * Math.min(1, stageAnim * 1.4);
      }

      ctx.save();
      ctx.translate(fc.x, fy);
      if (step >= 2) {
        ctx.fillStyle = step === 4 && fossilFoundNow ? '#fef3c7' : '#d6d3d1';
        ctx.strokeStyle = step === 4 && fossilFoundNow ? '#f59e0b' : '#57534e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 44, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.font = '42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fossil.icon, 0, 2);
      ctx.restore();
    }

    // 4. 단계별 연출 & 발굴 덮개 바위
    if (step === 0) {
      drawBanner(W / 2, 48, `🌊 ${depositedLayers}개 지층이 아래부터 차곡차곡 쌓였어요! (아래층이 제일 오래됨)`);
    } else if (step === 1) {
      drawBanner(W / 2, 48, `🦴 ${fossil.era}에서 ${fossil.name}이(가) 퇴적물에 빠르게 묻히고 있어요!`);
    } else if (step === 2) {
      const bob = Math.sin(t * 5) * 6;
      [180, 380, 580].forEach((ax) => drawDownArrow(ax, 128 + bob, 174 + bob, '#fde047'));
      drawBanner(W / 2, 48, '⬇️ 위에서 꾹꾹 누르는 힘 → 알갱이들이 단단히 굳어 지층과 화석이 됨!');
    } else if (step === 3 && tectonic !== 'flat') {
      const push = Math.sin(t * 5) * 6;
      drawSideArrow(28 + push, 290, 92 + push, 290, '#ef4444');
      drawSideArrow(W - 28 - push, 290, W - 92 - push, 290, '#ef4444');
      const label = tectonic === 'fold'
        ? '➡️ ⬅️ 양옆에서 미는 힘 → 지층이 물결처럼 휘어짐!'
        : '➡️ ⬅️ 강한 힘으로 지층이 끊어져 어긋남!';
      drawBanner(W / 2, 48, label);
    } else if (step === 4) {
      const fc = getFossilCenter(1);
      coverRocks.forEach((rk) => {
        if (rk.hp <= 0) return;
        ctx.fillStyle = rk.shade;
        ctx.globalAlpha = rk.hp;
        ctx.beginPath();
        ctx.arc(fc.x + rk.ox, fc.y + rk.oy, rk.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#44403c';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      if (!fossilFoundNow) {
        drawBanner(W / 2, 48, '⛏️ 화석이 숨겨진 바위를 마우스나 손가락으로 문질러 발굴해 보세요!');
      } else {
        drawBanner(W / 2, 48, `🎉 ${fossil.icon} ${fossil.name} 화석 발굴 성공! (${fossil.clue})`);
      }
    }

    // 왼쪽 지층 순서 라벨
    ctx.font = 'bold 11.5px sans-serif';
    ctx.textAlign = 'left';
    for (let i = 0; i < visibleLayerCount; i++) {
      const ly = deformY(layerMidYs[i], 28, deformAmt);
      const label = i === 0 ? `${LAYERS[i].name} · 제일 오래됨` : LAYERS[i].name;
      const bw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(15,23,42,0.74)';
      ctx.beginPath();
      ctx.roundRect(14, ly - 11, bw, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, 22, ly + 4);
    }
  }

  function drawStratumBand(topY, botY, layer, deformAmt, layerIdx) {
    const W = canvas.width;
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, deformY(topY, 0, deformAmt));
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, deformY(topY, x, deformAmt));
    for (let x = W; x >= 0; x -= 16) ctx.lineTo(x, deformY(botY, x, deformAmt));
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const py = deformY(topY, x, deformAmt);
      if (x === 0) ctx.moveTo(x, py);
      else ctx.lineTo(x, py);
    }
    ctx.stroke();

    ctx.fillStyle = layer.dotColor;
    const midY = (topY + botY) / 2;
    if (layer.kind === 'gravel') {
      for (let x = 25; x < W - 15; x += 38) {
        const y = deformY(midY + ((x * 7) % 24) - 12, x, deformAmt);
        ctx.beginPath();
        ctx.ellipse(x, y, 8, 5, (x % 3) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (layer.kind === 'sand') {
      for (let x = 18; x < W - 10; x += 24) {
        const y = deformY(midY + ((x * 13 + layerIdx * 9) % 28) - 14, x, deformAmt);
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 1;
      for (let offset = -12; offset <= 12; offset += 12) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 24) {
          const y = deformY(midY + offset, x, deformAmt);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  function drawBanner(cx, y, text) {
    ctx.font = 'bold 13px sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = Math.min(726, tw + 30);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, y - 17, bw, 33, 16);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.fillText(text, cx, y + 4);
  }

  function drawDownArrow(x, y1, y2, col) {
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y2 + 9);
    ctx.lineTo(x - 10, y2 - 4);
    ctx.lineTo(x + 10, y2 - 4);
    ctx.closePath();
    ctx.fill();
  }

  function drawSideArrow(x1, y1, x2, y2, col) {
    const dir = x2 > x1 ? 1 : -1;
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2 + dir * 10, y2);
    ctx.lineTo(x2 - dir * 5, y2 - 10);
    ctx.lineTo(x2 - dir * 5, y2 + 10);
    ctx.closePath();
    ctx.fill();
  }

  function handleDigAt(clientX, clientY) {
    if (step !== 4 || fossilFoundNow) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const fc = getFossilCenter(1);

    let hit = false;
    coverRocks.forEach((rk) => {
      if (rk.hp <= 0) return;
      const rx = fc.x + rk.ox;
      const ry = fc.y + rk.oy;
      const d = Math.hypot(rx - x, ry - y);
      if (d < rk.r + 22) {
        rk.hp = Math.max(0, rk.hp - 0.42);
        hit = true;
      }
    });

    if (hit) {
      window.LabSound.brush();
      const remaining = coverRocks.filter((r) => r.hp > 0.15).length;
      if (remaining <= 3) {
        coverRocks.forEach((r) => { r.hp = 0; });
        fossilFoundNow = true;
        collected.add(selectedFossil);
        updateCollectionUI();
        window.LabPredict.completeMission('strata', 'digFossil');
        window.LabSound.success();
      }
    }
  }

  function init() {
    canvas = document.getElementById('strataCanvas');
    ctx = canvas.getContext('2d');

    document.querySelectorAll('#strataTimeline .step-pill').forEach((btn) => {
      btn.addEventListener('click', () => setStep(Number(btn.dataset.step)));
    });

    document.querySelectorAll('#fossilSelect .pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#fossilSelect .pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedFossil = btn.dataset.fossil;
        if (step === 4) setupDigRocks();
        updateUI();
        window.LabSound.click();
      });
    });

    document.querySelectorAll('#tectonicSelect .pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#tectonicSelect .pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        tectonic = btn.dataset.tectonic;
        if (step < 3) setStep(3);
        else {
          stageAnim = 0;
          if (step === 4) setupDigRocks();
          window.LabSound.rumble(false);
        }
      });
    });

    document.getElementById('strataPourBtn').addEventListener('click', () => {
      pourNextLayer();
      updateUI();
    });

    document.getElementById('strataNextBtn').addEventListener('click', () => {
      if (step < 4) setStep(step + 1);
      else setStep(0);
    });

    document.getElementById('strataResetBtn').addEventListener('click', () => {
      depositedLayers = 1;
      tectonic = 'flat';
      document.querySelectorAll('#tectonicSelect .pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.tectonic === 'flat');
      });
      setStep(0);
    });

    canvas.addEventListener('pointerdown', (e) => {
      isPointerDown = true;
      handleDigAt(e.clientX, e.clientY);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (isPointerDown) handleDigAt(e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', () => {
      isPointerDown = false;
    });

    updateUI();
    updateCollectionUI();
    pourNextLayer(true);
  }

  return { init, render };
})();
