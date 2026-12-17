/* ============================================================================
 * js/k12_controller.js —— 启教 Agent v3.0 K12 全学段前端核心控制器
 * ----------------------------------------------------------------------------
 * 负责：
 * 1. 构建并管理 小学 / 初中 / 高中 三级全主流版本教材知识库（保留原 data.js 全部小学数据与封面）
 * 2. 驱动智能备课三级联动（学段 → 学科 → 年级 → 教材版本 → 册次 → 单元 → 课题）+ 倒排索引快搜
 * 3. 驱动小学 / 初中 / 高中三版本模拟课堂（专属 AI 学生阵容、实时认知状态条、活力指数、意图识别标签）
 * 4. 升级教材导入与在线知识库编辑器支持全学段全学科
 * ============================================================================ */

(function () {
  'use strict';

  function inferStage(grade) {
    const g = String(grade || '');
    if (/高一|高二|高三|高中|必修/.test(g)) return '高中';
    if (/七年级|八年级|九年级|初一|初二|初三|初中/.test(g)) return '初中';
    return '小学';
  }

  // 1. 初始化完整 K12 数据树与倒排索引
  const baseData = (typeof textbookData !== 'undefined') ? textbookData : {};
  const K12_DATA = window.buildK12TextbookData(baseData);
  window.K12_DATA = K12_DATA;

  function rebuildSearchIndex() {
    if (window.QijiaoSearchEngine) {
      window.QijiaoSearchEngine.buildIndex(K12_DATA);
    }
  }
  rebuildSearchIndex();

  // 当前智能备课学段 & 模拟课堂学段
  let currentLessonStage = '小学';
  let currentClassroomStage = '小学';
  let currentStudentCognitiveStates = {};
  let currentEngagementIndex = 78;

  // ============================================================================
  // A. 智能备课：小初高三级联动 + 全库倒排索引快搜
  // ============================================================================
  const subjectEl = document.getElementById('lessonSubject');
  const gradeEl = document.getElementById('lessonGrade');
  const versionEl = document.getElementById('textbookVersion');
  const volumeEl = document.getElementById('textbookVolume');
  const unitEl = document.getElementById('textbookUnit');
  const topicEl = document.getElementById('lessonTopic');
  const minutesEl = document.getElementById('lessonMinutes');

  function getK12Entries(stage, subject, grade) {
    const list = (K12_DATA[stage] && K12_DATA[stage][subject]) || [];
    return list.filter(e => e['适用年级'] === grade);
  }

  // 覆盖全局查询辅助函数，使 app.js 中原有的日常生成与 AI 生成自动接入 K12 数据树
  window.getCurrentLessonStage = () => currentLessonStage;
  window.entries = function () {
    return getK12Entries(currentLessonStage, subjectEl.value, gradeEl.value);
  };
  window.activeEntry = function () {
    return window.entries()[Number(versionEl.value)] || null;
  };
  window.activeVolume = function () {
    const e = window.activeEntry();
    return (e && e['册次数据']) ? (e['册次数据'][volumeEl.value] || null) : null;
  };
  window.activeUnit = function () {
    const v = window.activeVolume();
    return v ? ((v['单元目录'] || [])[Number(unitEl.value)] || null) : null;
  };
  window.activeTopic = function () {
    const u = window.activeUnit();
    const list = (u && u['课题'] || []).map(x => typeof x === 'string' ? { '名称': x, '页码': null } : x);
    return list[Number(topicEl.value)] || null;
  };

  function fillK12Subjects(preferredSubject) {
    const cfg = window.K12_STAGE_CONFIG[currentLessonStage];
    const subjects = (cfg && cfg.subjects) || ['语文', '数学', '英语'];
    const prev = preferredSubject || subjectEl.value;
    subjectEl.replaceChildren();
    subjects.forEach(s => subjectEl.add(new Option(s, s)));
    subjectEl.value = subjects.includes(prev) ? prev : (subjects.includes('数学') ? '数学' : subjects[0]);
    fillK12Grades();
  }

  function fillK12Grades(preferredGrade) {
    const stageGradesMap = window.K12_STAGE_SUBJECT_GRADES[currentLessonStage] || {};
    const list = stageGradesMap[subjectEl.value] || window.K12_STAGE_CONFIG[currentLessonStage].grades;
    const prev = preferredGrade || gradeEl.value;
    gradeEl.replaceChildren();
    list.forEach(g => gradeEl.add(new Option(g, g)));
    if (list.includes(prev)) {
      gradeEl.value = prev;
    } else if (currentLessonStage === '小学' && list.includes('五年级')) {
      gradeEl.value = '五年级';
    } else if (currentLessonStage === '初中' && list.includes('八年级')) {
      gradeEl.value = '八年级';
    } else {
      gradeEl.value = list[0];
    }
    refreshK12Versions();
  }

  function refreshK12Versions(preferredVersionName) {
    const list = window.entries();
    versionEl.replaceChildren();
    list.forEach((e, i) => versionEl.add(new Option(e['版本名称'], String(i))));
    versionEl.disabled = !list.length;
    if (preferredVersionName) {
      const idx = list.findIndex(e => e['版本名称'] === preferredVersionName);
      if (idx >= 0) versionEl.value = String(idx);
    }
    refreshK12Volumes();
  }

  function refreshK12Volumes(preferredVolume) {
    const e = window.activeEntry();
    volumeEl.replaceChildren();
    if (!e || !e['册次数据']) {
      volumeEl.disabled = true;
      refreshK12Units();
      return;
    }
    const volKeys = Object.keys(e['册次数据']);
    volKeys.forEach(v => volumeEl.add(new Option(v, v)));
    volumeEl.disabled = !volKeys.length;
    if (preferredVolume && volKeys.includes(preferredVolume)) {
      volumeEl.value = preferredVolume;
    }
    refreshK12Units();
  }

  function refreshK12Units(preferredUnitIdx, preferredTopicIdx) {
    const v = window.activeVolume();
    unitEl.replaceChildren();
    topicEl.replaceChildren();
    const units = (v && v['单元目录']) || [];
    units.forEach((u, i) => {
      const theme = u['单元主题'] || u['单元名称'] || '';
      unitEl.add(new Option((u['单元'] || '') + (theme ? ' · ' + theme : ''), String(i)));
    });
    unitEl.disabled = !units.length;
    if (preferredUnitIdx !== undefined && units[preferredUnitIdx]) {
      unitEl.value = String(preferredUnitIdx);
    }
    refreshK12Topics(preferredTopicIdx);
  }

  function refreshK12Topics(preferredTopicIdx) {
    const u = window.activeUnit();
    const list = (u && u['课题'] || []).map(x => typeof x === 'string' ? { '名称': x, '页码': null } : x);
    topicEl.replaceChildren();
    list.forEach((x, i) => {
      topicEl.add(new Option(x['名称'] + (Number.isInteger(x['页码']) ? '（第' + x['页码'] + '页）' : ''), String(i)));
    });
    topicEl.disabled = !list.length;
    if (preferredTopicIdx !== undefined && list[preferredTopicIdx]) {
      topicEl.value = String(preferredTopicIdx);
    }
    if (typeof updateCover === 'function') updateCover();
    if (typeof updateNote === 'function') updateNote();
  }

  // 切换智能备课学段（小学 / 初中 / 高中）
  window.switchLessonStage = function (stage, opts = {}) {
    if (!K12_DATA[stage]) return;
    currentLessonStage = stage;
    document.querySelectorAll('#lessonStagePills .stage-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.stage === stage);
    });
    const tagEl = document.getElementById('lessonStageBadge');
    const gradeLabel = document.getElementById('lessonGradeLabel');
    const stageCounts = Object.keys(K12_DATA[stage]).length;
    if (tagEl) tagEl.textContent = `2025—2026 ${stage}主流教材库（${stageCounts}大学科）`;
    if (gradeLabel) gradeLabel.textContent = `年级（${stage}）`;
    if (minutesEl) {
      const defMin = (window.K12_STAGE_CONFIG[stage] && window.K12_STAGE_CONFIG[stage].defaultMinutes) || 40;
      if (Array.from(minutesEl.options).some(o => Number(o.value) === defMin)) {
        minutesEl.value = String(defMin);
      }
    }
    fillK12Subjects(opts.subject);
    if (opts.grade) fillK12Grades(opts.grade);
    if (opts.version) refreshK12Versions(opts.version);
    if (opts.volume) refreshK12Volumes(opts.volume);
    if (opts.unitIndex !== undefined) refreshK12Units(opts.unitIndex, opts.topicIndex);

    // 同步全局事件总线
    if (window.QijiaoBus) window.QijiaoBus.emit('lessonStageChanged', { stage });
  };

  // 重新绑定级联事件（克隆节点清除 app.js 中旧的 Elementary-only 监听器）
  function rebindSelect(el, handler) {
    if (!el || !el.parentNode) return el;
    const cloned = el.cloneNode(true);
    el.parentNode.replaceChild(cloned, el);
    cloned.addEventListener('change', handler);
    return cloned;
  }

  // 直接在原生 select 上通过捕获阶段优先处理或替换监听：
  // 为保持 app.js 中闭包的引用（subjectSelect / gradeSelect 等），不替换 DOM 节点，直接覆盖函数并绑定辅助监听
  window.fillGrades = fillK12Grades;
  window.refreshVersions = refreshK12Versions;
  window.refreshVolumes = refreshK12Volumes;
  window.refreshUnits = refreshK12Units;
  window.refreshTopics = refreshK12Topics;

  if (subjectEl) subjectEl.addEventListener('change', () => fillK12Grades());
  if (gradeEl) gradeEl.addEventListener('change', () => refreshK12Versions());
  if (versionEl) versionEl.addEventListener('change', () => refreshK12Volumes());
  if (volumeEl) volumeEl.addEventListener('change', () => refreshK12Units());
  if (unitEl) unitEl.addEventListener('change', () => refreshK12Topics());

  // 倒排索引快搜交互
  window.onK12QuickSearch = function (val) {
    const drop = document.getElementById('k12SearchDropdown');
    if (!drop) return;
    const q = String(val || '').trim();
    if (!q) {
      drop.hidden = true;
      drop.innerHTML = '';
      return;
    }
    const hits = window.QijiaoSearchEngine.search(q, 'all', 10);
    if (!hits.length) {
      drop.innerHTML = '<div class="k12-search-empty">未找到匹配课题，可尝试输入版本或学科关键词（如：勾股定理、人教A版、外研）</div>';
      drop.hidden = false;
      return;
    }
    drop.innerHTML = hits.map((h, i) => `
      <button type="button" class="k12-search-item" data-hit-idx="${i}">
        <span class="k12-stage-chip stage-${h.stage === '小学' ? 'elem' : (h.stage === '初中' ? 'mid' : 'high')}">${h.stage}</span>
        <strong>${h.topicName}</strong>
        <small>${h.subject} · ${h.grade}${h.volume} · ${h.version}</small>
      </button>
    `).join('');
    drop.hidden = false;

    drop.querySelectorAll('.k12-search-item').forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        const hit = hits[idx];
        window.switchLessonStage(hit.stage, {
          subject: hit.subject,
          grade: hit.grade,
          version: hit.version,
          volume: hit.volume,
          unitIndex: hit.unitIndex,
          topicIndex: hit.topicIndex,
        });
        drop.hidden = true;
        const inp = document.getElementById('k12QuickSearchInput');
        if (inp) inp.value = '';
        if (typeof showToast === 'function') {
          showToast(`🎯 已定位至【${hit.stage}·${hit.subject}·${hit.version}】《${hit.topicName}》`);
        }
      });
    });
  };

  document.addEventListener('click', (e) => {
    const drop = document.getElementById('k12SearchDropdown');
    const wrap = document.getElementById('k12SearchWrap');
    if (drop && wrap && !wrap.contains(e.target)) {
      drop.hidden = true;
    }
  });

  // ============================================================================
  // B. 模拟课堂：小学 / 初中 / 高中三学段课堂引擎 + 认知状态实时可视化
  // ============================================================================
  function getStageStudentsStorageKey(stage) {
    return `qijiao_custom_students_v3_${stage}`;
  }

  function loadStudentsForStage(stage) {
    const preset = window.CLASSROOM_STAGE_PRESETS[stage] || window.CLASSROOM_STAGE_PRESETS['小学'];
    try {
      const raw = localStorage.getItem(getStageStudentsStorageKey(stage));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length >= 2) return parsed;
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(preset.students));
  }

  function saveStudentsForStage(stage, list) {
    try {
      localStorage.setItem(getStageStudentsStorageKey(stage), JSON.stringify(list));
    } catch (_) {}
  }

  // 渲染学段专属快捷试讲演练按钮
  function renderStageQuickSpeeches(stage) {
    const box = document.getElementById('classroomQuickChips');
    const preset = window.CLASSROOM_STAGE_PRESETS[stage] || window.CLASSROOM_STAGE_PRESETS['小学'];
    if (!box || !preset) return;
    box.innerHTML = `<span>快捷试讲演练（${stage}版）：</span>` + preset.quickSpeeches.map((sp, idx) => {
      if (sp.callStudent) {
        return `<button type="button" class="text-link-btn" onclick="callOnStudent('${sp.callStudent}')">${sp.label}</button>`;
      }
      return `<button type="button" class="text-link-btn" onclick="fillStageClassroomSpeech('${stage}', ${idx})">${sp.label}</button>`;
    }).join('');
  }

  window.fillStageClassroomSpeech = function (stage, idx) {
    const preset = window.CLASSROOM_STAGE_PRESETS[stage];
    const input = document.getElementById('classroomInput');
    if (!preset || !preset.quickSpeeches[idx] || !input) return;
    input.value = preset.quickSpeeches[idx].text;
    input.focus();
    if (typeof showToast === 'function') showToast(`已填入${stage}示范试讲话术，可自由修改后发送`);
  };

  // 更新顶部课堂活力指数与教学意图标签
  function updateClassroomMetricsHUD(engagementIdx, intentInfo) {
    const engEl = document.getElementById('classroomEngagementPill');
    const intentEl = document.getElementById('classroomIntentPill');
    if (engEl) {
      const color = engagementIdx >= 82 ? '#0f766e' : (engagementIdx >= 68 ? '#b45309' : '#be123c');
      engEl.innerHTML = `🔥 课堂活力指数：<b style="color:${color}">${engagementIdx}</b>/100`;
    }
    if (intentEl && intentInfo && intentInfo.primaryLabel) {
      const tags = (intentInfo.tags || [intentInfo.primaryLabel]).slice(0, 2).join(' · ');
      intentEl.textContent = `🎯 识别策略：${tags}`;
      intentEl.hidden = false;
    }
  }

  // 增强座位席渲染：展示每位学生实时的 注意力 & 理解度 状态条
  function renderEnhancedStudentAvatarsRow() {
    if (typeof window._origRenderStudentAvatarsRow === 'function') {
      window._origRenderStudentAvatarsRow();
    }
    const row = document.getElementById('studentAvatarsRow');
    if (!row || typeof CLASSROOM_STUDENTS === 'undefined') return;
    const activeList = CLASSROOM_STUDENTS.filter(s => s.active);
    const cards = row.querySelectorAll('.student-seat-card');
    cards.forEach((card, idx) => {
      const st = activeList[idx];
      if (!st) return;
      const cState = currentStudentCognitiveStates[st.id] || st.state || { attention: 78, comprehension: 74, engagement: 75 };
      let meter = card.querySelector('.student-cog-bars');
      if (!meter) {
        meter = document.createElement('div');
        meter.className = 'student-cog-bars';
        card.appendChild(meter);
      }
      const attColor = cState.attention >= 75 ? '#10b981' : (cState.attention >= 55 ? '#f59e0b' : '#ef4444');
      const compColor = cState.comprehension >= 75 ? '#3b82f6' : (cState.comprehension >= 55 ? '#8b5cf6' : '#f97316');
      meter.innerHTML = `
        <div class="cog-bar-row" title="实时注意力 ${cState.attention}%">
          <span>专注</span>
          <div class="cog-track"><i style="width:${cState.attention}%;background:${attColor}"></i></div>
          <b>${cState.attention}</b>
        </div>
        <div class="cog-bar-row" title="实时理解度 ${cState.comprehension}%">
          <span>理解</span>
          <div class="cog-track"><i style="width:${cState.comprehension}%;background:${compColor}"></i></div>
          <b>${cState.comprehension}</b>
        </div>
      `;
    });
  }

  if (typeof renderStudentAvatarsRow === 'function' && !window._origRenderStudentAvatarsRow) {
    window._origRenderStudentAvatarsRow = renderStudentAvatarsRow;
    window.renderStudentAvatarsRow = renderEnhancedStudentAvatarsRow;
  }

  // 切换模拟课堂学段（小学 / 初中 / 高中）
  window.switchClassroomStage = function (stage, skipDemoLoad = false) {
    const preset = window.CLASSROOM_STAGE_PRESETS[stage];
    if (!preset) return;
    currentClassroomStage = stage;

    // 更新学段切换按钮高亮
    document.querySelectorAll('#classroomStagePills .stage-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.stage === stage);
    });
    const subDesc = document.getElementById('classroomStageSubtitle');
    if (subDesc) subDesc.textContent = preset.subtitle;
    const demoBtn = document.getElementById('classroomStageDemoBtn');
    if (demoBtn) demoBtn.textContent = `📘 载入${stage}示范课：${preset.demoLesson.topic}`;

    // 切换该学段专属学生阵容
    const loadedStudents = loadStudentsForStage(stage);
    if (typeof CLASSROOM_STUDENTS !== 'undefined') {
      CLASSROOM_STUDENTS.splice(0, CLASSROOM_STUDENTS.length, ...loadedStudents);
    }
    currentStudentCognitiveStates = {};
    loadedStudents.forEach(s => {
      currentStudentCognitiveStates[s.id] = { ...(s.state || { attention: 78, comprehension: 72, engagement: 72 }) };
    });

    // 重算初始活力指数
    const activeSts = loadedStudents.filter(s => s.active);
    if (activeSts.length) {
      const avg = activeSts.reduce((acc, s) => {
        const st = currentStudentCognitiveStates[s.id];
        return acc + (st.attention * 0.35 + st.comprehension * 0.35 + st.engagement * 0.30);
      }, 0) / activeSts.length;
      currentEngagementIndex = Math.round(avg);
    }
    updateClassroomMetricsHUD(currentEngagementIndex, { primaryLabel: `${stage}课堂待命` });
    renderStageQuickSpeeches(stage);

    if (typeof renderPersonaToggles === 'function') renderPersonaToggles();
    renderEnhancedStudentAvatarsRow();

    if (!skipDemoLoad) {
      window.loadCurrentStageDemoClassroom();
    }
  };

  window.loadCurrentStageDemoClassroom = function () {
    const preset = window.CLASSROOM_STAGE_PRESETS[currentClassroomStage] || window.CLASSROOM_STAGE_PRESETS['小学'];
    const demo = preset.demoLesson;
    if (typeof classroomState !== 'undefined') {
      classroomState.activeLesson = {
        id: demo.id,
        stage: currentClassroomStage,
        title: demo.title,
        subject: demo.subject,
        grade: demo.grade,
        topic: demo.topic,
        summaryText: demo.summaryText,
      };
      const viewer = document.getElementById('classroomLessonViewer');
      if (viewer) {
        viewer.innerHTML = `
          <h4>📘 ${demo.title}</h4>
          <p><b>学段与学科：</b>${currentClassroomStage} · ${demo.grade}${demo.subject}</p>
          <div style="font-size:11.5px;color:#475956">${demo.html}</div>
        `;
      }
      const sA = CLASSROOM_STUDENTS.find(s => s.active) || CLASSROOM_STUDENTS[0];
      classroomState.turnCount = 0;
      classroomState.speakingStudentIds = [sA.id];
      const greetingMap = {
        '小学': `老师好！今天我们要学《${demo.topic}》啦，我已经翻开课本准备好举手发言了！`,
        '初中': `老师好！《${demo.topic}》我昨晚预习过了，不过里面有一步推导我还有点疑问，等下想听您细讲。`,
        '高中': `老师好，《${demo.topic}》这节的核心概念比较抽象，我们都准备好笔记本，随时可以开始探究。`,
      };
      classroomState.chatLog = [{
        role: 'student',
        studentId: sA.id,
        name: sA.name,
        tag: sA.tag,
        action: currentClassroomStage === '小学' ? '坐得笔直，眼睛亮晶晶地看着黑板' : '翻开课本与笔记本，注视讲台',
        text: greetingMap[currentClassroomStage] || greetingMap['小学'],
      }];
      if (typeof initLessonStages === 'function') initLessonStages(demo.html);
      const coachBar = document.getElementById('classroomCoachBar');
      if (coachBar) coachBar.innerHTML = `<b>${preset.initialCoachTip}</b>`;
      renderEnhancedStudentAvatarsRow();
      if (typeof renderClassroomChatStream === 'function') renderClassroomChatStream();
    }
  };

  // 覆盖保存/重置学生配置，使其按当前学段独立持久化
  window.saveCustomStudents = function () {
    saveStudentsForStage(currentClassroomStage, CLASSROOM_STUDENTS);
  };

  window.resetCustomStudentsToDefault = function () {
    const preset = window.CLASSROOM_STAGE_PRESETS[currentClassroomStage] || window.CLASSROOM_STAGE_PRESETS['小学'];
    const fresh = JSON.parse(JSON.stringify(preset.students));
    CLASSROOM_STUDENTS.splice(0, CLASSROOM_STUDENTS.length, ...fresh);
    saveStudentsForStage(currentClassroomStage, CLASSROOM_STUDENTS);
    if (typeof renderPersonaToggles === 'function') renderPersonaToggles();
    renderEnhancedStudentAvatarsRow();
    if (typeof showToast === 'function') showToast(`已恢复【${currentClassroomStage}课堂】默认 6 位 AI 学生阵容`);
  };

  // 覆盖发送授课话术：携带 stage + studentStates 调用升级后的后端认知状态机引擎
  window.sendClassroomTeacherTurn = async function (explicitCalledId = '') {
    const input = document.getElementById('classroomInput');
    const sendBtn = document.getElementById('classroomSendBtn');
    const text = (input.value || '').trim();
    if (!text) return (typeof showToast === 'function') && showToast('请先通过麦克风说话或键盘输入你的试讲台词');

    classroomState.chatLog.push({
      role: 'teacher',
      speaker: teacherProfile.name,
      text: text,
    });
    classroomState.turnCount += 1;
    input.value = '';
    if (typeof renderClassroomChatStream === 'function') renderClassroomChatStream();

    const orig = sendBtn.innerHTML;
    sendBtn.disabled = true;
    sendBtn.innerHTML = `<span class="loader"></span> AI ${currentClassroomStage}生思考反应中...`;

    const active = getActiveProviderConfig();
    const activeIds = CLASSROOM_STUDENTS.filter(s => s.active).map(s => s.id);
    const lessonCtx = { ...(classroomState.activeLesson || {}), stage: currentClassroomStage };

    try {
      const resp = await fetch(`${active.backendUrl}/api/classroom/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage: currentClassroomStage,
          provider: active.providerId,
          baseUrl: active.baseUrl,
          apiKey: active.apiKey,
          model: active.model,
          temperature: active.temperature,
          teacherInput: text,
          calledStudentId: explicitCalledId,
          activeStudentIds: activeIds,
          customStudents: CLASSROOM_STUDENTS,
          studentStates: currentStudentCognitiveStates,
          lessonContext: lessonCtx,
          chatHistory: classroomState.chatLog.slice(-8),
        }),
      });
      const data = await resp.json();
      if (data.ok && Array.isArray(data.replies)) {
        if (data.studentStates) {
          currentStudentCognitiveStates = { ...currentStudentCognitiveStates, ...data.studentStates };
        }
        if (typeof data.engagementIndex === 'number') {
          currentEngagementIndex = data.engagementIndex;
        }
        updateClassroomMetricsHUD(currentEngagementIndex, data.intent);

        classroomState.speakingStudentIds = data.replies.map(r => r.studentId);
        data.replies.forEach(r => {
          const stObj = CLASSROOM_STUDENTS.find(s => s.id === r.studentId) || CLASSROOM_STUDENTS[0];
          if (stObj && r.action) stObj.status = r.action;
          classroomState.chatLog.push({
            role: 'student',
            studentId: stObj.id,
            name: stObj.name,
            tag: stObj.tag,
            action: r.action || '',
            text: r.text || '',
          });
        });
        if (data.coachTip) {
          const bar = document.getElementById('classroomCoachBar');
          if (bar) bar.innerHTML = `<b>💡 ${currentClassroomStage}实训督导反馈：</b>${data.coachTip}`;
        }
      }
    } catch (_) {
      const sB = CLASSROOM_STUDENTS[1] || CLASSROOM_STUDENTS[0];
      classroomState.speakingStudentIds = [sB.id];
      classroomState.chatLog.push({
        role: 'student',
        studentId: sB.id,
        name: sB.name,
        tag: sB.tag,
        action: '思考片刻举手提问',
        text: `老师，关于《${lessonCtx.topic || '本课'}》您刚才讲的这一步，能再结合具体例子拆解一下吗？`,
      });
    } finally {
      sendBtn.disabled = false;
      sendBtn.innerHTML = orig;
      renderEnhancedStudentAvatarsRow();
      if (typeof renderClassroomChatStream === 'function') renderClassroomChatStream();
    }
  };

  // 升级「送入模拟课堂试讲」：自动切换到教案对应的学段（小学/初中/高中）！
  window.sendCurrentLessonToClassroom = async function () {
    const gen = document.getElementById('lessonGenerated');
    if (!gen || !gen.innerText.trim()) {
      return (typeof showToast === 'function') && showToast('请先在当前页生成一份教案，再送入模拟课堂试讲');
    }
    const recId = activeRecordByPage.lesson;
    let item = recId ? currentHistoryRecords.find(x => x.id === recId) : null;
    if (!item) {
      const t = window.activeTopic(), u = window.activeUnit();
      const tName = (t && t['名称']) || (u && u['单元']) || '当前备课课题';
      item = await saveOrUpdateHistoryRecord({
        title: `【${currentLessonStage}】${gradeEl.value}${subjectEl.value} · 《${tName}》备课详案`,
        kind: 'lesson_daily',
        stage: currentLessonStage,
        subject: subjectEl.value,
        grade: gradeEl.value,
        topic: tName,
        lessonType: lessonType.value,
        html: gen.innerHTML,
      });
    }
    const targetStage = item.stage || inferStage(item.grade) || currentLessonStage;
    goPage('classroom');
    window.switchClassroomStage(targetStage, true);
    if (typeof refreshClassroomLessonDropdown === 'function') refreshClassroomLessonDropdown();
    const sel = document.getElementById('classroomLessonSelect');
    if (sel) sel.value = item.id;
    if (typeof loadLessonIntoClassroom === 'function') {
      loadLessonIntoClassroom(item);
      classroomState.activeLesson.stage = targetStage;
    }
    renderEnhancedStudentAvatarsRow();
    if (typeof showToast === 'function') {
      showToast(`🎭 已自动切换至【${targetStage}模拟课堂】并载入您的教案！`);
    }
  };

  // 升级教材导入知识库合并函数，支持小学/初中/高中三学段合并与索引重建
  window.mergeEntryIntoTextbookData = function (entry) {
    if (!entry || !entry['学科'] || !entry['适用年级'] || !entry['版本名称']) return;
    const stage = entry['学段'] || inferStage(entry['适用年级']);
    entry['学段'] = stage;
    if (!K12_DATA[stage]) K12_DATA[stage] = {};
    if (!K12_DATA[stage][entry['学科']]) K12_DATA[stage][entry['学科']] = [];
    const arr = K12_DATA[stage][entry['学科']];
    const idx = arr.findIndex(x => x['适用年级'] === entry['适用年级'] && x['版本名称'] === entry['版本名称']);
    if (idx >= 0) {
      arr[idx] = entry;
    } else {
      arr.unshift(entry);
    }
    // 同步兼容旧小学 textbookData
    if (stage === '小学' && typeof textbookData !== 'undefined') {
      if (!textbookData[entry['学科']]) textbookData[entry['学科']] = [];
      const oIdx = textbookData[entry['学科']].findIndex(x => x['适用年级'] === entry['适用年级'] && x['版本名称'] === entry['版本名称']);
      if (oIdx >= 0) textbookData[entry['学科']][oIdx] = entry;
      else textbookData[entry['学科']].unshift(entry);
    }
    rebuildSearchIndex();
  };

  // ============================================================================
  // C. 页面初始化挂载
  // ============================================================================
  function initK12Platform() {
    window.switchLessonStage('小学');
    window.switchClassroomStage('小学');
    // 更新首页/教材统计数字
    const badge = document.getElementById('kbTotalStatsBadge');
    if (badge) {
      let totalBooks = 0, totalUnits = 0;
      ['小学', '初中', '高中'].forEach(st => {
        Object.values(K12_DATA[st] || {}).forEach(arr => {
          arr.forEach(e => {
            Object.values(e['册次数据'] || {}).forEach(v => {
              totalBooks += 1;
              totalUnits += (v['单元目录'] || []).length;
            });
          });
        });
      });
      badge.textContent = `K12 全库：${totalBooks} 册主流教材 · ${totalUnits} 个单元`;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initK12Platform);
  } else {
    setTimeout(initK12Platform, 60);
  }
})();
