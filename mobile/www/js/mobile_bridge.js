/* ==========================================================================
   启教 Agent (QijiaoAgent) —— 移动端堆叠重构、局域网连接管理与 Capacitor 原生桥接
   ========================================================================== */
(function () {
  'use strict';

  const LAN_HISTORY_KEY = 'qijiao_mobile_lan_history_v1';
  const MAIN_TABS = new Set(['home', 'lesson', 'classroom', 'reflect']);
  const MOBILE_BP = 768;

  // 各双栏页面的分段堆叠配置（默认切到最常用的面板，彻底消除超长纵向滚动）
  const STACK_CONFIGS = [
    { sectionId: 'lesson',      gridSel: '.work-grid',       leftLabel: '📝 备课配置', rightLabel: '📄 教案结果', defaultPane: 'left' },
    { sectionId: 'classroom',   gridSel: '.classroom-layout', leftLabel: '📋 教案与计时', rightLabel: '💬 课堂实战', defaultPane: 'right' },
    { sectionId: 'interaction', gridSel: '.work-grid',       leftLabel: '📝 互动配置', rightLabel: '✨ 互动方案', defaultPane: 'left' },
    { sectionId: 'reflect',     gridSel: '.work-grid',       leftLabel: '📝 反思输入', rightLabel: '📊 诊断报告', defaultPane: 'left' },
    { sectionId: 'analysis',    gridSel: '.work-grid',       leftLabel: '📝 学情输入', rightLabel: '📈 分析报告', defaultPane: 'left' },
    { sectionId: 'textbook',    gridSel: '.work-grid',       leftLabel: '📤 上传解析', rightLabel: '📚 知识库管理', defaultPane: 'left' },
    { sectionId: 'apiconfig',   gridSel: '.work-grid',       leftLabel: '🔑 模型与密钥', rightLabel: '⚙️ 分模块分配', defaultPane: 'left' }
  ];

  const stackControllers = {};

  function isMobileViewport() {
    return window.innerWidth <= MOBILE_BP;
  }

  function isCapacitorNative() {
    try {
      return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
    } catch (_) {
      return false;
    }
  }

  function normalizeBackendUrl(raw) {
    let v = String(raw || '').trim();
    if (!v) return '';
    if (!/^https?:\/\//i.test(v)) {
      v = 'http://' + v;
    }
    try {
      const u = new URL(v);
      if (!u.port && u.protocol === 'http:' && !raw.includes(':80')) {
        u.port = '8000';
      }
      return u.origin;
    } catch (_) {
      return v.replace(/\/+$/, '');
    }
  }

  function loadLanHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(LAN_HISTORY_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(Boolean) : [];
    } catch (_) {
      return [];
    }
  }

  function saveLanHistory(url) {
    if (!url) return;
    const list = loadLanHistory().filter(x => x !== url);
    list.unshift(url);
    try {
      localStorage.setItem(LAN_HISTORY_KEY, JSON.stringify(list.slice(0, 6)));
    } catch (_) {}
  }

  function getCurrentBackendUrl() {
    if (window.QijiaoAppBridge && typeof window.QijiaoAppBridge.getBackendUrl === 'function') {
      return window.QijiaoAppBridge.getBackendUrl();
    }
    const input = document.getElementById('cfgBackendUrl');
    return (input && input.value.trim()) || 'http://192.168.1.100:8000';
  }

  function applyBackendUrl(url) {
    const normalized = normalizeBackendUrl(url);
    if (!normalized) return '';
    if (window.QijiaoAppBridge && typeof window.QijiaoAppBridge.setBackendUrl === 'function') {
      window.QijiaoAppBridge.setBackendUrl(normalized);
    } else {
      const cfg = document.getElementById('cfgBackendUrl');
      if (cfg) cfg.value = normalized;
    }
    saveLanHistory(normalized);
    return normalized;
  }

  /* ---------------- 核心：移动端双栏分段堆叠引擎 ---------------- */
  function initMobileStackTabs() {
    STACK_CONFIGS.forEach(cfg => {
      const sec = document.getElementById(cfg.sectionId);
      if (!sec) return;
      const grid = sec.querySelector(cfg.gridSel);
      if (!grid || grid.children.length < 2) return;

      const leftPane = grid.children[0];
      const rightPane = grid.children[1];

      // 创建顶部 2 格分段切换器
      const seg = document.createElement('div');
      seg.className = 'mobile-seg-tabs';
      seg.setAttribute('data-seg-for', cfg.sectionId);

      // 模拟课堂把“课堂实战”放在第一个（左边）按钮更顺手
      const order = cfg.defaultPane === 'right'
        ? [{ key: 'right', label: cfg.rightLabel }, { key: 'left', label: cfg.leftLabel }]
        : [{ key: 'left', label: cfg.leftLabel }, { key: 'right', label: cfg.rightLabel }];

      const btns = {};
      order.forEach(item => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mobile-seg-btn';
        b.textContent = item.label;
        b.addEventListener('click', () => {
          setPane(item.key);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        seg.appendChild(b);
        btns[item.key] = b;
      });

      grid.parentNode.insertBefore(seg, grid);

      let currentPane = cfg.defaultPane;
      function setPane(paneKey) {
        currentPane = paneKey;
        btns.left.classList.toggle('active', paneKey === 'left');
        btns.right.classList.toggle('active', paneKey === 'right');
        if (isMobileViewport()) {
          leftPane.classList.toggle('mobile-pane-hidden', paneKey !== 'left');
          rightPane.classList.toggle('mobile-pane-hidden', paneKey !== 'right');
        } else {
          leftPane.classList.remove('mobile-pane-hidden');
          rightPane.classList.remove('mobile-pane-hidden');
        }
      }

      // 在备课/互动/反思/学情页点击“生成”类主按钮后，自动切到结果 Tab
      if (['lesson', 'interaction', 'reflect', 'analysis'].includes(cfg.sectionId)) {
        leftPane.addEventListener('click', (e) => {
          if (!isMobileViewport()) return;
          const btn = e.target.closest('button');
          if (!btn) return;
          const isSubmit = btn.type === 'submit' || btn.classList.contains('primary-btn') || /生成|开始分析|诊断|评估/.test(btn.textContent || '');
          if (isSubmit) {
            setTimeout(() => {
              setPane('right');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }, 180);
          }
        });
      }

      stackControllers[cfg.sectionId] = { setPane, refresh: () => setPane(currentPane) };
      setPane(cfg.defaultPane);
    });

    // 智能备课页内部二级堆叠：日常模板生成 vs AI 智能生成（避免 3 张大卡片同时摊开）
    initLessonModeStack();

    // 窗口缩放时自动同步桌面/移动端显示
    window.addEventListener('resize', () => {
      Object.values(stackControllers).forEach(ctrl => ctrl.refresh());
      syncLessonModeVisibility();
    });
  }

  let currentLessonMode = 'daily';
  function initLessonModeStack() {
    const dailyCard = document.getElementById('dailyModuleCard');
    const aiCard = document.getElementById('aiModuleCard');
    if (!dailyCard || !aiCard) return;

    const bar = document.createElement('div');
    bar.className = 'mobile-lesson-mode-tabs';
    bar.innerHTML = `
      <button type="button" class="mobile-lesson-mode-btn active" data-lmode="daily">📘 日常模板极速生成</button>
      <button type="button" class="mobile-lesson-mode-btn" data-lmode="ai">✨ AI 大模型定制生成</button>
    `;
    dailyCard.parentNode.insertBefore(bar, dailyCard);

    bar.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        currentLessonMode = btn.getAttribute('data-lmode') || 'daily';
        bar.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
        syncLessonModeVisibility();
      });
    });

    syncLessonModeVisibility();
  }

  function syncLessonModeVisibility() {
    const dailyCard = document.getElementById('dailyModuleCard');
    const aiCard = document.getElementById('aiModuleCard');
    if (!dailyCard || !aiCard) return;
    if (isMobileViewport()) {
      dailyCard.classList.toggle('mobile-pane-hidden', currentLessonMode !== 'daily');
      aiCard.classList.toggle('mobile-pane-hidden', currentLessonMode !== 'ai');
    } else {
      dailyCard.classList.remove('mobile-pane-hidden');
      aiCard.classList.remove('mobile-pane-hidden');
    }
  }

  // 移动端进入模拟课堂时，默认把 6 人大座位卡片收起为紧凑一行快捷点名条，释放对话空间
  let classroomSeatsAutoCollapsed = false;
  function autoCollapseClassroomSeatsOnMobile() {
    if (!isMobileViewport() || classroomSeatsAutoCollapsed) return;
    const row = document.getElementById('studentAvatarsRow');
    if (row && !row.classList.contains('collapsed') && typeof window.toggleStudentSeatRow === 'function') {
      window.toggleStudentSeatRow();
      classroomSeatsAutoCollapsed = true;
    }
  }

  // 移动端精简过长的学段按钮文案与顶部面包屑，彻底杜绝截断
  function applyMobileCompactLabels() {
    if (!isMobileViewport()) return;
    document.querySelectorAll('.stage-switcher-bar .stage-pill').forEach(btn => {
      const stage = btn.getAttribute('data-stage');
      if (!stage) return;
      if (!btn.dataset.desktopLabel) btn.dataset.desktopLabel = btn.textContent;
      const map = { '小学': '🎒 小学', '初中': '📘 初中', '高中': '🎓 高中' };
      if (map[stage]) btn.textContent = map[stage];
    });
    const pageNameEl = document.getElementById('pageName');
    if (pageNameEl) {
      const shortTitleMap = {
        home: '首页总览',
        lesson: '智能备课',
        classroom: '模拟课堂',
        interaction: '课堂互动',
        reflect: '教学反思',
        analysis: '学情分析',
        history: '历史记录',
        textbook: '教材导入',
        apiconfig: '大模型配置'
      };
      const pid = getActivePageId();
      if (shortTitleMap[pid]) pageNameEl.textContent = shortTitleMap[pid];
    }
  }

  /* ---------------- 底部 TabBar 与“更多”抽屉同步 ---------------- */
  function getActivePageId() {
    const activeNav = document.querySelector('.sidebar .nav-item.active');
    return activeNav ? activeNav.getAttribute('data-page') : 'home';
  }

  function syncMobileTabbar(pageId) {
    const page = pageId || getActivePageId();
    document.querySelectorAll('.mobile-tab-btn').forEach(btn => {
      const target = btn.getAttribute('data-mobile-tab');
      const isActive = target === page || (target === 'more' && !MAIN_TABS.has(page));
      btn.classList.toggle('active', isActive);
    });
    if (page === 'classroom') {
      setTimeout(autoCollapseClassroomSeatsOnMobile, 120);
    }
    setTimeout(applyMobileCompactLabels, 60);
  }

  function navigateToPage(pageId) {
    closeMobileMoreSheet();
    const targetNav = document.querySelector(`.sidebar .nav-item[data-page="${pageId}"]`);
    if (targetNav) {
      targetNav.click();
    }
    syncMobileTabbar(pageId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openMobileMoreSheet() {
    const sheet = document.getElementById('mobileMoreSheet');
    if (!sheet) return;
    const nameEl = document.getElementById('sidebarTeacherName');
    const roleEl = document.getElementById('sidebarTeacherRole');
    const avatarEl = document.getElementById('sidebarTeacherAvatar');
    const modelEl = document.getElementById('sidebarModelLabel');
    const themeSel = document.getElementById('uiThemeSelect');

    const mName = document.getElementById('mobileSheetTeacherName');
    const mRole = document.getElementById('mobileSheetTeacherRole');
    const mAvatar = document.getElementById('mobileSheetTeacherAvatar');
    const mModel = document.getElementById('mobileSheetModelLabel');
    const mTheme = document.getElementById('mobileSheetThemeSelect');

    if (nameEl && mName) mName.textContent = nameEl.textContent;
    if (roleEl && mRole) mRole.textContent = roleEl.textContent;
    if (avatarEl && mAvatar) mAvatar.innerHTML = avatarEl.innerHTML;
    if (modelEl && mModel) mModel.textContent = modelEl.textContent;
    if (themeSel && mTheme) mTheme.value = themeSel.value;

    sheet.hidden = false;
  }

  function closeMobileMoreSheet() {
    const sheet = document.getElementById('mobileMoreSheet');
    if (sheet) sheet.hidden = true;
  }

  /* ---------------- 局域网后端连接弹窗 ---------------- */
  function updateMobileLanBadge(online, url) {
    const chip = document.getElementById('mobileLanChip');
    const chipText = document.getElementById('mobileLanChipText');
    const banner = document.getElementById('lanModalStatusBanner');
    const bannerText = document.getElementById('lanModalStatusText');
    const currentUrl = url || getCurrentBackendUrl();

    if (chip && chipText) {
      chip.classList.toggle('offline', !online);
      chipText.textContent = online ? '后端已连接' : '连接电脑后端';
    }
    if (banner && bannerText) {
      banner.classList.toggle('offline', !online);
      bannerText.innerHTML = online
        ? `<strong>🟢 已连接电脑后端</strong><br><span style="opacity:.85">${currentUrl}</span>`
        : `<strong>🟡 未连接电脑后端</strong><br><span style="opacity:.85">当前地址：${currentUrl || '未设置'}（可离线浏览内置教材库）</span>`;
    }
  }

  function renderLanHistoryPills() {
    const wrap = document.getElementById('lanHistoryList');
    if (!wrap) return;
    const list = loadLanHistory();
    if (!list.length) {
      wrap.innerHTML = '<span style="font-size:12px;color:#64748b">暂无历史连接记录</span>';
      return;
    }
    wrap.innerHTML = '';
    list.forEach(u => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lan-history-pill';
      btn.textContent = u.replace(/^https?:\/\//, '');
      btn.addEventListener('click', () => {
        const input = document.getElementById('lanUrlInput');
        if (input) input.value = u;
        testAndSaveLanBackend(u);
      });
      wrap.appendChild(btn);
    });
  }

  function openLanModal() {
    closeMobileMoreSheet();
    const modal = document.getElementById('lanConfigModal');
    const input = document.getElementById('lanUrlInput');
    if (!modal) return;
    const cur = getCurrentBackendUrl();
    if (input) input.value = (cur && !cur.includes('127.0.0.1') && !cur.includes('localhost')) ? cur : (loadLanHistory()[0] || '');
    renderLanHistoryPills();
    updateMobileLanBadge(!!window.__qijiaoBackendOnline, cur);
    modal.hidden = false;
  }

  function closeLanModal() {
    const modal = document.getElementById('lanConfigModal');
    if (modal) modal.hidden = true;
  }

  async function testAndSaveLanBackend(customUrl) {
    const input = document.getElementById('lanUrlInput');
    const raw = customUrl || (input ? input.value : '');
    const url = normalizeBackendUrl(raw);
    if (!url) {
      if (window.showToast) window.showToast('请输入电脑端局域网 IP 或公网地址');
      return false;
    }
    if (input) input.value = url;

    const btn = document.getElementById('lanTestSaveBtn');
    const oldText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ 正在连接检测...';
    }

    const t0 = Date.now();
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const resp = await fetch(`${url}/api/health`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      const ms = Date.now() - t0;

      applyBackendUrl(url);
      window.__qijiaoBackendOnline = true;
      updateMobileLanBadge(true, url);
      renderLanHistoryPills();

      if (window.QijiaoAppBridge && typeof window.QijiaoAppBridge.refreshBackendState === 'function') {
        window.QijiaoAppBridge.refreshBackendState();
      }
      if (window.showToast) {
        window.showToast(`✅ 连接成功 (${ms}ms) · ${data.version || 'v3.0'}`);
      }
      setTimeout(closeLanModal, 500);
      return true;
    } catch (err) {
      applyBackendUrl(url);
      window.__qijiaoBackendOnline = false;
      updateMobileLanBadge(false, url);
      if (window.showToast) {
        window.showToast('⚠️ 连接失败：请确认后端已启动且网络互通');
      }
      return false;
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = oldText || '🔗 测试并保存连接';
      }
    }
  }

  /* ---------------- 安卓原生文件导出与系统分享 ---------------- */
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  async function nativeExportAndShare(filename, content, mimeType, title) {
    if (!isCapacitorNative()) return false;
    const plugins = window.Capacitor && window.Capacitor.Plugins;
    if (!plugins || !plugins.Filesystem) return false;

    try {
      const safeName = String(filename || 'qijiao_export.doc').replace(/[\\/:*?"<>|]/g, '_');
      const writeRes = await plugins.Filesystem.writeFile({
        path: safeName,
        data: utf8ToBase64(content),
        directory: 'CACHE',
      });

      if (plugins.Share && writeRes && writeRes.uri) {
        await plugins.Share.share({
          title: title || safeName,
          text: `启教 Agent 导出文件：${safeName}`,
          url: writeRes.uri,
          dialogTitle: '保存或分享到微信 / WPS / 本地文件',
        });
        if (window.showToast) window.showToast(`📤 已调起系统分享：${safeName}`);
        return true;
      }

      if (window.showToast) window.showToast(`💾 文件已保存到应用缓存：${safeName}`);
      return true;
    } catch (err) {
      console.warn('[QijiaoMobile] nativeExportAndShare failed:', err);
      if (window.showToast) window.showToast('导出分享取消或失败，请重试');
      return true;
    }
  }

  /* ---------------- 安卓硬件返回键处理 ---------------- */
  let lastBackPressTs = 0;
  function setupAndroidBackButton() {
    if (!isCapacitorNative()) return;
    const AppPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (!AppPlugin || typeof AppPlugin.addListener !== 'function') return;

    AppPlugin.addListener('backButton', () => {
      const lanModal = document.getElementById('lanConfigModal');
      if (lanModal && !lanModal.hidden) {
        closeLanModal();
        return;
      }
      const moreSheet = document.getElementById('mobileMoreSheet');
      if (moreSheet && !moreSheet.hidden) {
        closeMobileMoreSheet();
        return;
      }
      const openBackdrop = document.querySelector('.modal-backdrop:not([hidden])');
      if (openBackdrop) {
        openBackdrop.hidden = true;
        return;
      }
      if (getActivePageId() !== 'home') {
        navigateToPage('home');
        return;
      }
      const now = Date.now();
      if (now - lastBackPressTs < 2000) {
        AppPlugin.exitApp();
      } else {
        lastBackPressTs = now;
        if (window.showToast) window.showToast('再按一次返回键退出启教 Agent');
      }
    });
  }

  /* ---------------- 初始化入口 ---------------- */
  function initMobileBridge() {
    if (isCapacitorNative()) {
      document.body.classList.add('is-mobile-app');
    }

    initMobileStackTabs();

    document.querySelectorAll('.sidebar .nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const page = item.getAttribute('data-page');
        if (page) syncMobileTabbar(page);
      });
    });

    document.querySelectorAll('.mobile-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-mobile-tab');
        if (tab === 'more') {
          openMobileMoreSheet();
        } else if (tab) {
          navigateToPage(tab);
        }
      });
    });

    // 绑定左上角 ☰ 按钮打开左侧抽屉
    const drawerTrigger = document.getElementById('mobileDrawerTrigger');
    if (drawerTrigger) {
      drawerTrigger.addEventListener('click', openMobileMoreSheet);
    }

    // 绑定屏幕左边缘向右滑动拉出抽屉 & 抽屉内向左滑关闭抽屉
    let touchStartX = 0;
    let touchStartY = 0;
    let trackingOpen = false;
    let trackingClose = false;
    document.addEventListener('touchstart', (e) => {
      if (!isMobileViewport() || !e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      const sheet = document.getElementById('mobileMoreSheet');
      const isOpen = sheet && !sheet.hidden;
      trackingOpen = !isOpen && touchStartX <= 36;
      trackingClose = !!isOpen;
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
      if (!trackingOpen && !trackingClose) return;
      if (!e.changedTouches || !e.changedTouches.length) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStartX;
      const dy = Math.abs(t.clientY - touchStartY);
      if (trackingOpen && dx > 48 && dy < 70) {
        openMobileMoreSheet();
      } else if (trackingClose && dx < -48 && dy < 70) {
        closeMobileMoreSheet();
      }
      trackingOpen = false;
      trackingClose = false;
    }, { passive: true });

    const moreSheet = document.getElementById('mobileMoreSheet');
    if (moreSheet) {
      moreSheet.addEventListener('click', (e) => {
        if (e.target === moreSheet) closeMobileMoreSheet();
      });
    }

    const lanChip = document.getElementById('mobileLanChip');
    if (lanChip) {
      lanChip.addEventListener('click', openLanModal);
    }

    const lanModal = document.getElementById('lanConfigModal');
    if (lanModal) {
      lanModal.addEventListener('click', (e) => {
        if (e.target === lanModal) closeLanModal();
      });
    }
    const lanSaveBtn = document.getElementById('lanTestSaveBtn');
    if (lanSaveBtn) {
      lanSaveBtn.addEventListener('click', () => testAndSaveLanBackend());
    }

    syncMobileTabbar();
    setupAndroidBackButton();

    initMobileHomeAssistant();

    if (isCapacitorNative()) {
      setTimeout(() => {
        const cur = getCurrentBackendUrl();
        const isLocalOnly = !cur || cur.includes('127.0.0.1') || cur.includes('localhost');
        if (isLocalOnly) {
          const hist = loadLanHistory();
          if (hist.length) {
            testAndSaveLanBackend(hist[0]);
          } else {
            openLanModal();
          }
        }
      }, 900);
    }
  }

  /* ---------------- 首页 AI 助教交互（快捷提问 / 换一换 / 图片 / 语音 / 对话） ---------------- */
  function initMobileHomeAssistant() {
    const promptsWrap = document.getElementById('mhQuickPrompts');
    const refreshBtn = document.getElementById('mhRefreshPromptsBtn');
    const chatLog = document.getElementById('mhChatLog');
    const clearBtn = document.getElementById('mhClearChatBtn');
    const inputEl = document.getElementById('mhChatInput');
    const voiceSendBtn = document.getElementById('mhVoiceOrSendBtn');
    const voiceIcon = document.getElementById('mhVoiceIcon');
    const sendIcon = document.getElementById('mhSendIcon');
    const imgInput = document.getElementById('mhImageInput');
    const imgPreview = document.getElementById('mhImagePreview');
    const imgPreviewImg = document.getElementById('mhImagePreviewImg');
    const imgPreviewName = document.getElementById('mhImagePreviewName');
    const removeImgBtn = document.getElementById('mhRemoveImageBtn');

    if (!promptsWrap || !inputEl) return;

    const PROMPT_GROUPS = [
      [
        '怎么设计一堂小学数学新授课？',
        '试讲结束后怎么写教学反思？',
        '如何做班级学情分析？'
      ],
      [
        '小学语文精读课怎么设计课堂互动？',
        '模拟试讲时学生走神怎么控场？',
        '如何针对作业错题设计分层练习？'
      ],
      [
        '初中数学探究课怎么设计导入情境？',
        '如何写一份高质量的微格教学评语？',
        '高中概念课怎样突破抽象重难点？'
      ]
    ];
    let groupIdx = 0;
    let pendingImageDataUrl = '';
    let pendingImageName = '';

    function syncSendButtonState() {
      const hasContent = !!(inputEl.value.trim() || pendingImageDataUrl);
      if (voiceSendBtn) voiceSendBtn.classList.toggle('is-send', hasContent);
      if (voiceIcon) voiceIcon.style.display = hasContent ? 'none' : '';
      if (sendIcon) sendIcon.style.display = hasContent ? '' : 'none';
    }

    function clearPendingImage() {
      pendingImageDataUrl = '';
      pendingImageName = '';
      if (imgInput) imgInput.value = '';
      if (imgPreview) imgPreview.hidden = true;
      syncSendButtonState();
    }

    function buildOfflineTeacherReply(question) {
      if (/备课|新授课|导入|重难点|教案/.test(question)) {
        return '📌 建议按「情境导入(3min) → 探究新知(15min) → 变式巩固(10min) → 总结拓展(5min)」四步设计：\n1. 用生活化问题激发认知冲突；\n2. 设计 2~3 个递进式追问引导学生自主归纳；\n3. 准备基础/提高两层当堂检测。\n\n👉 你可以点击顶部「智能备课」直接套用教材库生成完整详案。';
      }
      if (/反思|评语|试讲/.test(question)) {
        return '📌 试讲反思建议从「目标达成度、高阶提问占比、师生话语比、时间节奏控制、课堂生成应对」五个维度复盘，先列 2 条亮点，再给 2 条下节课可立即落地的改进动作。\n\n👉 点击顶部「教学反思」或底部「反思」可自动生成五维量化诊断报告。';
      }
      if (/学情|错题|分层/.test(question)) {
        return '📌 班级学情分析可按「整体得分分布 → 高频错因归类（概念模糊/审题失误/计算粗心） → 分层讲评与补救练习」三步展开。\n\n👉 点击顶部「学情分析」输入测试表现即可一键生成靶向讲评方案。';
      }
      if (/互动|控场|走神/.test(question)) {
        return '📌 课堂控场与互动可结合「眼神/走近提醒 + 趣味点名 + 小组限时抢答」三招，把注意力自然拉回任务本身。\n\n👉 点击顶部「课堂互动」或底部「模拟课堂」可以马上实战演练！';
      }
      return '✨ 收到你的教学问题！我已为你整理好备课与教研思路：建议先明确本课核心素养目标，再拆解为「情境启发 → 合作探究 → 分层反馈」三个环节。\n\n💡 连接电脑后端后，我可以调用云端大模型为你提供更深入的逐字稿与定制方案；你也可以直接点击上方 4 个功能卡片进入对应实训模块。';
    }

    function appendMessage(role, text, imgUrl) {
      if (!chatLog) return null;
      chatLog.hidden = false;
      if (clearBtn) clearBtn.hidden = false;
      const div = document.createElement('div');
      div.className = 'mh-msg ' + role;
      if (imgUrl) {
        const im = document.createElement('img');
        im.src = imgUrl;
        im.alt = '附件图片';
        div.appendChild(im);
      }
      const span = document.createElement('div');
      span.style.whiteSpace = 'pre-wrap';
      span.textContent = text;
      div.appendChild(span);
      chatLog.appendChild(div);
      chatLog.scrollTop = chatLog.scrollHeight;
      return span;
    }

    async function sendHomeQuestion(rawText) {
      const q = String(rawText || inputEl.value || '').trim();
      const imgData = pendingImageDataUrl;
      if (!q && !imgData) return;

      const userText = q || `请帮我分析这张教学图片（${pendingImageName || '教案/板书'}）`;
      inputEl.value = '';
      clearPendingImage();
      appendMessage('user', userText, imgData);
      const aiSpan = appendMessage('ai', '⏳ 启教Agent 正在思考...');

      const baseUrl = getCurrentBackendUrl();
      const canCallBackend = window.__qijiaoBackendOnline && baseUrl && !baseUrl.includes('127.0.0.1');
      if (canCallBackend) {
        try {
          const resp = await fetch(`${baseUrl}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              taskType: 'lesson',
              prompt: `作为K12教学实践助手「启教Agent」，请用简洁清晰的中文要点回答教师问题（200字以内）：${userText}`
            })
          });
          if (resp.ok) {
            const data = await resp.json();
            const rawReply = (data.text || data.content || data.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            if (rawReply) {
              aiSpan.textContent = rawReply.slice(0, 420);
              chatLog.scrollTop = chatLog.scrollHeight;
              return;
            }
          }
        } catch (_) {}
      }

      setTimeout(() => {
        aiSpan.textContent = buildOfflineTeacherReply(userText);
        if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;
      }, 320);
    }

    function renderPromptBubbles() {
      const list = PROMPT_GROUPS[groupIdx % PROMPT_GROUPS.length];
      promptsWrap.innerHTML = '';
      list.forEach(text => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mh-prompt-bubble';
        b.textContent = text;
        b.addEventListener('click', () => sendHomeQuestion(text));
        promptsWrap.appendChild(b);
      });
    }

    // 绑定初始快捷提问气泡点击
    promptsWrap.querySelectorAll('.mh-prompt-bubble').forEach(btn => {
      btn.addEventListener('click', () => sendHomeQuestion(btn.getAttribute('data-prompt') || btn.textContent));
    });

    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        groupIdx = (groupIdx + 1) % PROMPT_GROUPS.length;
        renderPromptBubbles();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (chatLog) {
          chatLog.innerHTML = '';
          chatLog.hidden = true;
        }
        clearBtn.hidden = true;
      });
    }

    inputEl.addEventListener('input', syncSendButtonState);
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendHomeQuestion();
      }
    });

    if (imgInput) {
      imgInput.addEventListener('change', () => {
        const file = imgInput.files && imgInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          pendingImageDataUrl = String(reader.result || '');
          pendingImageName = file.name || '已选图片';
          if (imgPreviewImg) imgPreviewImg.src = pendingImageDataUrl;
          if (imgPreviewName) imgPreviewName.textContent = pendingImageName;
          if (imgPreview) imgPreview.hidden = false;
          syncSendButtonState();
        };
        reader.readAsDataURL(file);
      });
    }

    if (removeImgBtn) {
      removeImgBtn.addEventListener('click', clearPendingImage);
    }

    if (voiceSendBtn) {
      voiceSendBtn.addEventListener('click', () => {
        if (inputEl.value.trim() || pendingImageDataUrl) {
          sendHomeQuestion();
        } else {
          inputEl.focus();
          if (window.showToast) {
            window.showToast('🎙️ 已聚焦输入框，请使用手机键盘语音听写或直接输入提问');
          }
        }
      });
    }

    syncSendButtonState();
  }

  window.QijiaoMobile = {
    isNative: isCapacitorNative,
    openLanModal,
    closeLanModal,
    openMoreSheet: openMobileMoreSheet,
    closeMoreSheet: closeMobileMoreSheet,
    navigateToPage,
    updateLanBadge: updateMobileLanBadge,
    exportFile: nativeExportAndShare,
    switchStackPane: function (sectionId, paneKey) {
      if (stackControllers[sectionId]) stackControllers[sectionId].setPane(paneKey);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileBridge);
  } else {
    initMobileBridge();
  }
})();
