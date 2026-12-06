// 구형 브라우저/태블릿 호환용 Canvas roundRect 폴백
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = typeof r === 'number' ? r : (Array.isArray(r) ? r[0] : 8);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}

// 공통 예상 → 모든 실험 미션 완료 → 결과 잠금 해제 & 전체 탐구 보고서 관리
window.LabPredict = (function () {
  const META = {
    gravity: {
      title: '🚀 행성 중력·무게 실험실',
      question: '지구에서 200g인 사과를 달에 가져가면?',
      correctAns: 'lighter',
      defaultResult: '달의 중력은 지구의 약 0.17배! 질량(200g)은 그대로지만 용수철저울 무게는 약 33g 눈금으로 가벼워져요.',
      logBodyId: 'gravityLogBody',
      missions: [
        { id: 'visitMoon', label: '🌕 달에서 무게 관찰하기' },
        { id: 'logTwo', label: '📋 기록표에 2곳 이상 저장하기' }
      ],
      sheetTip: '📝 학습지 1쪽: 5곳(지구·달·화성·목성·우주정거장) 눈금을 모두 적어 막대그래프를 완성해 보세요!'
    },
    volcano: {
      title: '🌋 화산 분출 실험실',
      question: '같은 가스 조건에서 마그마가 묽을수록 용암은?',
      correctAns: 'far',
      defaultResult: '마그마가 묽을수록 경사를 따라 훨씬 멀리 흘러내리고, 끈적할수록 분화구 근처에 쌓여요.',
      logBodyId: 'volcanoLogBody',
      missions: [
        { id: 'mildErupt', label: '비교1: 묽은 마그마 분출' },
        { id: 'thickErupt', label: '비교2: 끈적한 마그마 분출' }
      ],
      sheetTip: '📝 학습지 2쪽: 가스 50%에서 보통 마그마(50%)도 분출해 3가지 막대그래프를 완성해 보세요!'
    },
    water: {
      title: '❄️ 물의 상태 변화 실험실',
      question: '뚜껑을 닫은 채 물을 얼리면 높이와 무게는?',
      correctAns: 'volUpMassSame',
      defaultResult: '물이 얼음이 되면 부피는 200mL → 약 218mL로 늘어나지만, 용기 속 무게는 200.0g 그대로예요!',
      logBodyId: 'waterLogBody',
      missions: [
        { id: 'freeze', label: '🧊 물 얼려보기 (-3°C 이하)' },
        { id: 'logTwo', label: '📋 상태 기록 2번 이상 저장하기' }
      ],
      sheetTip: '📝 학습지 3쪽: 초기화 후 뚜껑을 열고 115°C로 가열해 0~15초 꺾은선그래프를 그려 보세요!'
    },
    strata: {
      title: '🦕 지층·화석 타임머신',
      question: '수평으로 쌓인 지층에서 가장 먼저(오래전) 쌓인 층은?',
      correctAns: 'bottom',
      defaultResult: '퇴적물이 아래부터 차곡차곡 쌓이므로 1층(가장 아래층)이 제일 먼저 쌓인 오래된 층이에요!',
      logBodyId: 'strataLogBody',
      missions: [
        { id: 'stackThree', label: '🌊 퇴적물 3층까지 쌓기' },
        { id: 'digFossil', label: '⛏️ 5단계 화석 1개 발굴하기' }
      ],
      sheetTip: '📝 학습지 4쪽: 다른 생물로도 바꾸어 발굴해 화석 추리 도감을 채워 보세요!'
    }
  };

  const state = {};
  Object.keys(META).forEach((k) => {
    state[k] = {
      chosen: null,
      chosenLabel: '',
      doneMissions: new Set(),
      revealed: false,
      isCorrect: false,
      resultText: META[k].defaultResult
    };
  });

  function allMissionsDone(lab) {
    return state[lab].doneMissions.size >= META[lab].missions.length;
  }

  function updateReportBadge() {
    const doneCount = Object.values(state).filter((s) => s.revealed).length;
    const badge = document.getElementById('reportBadge');
    if (badge) badge.textContent = `${doneCount}/4`;
  }

  function renderMissionChips(lab) {
    const s = state[lab];
    const items = META[lab].missions.map((m) => {
      const ok = s.doneMissions.has(m.id);
      return `<span class="mission-chip ${ok ? 'done' : ''}">${ok ? '✅' : '⬜'} ${m.label}</span>`;
    }).join('');
    return `<div class="rc-missions">${items}</div><div class="rc-sheet-tip">${META[lab].sheetTip}</div>`;
  }

  function renderResultCard(lab) {
    const card = document.getElementById(`${lab}ResultCard`);
    if (!card) return;
    const s = state[lab];
    const m = META[lab];
    const badge = card.querySelector('.rc-badge');
    const body = card.querySelector('.rc-body');
    const checkBtn = card.querySelector('.rc-check-btn');
    const doneCount = s.doneMissions.size;
    const totalCount = m.missions.length;
    const readyToReveal = Boolean(s.chosen) && allMissionsDone(lab);

    if (s.revealed) {
      card.className = `result-compare-card ${s.isCorrect ? 'correct' : 'review'}`;
      badge.textContent = s.isCorrect
        ? '✅ 예상 적중! 모든 실험을 마치고 결과를 확인했어요'
        : '💡 실험으로 새 사실을 발견했어요!';
      checkBtn.classList.add('hidden');
      body.innerHTML = `
        <div class="rc-pair">
          <div class="rc-box">
            <small>내가 고른 예상</small>
            <strong>${s.chosenLabel}</strong>
          </div>
          <div class="rc-arrow">→</div>
          <div class="rc-box">
            <small>실제 실험 결과</small>
            <strong>${s.resultText}</strong>
          </div>
        </div>
        ${renderMissionChips(lab)}
      `;
    } else if (readyToReveal) {
      card.className = 'result-compare-card ready';
      badge.textContent = '🎉 모든 실험 완료! 이제 결과를 확인해 볼까요?';
      checkBtn.classList.remove('hidden');
      checkBtn.disabled = false;
      checkBtn.classList.add('unlocked');
      checkBtn.textContent = '✨ 실험 결과 확인하기!';
      body.innerHTML = `내 예상 <strong>"${s.chosenLabel}"</strong>이(가) 맞았는지 오른쪽 버튼을 눌러 확인해 보세요!${renderMissionChips(lab)}`;
    } else {
      card.className = s.chosen ? 'result-compare-card ready' : 'result-compare-card';
      badge.textContent = s.chosen
        ? `🔬 실험 진행 중 (${doneCount}/${totalCount} 완료) · 내 예상: "${s.chosenLabel}"`
        : `📊 내 예상 vs 실험 결과 (${doneCount}/${totalCount} 완료)`;
      checkBtn.classList.remove('hidden');
      checkBtn.disabled = true;
      checkBtn.classList.remove('unlocked');
      checkBtn.textContent = !s.chosen
        ? '🔒 먼저 예상을 골라 주세요'
        : `🔒 실험 완료 후 확인 (${doneCount}/${totalCount})`;
      body.innerHTML = !s.chosen
        ? `1) 위에서 <strong>내 예상</strong>을 고르고, 2) 아래 실험 미션을 모두 마치면 결과가 열립니다!${renderMissionChips(lab)}`
        : `아래 실험 미션을 모두 끝내면 <strong>결과 확인 버튼</strong>이 열립니다!${renderMissionChips(lab)}`;
    }
    updateReportBadge();
  }

  // 각 실험실에서 미션 완료 시 호출
  function completeMission(lab, missionId, customResultText) {
    const s = state[lab];
    if (!s) return;
    const prevDone = s.doneMissions.has(missionId);
    s.doneMissions.add(missionId);
    if (customResultText) s.resultText = customResultText;

    // 이미 결과를 연 뒤 새 미션/텍스트가 갱신되면 텍스트 반영
    if (s.revealed) {
      renderResultCard(lab);
      return;
    }

    renderResultCard(lab);
    if (!prevDone && allMissionsDone(lab) && s.chosen) {
      window.LabSound.pop();
    }
  }

  function revealResult(lab) {
    const s = state[lab];
    const m = META[lab];
    if (!s || !s.chosen || !allMissionsDone(lab)) return;
    s.revealed = true;
    s.isCorrect = (s.chosen === m.correctAns);
    renderResultCard(lab);
    window.LabSound.success();
  }

  function buildReportHTML() {
    return Object.keys(META).map((lab) => {
      const m = META[lab];
      const s = state[lab];
      const doneCount = s.doneMissions.size;
      const totalCount = m.missions.length;

      const statusClass = s.revealed ? (s.isCorrect ? 'correct' : 'review') : '';
      const statusText = s.revealed
        ? (s.isCorrect ? '✅ 예상 적중' : '💡 실험 확인')
        : `🔒 미션 ${doneCount}/${totalCount}`;

      let extraLog = '';
      if (lab === 'strata') {
        const countEl = document.getElementById('fossilCount');
        const foundNames = Array.from(document.querySelectorAll('#fossilCollection .fossil-slot.found small'))
          .map((el) => el.textContent);
        extraLog = foundNames.length > 0
          ? `🏺 발굴한 화석 (${countEl.textContent}): ${foundNames.join(', ')}`
          : '🏺 아직 발굴한 화석이 없어요.';
      } else {
        const tbody = document.getElementById(m.logBodyId);
        const rows = tbody ? Array.from(tbody.querySelectorAll('tr:not(.empty-row)')) : [];
        if (rows.length > 0) {
          const preview = rows.slice(0, 3).map((tr) =>
            Array.from(tr.children).map((td) => td.textContent.trim()).join(' · ')
          ).join('<br>• ');
          extraLog = `📋 최근 기록 (${rows.length}건)<br>• ${preview}`;
        } else {
          extraLog = '📋 아직 기록표에 저장된 실험이 없어요.';
        }
      }

      return `
        <div class="report-item ${s.revealed ? 'done' : ''}">
          <div class="report-item-head">
            <h3>${m.title}</h3>
            <span class="report-status ${statusClass}">${statusText}</span>
          </div>
          <div class="report-row"><strong>탐구 질문:</strong> ${m.question}</div>
          <div class="report-row"><strong>내 예상:</strong> ${s.chosenLabel || '아직 선택 안 함'}</div>
          <div class="report-row"><strong>실험 결과:</strong> ${s.revealed ? s.resultText : '🔒 실험 미션을 모두 완료하면 결과가 공개됩니다.'}</div>
          <div class="report-logs">${extraLog}</div>
        </div>
      `;
    }).join('');
  }

  function init() {
    document.querySelectorAll('.predict-bar').forEach((bar) => {
      const lab = bar.dataset.lab;
      bar.querySelectorAll('.predict-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          bar.querySelectorAll('.predict-btn').forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
          const s = state[lab];
          s.chosen = btn.dataset.ans;
          s.chosenLabel = btn.textContent.trim();
          // 결과를 이미 열어본 상태면 새 예상에 맞춰 재판정
          if (s.revealed) {
            s.isCorrect = (s.chosen === META[lab].correctAns);
          }
          window.LabSound.click();
          renderResultCard(lab);
        });
      });
    });

    document.querySelectorAll('.rc-check-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        revealResult(btn.dataset.checkLab);
      });
    });

    const modal = document.getElementById('reportModal');
    const body = document.getElementById('reportModalBody');
    document.getElementById('openReportBtn').addEventListener('click', () => {
      body.innerHTML = buildReportHTML();
      modal.classList.remove('hidden');
      window.LabSound.click();
    });
    document.getElementById('closeReportBtn').addEventListener('click', () => {
      modal.classList.add('hidden');
      window.LabSound.click();
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
    document.getElementById('printReportBtn').addEventListener('click', () => {
      window.print();
    });

    Object.keys(META).forEach(renderResultCard);
  }

  // 기존 verify 호출과 호환을 유지하면서 미션 API 제공
  return { init, completeMission, revealResult };
})();

// 전체 실험실 통합 진입점 및 애니메이션 루프 관리
(function () {
  const LABS = {
    gravity: window.GravityLab,
    volcano: window.VolcanoLab,
    water: window.WaterLab,
    strata: window.StrataLab
  };

  const TAB_ORDER = ['gravity', 'volcano', 'water', 'strata'];
  let activeTab = 'gravity';
  let lastTime = performance.now();

  function switchTab(tabName, focusTab = false) {
    if (!LABS[tabName]) return;
    activeTab = tabName;

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const isTarget = btn.dataset.tab === tabName;
      btn.classList.toggle('active', isTarget);
      btn.setAttribute('aria-selected', String(isTarget));
      btn.setAttribute('tabindex', isTarget ? '0' : '-1');
      if (isTarget && focusTab) btn.focus();
    });

    document.querySelectorAll('.lab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `lab-${tabName}`);
    });

    window.LabSound.click();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const t = now / 1000;

    if (LABS[activeTab] && typeof LABS[activeTab].render === 'function') {
      LABS[activeTab].render(t, dt);
    }
    requestAnimationFrame(loop);
  }

  document.addEventListener('DOMContentLoaded', () => {
    window.LabPredict.init();

    Object.values(LABS).forEach((lab) => {
      if (lab && typeof lab.init === 'function') lab.init();
    });

    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
      btn.addEventListener('keydown', (e) => {
        const idx = TAB_ORDER.indexOf(btn.dataset.tab);
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          switchTab(TAB_ORDER[(idx + 1) % TAB_ORDER.length], true);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          switchTab(TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length], true);
        }
      });
    });

    const soundBtn = document.getElementById('soundToggle');
    soundBtn.addEventListener('click', () => {
      const next = !window.LabSound.isEnabled();
      window.LabSound.setEnabled(next);
      soundBtn.textContent = next ? '🔊 효과음 켜짐' : '🔇 효과음 꺼짐';
      soundBtn.setAttribute('aria-pressed', String(next));
      if (next) window.LabSound.click();
    });

    requestAnimationFrame(loop);
  });
})();
