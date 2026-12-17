/* ==========================================================================
   启教 Agent (QijiaoAgent v4.0) —— 安全流式 Markdown 教案美化渲染器
   功能：
   1. 将大模型流式输出的结构化 Markdown 实时无闪烁地渲染为启教专属教案卡片 HTML。
   2. 100% 免疫未闭合标签、半截表格、未闭合代码块，彻底根治“生成一半渲染失败”。
   3. 自动兼容旧版 HTML 输出与本地离线教研引擎 HTML。
   4. 内置可折叠「🧠 AI 思考过程」面板（导出 Word 时自动剔除）与透明错误/重试卡片。
   ========================================================================== */
(function () {
  'use strict';

  const EFFORT_LABELS = {
    none: '关闭思考',
    low: '轻度思考 (Low)',
    high: '深度思考 (High)',
    max: '极限思考 (Max)',
  };

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatInline(text) {
    let s = escHtml(text);
    // 行内代码
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    // 粗斜体 / 粗体 / 斜体
    s = s.replace(/\*\*\*([^*\n]+?)\*\*\*/g, '<b><i>$1</i></b>');
    s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>');
    s = s.replace(/__([^_\n]+?)__/g, '<b>$1</b>');
    s = s.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, '<i>$1</i>');
    // 链接
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return s;
  }

  function looksLikePlatformHtml(text) {
    const t = (text || '').trim();
    if (!t) return false;
    return /<div\s+class="(?:lp-head|lp-scope|generated-title|lp-step|editable|reflect-radar-wrap)/i.test(t);
  }

  function stripOuterCodeFence(raw) {
    let text = String(raw || '');
    // 流式过程中可能开头带 ```markdown 或 ```html
    text = text.replace(/^\s*```(?:markdown|md|html|xml)?\s*\r?\n/i, '');
    text = text.replace(/\r?\n```\s*$/i, '');
    return text;
  }

  function parseTableLines(lines) {
    const rows = lines
      .map(l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim()))
      .filter(r => r.length > 0);
    if (rows.length < 2) return '';
    // 检测第二行是否为分隔行 ---
    const isSep = rows[1].every(c => /^:?-{2,}:?$/.test(c.replace(/\s+/g, '')));
    const headerRow = rows[0];
    const bodyRows = isSep ? rows.slice(2) : rows.slice(1);
    let html = '<div class="md-table-wrap"><table><thead><tr>';
    headerRow.forEach(cell => { html += `<th>${formatInline(cell)}</th>`; });
    html += '</tr></thead><tbody>';
    bodyRows.forEach(row => {
      html += '<tr>';
      headerRow.forEach((_, idx) => {
        html += `<td>${formatInline(row[idx] || '')}</td>`;
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    return html;
  }

  /**
   * 将结构化 Markdown 安全转换为启教专属高颜值 HTML（支持流式半截输入）
   */
  function renderMarkdownToLessonHtml(rawText, options) {
    const opts = options || {};
    const editableAttr = opts.isStreaming ? '' : ' contenteditable="true"';
    const cleaned = stripOuterCodeFence(rawText);
    if (!cleaned.trim()) return '';

    // 兼容本地教研引擎或旧历史记录中的原生平台 HTML
    if (looksLikePlatformHtml(cleaned)) {
      return cleaned;
    }

    const lines = cleaned.replace(/\r\n/g, '\n').split('\n');
    const out = [];

    let inEditable = false;
    let inStep = false;
    let inBoardSection = false;
    let inReflectAction = false;
    let inCodeBlock = false;
    let codeBuf = [];
    let listType = null; // 'ul' | 'ol'
    let tableBuf = [];
    let stepAutoIndex = 0;
    let sawMainTitle = false;

    function closeList() {
      if (listType) {
        out.push(`</${listType}>`);
        listType = null;
      }
    }

    function flushTable() {
      if (tableBuf.length) {
        if (tableBuf.length >= 2) {
          out.push(parseTableLines(tableBuf));
        } else {
          out.push(`<p>${formatInline(tableBuf[0])}</p>`);
        }
        tableBuf = [];
      }
    }

    function closeStep() {
      closeList();
      flushTable();
      if (inStep) {
        out.push('</div></div>'); // close .lp-step-body and .lp-step
        inStep = false;
      }
    }

    function closeEditable() {
      closeStep();
      if (inReflectAction) {
        out.push('</div>');
        inReflectAction = false;
      }
      if (inEditable) {
        out.push('</div>');
        inEditable = false;
      }
    }

    function ensureEditable() {
      if (!inEditable) {
        out.push(`<div class="editable"${editableAttr}>`);
        inEditable = true;
      }
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // 1. 代码块处理（如板书设计 ```text）
      if (trimmed.startsWith('```')) {
        if (!inCodeBlock) {
          closeList();
          flushTable();
          ensureEditable();
          inCodeBlock = true;
          codeBuf = [];
        } else {
          const codeText = escHtml(codeBuf.join('\n'));
          if (inBoardSection) {
            out.push(`<div class="board-box"><pre class="board-pre">${codeText}</pre></div>`);
          } else {
            out.push(`<pre class="md-code-block"><code>${codeText}</code></pre>`);
          }
          inCodeBlock = false;
          codeBuf = [];
        }
        continue;
      }
      if (inCodeBlock) {
        codeBuf.push(line);
        continue;
      }

      // 2. 表格行收集
      if (/^\|.+\|$/.test(trimmed) || (trimmed.includes('|') && /^\s*\|?[^|]+\|[^|]+/.test(trimmed) && (tableBuf.length > 0 || (i + 1 < lines.length && /^[\s|:-]+$/.test(lines[i + 1].trim()))))) {
        closeList();
        ensureEditable();
        tableBuf.push(trimmed);
        continue;
      } else if (tableBuf.length) {
        flushTable();
      }

      // 空行
      if (!trimmed) {
        closeList();
        continue;
      }

      // 3. 一级标题 # 主标题 -> .lp-head
      const h1 = trimmed.match(/^#\s+(.+)$/);
      if (h1 && !sawMainTitle) {
        closeEditable();
        sawMainTitle = true;
        let subText = '';
        // 向前偷看下一条非空引用行作为副标题
        let nextIdx = i + 1;
        while (nextIdx < lines.length && !lines[nextIdx].trim()) nextIdx++;
        if (nextIdx < lines.length && /^>\s+(.+)$/.test(lines[nextIdx].trim())) {
          subText = lines[nextIdx].trim().replace(/^>\s+/, '');
          i = nextIdx;
        }
        out.push(
          `<div class="lp-head">` +
            `<div class="lp-title">${formatInline(h1[1])}</div>` +
            (subText ? `<div class="lp-sub">${formatInline(subText)}</div>` : '') +
          `</div>`
        );
        continue;
      }

      // 4. 二级标题 ## 章节名称 -> .generated-title
      const h2 = trimmed.match(/^##\s+(.+)$/);
      if (h2) {
        closeEditable();
        const titleTxt = h2[1].trim();
        inBoardSection = /板书/.test(titleTxt);
        const isActionSec = /改进建议|修改方案|落地改进/.test(titleTxt);
        out.push(`<div class="generated-title">${formatInline(titleTxt)}</div>`);
        ensureEditable();
        if (isActionSec) {
          out.push('<div class="reflect-action-summary">');
          inReflectAction = true;
        }
        continue;
      }

      // 5. 三级标题 ### 环节/步骤 -> .lp-step 卡片
      const h3 = trimmed.match(/^###\s+(.+)$/);
      if (h3) {
        closeStep();
        ensureEditable();
        if (inReflectAction) {
          out.push('</div>');
          inReflectAction = false;
        }
        const rawStep = h3[1].trim();
        const isStepHeading = /(?:环节|步骤|阶段|活动|任务|Part|Step)\s*[0-9一二三四五六七八九十]+|^[0-9]+[.、）)]/i.test(rawStep) || /[（(]\s*\d+\s*(?:分钟|min)\s*[）)]/i.test(rawStep);
        if (isStepHeading) {
          stepAutoIndex += 1;
          const numMatch = rawStep.match(/(?:环节|步骤|阶段|活动|任务|Step)\s*([0-9一二三四五六七八九十]+)/i) || rawStep.match(/^([0-9]+)[.、）)]/);
          const stepNo = numMatch ? numMatch[1] : String(stepAutoIndex);
          const timeMatch = rawStep.match(/[（(]([^）()]*?(?:分钟|min|课时)[^）()]*)[）)]/i);
          const timeLabel = timeMatch ? timeMatch[1].trim() : '';
          let stepName = rawStep
            .replace(/^(?:环节|步骤|阶段|活动|任务|Step)\s*[0-9一二三四五六七八九十]+\s*[:：.、\-\s]*/i, '')
            .replace(/^[0-9]+[.、）)]\s*/, '');
          if (timeMatch) {
            stepName = stepName.replace(timeMatch[0], '').trim();
          }
          out.push(
            `<div class="lp-step">` +
              `<div class="lp-step-head">` +
                `<span class="lp-step-no">${escHtml(stepNo)}</span>` +
                `<b>${formatInline(stepName || rawStep)}</b>` +
                (timeLabel ? `<span class="lp-time">${escHtml(timeLabel)}</span>` : '') +
              `</div>` +
              `<div class="lp-step-body">`
          );
          inStep = true;
        } else {
          out.push(`<h4 class="md-h3">${formatInline(rawStep)}</h4>`);
        }
        continue;
      }

      // 6. 四级标题 ####
      const h4 = trimmed.match(/^####\s+(.+)$/);
      if (h4) {
        closeList();
        ensureEditable();
        out.push(`<h5 class="md-h4">${formatInline(h4[1])}</h5>`);
        continue;
      }

      // 7. 分割线
      if (/^(?:---|\*\*\*|___)\s*$/.test(trimmed)) {
        closeList();
        out.push('<hr class="md-hr" />');
        continue;
      }

      // 8. 引用块 > ...
      if (/^>\s?/.test(trimmed)) {
        closeList();
        ensureEditable();
        const quoteLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        i--;
        if (inBoardSection) {
          out.push(`<div class="board-box"><pre class="board-pre">${escHtml(quoteLines.join('\n'))}</pre></div>`);
        } else {
          out.push(`<blockquote class="md-quote">${quoteLines.map(formatInline).join('<br>')}</blockquote>`);
        }
        continue;
      }

      // 9. 无序列表
      const ulm = trimmed.match(/^[-*•]\s+(.+)$/);
      if (ulm) {
        ensureEditable();
        if (listType !== 'ul') {
          closeList();
          out.push('<ul>');
          listType = 'ul';
        }
        out.push(`<li>${formatInline(ulm[1])}</li>`);
        continue;
      }

      // 10. 有序列表
      const olm = trimmed.match(/^\d+[.)、]\s+(.+)$/);
      if (olm) {
        ensureEditable();
        if (listType !== 'ol') {
          closeList();
          out.push('<ol>');
          listType = 'ol';
        }
        out.push(`<li>${formatInline(olm[1])}</li>`);
        continue;
      }

      // 11. 环节内的「师生互动与评价点」高亮块
      closeList();
      ensureEditable();
      if (inStep && /^\*{0,2}(?:师生互动|互动与评价|评价点|设计意图|当堂二次过关)/.test(trimmed)) {
        out.push(`<div class="lp-interact">${formatInline(trimmed)}</div>`);
        continue;
      }

      // 普通段落
      out.push(`<p>${formatInline(trimmed)}</p>`);
    }

    // 流式尚未闭合的代码块也要安全渲染，绝不丢失内容
    if (inCodeBlock && codeBuf.length) {
      const codeText = escHtml(codeBuf.join('\n'));
      if (inBoardSection) {
        out.push(`<div class="board-box"><pre class="board-pre">${codeText}</pre></div>`);
      } else {
        out.push(`<pre class="md-code-block"><code>${codeText}</code></pre>`);
      }
    }

    closeEditable();
    return out.join('\n');
  }

  /**
   * 构建顶部可折叠「🧠 AI 思考过程」面板（导出 Word 时自动剔除）
   */
  function buildThinkingPanelHtml(reasoningText, opts) {
    const o = opts || {};
    const text = String(reasoningText || '').trim();
    if (!text && !o.isThinkingNow) return '';
    const effortLabel = EFFORT_LABELS[o.thinkingEffort] || o.thinkingEffort || '深度思考';
    const charCount = text.length;
    const openAttr = o.isOpen ? ' open' : '';
    const statusBadge = o.isThinkingNow
      ? '<span class="thinking-pulse-dot"></span>正在深度思考中...'
      : `已完成思考（约 ${charCount} 字）`;

    return (
      `<details class="llm-thinking-box" data-export-exclude="true"${openAttr}>` +
        `<summary class="llm-thinking-summary">` +
          `<span>🧠 <b>AI 思考过程</b> · <code>${escHtml(effortLabel)}</code></span>` +
          `<span class="llm-thinking-meta">${statusBadge}</span>` +
        `</summary>` +
        `<div class="llm-thinking-body">${escHtml(text || '模型正在构建教学设计推理链...')}</div>` +
      `</details>`
    );
  }

  /**
   * 构建生成状态/元信息横幅（导出 Word 时自动剔除）
   */
  function buildMetaBannerHtml(info) {
    const i = info || {};
    const parts = [];
    if (i.providerName || i.model) {
      parts.push(`<b>${escHtml(i.providerName || '大模型')}</b>（<code>${escHtml(i.model || '')}</code>）`);
    }
    if (i.thinkingEffort) {
      parts.push(`思考等级：<b>${escHtml(EFFORT_LABELS[i.thinkingEffort] || i.thinkingEffort)}</b>`);
    }
    if (i.latencyMs) {
      parts.push(`耗时 ${(i.latencyMs / 1000).toFixed(1)}s`);
    }
    if (i.usage && i.usage.total_tokens) {
      parts.push(`Token：${i.usage.total_tokens}`);
    }
    if (i.continuations && i.continuations > 0) {
      parts.push(`已自动续写 ${i.continuations} 次确保完整`);
    }
    if (i.isStreaming) {
      return (
        `<div class="lp-scope llm-live-banner" data-export-exclude="true">` +
          `<span class="loader" style="border-color:rgba(15,118,110,.25);border-top-color:var(--primary);vertical-align:middle;margin-right:8px"></span>` +
          `<b>${escHtml(i.statusText || '正在实时流式生成完整教案...')}</b>` +
          `<button type="button" class="small-btn danger-btn llm-stop-btn" style="margin-left:auto" onclick="window.abortCurrentAiGeneration && window.abortCurrentAiGeneration()">⏹ 停止生成</button>` +
        `</div>`
      );
    }
    if (!parts.length) return '';
    return (
      `<div class="lp-scope" data-export-exclude="true">` +
        `<b>🤖 大模型生成信息：</b>${parts.join(' ｜ ')}。点击任意正文区域可直接在线修改。` +
      `</div>`
    );
  }

  /**
   * 构建透明报错卡片（保留已生成内容，提供一键重试与切换本地兜底模板）
   */
  function buildErrorCardHtml(errorMsg, opts) {
    const o = opts || {};
    const partialHint = o.partialChars > 0
      ? `<div style="font-size:12px;color:#64748b;margin-top:4px">已保留中断前生成的 ${o.partialChars} 字内容在上方，不会覆盖或拼接乱码。</div>`
      : '';
    return (
      `<div class="llm-error-card" data-export-exclude="true">` +
        `<div class="llm-error-title">⚠️ 大模型调用未完成</div>` +
        `<div class="llm-error-msg">${escHtml(errorMsg || '请求超时或上游接口异常')}</div>` +
        partialHint +
        `<div class="llm-error-actions">` +
          `<button type="button" class="small-btn primary-retry-btn" data-action="retry">🔁 一键重试</button>` +
          `<button type="button" class="small-btn" data-action="fallback">📘 改用本地教研模板</button>` +
          `<button type="button" class="small-btn" onclick="goPage('apiconfig')">⚙️ 检查 API 配置</button>` +
        `</div>` +
      `</div>`
    );
  }

  window.QijiaoRenderer = {
    EFFORT_LABELS,
    escHtml,
    looksLikePlatformHtml,
    renderMarkdownToLessonHtml,
    buildThinkingPanelHtml,
    buildMetaBannerHtml,
    buildErrorCardHtml,
  };
})();
