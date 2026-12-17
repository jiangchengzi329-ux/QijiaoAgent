/* ==========================================================================
   启教 Agent (QijiaoAgent) —— Web 端首页 AI 助教交互控制器
   ========================================================================== */
(function () {
  'use strict';

  function initWebHomeAssistant() {
    const promptsWrap = document.getElementById('whQuickPrompts');
    const refreshBtn = document.getElementById('whRefreshPromptsBtn');
    const chatLog = document.getElementById('whChatLog');
    const clearBtn = document.getElementById('whClearChatBtn');
    const inputEl = document.getElementById('whChatInput');
    const voiceSendBtn = document.getElementById('whVoiceOrSendBtn');
    const voiceIcon = document.getElementById('whVoiceIcon');
    const sendIcon = document.getElementById('whSendIcon');
    const imgInput = document.getElementById('whImageInput');
    const imgPreview = document.getElementById('whImagePreview');
    const imgPreviewImg = document.getElementById('whImagePreviewImg');
    const imgPreviewName = document.getElementById('whImagePreviewName');
    const removeImgBtn = document.getElementById('whRemoveImageBtn');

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
    let activeRecognition = null;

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
        return '📌 建议按「情境导入(3min) → 探究新知(15min) → 变式巩固(10min) → 总结拓展(5min)」四步设计：\n1. 用生活化问题激发认知冲突；\n2. 设计 2~3 个递进式追问引导学生自主归纳；\n3. 准备基础/提高两层当堂检测。\n\n👉 你可以点击顶部「智能备课」卡片，直接调用教材库生成完整详案。';
      }
      if (/反思|评语|试讲/.test(question)) {
        return '📌 试讲反思建议从「目标达成度、高阶提问占比、师生话语比、时间节奏控制、课堂生成应对」五个维度复盘，先列 2 条亮点，再给 2 条下节课可立即落地的改进动作。\n\n👉 点击顶部「教学反思」卡片即可一键生成五维量化诊断报告。';
      }
      if (/学情|错题|分层/.test(question)) {
        return '📌 班级学情分析可按「整体得分分布 → 高频错因归类（概念模糊/审题失误/计算粗心） → 分层讲评与补救练习」三步展开。\n\n👉 点击顶部「学情分析」卡片输入班级表现即可生成靶向讲评方案。';
      }
      if (/互动|控场|走神/.test(question)) {
        return '📌 课堂控场与互动可结合「眼神/走近提醒 + 趣味点名 + 小组限时抢答」三招，把注意力自然拉回任务本身。\n\n👉 点击下方「模拟试讲」或顶部「课堂互动」即可马上演练！';
      }
      return '✨ 收到你的教学问题！建议先明确本课核心素养目标，再拆解为「情境启发 → 合作探究 → 分层反馈」三个环节。\n\n💡 你可以直接点击上方 4 张功能卡片进入对应专业实训工作台，或在左侧「大模型API配置」接入云端大模型获得深度定制方案。';
    }

    function appendMessage(role, text, imgUrl) {
      if (!chatLog) return null;
      chatLog.hidden = false;
      if (clearBtn) clearBtn.hidden = false;
      const div = document.createElement('div');
      div.className = 'wh-msg ' + role;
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

      const activeCfg = (typeof getActiveProviderConfig === 'function') ? getActiveProviderConfig() : null;
      const baseUrl = (activeCfg && activeCfg.backendUrl) || (window.location.protocol.startsWith('http') ? window.location.origin : 'http://127.0.0.1:8000');
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 30000);
        const resp = await fetch(`${baseUrl}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({
            taskType: 'lesson',
            provider: activeCfg ? activeCfg.providerId : 'deepseek',
            baseUrl: activeCfg ? activeCfg.baseUrl : '',
            apiKey: activeCfg ? activeCfg.apiKey : '',
            model: activeCfg ? activeCfg.model : 'deepseek-flash',
            thinkingEffort: 'low',
            prompt: `作为K12教学实践助手「启教Agent」，请用简洁清晰的中文要点回答教师问题（220字以内）：${userText}`
          })
        });
        clearTimeout(timer);
        if (resp.ok) {
          const data = await resp.json();
          const rawReply = (data.text || data.markdown || data.content || '').trim();
          if (rawReply) {
            aiSpan.textContent = rawReply.slice(0, 600);
            chatLog.scrollTop = chatLog.scrollHeight;
            return;
          }
        }
      } catch (_) {}

      setTimeout(() => {
        aiSpan.textContent = buildOfflineTeacherReply(userText);
        if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;
      }, 260);
    }

    function renderPromptBubbles() {
      const list = PROMPT_GROUPS[groupIdx % PROMPT_GROUPS.length];
      promptsWrap.innerHTML = '';
      list.forEach(text => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'wh-prompt-bubble';
        b.textContent = text;
        b.addEventListener('click', () => sendHomeQuestion(text));
        promptsWrap.appendChild(b);
      });
    }

    promptsWrap.querySelectorAll('.wh-prompt-bubble').forEach(btn => {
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
          return;
        }
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) {
          inputEl.focus();
          if (window.showToast) window.showToast('🎙️ 当前浏览器不支持语音直录，请直接输入提问');
          return;
        }
        if (activeRecognition) {
          activeRecognition.stop();
          activeRecognition = null;
          voiceSendBtn.classList.remove('listening');
          return;
        }
        try {
          const rec = new SpeechRec();
          rec.lang = 'zh-CN';
          rec.interimResults = false;
          rec.onstart = () => {
            voiceSendBtn.classList.add('listening');
            if (window.showToast) window.showToast('🎙️ 正在聆听，请说出您的教学问题...');
          };
          rec.onresult = (ev) => {
            const transcript = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
            if (transcript) {
              inputEl.value = (inputEl.value ? inputEl.value + ' ' : '') + transcript;
              syncSendButtonState();
            }
          };
          rec.onend = () => {
            voiceSendBtn.classList.remove('listening');
            activeRecognition = null;
          };
          rec.onerror = () => {
            voiceSendBtn.classList.remove('listening');
            activeRecognition = null;
          };
          activeRecognition = rec;
          rec.start();
        } catch (_) {
          inputEl.focus();
        }
      });
    }

    syncSendButtonState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWebHomeAssistant);
  } else {
    initWebHomeAssistant();
  }
})();
