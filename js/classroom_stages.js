/* ============================================================================
 * js/classroom_stages.js —— 小学 / 初中 / 高中三学段模拟课堂配置中心
 * 为不同学段提供专属 AI 学生阵容、认知初始状态、示范教案与快捷演练话术。
 * ============================================================================ */

(function (global) {
  'use strict';

  const STAGE_AVATAR_SVGS = {
    elem: [
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#d1fae5"/><circle cx="32" cy="34" r="18" fill="#fde68a"/><path d="M14 30c2-12 34-12 36 0" fill="#1e293b"/><circle cx="26" cy="33" r="2.2" fill="#1e293b"/><circle cx="38" cy="33" r="2.2" fill="#1e293b"/><path d="M26 41c3 3.5 9 3.5 12 0" stroke="#dc2626" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fef3c7"/><circle cx="15" cy="26" r="6" fill="#451a03"/><circle cx="49" cy="26" r="6" fill="#451a03"/><circle cx="32" cy="35" r="17" fill="#fde68a"/><path d="M16 28c4-10 28-10 32 0" fill="#451a03"/><circle cx="26" cy="34" r="2" fill="#1e293b"/><circle cx="38" cy="34" r="2" fill="#1e293b"/><path d="M28 42c2-1.5 6-1.5 8 0" stroke="#b45309" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#ede9fe"/><circle cx="32" cy="34" r="18" fill="#fde68a"/><path d="M15 27c5-11 29-11 34 0" fill="#312e81"/><circle cx="26" cy="34" r="4.5" stroke="#4338ca" stroke-width="1.8" fill="none"/><circle cx="38" cy="34" r="4.5" stroke="#4338ca" stroke-width="1.8" fill="none"/><line x1="30.5" y1="34" x2="33.5" y2="34" stroke="#4338ca" stroke-width="1.8"/><circle cx="26" cy="34" r="1.8" fill="#1e293b"/><circle cx="38" cy="34" r="1.8" fill="#1e293b"/><circle cx="32" cy="42" r="2.2" fill="#7c3aed"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fee2e2"/><circle cx="32" cy="35" r="18" fill="#fde68a"/><path d="M16 26l6-5 5 3 6-4 5 4 6-3 4 5z" fill="#1f2937"/><path d="M23 34h6M35 34h6" stroke="#1f2937" stroke-width="2" stroke-linecap="round"/><circle cx="33" cy="42" r="2.5" fill="#e11d48"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#dbeafe"/><circle cx="32" cy="35" r="17" fill="#fde68a"/><path d="M15 30c3-12 31-12 34 0" fill="#1e3a8a"/><circle cx="26" cy="34" r="2" fill="#1e293b"/><circle cx="38" cy="34" r="2" fill="#1e293b"/><circle cx="21" cy="38" r="3" fill="#f43f5e" opacity=".4"/><circle cx="43" cy="38" r="3" fill="#f43f5e" opacity=".4"/><path d="M29 42h6" stroke="#1e3a8a" stroke-width="2" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e0f2fe"/><circle cx="32" cy="34" r="18" fill="#fde68a"/><path d="M16 27c4-10 28-10 32 0" fill="#0f172a"/><circle cx="26" cy="33" r="2.2" fill="#0f172a"/><circle cx="38" cy="33" r="2.2" fill="#0f172a"/><path d="M26 41l12-1" stroke="#0369a1" stroke-width="2" stroke-linecap="round"/></svg>`,
    ],
    middle: [
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#dbeafe"/><circle cx="32" cy="34" r="17" fill="#fed7aa"/><path d="M15 28c4-13 30-13 34 0l-3-6H18z" fill="#1e3a8a"/><circle cx="26" cy="34" r="2.1" fill="#0f172a"/><circle cx="38" cy="34" r="2.1" fill="#0f172a"/><path d="M26 42c4 2.5 8 2.5 12 0" stroke="#1d4ed8" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fce7f3"/><circle cx="32" cy="35" r="17" fill="#fed7aa"/><path d="M14 34c1-16 35-16 36 0v8l-4-3c-4-12-24-12-28 0l-4 3z" fill="#4c1d95"/><circle cx="26" cy="34" r="2" fill="#1e293b"/><circle cx="38" cy="34" r="2" fill="#1e293b"/><path d="M28 42c2-1 6-1 8 0" stroke="#be185d" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e0e7ff"/><circle cx="32" cy="34" r="17" fill="#fed7aa"/><path d="M15 27c5-12 29-12 34 0" fill="#1e1b4b"/><rect x="21" y="30" width="9" height="7" rx="2" stroke="#4338ca" stroke-width="1.8" fill="none"/><rect x="34" y="30" width="9" height="7" rx="2" stroke="#4338ca" stroke-width="1.8" fill="none"/><line x1="30" y1="33" x2="34" y2="33" stroke="#4338ca" stroke-width="1.8"/><path d="M28 42h8" stroke="#312e81" stroke-width="2" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#ffedd5"/><circle cx="32" cy="35" r="17" fill="#fed7aa"/><path d="M15 27l5-6 6 3 6-4 6 4 6-3 5 6z" fill="#334155"/><path d="M23 34h6M35 34h6" stroke="#334155" stroke-width="2.2" stroke-linecap="round"/><path d="M28 43c2-2 6-2 8 0" stroke="#c2410c" stroke-width="2" fill="none"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#ccfbf1"/><circle cx="32" cy="35" r="17" fill="#fed7aa"/><path d="M15 31c3-13 31-13 34 0" fill="#134e4a"/><circle cx="26" cy="34" r="2" fill="#0f172a"/><circle cx="38" cy="34" r="2" fill="#0f172a"/><path d="M29 42c2 1.5 4 1.5 6 0" stroke="#0f766e" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#f1f5f9"/><circle cx="32" cy="34" r="17" fill="#fed7aa"/><path d="M16 26c4-10 28-10 32 0" fill="#0f172a"/><circle cx="26" cy="33" r="2" fill="#0f172a"/><circle cx="38" cy="33" r="2" fill="#0f172a"/><path d="M26 42l12-1.5" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    ],
    high: [
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e0e7ff"/><circle cx="32" cy="34" r="17" fill="#fde68a"/><path d="M15 27c4-12 30-12 34 0" fill="#0f172a"/><circle cx="26" cy="33" r="2" fill="#0f172a"/><circle cx="38" cy="33" r="2" fill="#0f172a"/><path d="M26 42c4 2 8 2 12 0" stroke="#4338ca" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fae8ff"/><circle cx="32" cy="35" r="17" fill="#fde68a"/><path d="M14 35c2-17 34-17 36 0v7l-5-3c-3-11-23-11-26 0l-5 3z" fill="#3b0764"/><circle cx="26" cy="34" r="2" fill="#1e293b"/><circle cx="38" cy="34" r="2" fill="#1e293b"/><path d="M28 42c2-1 6-1 8 0" stroke="#9333ea" stroke-width="2" fill="none"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#dcfce7"/><circle cx="32" cy="34" r="17" fill="#fde68a"/><path d="M15 26c5-11 29-11 34 0" fill="#14532d"/><circle cx="26" cy="33" r="4.2" stroke="#15803d" stroke-width="1.8" fill="none"/><circle cx="38" cy="33" r="4.2" stroke="#15803d" stroke-width="1.8" fill="none"/><line x1="30.2" y1="33" x2="33.8" y2="33" stroke="#15803d" stroke-width="1.8"/><path d="M27 42h10" stroke="#166534" stroke-width="2" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fef9c3"/><circle cx="32" cy="35" r="17" fill="#fde68a"/><path d="M15 27c4-11 30-11 34 0" fill="#3f3f46"/><path d="M22 34h7M35 34h7" stroke="#52525b" stroke-width="2" stroke-linecap="round"/><path d="M29 43h6" stroke="#a16207" stroke-width="2" stroke-linecap="round"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#f0fdf4"/><circle cx="32" cy="35" r="17" fill="#fde68a"/><path d="M15 32c3-14 31-14 34 0" fill="#1e293b"/><circle cx="26" cy="34" r="2" fill="#0f172a"/><circle cx="38" cy="34" r="2" fill="#0f172a"/><path d="M28 42c2.5 1.5 5.5 1.5 8 0" stroke="#0f766e" stroke-width="2" fill="none"/></svg>`,
      `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e2e8f0"/><circle cx="32" cy="34" r="17" fill="#fde68a"/><path d="M16 26c4-10 28-10 32 0" fill="#0f172a"/><rect x="21" y="30" width="9" height="6.5" rx="1.5" stroke="#0f172a" stroke-width="1.6" fill="none"/><rect x="34" y="30" width="9" height="6.5" rx="1.5" stroke="#0f172a" stroke-width="1.6" fill="none"/><line x1="30" y1="33" x2="34" y2="33" stroke="#0f172a" stroke-width="1.6"/><path d="M27 42l10-1" stroke="#334155" stroke-width="2" stroke-linecap="round"/></svg>`,
    ],
  };

  const CLASSROOM_STAGE_PRESETS = {
    '小学': {
      stage: '小学',
      badge: '🎒 小学模拟课堂（1—6年级）',
      subtitle: '面向6—12岁具体运算阶段学生：训练具象举例、趣味激趣、高频短节奏互动与童趣控场能力。',
      defaultMinutes: 40,
      students: [
        { id: 'A', name: '林小满', tag: '积极型', shortDesc: '爱抢答 · 思维快但偶有跳步', trait: '思维快、爱举手抢答，常第一时间说出关键点，但有时回答不够完整。', status: '🙋‍♂️ 高高举手跃跃欲试', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.elem[0], state: { attention: 90, comprehension: 82, engagement: 92 } },
        { id: 'B', name: '周朵朵', tag: '薄弱型', shortDesc: '基础弱 · 遇抽象词会问不懂', trait: '基础偏弱，遇到抽象词语或复杂算理容易犯迷糊，需要老师用生活举例解释。', status: '🥺 微微皱眉认真听讲', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.elem[1], state: { attention: 76, comprehension: 52, engagement: 62 } },
        { id: 'C', name: '陈思远', tag: '爱追问', shortDesc: '十万个为什么 · 考临场应变', trait: '专问教案没预设的生活延伸或深层原因，考验教师临场应变与科普储备。', status: '🧐 托着下巴正在思考', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.elem[2], state: { attention: 86, comprehension: 80, engagement: 85 } },
        { id: 'D', name: '王小虎', tag: '走神型', shortDesc: '易走神 · 点名会问刚说啥', trait: '容易看窗外或玩铅笔走神，不主动发言；被点名时会慌张问“老师刚说啥？”。', status: '😴 正转铅笔看窗外小鸟', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.elem[3], state: { attention: 38, comprehension: 55, engagement: 35 } },
        { id: 'E', name: '苏小萌', tag: '内向型', shortDesc: '声音轻 · 需鼓励才敢说', trait: '心里明白但胆小声音轻，需要老师温和鼓励才敢大声说出完整想法。', status: '😳 低头小声跟着默念', active: false, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.elem[4], state: { attention: 82, comprehension: 74, engagement: 48 } },
        { id: 'F', name: '赵子轩', tag: '较真型', shortDesc: '爱抠字眼 · 寻找反例质疑', trait: '喜欢抠字眼或寻找特殊反例，考验教师表达的严谨性。', status: '🤓 翻看课本核对细节', active: false, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.elem[5], state: { attention: 84, comprehension: 82, engagement: 76 } },
      ],
      demoLesson: {
        id: 'demo_elem_xisha',
        stage: '小学',
        title: '三年级语文上册 · 《富饶的西沙群岛》',
        subject: '语文',
        grade: '三年级',
        topic: '富饶的西沙群岛',
        summaryText: '品读第二自然段“海水五光十色、瑰丽无比”，理解海水颜色深浅不一是因为海底地形高低不平与光线折射。',
        html: `
          <div class="lp-head"><div class="lp-title">小学语文 · 三年级上册 · 《富饶的西沙群岛》</div><div class="lp-sub">统编版 · 第六单元 · 小学示范试讲教案 · 15分钟微格</div></div>
          <div class="generated-title">一、教学重点与预设</div>
          <div class="editable">重点品读“五光十色、瑰丽无比”，引导学生用联系生活举例法理解词义，结合海底地形图弄清海水颜色不同的原因。</div>
          <div class="generated-title">二、试讲核心流程</div>
          <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">1</span><b>情境导入 · 走进南海明珠</b><span class="lp-time">3 分钟</span></div><div class="lp-step-body">播放西沙群岛航拍视频，板书课题，请学生齐读课题。</div></div>
          <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">2</span><b>品读“五光十色”的海水</b><span class="lp-time">7 分钟</span></div><div class="lp-step-body">重点讲解“五光十色”词义及海底山崖、峡谷导致海水深浅与颜色交错的原因。</div></div>
          <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">3</span><b>朗读感悟与课堂小结</b><span class="lp-time">5 分钟</span></div><div class="lp-step-body">配乐朗读并总结“风景优美、物产丰富”。</div></div>
        `,
      },
      quickSpeeches: [
        { label: '📢 讲到“五光十色的海水”', text: '同学们，请看第二自然段！西沙群岛一带海水五光十色，瑰丽无比：有深蓝的、淡青的、浅绿的、杏黄的。大家想想，为什么西沙群岛的海水会有这么多颜色呢？' },
        { label: '💡 用举例法给朵朵解释词义', text: '朵朵问得特别好！“五光十色”比如阳光照在透明水晶或者肥皂泡泡上，不仅有五颜六色，还闪闪发光！这里海水就像宝石一样在阳光下变幻出深蓝、淡青、浅绿、杏黄的光彩。' },
        { label: '🌊 回应思远“别处海不同色”', text: '陈思远观察得真仔细！之所以别处海颜色单一，是因为海底比较平坦；而西沙群岛海底有高山、有峡谷，海水有深有浅，阳光折射深浅不同，从海面看色彩就交错丰富了！' },
        { label: '👋 点名提醒走神的王小虎', callStudent: 'D' },
      ],
      initialCoachTip: '💡 小学课堂督导提示：面对6—12岁小学生，请善用生活比喻、直观支架与温和趣味控场，同时兼顾薄弱生周朵朵与走神生王小虎！',
    },

    '初中': {
      stage: '初中',
      badge: '📘 初中模拟课堂（七—九年级）',
      subtitle: '面向12—15岁形式运算过渡期学生：训练逻辑推导、变式辨析、中考易错点突破与青春期尊重式控场。',
      defaultMinutes: 45,
      students: [
        { id: 'A', name: '陆嘉豪', tag: '逻辑活跃', shortDesc: '思维敏捷 · 爱秀解法偶跳步', trait: '理科思维敏捷，喜欢展示解题捷径或快速抢答，但偶有漏写前提条件的毛病。', status: '⚡ 迅速列完算式举手', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.middle[0], state: { attention: 88, comprehension: 84, engagement: 88 } },
        { id: 'B', name: '许清欢', tag: '概念易混', shortDesc: '定理易混 · 需分步搭支架', trait: '面对初中抽象定理、物理受力或文言虚词容易混淆，需要老师分步拆解引导。', status: '🤔 对照图形有点卡壳', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.middle[1], state: { attention: 74, comprehension: 50, engagement: 56 } },
        { id: 'C', name: '顾明哲', tag: '追问拓展', shortDesc: '追问原理 · 关注中考压轴', trait: '喜欢追问知识点背后的严格证明以及中考压轴变式，考验教师知识纵深。', status: '🔎 正在推演一般性证明', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.middle[2], state: { attention: 86, comprehension: 82, engagement: 84 } },
        { id: 'D', name: '张昊宇', tag: '青春走神', shortDesc: '青春期倦怠 · 桌下偷偷做他题', trait: '青春期易倦怠走神，常低头转笔或看桌下练习册；需尊重自尊地温和拉回。', status: '😑 低头在桌下翻草稿本', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.middle[3], state: { attention: 40, comprehension: 58, engagement: 36 } },
        { id: 'E', name: '沈知夏', tag: '慢热内敛', shortDesc: '笔头扎实 · 害羞需启发点名', trait: '笔记工整、笔头能力强，但青春期害羞不爱主动举手，给足支架能高质量作答。', status: '📝 默默在笔记本整理推导', active: false, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.middle[4], state: { attention: 85, comprehension: 78, engagement: 46 } },
        { id: 'F', name: '周锐', tag: '严谨质疑', shortDesc: '紧盯漏洞 · 追问分类讨论', trait: '专门盯着定理适用条件、分类讨论漏洞与实验误差发问，倒逼讲授严谨。', status: '🧐 审视前提条件边界', active: false, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.middle[5], state: { attention: 86, comprehension: 83, engagement: 78 } },
      ],
      demoLesson: {
        id: 'demo_middle_pythagoras',
        stage: '初中',
        title: '八年级数学下册 · 《17.1 勾股定理》',
        subject: '数学',
        grade: '八年级',
        topic: '勾股定理',
        summaryText: '由方格纸面积割补过渡到赵爽弦图严格证明 a²+b²=c²，突破斜边判定与无图分类讨论易错点。',
        html: `
          <div class="lp-head"><div class="lp-title">初中数学 · 八年级下册 · 《17.1 勾股定理》</div><div class="lp-sub">人教版 · 第十七章 · 初中示范试讲教案 · 20分钟探究</div></div>
          <div class="generated-title">一、教学重点与难点</div>
          <div class="editable">重点：经历“特例观察—面积割补—赵爽弦图证明”得出 a²+b²=c²。<br>难点：理解直角三角形前提与“未指明斜边时的分类讨论”。</div>
          <div class="generated-title">二、试讲核心流程</div>
          <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">1</span><b>数学文化导入 · 地砖面积猜想</b><span class="lp-time">4 分钟</span></div><div class="lp-step-body">展示赵爽弦图会徽与方格纸等腰直角三角形，引发三边平方关系猜想。</div></div>
          <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">2</span><b>网格割补与赵爽弦图证明</b><span class="lp-time">10 分钟</span></div><div class="lp-step-body">用补形法算斜正方形面积，再以四个全等直角三角形拼图严谨推导 a²+b²=c²。</div></div>
          <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">3</span><b>变式辨析（分类讨论）与小结</b><span class="lp-time">6 分钟</span></div><div class="lp-step-body">辨析“两边为3和4求第三边”，强化直角边与斜边对应意识。</div></div>
        `,
      },
      quickSpeeches: [
        { label: '📐 抛出直角三角形三边猜想', text: '同学们，观察网格中以直角三角形三条边为边长的三个正方形，3²+4²=5²。大家思考一下，这是巧合，还是所有直角三角形都满足这样的数量关系？' },
        { label: '🧩 用赵爽弦图拆解严格证明', text: '许清欢别着急，比如我们把四个全等的直角三角形围成一个大正方形，中间留一个小正方形。利用面积相等，大正方形面积 c² = 4×(1/2)ab + (b-a)²，展开化简就能严谨推出 a²+b²=c²！' },
        { label: '⚠️ 强调前提与分类讨论陷阱', text: '陆嘉豪反应很快，但注意勾股定理的前提必须是直角三角形且 c 为斜边！如果题目只说两边长是 3 和 4 没指明斜边，就必须分“4为直角边”和“4为斜边”两种情况分类讨论。' },
        { label: '👋 温和点名走神的张昊宇', callStudent: 'D' },
      ],
      initialCoachTip: '💡 初中课堂督导提示：面对12—15岁初中生，请注重逻辑说服力、定理适用条件与中考易错变式，对青春期走神生张昊宇需保护自尊、以问促思！',
    },

    '高中': {
      stage: '高中',
      badge: '🎓 高中模拟课堂（高一—高三）',
      subtitle: '面向15—18岁成熟形式运算期学生：训练学科大概念建构、符号严格抽象、边界反例思辨与新高考深度迁移。',
      defaultMinutes: 45,
      students: [
        { id: 'A', name: '林致远', tag: '竞赛思辨', shortDesc: '高观点切入 · 追求一题多解', trait: '思维深刻，擅长从一题多解、结构模型或高等数学视角切入，常提出更快思路。', status: '💡 思索高观点简洁证法', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.high[0], state: { attention: 90, comprehension: 88, engagement: 86 } },
        { id: 'B', name: '陈语嫣', tag: '抽象吃力', shortDesc: '畏难符号定义 · 需图象支架', trait: '对高中抽象符号定义、综合大题建模感到吃力，需要直观图象与分步通法支架。', status: '😥 盯着符号定义略显迷茫', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.high[1], state: { attention: 75, comprehension: 48, engagement: 54 } },
        { id: 'C', name: '程叙白', tag: '本质追问', shortDesc: '追问定义本质 · 聚焦高考逻辑', trait: '聚焦学科大概念与高考命题逻辑，喜欢追问“为何这样定义”“一般化是否成立”。', status: '🧠 深入推敲量词必要性', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.high[2], state: { attention: 88, comprehension: 84, engagement: 84 } },
        { id: 'D', name: '刘子墨', tag: '刷题分心', shortDesc: '学业压力大 · 低头补他科作业', trait: '因课业压力大，容易低头偷偷刷其他科练习册；需高价值问题或温和点名激活。', status: '📚 低头偷偷刷物理练习册', active: true, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.high[3], state: { attention: 42, comprehension: 60, engagement: 38 } },
        { id: 'E', name: '温书瑶', tag: '沉静细致', shortDesc: '条理清晰 · 静听待针对性启发', trait: '善于独立钻研与系统归纳，课堂上习惯静听，被针对性启发时能输出高质量分析。', status: '✍️ 安静整理知识框架图', active: false, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.high[4], state: { attention: 86, comprehension: 80, engagement: 50 } },
        { id: 'F', name: '方知行', tag: '学术较真', shortDesc: '极重严密性 · 专提边界反例', trait: '极度看重逻辑严密性，常就定义域、充分必要性、单调区间并集等提出尖锐反例。', status: '⚖️ 构造反例检验严密性', active: false, avatarType: 'svg', avatarData: STAGE_AVATAR_SVGS.high[5], state: { attention: 88, comprehension: 86, engagement: 80 } },
      ],
      demoLesson: {
        id: 'demo_high_monotonicity',
        stage: '高中',
        title: '高一数学必修第一册 · 《3.2.1 函数的单调性》',
        subject: '数学',
        grade: '高一',
        topic: '函数的单调性',
        summaryText: '完成从图象直观上升到全称量词符号定义（∀x1,x2∈I）的抽象跃迁，辨析单调区间不可用并集连接。',
        html: `
          <div class="lp-head"><div class="lp-title">高中数学 · 必修第一册 · 《3.2.1 函数的单调性》</div><div class="lp-sub">人教A版 · 第三章 · 高中示范试讲教案 · 20分钟思辨</div></div>
          <div class="generated-title">一、核心素养与重难点</div>
          <div class="editable">重点：抽象出函数单调性的符号语言定义及定义法证明五步法。<br>难点：理解“任意性（∀）”的不可替代性与反比例函数单调区间的局部性。</div>
          <div class="generated-title">二、试讲核心流程</div>
          <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">1</span><b>图象观察 · 符号抽象需求</b><span class="lp-time">4 分钟</span></div><div class="lp-step-body">由气温曲线与 y=x² 图象上升趋势，追问如何用代数符号精确刻画“随 x 增大而增大”。</div></div>
          <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">2</span><b>反例辨析 · 理解“任意性”与区间局部性</b><span class="lp-time">9 分钟</span></div><div class="lp-step-body">构造锯齿反例凸显“任意”二字，辨析 f(x)=1/x 在 (-∞,0)∪(0,+∞) 上为何不是减函数。</div></div>
          <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">3</span><b>定义法证明五步法与高考迁移</b><span class="lp-time">7 分钟</span></div><div class="lp-step-body">示范取值—作差—变形—定号—下结论，总结数形结合通法。</div></div>
        `,
      },
      quickSpeeches: [
        { label: '📈 引入函数单调性符号定义', text: '同学们，我们从 y=x² 图象直观看到在 [0,+∞) 上图象上升。但数学不能只靠肉眼看图，如何用严谨的代数符号定义“函数在区间 I 上单调递增”？为什么必须强调“任意 x₁, x₂ ∈ I”？' },
        { label: '🔎 构造反例回应“任意性”与并集误区', text: '程叙白和方知行问到点子上了！比如只取有限对甚至无穷对点满足 f(x₁)<f(x₂)，锯齿函数就构成反例；而且对于 f(x)=1/x，在 (-∞,0) 和 (0,+∞) 分别递减，但跨区间取 x₁=-1, x₂=1 时 f(-1)<f(1)，所以单调区间严禁用并集符号“∪”连接！' },
        { label: '🧭 用五步法支架帮陈语嫣破除畏难', text: '陈语嫣别害怕符号定义，我们把定义法证明拆解成固定五步法：①任取 x₁<x₂；②作差 f(x₁)-f(x₂)；③通过通分或因式分解变形；④判断每项正负定号；⑤下结论。一步步按模板来非常稳！' },
        { label: '👋 温和点名低头刷题的刘子墨', callStudent: 'D' },
      ],
      initialCoachTip: '💡 高中课堂督导提示：面对15—18岁高中生，请直击学科大概念、逻辑严密性与反例思辨，同时用结构化通法支架缓解抽象畏难情绪！',
    },
  };

  global.CLASSROOM_STAGE_PRESETS = CLASSROOM_STAGE_PRESETS;
  global.STAGE_AVATAR_SVGS = STAGE_AVATAR_SVGS;
})(window);
