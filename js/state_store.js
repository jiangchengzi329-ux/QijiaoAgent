/* ============================================================================
 * js/state_store.js —— 启教 Agent v3.0 轻量化响应式状态总线与倒排索引检索器
 * 作用：解耦智能备课、三学段模拟课堂、教学反思与教材库管理之间的状态联动，
 *       并提供基于分词倒排索引的毫秒级 K12 跨版本教材快搜算法。
 * ============================================================================ */

(function (global) {
  'use strict';

  class QijiaoEventBus {
    constructor() {
      this._listeners = new Map();
    }
    on(event, fn) {
      if (!this._listeners.has(event)) this._listeners.set(event, new Set());
      this._listeners.get(event).add(fn);
      return () => this._listeners.get(event)?.delete(fn);
    }
    emit(event, payload) {
      const set = this._listeners.get(event);
      if (!set) return;
      set.forEach(fn => {
        try { fn(payload); } catch (e) { console.error('[EventBus]', event, e); }
      });
    }
  }

  /**
   * K12 教材知识库倒排索引 + BM25 风格加权快搜算法
   * 支持输入任意课题、单元、版本、学科或年级关键词（如 "勾股定理" / "人教A版 函数" / "外研 八年级"）
   */
  class TextbookSearchEngine {
    constructor() {
      this.docs = [];
      this.invertedIndex = new Map();
    }

    _tokenize(str) {
      const clean = String(str || '').toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]+/g, ' ').trim();
      if (!clean) return [];
      const tokens = new Set();
      clean.split(/\s+/).forEach(seg => {
        if (!seg) return;
        tokens.add(seg);
        // 中文二元/单元切分，提升模糊召回率
        if (/[\u4e00-\u9fa5]/.test(seg) && seg.length > 1) {
          for (let i = 0; i < seg.length; i++) {
            tokens.add(seg[i]);
            if (i + 1 < seg.length) tokens.add(seg.slice(i, i + 2));
          }
        }
      });
      return Array.from(tokens);
    }

    buildIndex(k12Data) {
      this.docs = [];
      this.invertedIndex.clear();
      if (!k12Data || typeof k12Data !== 'object') return;

      const stages = ['小学', '初中', '高中'];
      stages.forEach(stage => {
        const stageMap = k12Data[stage] || {};
        Object.keys(stageMap).forEach(subject => {
          const entries = stageMap[subject] || [];
          entries.forEach((entry, entryIdx) => {
            const grade = entry['适用年级'] || '';
            const version = entry['版本名称'] || '';
            const volumes = entry['册次数据'] || {};
            Object.keys(volumes).forEach(volName => {
              const volObj = volumes[volName];
              const units = (volObj && volObj['单元目录']) || [];
              units.forEach((u, uIdx) => {
                const uTitle = (u['单元'] || '') + ' ' + (u['单元主题'] || u['单元名称'] || '');
                const topics = (u['课题'] || []).map(x => typeof x === 'string' ? { '名称': x } : x);
                topics.forEach((t, tIdx) => {
                  const tName = t['名称'] || '';
                  const docId = this.docs.length;
                  const doc = {
                    docId,
                    stage,
                    subject,
                    grade,
                    version,
                    volume: volName,
                    unitIndex: uIdx,
                    unitLabel: uTitle.trim(),
                    topicIndex: tIdx,
                    topicName: tName,
                    entryRef: entry,
                    searchText: `${stage} ${subject} ${grade} ${version} ${volName} ${uTitle} ${tName}`.toLowerCase(),
                  };
                  this.docs.push(doc);

                  const tokens = this._tokenize(doc.searchText);
                  tokens.forEach(tk => {
                    if (!this.invertedIndex.has(tk)) this.invertedIndex.set(tk, []);
                    this.invertedIndex.get(tk).push(docId);
                  });
                });
              });
            });
          });
        });
      });
    }

    search(query, stageFilter = 'all', limit = 12) {
      const q = String(query || '').trim().toLowerCase();
      if (!q) return [];
      const terms = q.split(/\s+/).filter(Boolean);
      const scoreMap = new Map();

      terms.forEach(term => {
        const tokens = this._tokenize(term);
        tokens.forEach(tk => {
          const postings = this.invertedIndex.get(tk);
          if (!postings) return;
          const idf = Math.log(1 + this.docs.length / (1 + postings.length));
          postings.forEach(docId => {
            scoreMap.set(docId, (scoreMap.get(docId) || 0) + idf);
          });
        });
      });

      const results = [];
      scoreMap.forEach((baseScore, docId) => {
        const doc = this.docs[docId];
        if (!doc) return;
        if (stageFilter !== 'all' && doc.stage !== stageFilter) return;

        let bonus = 0;
        if (doc.topicName.toLowerCase().includes(q)) bonus += 15;
        if (doc.version.toLowerCase().includes(q)) bonus += 8;
        if (doc.unitLabel.toLowerCase().includes(q)) bonus += 6;
        // 全词命中加权
        const allTermsHit = terms.every(t => doc.searchText.includes(t));
        if (allTermsHit) bonus += 12;

        results.push({ ...doc, score: baseScore + bonus });
      });

      results.sort((a, b) => b.score - a.score);
      return results.slice(0, limit);
    }
  }

  global.QijiaoBus = new QijiaoEventBus();
  global.QijiaoSearchEngine = new TextbookSearchEngine();
})(window);
