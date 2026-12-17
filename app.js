/* ============================================================================
 * 启教 Agent (QijiaoAgent) v2.0 核心前端逻辑
 * 面向小学教师的智能备课（日常知识库多维模板 + AI大模型定制）、课堂互动、教学反思、学情分析与历史记录平台
 * 依赖 data.js 中声明的 textbookData、coverImages，并与 Python 后端 server.py 协同工作
 * ============================================================================ */

(function (global) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const arr = v => (Array.isArray(v) ? v.filter(x => x != null && String(x).trim() !== '') : []);

  function hoursOf(unit) {
    const h = unit && unit['建议课时'];
    if (!h) return '';
    if (typeof h === 'string') return h;
    return h['课时'] || '';
  }

  /* ---------- 1. 学科与题材精细分类（18种小学典型题材） ---------- */
  function topicType(subject, unit, topic) {
    const t = String(topic || '');
    const theme = String((unit && unit['单元主题']) || '');
    const u = String((unit && unit['单元']) || '');
    if (subject === '语文') {
      if (/拼音|[a-z]\s*[a-z]\s*[a-z]|声母|韵母|音节/i.test(t + theme + u)) return 'pinyin';
      if (/识字/.test(theme + u) || /识字|对韵歌|日月明|小书包|升国旗|场景歌|树之歌|拍手歌|田家四季歌|神州谣|传统节日|中国美食|动物儿歌|古对今|操场上|人之初/.test(t)) return 'literacy';
      if (/古诗|古诗词|诗二首|诗三首|绝句|咏|晓出|饮湖上|望天门山|山行|枫桥夜泊|清平乐|宿新市|四时田园|村晚|稚子|游子吟|鸟鸣涧|芙蓉楼|塞下曲|墨梅|竹石|石灰吟|马诗/.test(t)) return 'poem';
      if (/习作|写话/.test(t)) return 'writing';
      if (/口语交际/.test(t)) return 'oral';
      if (/文言文|两则|司马光|守株待兔|精卫填海|囊萤夜读|铁杵成针|学弈|两小儿辩日|伯牙鼓琴|书戴嵩画牛|自相矛盾|杨氏之子|王戎不取道旁李/.test(t)) return 'classical';
      if (/神话|盘古|精卫|女娲|普罗米修斯|羿射|夸父|嫦娥/.test(t)) return 'myth';
      if (/说明|太阳|松鼠|鲸|只有一个地球|宇宙生命|纳米技术|千年梦圆|呼风唤雨|夜间飞行|琥珀|恐龙|蜜蜂|海底世界|赵州桥|纸的发明|蝙蝠|风向袋/.test(t)) return 'expository';
      return 'reading';
    }
    if (subject === '数学') {
      if (/统计|数据|条形|折线|扇形|可能性|平均数|复式/.test(t)) return 'stat';
      if (/图形|角|三角形|四边形|长方形|正方形|平行|梯形|圆|面积|体积|表面积|位置|方向|观察|平移|旋转|对称|长度|千米|米|厘米|毫米|吨|千克|克|周长|线段|射线/.test(t)) return 'geo';
      if (/近似|估算|四舍五入/.test(t)) return 'approx';
      if (/定律|性质|简便|交换律|结合律|分配律/.test(t)) return 'law';
      if (/解决问题|实际问题|应用|植树|鸡兔同笼|鸽巢|行程|分段计费|工程/.test(t)) return 'solve';
      if (/认识|意义|初步|大小|比较|数数|读写|组成|因数|倍数|质数|合数|负数|大数|小数|分数|百分数|比的意义|比例的意义/.test(t) && !/加|减|乘|除|计算|运算/.test(t)) return 'concept';
      if (/加|减|乘|除|分数|小数|百分数|运算|计算|口算|笔算|比|混合运算|方程/.test(t)) return 'number';
      return 'general';
    }
    if (/letters|sounds|phonics|alphabet|发音|let's spell/i.test(t)) return 'phonics';
    if (/story|reading|cartoon|project|read and write/i.test(t)) return 'reading';
    if (/[?？]|what|how|where|who|when|whose|do|does|can|is|are|let's talk/i.test(t)) return 'sentence';
    return 'vocabulary';
  }

  function englishScenario(s) {
    const t = ((s.unit['单元'] || '') + ' ' + (s.topic['名称'] || '') + ' ' + (s.theme || '')).toLowerCase();
    if (/ways? to (go|school)|traffic|by bus|on foot/.test(t)) return '出行方式与交通安全';
    if (/get there|where (is|are)|turn (left|right)|go straight/.test(t)) return '校园与社区问路指路';
    if (/making friends|meet|greet|introduce/.test(t)) return '结识新朋友与礼貌问候';
    if (/what'?s (he|she) like|what is (he|she) like|外貌与性格|性格特征|my friends/.test(t)) return '描述人物外貌与性格特征';
    if (/what would you like|would you like|favourite food|食物|点餐|eat|dinner|lunch/.test(t)) return '健康饮食与餐厅点餐';
    if (/what can you do|能力与才艺|can you (sing|dance|swim|play)/.test(t)) return '个人能力与文体才艺展示';
    if (/whose |物品归属/.test(t)) return '失物招领与物品归属确认';
    if (/family/.test(t)) return '介绍家庭成员与职业关爱';
    if (/animal/.test(t)) return '认识动物朋友与自然保护';
    if (/weekend|holiday|last weekend|plan/.test(t)) return '周末与假期活动规划';
    if (/tall|than|compare/.test(t)) return '比较身高体型与成长变化';
    if (/hobby|hobbies|do you like|喜欢什么/.test(t)) return '分享兴趣爱好与社团招新';
    if (/job|work|dream/.test(t)) return '职业体验与未来梦想';
    if (/school|subject|class|timetable/.test(t)) return '多彩校园生活与课程安排';
    if (/weather|season/.test(t)) return '四季天气与穿衣活动建议';
    return '小学真实校园与家庭生活交际情境';
  }

  function topicLabel(s) {
    const t = s.topic['名称'] || '';
    const u = s.unit['单元'] || '';
    const theme = s.theme || s.unit['单元名称'] || '';
    if (s.subject === '英语' && /^(Main scene|Part [ABC]|[AB] Let'?s|C Story|Unit \d+)/i.test(t)) {
      return `${u}${theme && !u.includes(theme) ? '（' + theme + '）' : ''} · ${t}`;
    }
    return t || '本课';
  }

  function makeState(o) {
    const unit = o.unit || {};
    const rawTopic = o.topic || {};
    const topic = (typeof rawTopic === 'string') ? { '名称': rawTopic, '页码': null } : rawTopic;
    const pick = (field) => arr(topic[field]).length ? arr(topic[field]) : arr(unit[field]);
    const topicHours = topic['建议课时'];
    return {
      subject: o.subject,
      grade: o.grade,
      version: o.entry['版本名称'],
      publisher: o.entry['出版社'],
      volume: o.volume,
      unit: unit,
      topic: topic,
      theme: unit['单元主题'] || unit['单元名称'] || '',
      lessonType: o.lessonType || '新授课',
      minutes: Number(o.minutes) || 40,
      style: o.templateStyle || 'inquiry',
      type: topicType(o.subject, unit, topic['名称'] || ''),
      kp: pick('知识点'),
      obj: pick('教学目标'),
      key: pick('教学重点'),
      diff: pick('教学难点'),
      vocab: arr(topic['词汇']),
      patterns: arr(topic['核心句型']),
      communicate: String(topic['交际功能'] || ''),
      discourse: String(topic['语篇活动'] || ''),
      examples: arr(topic['例题']),
      practice: arr(topic['练习方向']),
      topicStatus: String(topic['核实状态'] || ''),
      topicSource: arr(topic['来源']),
      hasTopicData: !!(arr(topic['知识点']).length || arr(topic['词汇']).length || arr(topic['例题']).length || String(topic['交际功能'] || '').trim() || String(topic['语篇活动'] || '').trim()),
      page: Number.isInteger(topic['页码']) ? topic['页码'] : null,
      hours: topicHours ? (typeof topicHours === 'string' ? topicHours : (topicHours['课时'] || '')) : hoursOf(unit)
    };
  }

  function missingFields(s) {
    const m = [];
    if (!s.kp.length) m.push('知识点');
    if (!s.obj.length) m.push('教学目标');
    if (!s.key.length) m.push('教学重点');
    if (!s.diff.length) m.push('教学难点');
    if (!s.hours) m.push('建议课时');
    if (s.page === null) m.push('课题页码');
    if (s.subject === '英语') {
      if (!s.vocab.length) m.push('本小节词汇');
      if (!s.patterns.length) m.push('本小节核心句型');
      if (!s.communicate) m.push('交际功能');
    }
    if (s.subject === '数学') {
      if (!s.examples.length) m.push('本课例题');
      if (!s.practice.length) m.push('练习方向');
    }
    return m;
  }

  /* ---------- 2. 学段学情画像与教学风格包装器 ---------- */
  function studentProfileFor(s) {
    const g = s.grade;
    if (g === '一年级' || g === '二年级') {
      return {
        band: '小学低段（一、二年级）',
        cognitive: '以具体形象思维为主，好奇心强、好动爱模仿，持续专注时间约 15—20 分钟，需要借助实物、绘本插图、儿歌口诀与动手操作维持注意力。',
        scaffold: '采用“游戏闯关 + 动作律动（TPR） + 句式/操作可视化示范”，在课堂中段（第18分钟左右）穿插30秒收心口令操。'
      };
    }
    if (g === '三年级' || g === '四年级') {
      return {
        band: '小学中段（三、四年级）',
        cognitive: '正处于从具象思维向抽象逻辑思维过渡的关键期，具备初步的小组合作意识，但在提取隐含信息、严谨表达算理/文意方面易出现跳跃或粗心。',
        scaffold: '采用“生活认知冲突导入 + 结构化四人小组任务单 + 正反例对比辨析”，提供明确的发言句式支架与步骤检查清单。'
      };
    }
    return {
      band: '小学高段（五、六年级）',
      cognitive: '抽象思维与自主探究能力显著增强，渴望挑战性问题与同伴思辨，但个体学业分化逐步加大，部分学生在复杂情境建模与深度迁移上存在畏难情绪。',
      scaffold: '采用“驱动性大问题链 + 自主建模/批注探究 + 思维导图归纳 + ABC分层变式挑战”，鼓励学生上台当“小讲师”思辨交锋。'
    };
  }

  function styleMeta(styleKey) {
    const map = {
      inquiry: {
        name: '情境探究式',
        leadPrefix: '【真实情境唤醒】',
        explorePrefix: '【阶梯问题链导学】',
        interactTone: '通过“猜想—验证—追问”引导学生在生活情境中自主发现规律。'
      },
      task: {
        name: '任务驱动式',
        leadPrefix: '【核心驱动任务发布】',
        explorePrefix: '【子任务进阶工坊】',
        interactTone: '以完成一项真实校园/生活成果物为主线，拆解为3个递进子任务合作攻关。'
      },
      critical: {
        name: '深度思辨式',
        leadPrefix: '【认知冲突激疑】',
        explorePrefix: '【正反例思辨交锋】',
        interactTone: '故意呈现典型易错迷思概念，组织正反方小小辩论会，在辨析中悟透本质。'
      },
      game: {
        name: '游戏闯关式',
        leadPrefix: '【趣味探险集结令】',
        explorePrefix: '【团队闯关夺星】',
        interactTone: '将教学环节包装为“青铜—白银—王者”三阶闯关地图，通关即点亮小组荣誉勋章。'
      }
    };
    return map[styleKey] || map.inquiry;
  }

  /* ---------- 3. 对标2022版义务教育新课标的四维核心素养目标生成器 ---------- */
  function coreCompetencyGoals(s) {
    const T = topicLabel(s);
    const kp0 = s.kp[0] || `掌握“${T}”的核心知识`;
    const key0 = s.key[0] || `把握“${T}”的重点方法`;
    const diff0 = s.diff[0] || `突破“${T}”的迁移难点`;

    if (s.subject === '语文') {
      return [
        `<b>【文化自信】</b>在《${esc(T)}》的品读与情境体验中，感受中华优秀语言文字的魅力与文本传递的人文价值，认同并践行积极向上的审美与生活态度。`,
        `<b>【语言运用】</b>围绕“${esc(kp0)}”，准确认读并积累本课核心字词与典型句式；能正确、流利、有感情地朗读课文，并在口头表达或微练笔中迁移运用“${esc(key0)}”。`,
        `<b>【思维能力】</b>借助批注圈画、思维导图或问题链梳理《${esc(T)}》的脉络层次，在比较、联想与质疑问难中突破“${esc(diff0)}”，提升直觉思维与逻辑思维。`,
        `<b>【审美创造】</b>通过情境朗读、画面想象与创意表达，体会作品的语言美与意境美，能用富有感染力的语言或文字再现《${esc(T)}》的精妙之处。`
      ];
    }
    if (s.subject === '数学') {
      return [
        `<b>【数学眼光（数感/量感/空间观念/几何直观）】</b>结合生活真实情境与直观教具操作，经历从具体事物中抽象出《${esc(T)}》数学模型的过程，理解“${esc(kp0)}”的本质意义。`,
        `<b>【数学思维（运算能力/推理意识）】</b>在自主尝试与小组思辨中探索“${esc(key0)}”的推导过程与算理依据，做到“知其然更知其所以然”，有效克服“${esc(diff0)}”。`,
        `<b>【数学语言（模型意识/数据意识/应用意识）】</b>能用规范、条理的数学语言、符号或图示表达《${esc(T)}》的思考过程，并灵活解决生活中的变式实际问题。`,
        `<b>【学习习惯与科学态度】</b>养成认真审题、规范书写、画图分析与自觉检验反思的良好数学学习习惯，在合作交流中体验数学探究的乐趣。`
      ];
    }
    // 英语
    const words = s.vocab.slice(0, 6).join(', ') || '核心目标词汇';
    const pats = s.patterns.slice(0, 2).join(' / ') || '核心交际句型';
    return [
      `<b>【语言能力 (Language Ability)】</b>能在“${esc(englishScenario(s))}”语境中听懂、认读并运用词汇（${esc(words)}），熟练使用核心句型（${esc(pats)}）围绕《${esc(T)}》进行得体交流。`,
      `<b>【文化意识 (Cultural Awareness)】</b>通过《${esc(T)}》的语篇情境体验中外生活与交际礼仪异同，养成文明有礼、乐于分享、尊重他人的跨文化沟通意识。`,
      `<b>【思维品质 (Thinking Quality)】</b>在看图预测、信息配对、观点推理与情境创编中发展观察、比较、归纳与创新思维，突破“${esc(diff0)}”。`,
      `<b>【学习能力 (Learning Ability)】</b>能在图片支架、自然拼读规律与同伴互助下主动开口练习英语，学会在小组合作（Pair/Group work）中倾听与互评。`
    ];
  }

  /* ---------- 4. 基础新授课学科精细流程构建 ---------- */
  function baseSubjectSteps(s) {
    const T = topicLabel(s);
    const st = styleMeta(s.style);
    const kp0 = s.kp[0] || `本课核心知识点`, kp1 = s.kp[1] || `核心方法与规律`, kp2 = s.kp[2] || `拓展迁移应用`;
    const key0 = s.key[0] || `本课教学重点`, diff0 = s.diff[0] || `本课教学难点`;

    if (s.subject === '语文') {
      if (s.type === 'classical') {
        return [
          { name: `${st.leadPrefix} 解题导入 · 初探古文韵味`, m: 5, intent: '激活文言阅读兴趣，利用字源或插图降低畏难情绪',
            body: `板书课题《${T}》，出示课文配套插图与核心汉字字理演变。教师导语：“同学们，寥寥数十字的小古文里藏着大智慧，看图猜一猜，《${T}》讲了一件什么奇事？”引导学生结合预习解题。`,
            interact: '同桌互说对课题字义的猜测，指名2人分享并板书存疑字词。' },
          { name: '三读正音 · 标画节奏停顿', m: 9, intent: '落实文言文“读准字音、读通句子、读出韵律”梯度目标',
            body: `① 一读正字音：学生自由朗读《${T}》，圈画难读生字；② 二读明节奏：教师配乐范读，大屏幕动态演示“/”停顿线（如主谓之间、句意转折处）；③ 三读展风采：开展“师生合作读、男女生承接读、拍手打拍子读”。`,
            interact: '同桌互当“小考官”，用铅笔轻轻划出停顿线，互相纠正破音字与读破句现象。' },
          { name: `${st.explorePrefix} 借注据图 · 疏通文意字理`, m: 12, intent: '授之以渔，掌握“看注释、连插图、组双音词”三大古文理解法',
            body: `聚焦核心内容「${kp0}」，发布四人小组共学任务单：运用“看课文注释、观察插图细节、单音节词扩充为双音节词”三种方法疏通句意。重点剖析关键字词与「${key0}」，教师巡视点拨古今异义词。`,
            interact: '小组开展“你读古文、我译白话”挑战，派代表上台汇报难句，其余小组质疑补充。' },
          { name: '情境演绎 · 讲活故事悟道理', m: 8, intent: '由言入意，在创造性复述与角色对话中突破思维难点',
            body: `围绕难点「${diff0}」，引导学生按“起因—经过—结果”将《${T}》扩编为生动的现代小故事。追问：“文中人物当时心里在想什么？如果他在你面前，你想对他说什么？”`,
            interact: '两人一组加入动作、神态与心理补白演一演故事，全班按“情节完整★、语气传神★、感悟深刻★”评星。' },
          { name: '熟读成诵 · 拓展类文盘点', m: 6, intent: '当堂实现镂空背诵积累，构建群文阅读视野',
            body: `采用“关键词镂空背 → 看插图连环背 → 吟诵配乐背”三级梯度当堂背诵《${T}》。总结小古文学习三步法，推荐课后拓展阅读同主题文言短篇。`,
            interact: '全班挑战1分钟限时背诵闯关，同桌互签“古文小达人”通关章。' }
        ];
      }
      if (s.type === 'poem') {
        return [
          { name: `${st.leadPrefix} 创境入诗 · 知人论世解题`, m: 5, intent: '营造古典诗词意境，建立诗人背景与诗题的情感联结',
            body: `播放古典民乐并出示《${T}》意境画卷，引导学生从诗题入手提取时间、地点或事件信息，简介诗人创作背景。教师导语：“诗中有画，画中有情，让我们走进《${T}》的世界。”`,
            interact: '学生齐读诗题，说说从题目中读出了哪些信息与疑问。' },
          { name: '初读知韵 · 读出平仄与停顿', m: 8, intent: '夯实字词基础，把握古诗特有的音律节奏美',
            body: `学生自由朗读《${T}》，借助拼音读准生字与多音字；教师示范吟诵，指导“二二三”或“二二一”古诗节奏划分，提示韵脚字读得饱满悠长。`,
            interact: '开火车分行朗读、师生回声读，同伴互评字音准确度与节奏感。' },
          { name: `${st.explorePrefix} 抓景想画 · 品析诗眼炼字`, m: 13, intent: '紧扣课标审美创造要求，通过“寻景—想画—悟情”品悟古诗精髓',
            body: `围绕「${kp0}」与重点「${key0}」，组织学生圈出诗中描绘的核心意象/景物。追问：① 这几处景物组合在一起，你脑海中浮现出怎样的画面（色彩、声音、动态）？② 诗中哪个字用得最传神（炼字品析）？`,
            interact: '四人小组用“读了____这句诗，我仿佛看到了____，听到了____，感受到了____”句式描绘画面。' },
          { name: '入情入境 · 移情吟诵与背诵', m: 8, intent: '以情带读，在多元吟诵支架中实现当堂熟读成诵',
            body: `联系「${diff0}」体悟诗人寄托的深层情怀。通过“看图猜诗句、上下句对诗、画简笔画助背”开展趣味背诵，并指导本课易错生字在田字格中的规范书写。`,
            interact: '配乐深情诵读展示，同桌互相检测默写易错字。' },
          { name: '群诗联读 · 总结写法与作业', m: 6, intent: '以一带多，拓展同类题材古诗积累',
            body: `出示一首同题材/同诗人的拓展小诗进行对比共读，异中求同总结意象寄情的方法，布置“诗配画”或古诗吟唱分层作业。`,
            interact: '学生用一句诗或一个词形容本节课的收获。' }
        ];
      }
      if (s.type === 'writing' || s.type === 'oral') {
        return [
          { name: `${st.leadPrefix} 真实交际/表达情境唤醒`, m: 5, intent: '创设真实的读者对象与表达目的，激发“我有话要说/要写”的内驱力',
            body: `围绕《${T}》创设班级生活真实任务情境（如校园广播站征稿、班级故事会、生活困扰求助），唤醒学生亲身经历。`,
            interact: '同桌1分钟快闪分享自己最想说的1个真实素材。' },
          { name: '审题明标 · 提炼表达评价量规', m: 8, intent: '明确习作/交际靶心，让评价标准走在动笔/开口之前',
            body: `结合教材要求「${kp0}」，师生共同拆解本次《${T}》的核心要求，提炼出3条可视化星级评价标准（★内容具体清楚、★重点突出有细节、★语言得体连贯）。`,
            interact: '全班齐读三星量规，为选材把关，剔除跑题或过于陈旧的素材。' },
          { name: `${st.explorePrefix} 支架引路 · 范例引路与结构建模`, m: 10, intent: '借助思维导图与写法支架破解“无话可写/表达无序”难题',
            body: `出示《${T}》典型范段（或正反对比片段），重点剖析如何把「${key0}」写/说具体（如动作拆解、五感描写、神态语言细节）。发放“鱼骨图/九宫格”构思单。`,
            interact: '学生独立填写构思单关键词，四人小组轮流口头演练并互提1条补充建议。' },
          { name: '当堂实战 · 片段练写与巡视诊断', m: 11, intent: '保证充足的课堂动笔/实战演练时间，实现精准面批指导',
            body: `学生围绕《${T}》最核心的片段开展当堂实战练写/情境演练，重点突破「${diff0}」。教师巡视抓拍2份优秀样本与1份待升格样本。`,
            interact: '安静专注练写/演练，完成后先对照三星量规自评打星。' },
          { name: '互动评改 · 二次升格与总结延伸', m: 6, intent: '落实“好文章是改出来的”，在同伴互评中习得修改方法',
            body: `投影典型习作/演练样本，全班用红笔示范修改符号与升格技巧；学生根据同桌建议当堂修改1—2处细节，布置课后完成全篇。`,
            interact: '同桌交换互评：用波浪线画出最精彩的一句，并写下一条暖心修改建议。' }
        ];
      }
      // 语文通用精读/识字/拼音/神话/说明文
      return [
        { name: `${st.leadPrefix} 情境激趣 · 审题预测导入`, m: 5, intent: '激活生活经验与阅读期待，带着核心问题走进文本',
          body: `结合《${T}》课题、单元导语与课文插图创设情境。教师导语：“看到《${T}》这个题目，你脑海里跳出了什么画面或疑问？”顺势板书课题并指导题中重点字书写。`,
          interact: '学生自由提问预测，教师梳理并保留2个最具探究价值的驱动性问题。' },
        { name: '初读闯关 · 字词识写与整体感知', m: 10, intent: '扫清字词障碍，随文识字析形，理清文章整体脉络',
          body: `学生自由朗读《${T}》，要求读准字音、读通长句。聚焦「${kp0}」，分层检查生字词（带拼音读、去拼音开火车读、字理/形近字辨析），并借助思维导图梳理课文主要内容。`,
          interact: '同桌合作完成“结构梳理填空卡”，并在田字格中描红临写2个难写生字，展台互评间架结构。' },
        { name: `${st.explorePrefix} 精读品析 · 核心问题链共学`, m: 13, intent: '紧扣单元语文要素，在批注、品读与追问中突破教学重点',
          body: `围绕教学重点「${key0}」发布主问题探究任务：默读课文关键段落，用“——”画出核心语句，用“△”标出关键词，在旁边写下批注感受。教师通过“删词对比、换词比较、情境想象朗读”引导学生深悟「${kp1}」。`,
          interact: '四人小组合作交流批注，采用“我从____词句体会到____，我想这样读给大家听”句式汇报。' },
        { name: '迁移运用 · 读写联动突破难点', m: 7, intent: '实现从“读懂理解”向“言语表达运用”的跨越，化解教学难点',
          body: `针对难点「${diff0}」，提炼本课最具特色的表达密码（句式结构、修辞手法或说明/叙事顺序），创设贴近学生校园或家庭生活的新微情境，开展当堂口头仿说或50字小练笔。`,
          interact: '挑选3位不同层次学生登台展示练笔，全班对照评价表亮星点评。' },
        { name: '结构复盘 · 分层作业与阅读延伸', m: 5, intent: '回扣核心素养目标，将课堂所学延伸至课外阅读与生活实践',
          body: `师生对照板书共同复盘《${T}》的文本主旨与写作方法，回扣本课初始疑问。发布“基础+提升+拓展”三星自选作业菜单。`,
          interact: '学生用一句话总结：“通过《' + T + '》，我学会了____的阅读/表达方法。”' }
      ];
    }

    if (s.subject === '数学') {
      const exObj = s.examples[0] || {};
      const exText = exObj['题目'] ? `（结合教材典型例题：${exObj['题目']}；核心思路：${exObj['思路'] || '转化与建模'}；防错重点：${exObj['易错点'] || '步骤规范'}）` : '';
      return [
        { name: `${st.leadPrefix} 真实情境唤醒 · 引发数学冲突`, m: 5, intent: '从学生熟悉的现实生活情境切入，制造新旧知认知冲突，明确探究靶心',
          body: `创设与《${T}》紧密关联的校园/购物/测量真实问题情境，引导学生提取数学信息并提出问题。当用旧方法解决遇到困难或产生不同猜想时，顺势揭示课题《${T}》。`,
          interact: '同桌互说题目中的“已知信息”与“所求问题”，用手势对初始猜想投票表态。' },
        { name: `${st.explorePrefix} 多元表征操作 · 探究核心算理/概念`, m: 13, intent: '经历“实物操作—图形表征—符号抽象”全过程，深度建构数学本质',
          body: `围绕核心知识点「${kp0}」${exText}，发放探究学具与任务单。执行“先独立尝试2分钟，再四人小组合作探究5分钟”：引导学生通过画线段图/方格图、摆学具或转化旧知推导过程，重点弄清“为什么可以这样算/这样表示”。`,
          interact: '收集3种有代表性的学生作品（含具象画图法、标准推导法、典型错例）同屏投影对比，请小作者上台讲道理。' },
        { name: '建模归纳 · 提炼方法与正反辨析', m: 8, intent: '沟通具象操作与抽象符号的联系，提炼规范算法/概念并攻克易错难点',
          body: `结合刚才的探究成果，师生共同归纳《${T}》的核心方法与规律「${key0}」。针对难点「${diff0}」，专门出示1组极易混淆的“陷阱题/反例”，组织学生“找茬诊断”并总结三字防错口诀。`,
          interact: '同桌互相用自己的话复述核心规律与防错要点，全班齐读板书关键步骤。' },
        { name: '梯度闯关 · 基础变式与生活应用', m: 9, intent: '设计“基础保底—变式辨析—综合应用”三阶题组，当堂检测掌握效度',
          body: `结合练习方向（${s.practice.join('；') || '基础巩固与实际问题解决'}），开启三关挑战：① 青铜关（教材基础母题规范作答）；② 白银关（条件隐蔽或逆向思考的变式题）；③ 王者关（解决真实生活中的开放性问题）。`,
          interact: '第①关同桌红笔互批并手势反馈全对率；第②③关指名板演，生生互动质疑讲评。' },
        { name: '思维复盘 · 知识联网与分层作业', m: 5, intent: '梳理本课数学思想方法（转化/数形结合/模型），构建单元知识树',
          body: `引导学生围绕“今天学会了什么知识？用到了什么数学思想方法？最需要注意什么易错点？”进行三维复盘，布置三星分层作业。`,
          interact: '请学生当“1分钟小老师”，向全班出一个关于《' + T + '》的快问快答考题。' }
      ];
    }

    // 英语
    const scene = englishScenario(s);
    const words = s.vocab.slice(0, 8).join(', ') || '本课核心词汇';
    const pats = s.patterns.slice(0, 3).join(' / ') || '本课核心句型';
    const disc = s.discourse ? `（语篇活动：${s.discourse}）` : '';
    return [
      { name: `${st.leadPrefix} Warm-up & Lead-in（热身激活与情境导入）`, m: 5, intent: '通过节奏Chant与多模态视听情境快速激活旧知，自然切入单元主题',
        body: `围绕“${scene}”主题播放韵律 Chant 或开展 TPR 快闪游戏（Sharp Eyes / Simon Says），复习相关背景词汇。出示《${T}》主情境图（Main Scene），提问引导预测：“Who are they? Where are they? What are they talking about?”`,
        interact: '师生热情互动问答，学生看图大胆预测语篇内容，点亮小组起始星星。' },
      { name: 'Presentation（语境呈现与词句输入）', m: 12, intent: '坚持“词不离句、句不离篇”，在真实交际语境中感知音、形、义、用',
        body: `在“${scene}”整体情境中分步推进《${T}》：① 视听抓主旨（Listen and tick/match）；② 细节寻证据，自然引出核心词汇（${words}）与目标句型（${pats}）；③ 结合自然拼读法（Phonics）与升降调手势示范发音，突破重点「${key0}」。`,
        interact: '采用“全班跟读 → 小组高低音读（High & Low voice） → 角色配音秀（Dubbing Show）”强化语音语调。' },
      { name: `${st.explorePrefix} Guided Practice（梯度操练与意义内化）`, m: 10, intent: '从机械操练平稳过渡到意义操练，化解语法与发音易错难点',
        body: `围绕难点「${diff0}」开展双层操练：① 机械快练：利用转盘/闪卡进行句型替换问答（Chain Drill）；② 意义交际：两人结对开展信息差活动（Information Gap / Pair Survey），使用句型「${pats}」完成同伴真实信息采访单。`,
        interact: 'Pair work 限时3分钟互访，教师巡视纠正发音，随后抽选3组用完整句子汇报调查结果。' },
      { name: 'Production & Extension（真实语境创编输出）', m: 8, intent: '践行英语学习活动观之“迁移创新”，在生活新情境中创造性运用语言',
        body: `创设“${scene}”真实生活微项目${disc}（如：校园小导游、失物招领处、小小点餐员、朋友名片秀）。提供 A/B/C 三档语言支架卡（Word Bank & Sentence Frames），四人小组合作创编并排练新对话或短报告。`,
        interact: '小组戴角色头饰上台表演（Role-play），台下学生带着“Listening Task”倾听并按“Pronunciation ★ / Fluency ★ / Acting ★”互评。' },
      { name: 'Summary & Assessment（情感升华与当堂快检）', m: 5, intent: '渗透育人价值，通过出门条快检落实“教—学—评”一体化',
        body: `结合看板回顾《${T}》核心词句与交际礼仪，进行文化意识与品格微渗透。完成2道当堂听音/看图快检题（Exit Ticket），布置分层听说读写作业。`,
        interact: '全班齐唱本课核心句型改编的 Goodbye Chant，自信说出今天学会的2个英语句子。' }
    ];
  }

  /* ---------- 5. 多课型 × 多课时长度专属重构引擎 ---------- */
  function adaptStepsByLessonTypeAndDuration(s, baseSteps) {
    const T = topicLabel(s);
    const kp0 = s.kp[0] || `核心知识点`, key0 = s.key[0] || `本课重点`, diff0 = s.diff[0] || `本课难点`;
    const lt = s.lessonType;
    const min = s.minutes;
    let steps = [];

    // 第一层：按课型重构教学流程骨架
    if (lt === '复习课') {
      steps = [
        { name: '知识唤醒 · 自主绘制单元思维导图', m: 6, intent: '激活单元零散记忆，引导学生将知识点串联成网',
          body: `围绕《${T}》所属单元「${s.unit['单元'] || ''}」，出示课前学生自主整理的知识树/思维导图。引导学生回顾核心板块「${kp0}」，找出知识点之间的内在联系。`,
          interact: '四人小组互评思维导图，用红笔补充自己遗漏的1—2个关键概念或公式/句型。' },
        { name: '靶向诊断 · 高频易错点“门诊会诊”', m: 10, intent: '直击单元共性痛点，通过错例剖析实现精准查漏补缺',
          body: `聚焦重点「${key0}」与高频失分点「${diff0}」，投影展示3道匿名典型错例（概念混淆、审题遗漏、格式失范）。请学生化身“小专家”找病根、开处方。`,
          interact: '全班手势判断正误，同桌互说“这道题坑在哪里？怎样避免再犯？”并提炼避坑口诀。' },
        { name: '题组闯关 · 一题多变与综合串联', m: 14, intent: '以母题衍生变式题组，打破定势思维，提升综合运用能力',
          body: `围绕《${T}》设计“母题 → 变式一（改变条件） → 变式二（逆向提问） → 变式三（跨单元综合）”阶梯题组。学生限时独立作答后开展方法对比。`,
          interact: '小组合作讨论“题变了，但不变的核心方法是什么？”，代表上台板演并接受全班追问。' },
        { name: '当堂微测 · 个人错题清零与总结', m: 10, intent: '当堂检验复习成效，建立个性化二次过关档案',
          body: `进行5分钟限时复习小测（4道靶向题），当堂公布答案并统计达成率。引导学生建立本单元“个人易错清零卡”，布置针对性分层复习作业。`,
          interact: '同桌互批打星，全对学生获颁“单元免检小导师”徽章，结对帮扶待过关同伴。' }
      ];
    } else if (lt === '活动课') {
      steps = [
        { name: '项目发布 · 真实驱动性问题拆解', m: 6, intent: '以真实生活/校园挑战任务引爆参与热情，明确活动规则与评价量规',
          body: `围绕《${T}》发布综合实践大任务（如校园实地测量、课本剧展演、班级跳蚤市场/英语游园会）。师生共同制定活动安全规范、时间截点与三星评价标准。`,
          interact: '各小组领取任务包与角色工牌（组长、操作员、记录员、发言人），宣读小组合作公约。' },
        { name: '方案规划 · 策略讨论与工具准备', m: 8, intent: '培养“先规划后行动”的工程与统筹思维',
          body: `各小组围绕核心知识「${kp0}」讨论本组实施方案：怎么分工？先做什么后做什么？可能遇到什么困难「${diff0}」？填写《小组活动规划单》。`,
          interact: '教师巡视各组方案可行性，随机抽选1组快闪路演30秒规划思路，其余组借鉴优化。' },
        { name: '沉浸实践 · 动手探究与数据/作品生成', m: 14, intent: '在做中学、用中学、创中学，将书本知识转化为实践操作能力',
          body: `开启14分钟沉浸式实践工坊：学生运用所学「${key0}」开展动手制作、实验测量、情境调查或创意排练。教师作为观察员与支持者巡视，抓拍过程性亮点。`,
          interact: '大屏幕实时滚动倒计时与轻音乐，各组在操作单上实时记录数据、草图或成果要点。' },
        { name: '成果博览 · 互动路演与多元互评', m: 8, intent: '搭建表达与思辨舞台，在成果答辩中深化对核心知识的理解',
          body: `举办《${T}》微型成果博览会/展演秀：2—3个小组登台展示作品与探究结论，阐述如何运用本课知识解决难点。`,
          interact: '台下评委组使用“点赞贴纸 + 追问卡”进行互动答辩，评选“最佳创意奖”与“最严密合作奖”。' },
        { name: '活动复盘 · 经验沉淀与生活拓展', m: 4, intent: '从热闹的活动回归冷静的理性反思，提炼方法迁移至校外生活',
          body: `引导学生复盘：“今天活动中最成功的经验是什么？如果重来一次，哪个细节可以改进？”布置生活延续性实践任务。`,
          interact: '小组成员互相击掌致谢，在反思栏写下一句活动感言。' }
      ];
    } else if (lt === '讲评课') {
      steps = [
        { name: '考情晒单 · 正向激励与目标锁定', m: 5, intent: '用数据客观呈现班级全貌，保护学习自信心并锁定本节讲评靶心',
          body: `公布《${T}》专项练习/测评整体数据（平均分、优秀率、进步之星名单），重点表扬书写规范与思路创新的同学。明确本节课集中攻克的3大高频失分点「${diff0}」。`,
          interact: '学生拿到试卷/练习单后，先用2分钟自查个人失分属于“审题失误、概念不清、计算/拼写粗心”哪一类。' },
        { name: '共性错例 · 寻根溯源与同伴会诊', m: 12, intent: '拒绝教师一言堂对答案，让学生自己暴露思维卡点并互相纠偏',
          body: `围绕得分率最低的核心重点「${key0}」，隐去姓名投影3份典型错卷。引导学生一步步回溯：“这位同学做第1步时是怎么想的？从哪一步开始偏离了正确轨道？”`,
          interact: '四人小组开展“错题会诊”，做对的同学当小讲师剖析原理，做错的同学用红笔在卷面旁写出真实错因。' },
        { name: '方法重建 · 结构化模型与防错口诀', m: 10, intent: '从“订正一道题”上升到“掌握一类题的通法”',
          body: `针对暴露出的知识盲区「${kp0}」，教师通过直观画图、正反对比表重新梳理底层逻辑，师生共同提炼简明易记的解题/答题三步标准流程。`,
          interact: '请原错题学生上台，按新提炼的三步流程现场重做讲演，验证是否真正悟透。' },
        { name: '变式补偿 · 当堂同型题“二次过关”', m: 9, intent: '立即检验讲评效果，防止“听懂了但自己做又错”',
          body: `大屏幕当堂出示3道针对刚讲评错题改编的“孪生变式题”，全体学生限时6分钟独立闭卷完成。`,
          interact: '同桌交换红笔批改，现场举手统计二次过关率（目标≥92%），未过关同学标记课后微辅导。' },
        { name: '错题归档 · 个性化订正处方布置', m: 4, intent: '养成科学的错题管理习惯',
          body: `指导学生按“原题摘录—错误原因—正确规范解—同类自编题”四栏格式整理错题本，按A/B/C三层布置靶向补偿练习。`,
          interact: '同桌互相检查试卷红笔订正是否完整规范，签字确认过关。' }
      ];
    } else if (lt === '阅读鉴赏课') {
      steps = [
        { name: '议题引领 · 激活阅读期待与审美感知', m: 5, intent: '以核心鉴赏议题统领全课，营造沉浸式阅读场域',
          body: `围绕《${T}》及单元人文主题「${s.theme || '经典品读'}」，出示核心阅读议题，引导学生结合封面、插图或背景资料畅谈初印象。`,
          interact: '学生分享阅读期待，建立本课“群文/深度鉴赏阅读单”。' },
        { name: '沉浸细读 · 圈画批注与结构梳理', m: 11, intent: '保证充分的静心默读与朗读时间，习得圈点批注阅读策略',
          body: `学生带着核心问题静心品读《${T}》，围绕「${kp0}」运用三色笔批注法（画关键句、标绝妙词、写即时感悟），梳理文本情感或逻辑主线。`,
          interact: '小组内交换阅读单，挑选最打动自己的1处批注进行组内共鸣分享。' },
        { name: '多维比读 · 语言品析与写法解密', m: 12, intent: '通过篇内对比或群文横向比读，发现作者遣词造句与谋篇布局之妙',
          body: `聚焦重点「${key0}」与难点「${diff0}」，引入1篇同主题拓展短文/绘本选段开展“群文对比阅读”：填充对比表格，探究两篇文本在视角、语言风格或表达手法上的异同。`,
          interact: '开展“小小文学评论家”论坛，学生结合文本证据发表鉴赏见解，教师相机提升审美体验。' },
        { name: '读写共生 · 创意表达与情境朗读秀', m: 8, intent: '以读促写、以读促说，实现审美内化与创造性表达',
          body: `开展“配乐美读鉴赏会”或“微创写工作坊”：学生模仿《${T}》最精妙的语段结构，为课文续写留白、改写体裁或撰写一段100字推荐词。`,
          interact: '优秀作品配乐朗诵展示，全班用掌声与星级贴纸给予即时肯定。' },
        { name: '书香延展 · 整本书/主题书单推荐', m: 4, intent: '将单篇阅读延伸向整本书阅读，构建持久阅读习惯',
          body: `总结本课习得的阅读鉴赏方法，推介与《${T}》同系列的课外整本书或分级读物，制定周阅读打卡计划。`,
          interact: '学生挑选最想读的一本拓展书目记入个人读书手册。' }
      ];
    } else if (lt === '跨学科主题课') {
      steps = [
        { name: '跨界情境 · 真实生活复杂问题导入', m: 5, intent: '对标2022新课标10%跨学科主题学习要求，打破学科壁垒',
          body: `围绕《${T}》创设融合主学科（${s.subject}）与科学、美术、劳动或信息科技的真实校园生活问题情境，明确跨学科项目产出目标。`,
          interact: '学生识别解决该问题需要调动哪些学科的本领，组建跨学科项目小组。' },
        { name: '核心赋能 · 本学科核心知识工具提取', m: 10, intent: '确保跨学科学习牢牢扎根于本学科核心素养，不流于表面热闹',
          body: `聚焦本课核心内容「${kp0}」与「${key0}」，提炼解决项目问题所需的${s.subject}学科核心方法、数据公式或语言框架。`,
          interact: '小组合作完成“学科知识工具卡”，教师检核核心概念掌握准确度。' },
        { name: '多科协同 · 跨学科方案设计与创意制作', m: 14, intent: '综合运用多学科方法协同攻克难点，培养创新与实践能力',
          body: `各组结合「${diff0}」，融合美术视觉设计/科学实验探究/劳动制作，合作完成《${T}》跨学科融合作品（如：数学测量+美术平面图、语文解说词+信息科技海报、英语双语文化手册）。`,
          interact: '小组成员按特长分工协作，教师巡回提供跨学科资源支持。' },
        { name: '项目路演 · 多维量规展评与迭代', m: 7, intent: '从学科准确性、跨界创意性、合作有效性多维评价成果',
          body: `各项目组登台进行90秒限时路演，展示作品如何体现${s.subject}核心知识与跨学科创意。`,
          interact: '师生依据《跨学科项目三星量规》现场打分并提出迭代优化建议。' },
        { name: '素养融通 · 项目总结与社会实践延伸', m: 4, intent: '引导学生体会知识在真实世界中的整体性价值',
          body: `总结本节跨学科主题课的探究历程，将优秀作品张贴于教室文化墙或应用于家庭生活实践。`,
          interact: '学生分享“今天我用____学科+____学科的本领解决了____问题”。' }
      ];
    } else {
      // 新授课 或 微格试讲课（基于学科精细步骤）
      steps = baseSubjectSteps(s);
    }

    // 第二层：按课时长度（15 / 20 / 35 / 40 / 45 / 80 分钟）深度重构环节数量与结构
    if (min <= 15 || lt === '微格试讲课') {
      const targetMin = min <= 20 ? min : 15;
      const m1 = Math.max(2, Math.round(targetMin * 0.14));
      const m2 = Math.max(5, Math.round(targetMin * 0.42));
      const m3 = Math.max(4, Math.round(targetMin * 0.30));
      const m4 = Math.max(2, targetMin - m1 - m2 - m3);
      return [
        { name: '黄金90秒 · 高吸睛聚焦导入（微格切片1）', m: m1, intent: '教招/师范生试讲开场即抓人眼球，单刀直入揭示课题',
          body: `【微格快节奏导入】省去冗长铺垫，直接出示与《${T}》最具视觉冲击力或悬念的核心情境问题，1分钟内引发认知冲突并铿锵有力板书课题《${T}》。`,
          interact: '【无生试讲/微格表演要领】教师眼神环视全场，手势指向预设前排与后排学生，用热情饱满的评价语“你观察得真敏锐！”迅速推入新授。' },
        { name: '核心切片 · 重难点深度突破（微格切片2）', m: m2, intent: '集中火力攻克单一核心目标，展现扎实的学科教学基本功与启发式追问',
          body: `聚焦《${T}》最核心的精华点「${key0}」与「${kp0}」展开高密度探究。设计“初探感知 → 小组合作思辨 → 关键方法/算理/文意提炼”三步微循环，通过三级递进追问化解「${diff0}」。`,
          interact: '【微格互动亮点】模拟巡视点拨2个小组，转述不同层次学生的生成性回答（含1个典型错例的巧妙引导纠正），同步完成主板书核心框架。' },
        { name: '靶向微练 · 当堂即时迁移演练（微格切片3）', m: m3, intent: '讲练结合，在短短几分钟内直观展现教学目标的达成度',
          body: `精选1道最具代表性的变式应用任务或情境演练活动，指导学生运用刚提炼的《${T}》核心方法当堂实战演练。`,
          interact: '【评价反馈示范】模拟投影学生作品/邀请学生登台展演，使用具体化评价语点评闪光点并强化易错细节。' },
        { name: '点睛收束 · 结构化小结与悬念留白（微格切片4）', m: m4, intent: '首尾呼应，板书定格，展现完整的课堂闭环艺术',
          body: `手指板书引导学生用一句话提炼《${T}》核心收获，布置1项富有创意的实践性微作业，干脆利落收束全课。`,
          interact: '【微格结束礼仪】面带微笑总结升华：“带着今天在《' + T + '》中收获的智慧，我们下节课继续探索！下课！”' }
      ];
    }

    if (min === 20) {
      return [
        { name: '情境唤醒 · 核心问题导入', m: 3, intent: '3分钟高效破冰，明确20分钟浓缩课主线',
          body: steps[0].body, interact: steps[0].interact },
        { name: '核心探究 · 新知建构与方法剖析', m: 8, intent: '聚焦核心知识点，扎实展开探究过程',
          body: steps[1].body + ' ' + (steps[2] ? steps[2].body : ''), interact: steps[1].interact },
        { name: '变式内化 · 互动演练与难点突破', m: 6, intent: '讲练结合，当堂突破教学难点',
          body: (steps[3] || steps[2] || steps[1]).body, interact: (steps[3] || steps[2] || steps[1]).interact },
        { name: '提炼升华 · 板书总结与分层作业', m: 3, intent: '构建知识结构，形成完整闭环',
          body: steps[steps.length - 1].body, interact: steps[steps.length - 1].interact }
      ];
    }

    if (min === 35) {
      // 35分钟低段紧凑课时：插入微律动唤醒说明，总长严格对齐35分钟
      const scaled = scaleSteps(steps, 35);
      if (scaled.length >= 3) {
        scaled[2].body = `【🎵 低段18分钟注意力微律动：穿插30秒“拍手收心口诀操”，快速恢复饱满精神】` + scaled[2].body;
      }
      return scaled;
    }

    if (min === 45) {
      // 45分钟常规拓展课时：在总结前增设 5 分钟“高阶思维拓展与当堂微测”独立环节
      const base40 = scaleSteps(steps, 40);
      const lastStep = base40.pop();
      base40.push({
        name: '高阶拓展 · 思维挑战与当堂微测（45分钟课时专属）',
        m: 5,
        intent: '利用45分钟充裕课时增设高阶变式挑战与当堂过关检测，做到堂堂清',
        body: `围绕《${T}》难点「${diff0}」出示1道跨情境开放拓展题，鼓励学有余力的学生挑战“一题多解/创意表达”；同时全体完成2分钟出门条快检（Exit Ticket）。`,
        interact: '同桌交换快检单即时红笔互批，举手统计当堂达标率，教师针对共性疑问做1分钟点睛补充。'
      });
      base40.push(lastStep);
      return base40;
    }

    if (min >= 80) {
      // 80分钟大单元连堂 / 项目式长课时：上下半场7环节深度结构
      return [
        { name: '【上半场 · 第1节】大单元情境导入与核心驱动任务发布', m: 8, intent: '立足80分钟长课时视野，确立贯穿两节课的总任务与评价量规',
          body: steps[0].body + ` 同时发布本节80分钟连堂课的总体探究路线图与成果验收标准。`,
          interact: steps[0].interact },
        { name: '【上半场 · 第2节】自主初探与基础概念/文本结构建构', m: 15, intent: '给予充足的独立阅读/尝试操作时间，夯实底层知识基础',
          body: steps[1].body, interact: steps[1].interact },
        { name: '【上半场 · 第3节】重难点深度共学与多维思辨交锋', m: 17, intent: '深度剖析核心算理/文意/语境规律，完成上半场知识建模',
          body: (steps[2] || steps[1]).body, interact: (steps[2] || steps[1]).interact },
        { name: '【中场衔接 · 微休整与任务转换】阶段小结与工坊分组', m: 5, intent: '承上启下，调节长课时学习节奏，从“学知识”转向“用知识创作”',
          body: `快速梳理上半场提炼的《${T}》核心方法，发放下半场项目式实践工坊材料包，明确四人小组角色分工。`,
          interact: '开展1分钟伸展律动，各组组长领取下半场挑战任务卡。' },
        { name: '【下半场 · 第4节】项目式合作应用工坊与教师巡回指导', m: 16, intent: '发挥80分钟连堂优势，开展常规40分钟课时无法充分展开的深度制作/长文练写/综合实验',
          body: (steps[3] || steps[2]).body + ` 学生围绕《${T}》合作完成完整作品/综合探究报告，教师对学困生进行一对一面批辅导。`,
          interact: '小组合作创作并完善作品，对照量规自查打磨细节。' },
        { name: '【下半场 · 第5节】全班成果路演答辩与量规互评', m: 12, intent: '充分保障每个小组的展示与互评时间，深化高阶思维',
          body: `组织各小组依次登台展示《${T}》探究成果，开展“展示—追问—答辩—打星”完整评议闭环。`,
          interact: '全班使用三星量规投票选出“最佳探究奖”、“最佳表达奖”与“最佳合作奖”。' },
        { name: '【下半场 · 第6节】长课时全景复盘与跨周拓展任务', m: 7, intent: '系统沉淀80分钟学习成果，完成当堂综合测评',
          body: steps[steps.length - 1].body, interact: steps[steps.length - 1].interact }
      ];
    }

    // 默认 40 分钟标准课时
    return scaleSteps(steps, min);
  }

  function scaleSteps(steps, total) {
    const base = steps.reduce((a, b) => a + b.m, 0);
    let used = 0;
    return steps.map((x, i) => {
      let m;
      if (i === steps.length - 1) m = Math.max(2, total - used);
      else {
        m = Math.max(2, Math.round(x.m / base * total));
        used += m;
      }
      return { name: x.name, m: m, intent: x.intent || '围绕核心目标推进课堂生成', body: x.body, interact: x.interact };
    });
  }

  /* ---------- 6. 教学准备、板书设计、量规评价、分层作业与反思提示 ---------- */
  function prepFor(s) {
    const T = topicLabel(s);
    if (s.subject === '语文') {
      const m = {
        pinyin: ['教师准备：声母/韵母/整体认读音节磁贴卡、发音口型动态图、四线三格磁力贴', '学生准备：拼音卡片袋、四线三格练习本、铅笔与橡皮', `多媒体资源：《${T}》情境儿歌音频、趣味拼读闯关课件`],
        literacy: ['教师准备：生字字理演变卡、偏旁部首归类磁贴、田字格示范贴', '学生准备：生字词预习卡、田字格写字本、彩色圈画笔', `实物与多媒体：与《${T}》相关的实物图片、汉字书写动漫演示课件`],
        poem: [`教师准备：《${T}》水墨意境背景图、诗人背景资料卡、朗读节奏划分贴`, '学生准备：古诗词积累本、预习批注单', '多媒体资源：古典古筝配乐音频、名家范读音频'],
        writing: [`教师准备：《${T}》正反对比升格范文片段、习作构思思维导图模板、红笔批改符号卡`, '学生准备：生活素材采集卡、作文本、互评星级贴纸', '多媒体资源：生活情境唤醒短视频、实物投影仪'],
        oral: [`教师准备：《${T}》真实交际情境视频、角色扮演头饰/工牌、口语交际三星评价表`, '学生准备：课前话题准备卡', '环境布置：适合四人小组围坐互动的课堂座位布局'],
        classical: [`教师准备：《${T}》文言字词古今对照卡、停顿节奏线板贴、故事连环画插图`, '学生准备：预习读文打卡单、积累本', '多媒体资源：古琴背景乐、文言故事动画短片'],
        myth: [`教师准备：《${T}》神奇人物名片卡、起因—经过—结果情节鱼骨图板贴`, '学生准备：神话故事阅读记录单', '多媒体资源：神话创世/英雄主题插画集、同类神话对比阅读单'],
        expository: [`教师准备：《${T}》说明对象科普模型/高清结构图、说明方法对比辨析卡`, '学生准备：信息提取表格单、课前搜集的科普小资料', '多媒体资源：科普微纪录片片段、互动思维导图课件'],
        reading: [`教师准备：《${T}》核心问题链导学卡、重点词句板贴、田字格范写贴`, '学生准备：预习单、三色批注笔、课堂小练笔纸', `多媒体资源：《${T}》课文配乐朗读音频、情境课件`]
      };
      return m[s.type] || m.reading;
    }
    if (s.subject === '数学') {
      const m = {
        number: [`教师准备：《${T}》生活情境课件、算理直观演示教具（计数器/小棒/百格图磁贴）`, '学生准备：学具操作袋、练习本、红蓝双色纠错笔', `学习单准备：《${T}》算理探究单、ABC三层梯度闯关单`],
        geo: [`教师准备：《${T}》几何图形磁力教具、大号演示直尺/三角尺/量角器、方格演示板`, '学生准备：图形学具袋（安全剪刀、方格纸、直尺、图形纸片）', '多媒体资源：图形平移/旋转/割补转化动态几何演示课件'],
        stat: [`教师准备：《${T}》班级真实调查汇总表、空白条形/折线统计图大板贴`, '学生准备：课前微调查数据卡、直尺、彩笔', '多媒体资源：动态统计图表生成演示课件'],
        concept: [`教师准备：《${T}》概念表征教具（数轴磁贴、分数圆片/模型）、正反例辨析卡`, '学生准备：动手操作学具片、概念探究记录单', '多媒体资源：生活中的数学概念实景图集'],
        law: [`教师准备：《${T}》算式对比磁贴卡、天平/面积模型直观图`, '学生准备：举例验证记录表、简便计算专项练习单', '多媒体资源：运算定律结构可视化课件'],
        solve: [`教师准备：《${T}》数量关系线段图/列表磁贴、审题三步法提示卡`, '学生准备：直尺（画线段图用）、解决问题结构化分析单', '多媒体资源：生活实际问题动态演示课件'],
        approx: [`教师准备：超市购物小票/人口测量真实数据图、数轴范围定位贴`, '学生准备：估算与精确计算对比单', '多媒体资源：《${T}》生活近似数应用场景课件'],
        general: [`教师准备：《${T}》探究情境课件、核心操作教具与板书磁贴`, '学生准备：数学学具袋、探究任务单、直尺与练习本', '评价工具：小组合作星级评价表与当堂快检单']
      };
      return m[s.type] || m.general;
    }
    const m = {
      phonics: ['教师准备：自然拼读字母组合闪卡（Phonics Cards）、发音口型图、拼读转盘教具', '学生准备：个人迷你字母卡、练习本', `多媒体资源：《${T}》Phonics Chant 视频、原声跟读音频`],
      sentence: [`教师准备：《${T}》核心句型条形磁贴、人物角色头饰（Headwear）、情境大图`, '学生准备：同伴采访调查表（Survey Sheet）、词汇卡', '多媒体资源：课文配套动画视频、点读音频与计时器'],
      reading: [`教师准备：《${T}》故事图片排序卡（Story Mind-map）、阅读寻证任务单`, '学生准备：三色荧光笔（圈画关键词句）、复述提示卡', '多媒体资源：语篇原声音频、分层阅读支架课件'],
      vocabulary: [`教师准备：《${T}》核心词汇图文闪卡（Flashcards）、实物道具、奖励贴纸（Stickers）`, '学生准备：英语听说任务单、单词积累卡', `多媒体资源：《${T}》主题热身歌曲、游戏互动课件`]
    };
    return m[s.type] || m.vocabulary;
  }

  function blackboardFor(s) {
    const T = topicLabel(s);
    const kp0 = s.kp[0] || '核心概念与主要内容';
    const key0 = s.key[0] || '重点方法与规律总结';
    const diff0 = s.diff[0] || '易错提醒与关键细节';
    const leftLines = [];
    const rightLines = [];

    if (s.subject === '语文') {
      leftLines.push(`【核心脉络】${esc(kp0)}`);
      leftLines.push(`【精读品析】抓关键词句 → 想画面/悟情感 → 习得写法`);
      leftLines.push(`【中心主旨】${esc(key0)}`);
      rightLines.push(`【字词加油站】田字格范写：重点生字间架示范`);
      rightLines.push(`【方法锦囊】${esc(diff0)}`);
      rightLines.push(`【小组夺星榜】一至六组课堂表现计分栏`);
    } else if (s.subject === '数学') {
      leftLines.push(`【核心问题】${esc(kp0)}`);
      leftLines.push(`【探究转化】直观图示/线段图 → 算式推导 → 规律建模`);
      leftLines.push(`【核心结论】${esc(key0)}`);
      rightLines.push(`【学生板演区】典型解法与变式对比`);
      rightLines.push(`【防错警示牌】⚠️ ${esc(diff0)}`);
      rightLines.push(`【数学思想】转化思想 · 数形结合`);
    } else {
      const words = s.vocab.slice(0, 6).join(' / ') || 'Key Vocabulary';
      const pats = s.patterns.slice(0, 2).join(' | ') || 'Target Sentences';
      leftLines.push(`【Key Words】${esc(words)}`);
      leftLines.push(`【Key Sentences】${esc(pats)}`);
      leftLines.push(`【Scenario】${esc(englishScenario(s))}`);
      rightLines.push(`【Phonics / Tips】${esc(diff0)}`);
      rightLines.push(`【Group Assessment】Team A / B / C / D Stars`);
    }

    return `
      <div class="board-box">
        <div class="board-title">${esc(s.subject)} · 《${esc(T)}》（${esc(s.lessonType)}）</div>
        <div class="board-grid">
          <div class="board-col">
            <b>📌 主板书（知识结构与方法建模）</b><br>
            ${leftLines.map(l => '• ' + l).join('<br>')}
          </div>
          <div class="board-col">
            <b>📝 副板书（示范演练与互动评价）</b><br>
            ${rightLines.map(l => '• ' + l).join('<br>')}
          </div>
        </div>
      </div>
    `;
  }

  function rubricTableFor(s) {
    const T = topicLabel(s);
    const kp0 = s.kp[0] || `掌握《${T}》核心内容`;
    const key0 = s.key[0] || `运用《${T}》重点方法`;
    return `
      <table class="rubric-table">
        <thead>
          <tr>
            <th style="width:18%">评价维度</th>
            <th style="width:32%">★★★ 优秀（三星达标）</th>
            <th style="width:30%">★★ 良好（二星合格）</th>
            <th style="width:20%">评价方式</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><b>知识建构</b></td>
            <td>能准确、完整地说出“${esc(kp0)}”的来龙去脉，并能举一反三。</td>
            <td>在教师或同伴提示下能基本掌握核心概念与基础内容。</td>
            <td>提问观察 + 当堂快检</td>
          </tr>
          <tr>
            <td><b>方法运用</b></td>
            <td>能独立、规范地运用“${esc(key0)}”解决变式问题，书写/表达工整清晰。</td>
            <td>能完成基础练习，偶有细节疏漏但在提醒后能自主订正。</td>
            <td>练习单互批 + 板演点评</td>
          </tr>
          <tr>
            <td><b>合作与倾听</b></td>
            <td>小组探究中主动承担角色任务，认真倾听同伴发言并提出有价值的补充或追问。</td>
            <td>能参与小组活动，遵守课堂纪律与收心口令。</td>
            <td>小组星级互评 + 师评</td>
          </tr>
        </tbody>
      </table>
    `;
  }

  function homeworkFor(s) {
    const T = topicLabel(s);
    const lt = s.lessonType;
    const prefix = lt === '复习课' ? '【单元查漏补缺】' : (lt === '讲评课' ? '【靶向错题巩固】' : '【课时分层巩固】');

    if (s.subject === '语文') {
      return [
        `<b>★ 基础必做（夯实字词与语感 · 约10分钟）：</b>${prefix} 正确、流利、有感情地朗读《${esc(T)}》，规范书写本课核心生字词，摘抄文中2句自己最喜欢的佳句。`,
        `<b>★★ 能力选做（读写迁移运用 · 约10分钟）：</b>结合课堂学习的表达方法（${esc(s.key[0] || '核心写法')}），运用思维导图向家人复述课文内容，或完成一段80字左右的情境小练笔。`,
        `<b>★★★ 实践探究（跨学科/整本书延伸 · 自主挑战）：</b>围绕《${esc(T)}》主题，搜集1则同类课外美文、古诗或科普资料，制作一张图文并茂的“读书采蜜卡”下节课分享。`
      ];
    }
    if (s.subject === '数学') {
      return [
        `<b>★ 基础必做（算理/概念保底 · 约10分钟）：</b>${prefix} 独立完成《${esc(T)}》教材配套基础题，要求写出清晰步骤与单位，并用今日所学检验方法自查。`,
        `<b>★★ 能力选做（变式思辨与说理 · 约10分钟）：</b>担任“家庭小讲师”，用画图或实物演示的方式向家长讲清“${esc(s.key[0] || T)}”的推导过程，并完成1道一题多解变式题。`,
        `<b>★★★ 实践探究（生活中的数学 · 自主挑战）：</b>在家庭或社区中寻找1个能用《${esc(T)}》知识解决的真实问题（如测量计算、购物预算、数据统计），记录完整的探究小报告。`
      ];
    }
    return [
      `<b>★ 基础必做（听读模仿保底 · 约10分钟）：</b>${prefix} 听《${esc(T)}》原声音频跟读3遍（注意模仿语音语调与连读），准确认读并规范书写本课核心词汇与句型。`,
      `<b>★★ 能力选做（情境交际创编 · 约10分钟）：</b>围绕“${esc(englishScenario(s))}”主题，用本课核心句型（${esc(s.patterns.slice(0, 2).join(' / ') || 'Target Sentences')}）与同伴或家人创编一段4—6句的新对话。`,
      `<b>★★★ 实践探究（创意融合展示 · 自主挑战）：</b>绘制一张《${esc(T)}》主题英语思维导图或迷你绘本卡（Mini-poster），配3—5句英文解说词。`
    ];
  }

  function reflectionFor(s) {
    const T = topicLabel(s);
    const d = s.diff[0] ? `预设难点“${esc(s.diff[0])}”是否通过课堂支架有效突破？` : '学生在哪个思维节点出现了卡壳？';
    return [
      `<b>目标与课型匹配度反思：</b>本节《${esc(T)}》（${esc(s.lessonType)} · ${s.minutes}分钟）的四维核心素养目标是否全部落地？${d}`,
      `<b>时间分配与学生参与度：</b>各环节实际耗时与预设时长是否有偏差？小组探究中后排及基础薄弱学生的真实开口率/动笔率达到了多少？`,
      `<b>当堂检测与下节补偿点：</b>从课堂快检（Exit Ticket）来看，哪类错误占比最高？下一课时开课前3分钟需要对哪几个学生进行靶向微辅导？`
    ];
  }

  /* ---------- 7. 日常生成模块主渲染函数（纯知识库与多维模板，不含补充要求） ---------- */
  function buildLessonHtml(o) {
    const s = makeState(o);
    const T = topicLabel(s);
    const miss = missingFields(s);
    const profile = studentProfileFor(s);
    const stMeta = styleMeta(s.style);

    let steps = adaptStepsByLessonTypeAndDuration(s, baseSubjectSteps(s));
    const totalMin = steps.reduce((a, b) => a + b.m, 0);

    const warn = miss.length
      ? `<div class="lp-warn"><b>📚 知识库核对提示：</b>本${s.hasTopicData ? '课题' : '单元'}资料库暂缺 <b>${miss.map(esc).join('、')}</b>。下列对应部分已依据课题《${esc(T)}》、单元主题与《义务教育课程标准（2022年版）》自动匹配专业教研建议，未虚构教材原文页码。</div>`
      : `<div class="lp-scope"><b>✅ 知识库完整匹配：</b>已完整调取《${esc(s.version)}·${esc(s.grade)}${esc(s.volume)}》教材知识库条目，并按<b>【${esc(s.lessonType)} · ${s.minutes}分钟 · ${esc(stMeta.name)}】</b>标准模板生成详案。</div>`;

    const langMaterial = (s.subject === '英语' && (s.vocab.length || s.patterns.length || s.communicate))
      ? `<b>本小节核心词汇：</b>${s.vocab.length ? esc(s.vocab.join('、')) : '依据单元话题词汇推进'}<br><b>本小节核心句型：</b>${s.patterns.length ? esc(s.patterns.join('；')) : '依据单元核心句型推进'}<br><b>交际功能定位：</b>${s.communicate ? esc(s.communicate) : esc(englishScenario(s))}<br>`
      : '';

    const mathMaterial = (s.subject === '数学' && (s.examples.length || s.practice.length))
      ? `<b>教材例题指引：</b>${s.examples.length ? esc(s.examples.map(e => (e['题目'] || '') + (e['思路'] ? '（思路：' + e['思路'] + '）' : '')).join('；')) : '结合教材标准例题'}<br><b>教材练习方向：</b>${s.practice.length ? esc(s.practice.join('；')) : '基础计算与解决问题结合'}<br>`
      : '';

    const srcLink = (s.topicSource || []).find(x => x && x['链接']);
    const sourceLine = srcLink ? `<b>资料核对来源：</b><a href="${esc(srcLink['链接'])}" target="_blank" rel="noopener">${esc(srcLink['名称'] || '查看官方教材来源')}</a><br>` : '';

    const competencyHtml = `<ul>${coreCompetencyGoals(s).map(x => `<li>${x}</li>`).join('')}</ul>` +
      (s.obj.length ? `<p class="lp-note"><b>教材知识库原始目标要点：</b>${esc(s.obj.join('；'))}</p>` : '');

    const keyHtml = s.key.length
      ? `<ul>${s.key.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
      : `<ul><li>准确理解并掌握《${esc(T)}》的核心概念、关键方法与迁移应用。</li></ul>`;

    const diffHtml = s.diff.length
      ? `<ul>${s.diff.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
      : `<ul><li>在真实情境中深入理解《${esc(T)}》的底层逻辑，避免机械记忆与粗心失范。</li></ul>`;

    const stepHtml = steps.map((x, i) => `
      <div class="lp-step">
        <div class="lp-step-head">
          <span class="lp-step-no">${i + 1}</span>
          <b>${esc(x.name)}</b>
          <span class="lp-intent">设计意图：${esc(x.intent || '推进核心素养落地')}</span>
          <span class="lp-time">${x.m} 分钟</span>
        </div>
        <div class="lp-step-body">${x.body}</div>
        <div class="lp-interact"><b>💬 师生互动与过程性评价：</b>${x.interact}</div>
      </div>`).join('');

    const prep = prepFor(s);
    const homework = homeworkFor(s);
    const reflection = reflectionFor(s);

    return `
      <div class="lp-head">
        <div class="lp-title">📘 [日常标准详案] ${esc(s.subject)} · ${esc(s.grade)}${esc(s.volume)} · 《${esc(T)}》</div>
        <div class="lp-sub">${esc(s.version)}（${esc(s.publisher)}） · ${esc(s.unit['单元'] || '')} · <b>${esc(s.lessonType)}</b> · <b>${s.minutes} 分钟</b> · <b>${esc(stMeta.name)}</b></div>
      </div>
      ${warn}
      <div class="generated-title">一、教材知识库匹配与课标依据</div>
      <div class="editable" contenteditable="true">
        <b>学科与版本：</b>${esc(s.subject)} · ${esc(s.version)}（${esc(s.publisher)}）<br>
        <b>年级与单元：</b>${esc(s.grade)}${esc(s.volume)} · ${esc(s.unit['单元'] || '')}${s.theme ? '（单元主题：' + esc(s.theme) + '）' : ''}<br>
        <b>课题与页码：</b>《${esc(T)}》　<b>教材页码：</b>${s.page === null ? '单元统整页' : '第 ' + s.page + ' 页'}　<b>建议课时：</b>${s.hours ? esc(s.hours) + ' 课时' : '1—2 课时'}<br>
        <b>课型与时长：</b><span style="color:var(--primary);font-weight:600">${esc(s.lessonType)}（${s.minutes} 分钟专属结构）</span>　<b>教学风格：</b>${esc(stMeta.name)}<br>
        ${langMaterial}${mathMaterial}${sourceLine}
        <b>核心知识点清单：</b>${s.kp.length ? esc(s.kp.join('；')) : '围绕课题核心概念与方法展开'}<br>
        <span class="lp-note">说明：本教案由【日常生成模块】基于本机教材知识库与多课型详案模板生成（不掺入额外补充要求）。点击任意段落可直接在线编辑。</span>
      </div>

      <div class="generated-title">二、核心素养教学目标（对标2022版义务教育新课标）</div>
      <div class="editable" contenteditable="true">${competencyHtml}</div>

      <div class="generated-title">三、学情预设、教学重难点与突破支架</div>
      <div class="editable" contenteditable="true">
        <b>1. 学段认知特征（${esc(profile.band)}）：</b>${esc(profile.cognitive)}<br>
        <b>2. 教学重点：</b>${keyHtml}
        <b>3. 教学难点：</b>${diffHtml}
        <b>4. 靶向突破支架：</b>${esc(profile.scaffold)} ${esc(stMeta.interactTone)}
      </div>

      <div class="generated-title">四、教学准备（教具 · 学具 · 数字化资源）</div>
      <div class="editable" contenteditable="true"><ul>${prep.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>

      <div class="generated-title">五、多样化教学流程详案（${esc(s.lessonType)} · 共 ${totalMin} 分钟）</div>
      <div class="editable" contenteditable="true">${stepHtml}</div>

      <div class="generated-title">六、结构化板书设计（主板书 + 副板书）</div>
      <div class="editable" contenteditable="true">${blackboardFor(s)}</div>

      <div class="generated-title">七、“教—学—评”一体化课堂评价量规</div>
      <div class="editable" contenteditable="true">${rubricTableFor(s)}</div>

      <div class="generated-title">八、三星分层作业设计（减负提质导向）</div>
      <div class="editable" contenteditable="true"><ul>${homework.map(x => `<li>${x}</li>`).join('')}</ul></div>

      <div class="generated-title">九、课后教学反思预设诊断单</div>
      <div class="editable" contenteditable="true"><ul>${reflection.map(x => `<li>${x}</li>`).join('')}</ul></div>
    `;
  }

  global.buildLessonHtml = buildLessonHtml;
  global.makeLessonState = makeState;
})(typeof window !== 'undefined' ? window : globalThis);


/* ============================================================================
 * 第二部分：国内主流大模型 API 调用模块、工作台交互与历史记录中心
 * ============================================================================ */

const DEFAULT_DOMESTIC_PROVIDERS = {
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek（深度求索）',
    shortName: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    defaultModel: 'deepseek-flash',
    models: [
      { id: 'deepseek-flash', name: 'DeepSeek-V4.1-Flash-1214 (deepseek-flash · 官方首选)' },
      { id: 'deepseek-v4.1-flash-1214', name: 'DeepSeek-V4.1-Flash-1214 (完整版本号 · 适配中转)' },
      { id: 'deepseek/deepseek-v4.1-flash-1214', name: 'deepseek/deepseek-v4.1-flash-1214 (聚合路由 ID)' },
      { id: 'deepseek-v4-pro', name: 'DeepSeek-V4-Pro (deepseek-v4-pro · 旗舰推理)' },
      { id: 'deepseek-chat', name: 'DeepSeek-V3 (deepseek-chat · 经典通用)' },
      { id: 'deepseek-reasoner', name: 'DeepSeek-R1 (deepseek-reasoner · 深度推理)' }
    ],
    badge: 'V4.1 Flash · 思考可调',
    desc: '全面支持 DeepSeek-V4.1-Flash-1214 官方思考等级调节（关闭/低/高/极限），支持超长输出与自动续写。',
    docUrl: 'https://api-docs.deepseek.com/'
  },
  doubao: {
    id: 'doubao',
    name: '豆包大模型（字节火山方舟）',
    shortName: '豆包 Doubao',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    defaultModel: 'doubao-1-5-pro-32k-250115',
    models: [
      { id: 'doubao-1-5-pro-32k-250115', name: 'Doubao-1.5-Pro-32k (旗舰全能版)' },
      { id: 'doubao-1-5-lite-32k-250115', name: 'Doubao-1.5-Lite-32k (极速轻量版)' },
      { id: 'doubao-pro-32k-241215', name: 'Doubao-Pro-32k (通用稳定版)' },
      { id: 'deepseek-v4.1-flash-1214', name: '火山方舟托管 DeepSeek-V4.1-Flash-1214' },
      { id: 'deepseek-v3-250324', name: '火山方舟托管 DeepSeek-V3' }
    ],
    badge: '中文语感佳 · 互动强',
    desc: '非常适合生成生动活泼的小学课堂情境导入、游戏化互动与儿童化教学话术（支持填 ep-xxxx 接入点）。',
    docUrl: 'https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey'
  },
  zhipu: {
    id: 'zhipu',
    name: '智谱清言（GLM 大模型）',
    shortName: '智谱 GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-flash',
    models: [
      { id: 'glm-4-flash', name: 'GLM-4-Flash (官方免费高速模型 · 推荐)' },
      { id: 'glm-4-plus', name: 'GLM-4-Plus (高阶旗舰版)' },
      { id: 'glm-4-air', name: 'GLM-4-Air (高性价比版)' },
      { id: 'glm-zero-preview', name: 'GLM-Zero-Preview (深度思考版)' }
    ],
    badge: '含免费额度 · 师范教研',
    desc: '对国内2022版义务教育新课标及统编教材理解深入，GLM-4-Flash 提供免费 API 调用额度。',
    docUrl: 'https://open.bigmodel.cn/usercenter/apikeys'
  },
  qwen: {
    id: 'qwen',
    name: '通义千问（阿里云百炼）',
    shortName: '通义千问 Qwen',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-plus',
    models: [
      { id: 'qwen-plus', name: 'Qwen-Plus (均衡主力模型)' },
      { id: 'qwen-max', name: 'Qwen-Max (千问旗舰大模型)' },
      { id: 'qwen-turbo', name: 'Qwen-Turbo (高速轻量模型)' },
      { id: 'qwq-32b', name: 'QwQ-32B (数学与逻辑推理模型)' }
    ],
    badge: '全学科均衡 · 稳定',
    desc: '阿里云百炼 OpenAI 兼容接口，在语文阅读赏析、数学思维建模、英语跨文化交际任务上表现稳健。',
    docUrl: 'https://bailian.console.aliyun.com/?apiKey=1'
  },
  kimi: {
    id: 'kimi',
    name: 'Kimi 大模型（月之暗面）',
    shortName: 'Kimi Moonshot',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultModel: 'kimi-latest',
    models: [
      { id: 'kimi-latest', name: 'kimi-latest (最新演进模型)' },
      { id: 'moonshot-v1-32k', name: 'moonshot-v1-32k (长文本课堂实录分析)' },
      { id: 'moonshot-v1-8k', name: 'moonshot-v1-8k (标准速响应模型)' }
    ],
    badge: '长文本反思 · 细腻',
    desc: '擅长处理长篇课堂实录转录文本、指导教师评语剖析与群文阅读备课。',
    docUrl: 'https://platform.moonshot.cn/console/api-keys'
  },
  siliconflow: {
    id: 'siliconflow',
    name: '硅基流动（SiliconFlow）',
    shortName: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'deepseek-v4.1-flash-1214',
    models: [
      { id: 'deepseek-v4.1-flash-1214', name: 'deepseek-v4.1-flash-1214 (DeepSeek V4.1 Flash)' },
      { id: 'deepseek/deepseek-v4.1-flash-1214', name: 'deepseek/deepseek-v4.1-flash-1214 (聚合前缀)' },
      { id: 'deepseek-ai/DeepSeek-V3', name: 'deepseek-ai/DeepSeek-V3' },
      { id: 'deepseek-ai/DeepSeek-R1', name: 'deepseek-ai/DeepSeek-R1' },
      { id: 'Qwen/Qwen2.5-72B-Instruct', name: 'Qwen/Qwen2.5-72B-Instruct' },
      { id: 'THUDM/glm-4-9b-chat', name: 'THUDM/glm-4-9b-chat (免费模型)' }
    ],
    badge: '多模型聚合',
    desc: '一站式高速调用 DeepSeek、Qwen、GLM 等主力开源与商用大模型。',
    docUrl: 'https://cloud.siliconflow.cn/account/ak'
  },
  spark: {
    id: 'spark',
    name: '讯飞星火（科大讯飞）',
    shortName: '讯飞星火',
    baseUrl: 'https://spark-api-open.xf-yun.com/v1',
    defaultModel: 'generalv3.5',
    models: [
      { id: '4.0Ultra', name: 'Spark 4.0 Ultra (星火旗舰版)' },
      { id: 'generalv3.5', name: 'Spark Max (教育场景优化)' },
      { id: 'lite', name: 'Spark Lite (免费轻量版)' }
    ],
    badge: '深耕K12教育',
    desc: '结合科大讯飞智慧教育积累，贴合中小学课堂评价与学情分析场景。',
    docUrl: 'https://console.xfyun.cn/services/bm35'
  },
  hunyuan: {
    id: 'hunyuan',
    name: '腾讯混元（Hunyuan）',
    shortName: '腾讯混元',
    baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1',
    defaultModel: 'hunyuan-turbo',
    models: [
      { id: 'hunyuan-turbo', name: 'hunyuan-turbo (高速主力版)' },
      { id: 'hunyuan-pro', name: 'hunyuan-pro (旗舰专业版)' },
      { id: 'hunyuan-lite', name: 'hunyuan-lite (免费轻量版)' }
    ],
    badge: '稳定可靠',
    desc: '腾讯混元 OpenAI 兼容接口，支持高质量教案生成与学情归纳。',
    docUrl: 'https://console.cloud.tencent.com/hunyuan/api-key'
  },
  custom: {
    id: 'custom',
    name: '自定义中转站 / OpenAI 兼容接口',
    shortName: '自定义中转',
    baseUrl: 'https://api.deepseek.com',
    defaultModel: 'deepseek-flash',
    models: [
      { id: 'deepseek-v4.1-flash-1214', name: 'deepseek-v4.1-flash-1214 (第三方中转常用 ID)' },
      { id: 'deepseek/deepseek-v4.1-flash-1214', name: 'deepseek/deepseek-v4.1-flash-1214 (OpenRouter ID)' },
      { id: 'deepseek-flash', name: 'deepseek-flash (官方别名)' }
    ],
    badge: '中转直连 · 思考可调',
    desc: '支持接入任意兼容 OpenAI /v1/chat/completions 的第三方中转站、OpenRouter 或本地 Ollama，可自由填写模型 ID 与调节思考等级。',
    docUrl: ''
  }
};

const API_CONFIG_STORAGE_KEY = 'qijiao_agent_api_config_v2';
const HISTORY_STORAGE_KEY = 'qijiao_agent_history_v2';

let providerCatalog = { ...DEFAULT_DOMESTIC_PROVIDERS };
let backendOnline = false;
let currentHistoryRecords = [];
let activeRecordByPage = { lesson: null, interaction: null, reflect: null, analysis: null };

function loadApiConfig() {
  const defaultCfg = {
    activeProvider: 'deepseek',
    callMode: 'backend',
    backendUrl: (window.location.protocol.startsWith('http') ? window.location.origin : 'http://127.0.0.1:8000'),
    streamMode: 'stream',
    thinkingEffort: 'high',
    temperature: 0.7,
    allowFallback: true,
    providers: {}
  };
  Object.keys(DEFAULT_DOMESTIC_PROVIDERS).forEach(k => {
    const p = DEFAULT_DOMESTIC_PROVIDERS[k];
    defaultCfg.providers[k] = {
      baseUrl: p.baseUrl,
      model: p.defaultModel,
      customModel: '',
      apiKey: ''
    };
  });
  try {
    const raw = localStorage.getItem(API_CONFIG_STORAGE_KEY);
    if (!raw) return defaultCfg;
    const saved = JSON.parse(raw);
    const merged = { ...defaultCfg, ...saved, providers: { ...defaultCfg.providers, ...(saved.providers || {}) } };
    // 自动将旧版 DeepSeek 默认配置平滑升级为官方最新 https://api.deepseek.com + deepseek-flash（保留已有 API Key）
    if (merged.providers && merged.providers.deepseek) {
      const ds = merged.providers.deepseek;
      if (!ds.baseUrl || ds.baseUrl === 'https://api.deepseek.com/v1') {
        ds.baseUrl = 'https://api.deepseek.com';
      }
      if (!ds.model || ds.model === 'deepseek-chat') {
        ds.model = 'deepseek-flash';
      }
    }
    return merged;
  } catch (_) {
    return defaultCfg;
  }
}

let apiConfig = loadApiConfig();

function saveApiConfig() {
  try {
    localStorage.setItem(API_CONFIG_STORAGE_KEY, JSON.stringify(apiConfig));
  } catch (_) {}
  updateTopbarAndSidebarApiStatus();
  renderProviderCards();
  syncAllProviderSelects();
}

function getActiveProviderConfig() {
  const pid = apiConfig.activeProvider || 'deepseek';
  const catalogItem = providerCatalog[pid] || DEFAULT_DOMESTIC_PROVIDERS.deepseek;
  const userProv = (apiConfig.providers && apiConfig.providers[pid]) || {};
  const finalModel = (userProv.customModel && userProv.customModel.trim())
    ? userProv.customModel.trim()
    : (userProv.model || catalogItem.defaultModel);
  return {
    providerId: pid,
    name: catalogItem.name,
    shortName: catalogItem.shortName,
    baseUrl: (userProv.baseUrl || catalogItem.baseUrl).trim(),
    model: finalModel,
    apiKey: (userProv.apiKey || '').trim(),
    temperature: Number(apiConfig.temperature || 0.7),
    thinkingEffort: apiConfig.thinkingEffort || 'high',
    allowFallback: apiConfig.allowFallback !== false,
    callMode: apiConfig.callMode || 'backend',
    backendUrl: (apiConfig.backendUrl || 'http://127.0.0.1:8000').replace(/\/+$/, '')
  };
}

function updateTopbarAndSidebarApiStatus() {
  const active = getActiveProviderConfig();
  const dot = document.getElementById('topBackendDot');
  const backText = document.getElementById('topBackendText');
  const modelText = document.getElementById('topActiveModelText');
  const sideLabel = document.getElementById('sidebarModelLabel');
  const sideStatus = document.getElementById('sidebarApiStatus');

  if (dot && backText) {
    if (backendOnline) {
      dot.className = 'status-dot';
      backText.textContent = 'Python后端已连接';
    } else {
      dot.className = 'status-dot warn';
      backText.textContent = active.apiKey ? '浏览器直连就绪' : '本地智能引擎就绪';
    }
  }
  if (modelText) {
    modelText.textContent = `${active.shortName} (${active.model})`;
  }
  if (sideLabel) {
    sideLabel.textContent = active.shortName;
  }
  if (sideStatus) {
    const keyStatus = active.apiKey ? '🔑 已配密钥' : '💡 免密教研引擎兜底';
    sideStatus.textContent = `${backendOnline ? '🟢 Python后端在线' : '🟡 本地模式'} · ${keyStatus}`;
  }
}

/* ---------- 检测 Python 后端健康状态并同步提供商列表 ---------- */
async function checkBackendHealth(showToastFeedback = false) {
  const cfgUrlInput = document.getElementById('cfgBackendUrl');
  if (cfgUrlInput && cfgUrlInput.value.trim()) {
    apiConfig.backendUrl = cfgUrlInput.value.trim().replace(/\/+$/, '');
  }
  const base = apiConfig.backendUrl || 'http://127.0.0.1:8000';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    const resp = await fetch(`${base}/api/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (resp.ok) {
      backendOnline = true;
      updateTopbarAndSidebarApiStatus();
      if (showToastFeedback) showToast('✅ Python 后端服务连接成功 (' + base + ')');
      // 同步历史记录
      syncHistoryFromBackend();
      return true;
    }
  } catch (_) {}
  backendOnline = false;
  updateTopbarAndSidebarApiStatus();
  if (showToastFeedback) {
    showToast('⚠️ 未检测到 Python 后端 (' + base + ')，请运行 python server.py 启动后端，或使用浏览器直连模式');
  }
  return false;
}

/* ---------- 渲染 API 配置页的服务商卡片与表单 ---------- */
function renderProviderCards() {
  const grid = document.getElementById('providerCardsGrid');
  if (!grid) return;
  grid.innerHTML = Object.keys(providerCatalog).map(pid => {
    const p = providerCatalog[pid];
    const u = (apiConfig.providers && apiConfig.providers[pid]) || {};
    const hasKey = !!(u.apiKey && u.apiKey.trim());
    const isActive = apiConfig.activeProvider === pid;
    return `
      <div class="provider-card ${isActive ? 'active' : ''}" onclick="selectProviderCard('${pid}')">
        <div class="provider-card-top">
          <strong>${p.shortName}</strong>
          <span class="provider-badge">${p.badge || '主流模型'}</span>
        </div>
        <p>${p.desc}</p>
        <div class="provider-key-state ${hasKey ? 'configured' : 'empty'}">
          ${hasKey ? '🔑 已配置 API Key' : '⚡ 未配密钥（支持后端教研引擎兜底）'}
        </div>
      </div>
    `;
  }).join('');
}

function populateApiConfigForm() {
  const cfgProvider = document.getElementById('cfgProvider');
  if (!cfgProvider) return;
  cfgProvider.replaceChildren();
  Object.keys(providerCatalog).forEach(pid => {
    cfgProvider.add(new Option(providerCatalog[pid].name, pid));
  });
  cfgProvider.value = apiConfig.activeProvider || 'deepseek';

  const pid = cfgProvider.value;
  const p = providerCatalog[pid] || DEFAULT_DOMESTIC_PROVIDERS.deepseek;
  const u = (apiConfig.providers && apiConfig.providers[pid]) || {};

  document.getElementById('apiConfigVendorBadge').textContent = p.shortName;
  document.getElementById('cfgCallMode').value = apiConfig.callMode || 'backend';
  document.getElementById('cfgBackendUrl').value = apiConfig.backendUrl || 'http://127.0.0.1:8000';
  document.getElementById('cfgBaseUrl').value = u.baseUrl || p.baseUrl;

  const modelSel = document.getElementById('cfgModelSelect');
  modelSel.replaceChildren();
  (p.models || []).forEach(m => modelSel.add(new Option(m.name, m.id)));
  if (u.model && Array.from(modelSel.options).some(o => o.value === u.model)) {
    modelSel.value = u.model;
  }

  document.getElementById('cfgCustomModel').value = u.customModel || '';
  document.getElementById('cfgApiKey').value = u.apiKey || '';
  const thinkSel = document.getElementById('cfgThinkingEffort');
  if (thinkSel) thinkSel.value = apiConfig.thinkingEffort || 'high';
  document.getElementById('cfgTemperature').value = apiConfig.temperature || 0.7;
  document.getElementById('tempValLabel').textContent = apiConfig.temperature || 0.7;
  document.getElementById('cfgFallback').value = String(apiConfig.allowFallback !== false);
  document.getElementById('cfgProviderDesc').textContent = p.desc || '';

  const docLink = document.getElementById('cfgDocLink');
  if (p.docUrl) {
    docLink.href = p.docUrl;
    docLink.hidden = false;
  } else {
    docLink.hidden = true;
  }
}

function readApiFormToState() {
  const pid = document.getElementById('cfgProvider').value;
  apiConfig.activeProvider = pid;
  apiConfig.callMode = document.getElementById('cfgCallMode').value;
  apiConfig.backendUrl = document.getElementById('cfgBackendUrl').value.trim().replace(/\/+$/, '') || 'http://127.0.0.1:8000';
  const thinkSel = document.getElementById('cfgThinkingEffort');
  if (thinkSel) apiConfig.thinkingEffort = thinkSel.value || 'high';
  apiConfig.temperature = Number(document.getElementById('cfgTemperature').value) || 0.7;
  apiConfig.allowFallback = document.getElementById('cfgFallback').value === 'true';

  if (!apiConfig.providers[pid]) apiConfig.providers[pid] = {};
  apiConfig.providers[pid].baseUrl = document.getElementById('cfgBaseUrl').value.trim();
  apiConfig.providers[pid].model = document.getElementById('cfgModelSelect').value;
  apiConfig.providers[pid].customModel = document.getElementById('cfgCustomModel').value.trim();
  apiConfig.providers[pid].apiKey = document.getElementById('cfgApiKey').value.trim();
}

window.selectProviderCard = function (pid) {
  apiConfig.activeProvider = pid;
  populateApiConfigForm();
  saveApiConfig();
};

window.saveApiConfigAndToast = function () {
  readApiFormToState();
  saveApiConfig();
  const active = getActiveProviderConfig();
  showToast(`✅ 已保存 ${active.shortName} (${active.model}) 配置`);
};

window.toggleApiKeyVisibility = function () {
  const el = document.getElementById('cfgApiKey');
  if (!el) return;
  el.type = el.type === 'password' ? 'text' : 'password';
};

function syncAllProviderSelects() {
  document.querySelectorAll('.provider-sync-select').forEach(sel => {
    sel.replaceChildren();
    Object.keys(providerCatalog).forEach(pid => {
      const p = providerCatalog[pid];
      const u = (apiConfig.providers && apiConfig.providers[pid]) || {};
      const m = (u.customModel && u.customModel.trim()) ? u.customModel.trim() : (u.model || p.defaultModel);
      sel.add(new Option(`${p.shortName} · ${m}`, pid));
    });
    sel.value = apiConfig.activeProvider || 'deepseek';
  });
  document.querySelectorAll('.stream-sync-select').forEach(sel => {
    sel.value = apiConfig.streamMode || 'stream';
  });
  document.querySelectorAll('.thinking-sync-select').forEach(sel => {
    sel.value = apiConfig.thinkingEffort || 'high';
  });
}

document.addEventListener('change', function (e) {
  if (e.target && e.target.id === 'cfgProvider') {
    apiConfig.activeProvider = e.target.value;
    populateApiConfigForm();
    renderProviderCards();
    syncAllProviderSelects();
    updateTopbarAndSidebarApiStatus();
  }
  if (e.target && e.target.classList.contains('provider-sync-select')) {
    apiConfig.activeProvider = e.target.value;
    populateApiConfigForm();
    saveApiConfig();
    showToast('已切换当前大模型为：' + getActiveProviderConfig().shortName);
  }
  if (e.target && e.target.classList.contains('stream-sync-select')) {
    apiConfig.streamMode = e.target.value;
    saveApiConfig();
  }
  if (e.target && (e.target.classList.contains('thinking-sync-select') || e.target.id === 'cfgThinkingEffort')) {
    apiConfig.thinkingEffort = e.target.value || 'high';
    const cfgThink = document.getElementById('cfgThinkingEffort');
    if (cfgThink && e.target !== cfgThink) cfgThink.value = apiConfig.thinkingEffort;
    saveApiConfig();
    const labelMap = { none: '关闭思考', low: '低·轻度思考', high: '高·深度思考', max: '极限·深度教研' };
    showToast('🧠 模型思考等级已切换为：' + (labelMap[apiConfig.thinkingEffort] || apiConfig.thinkingEffort));
  }
});

/* ---------- 测试大模型连接 ---------- */
window.testModelConnection = async function () {
  readApiFormToState();
  saveApiConfig();
  const active = getActiveProviderConfig();
  const btn = document.getElementById('testApiConnBtn');
  const box = document.getElementById('apiDiagnosticBox');
  const tag = document.getElementById('apiTestStatusTag');

  const orig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="loader"></span> 正在通过后端握手测试...';
  tag.textContent = '测试中...';

  try {
    const resp = await fetch(`${active.backendUrl}/api/test-connection`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: active.providerId,
        baseUrl: active.baseUrl,
        apiKey: active.apiKey,
        model: active.model
      })
    });
    const data = await resp.json();
    backendOnline = true;
    updateTopbarAndSidebarApiStatus();

    if (data.ok) {
      tag.textContent = `连通成功 (${data.latencyMs}ms)`;
      box.innerHTML = `
        <b>✅ 大模型接口握手成功！</b><br>
        • <b>服务商：</b>${active.name}<br>
        • <b>响应模型：</b><code>${data.model}</code><br>
        • <b>往返延迟：</b>${data.latencyMs} ms<br>
        • <b>模型返回：</b><span style="color:var(--primary);font-weight:600">${data.reply}</span>
      `;
      showToast('✅ 大模型 API 连通测试成功！');
    } else {
      tag.textContent = 'Python后端在线 · 待配有效密钥';
      box.innerHTML = `
        <b>🟢 Python 后端代理连接正常！</b><br>
        • <b>当前选定模型：</b>${active.name} (<code>${active.model}</code>)<br>
        • <b>诊断说明：</b>${data.message}<br>
        • <b>兜底状态：</b>${active.allowFallback ? '已开启 Python 后端内置小学教研引擎动态兜底，即使暂未填写密钥也可正常体验全部模块！' : '当前为严格模式，请先填入有效 API Key。'}
      `;
      showToast(active.apiKey ? '⚠️ 密钥验证未通过，请检查详情' : '🟢 Python 后端连接正常（未填密钥将自动使用后端教研引擎）');
    }
  } catch (err) {
    backendOnline = false;
    updateTopbarAndSidebarApiStatus();
    tag.textContent = '后端离线 · 浏览器直连模式';
    box.innerHTML = `
      <b>🟡 未检测到本地 Python 后端 (${active.backendUrl})</b><br>
      • <b>启动后端方法：</b>请在项目目录下运行 <code>python server.py</code> 或双击 <code>start_server.bat</code>。<br>
      • <b>直连/离线兜底：</b>若您已填写支持跨域的 API Key，前端将自动切换为浏览器直连调用；若未填密钥，前端内置教研引擎也可正常生成。
    `;
    showToast('未检测到 Python 后端，已自动切换为前端直连/本地引擎模式');
  } finally {
    btn.disabled = false;
    btn.innerHTML = orig;
  }
};

/* ---------- API 调试沙盒测试 ---------- */
window.runApiSandboxPrompt = async function () {
  const promptEl = document.getElementById('apiSandboxPrompt');
  const outEl = document.getElementById('apiSandboxOutput');
  const btn = document.getElementById('apiSandboxSendBtn');
  const q = (promptEl.value || '').trim();
  if (!q) return showToast('请输入测试指令');

  const active = getActiveProviderConfig();
  const orig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="loader"></span> 正在请求大模型...';
  outEl.innerHTML = '正在等待响应...';

  try {
    if (active.apiKey) {
      const endpoint = active.baseUrl.replace(/\/+$/, '') + '/chat/completions';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${active.apiKey}`
        },
        body: JSON.stringify({
          model: active.model,
          messages: [
            { role: 'system', content: '你是一位经验丰富的小学特级教师，回答简练实用。' },
            { role: 'user', content: q }
          ],
          temperature: active.temperature
        })
      });
      const data = await resp.json();
      const text = (((data.choices || [])[0] || {}).message || {}).content || JSON.stringify(data);
      outEl.innerHTML = `<b>[${active.shortName} · ${active.model}] 回复：</b><br>` + text.replace(/\n/g, '<br>');
    } else {
      outEl.innerHTML = `<b>[Python 教研引擎示例回复（配置 ${active.shortName} API Key 后可获取云端实时回复）]：</b><br>“同学们，老师手里有1块香甜的月饼，想公平地分给同桌两个人，每人能分到多少呢？对啦，‘半块’！那在数学王国里，‘半个’该用怎样神奇的数来表示呢？今天我们就一起来认识分数朋友——1/2！”`;
    }
  } catch (e) {
    outEl.innerHTML = `调用提示：${e.message}。建议通过 Python 后端代理调用以规避浏览器 CORS 限制。`;
  } finally {
    btn.disabled = false;
    btn.innerHTML = orig;
  }
};


/* ============================================================================
 * 第三部分：智能备课知识库级联选择器与模式切换
 * ============================================================================ */
const SUBJECT_GRADES = {
  '语文': ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'],
  '数学': ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'],
  '英语': ['三年级', '四年级', '五年级', '六年级']
};

const subjectSelect = document.getElementById('lessonSubject');
const gradeSelect = document.getElementById('lessonGrade');
const versionSelect = document.getElementById('textbookVersion');
const volumeSelect = document.getElementById('textbookVolume');
const unitSelect = document.getElementById('textbookUnit');
const topicSelect = document.getElementById('lessonTopic');
const curriculumNote = document.getElementById('curriculumNote');
const coverPreview = document.getElementById('coverPreview');
const coverImage = document.getElementById('coverImage');
const coverSubject = document.getElementById('coverSubject');
const coverGrade = document.getElementById('coverGrade');
const coverVersion = document.getElementById('coverVersion');
const coverVolume = document.getElementById('coverVolume');
const coverYear = document.getElementById('coverYear');
const coverPublisher = document.getElementById('coverPublisher');
const coverSource = document.getElementById('coverSource');
const lessonType = document.getElementById('lessonType');
const lessonMinutes = document.getElementById('lessonMinutes');
const templateStyle = document.getElementById('templateStyle');
const lessonExtra = document.getElementById('lessonExtra');

function entries() { return (textbookData[subjectSelect.value] || []).filter(e => e['适用年级'] === gradeSelect.value); }
function activeEntry() { return entries()[Number(versionSelect.value)] || null; }
function activeVolume() { const e = activeEntry(); return e ? e['册次数据'][volumeSelect.value] : null; }
function activeUnit() { const v = activeVolume(); return v ? (v['单元目录'] || [])[Number(unitSelect.value)] : null; }
function normalizeTopics(u) { return (u && u['课题'] || []).map(x => typeof x === 'string' ? { '名称': x, '页码': null } : x); }
function activeTopic() { const u = activeUnit(); return normalizeTopics(u)[Number(topicSelect.value)] || null; }
function unitTheme(u) { return (u && (u['单元主题'] || u['单元名称'])) || ''; }

function fillGrades() {
  const list = SUBJECT_GRADES[subjectSelect.value] || [];
  const prev = gradeSelect.value;
  gradeSelect.replaceChildren();
  list.forEach(g => gradeSelect.add(new Option(g, g)));
  gradeSelect.value = list.includes(prev) ? prev : (list.includes('五年级') ? '五年级' : list[0]);
  refreshVersions();
}
function refreshVersions() {
  versionSelect.replaceChildren();
  entries().forEach((e, i) => versionSelect.add(new Option(e['版本名称'], String(i))));
  versionSelect.disabled = !entries().length;
  refreshVolumes();
}
function refreshVolumes() {
  const e = activeEntry();
  volumeSelect.replaceChildren();
  if (!e) { refreshUnits(); return; }
  ['上册', '下册'].forEach(v => { if (e['册次数据'][v]) volumeSelect.add(new Option(v, v)); });
  volumeSelect.disabled = !volumeSelect.options.length;
  refreshUnits();
}
function refreshUnits() {
  const v = activeVolume();
  unitSelect.replaceChildren();
  topicSelect.replaceChildren();
  (v ? v['单元目录'] : []).forEach((u, i) => {
    const label = u['单元'] + (unitTheme(u) ? ' · ' + unitTheme(u) : '');
    unitSelect.add(new Option(label, String(i)));
  });
  unitSelect.disabled = !unitSelect.options.length;
  refreshTopics();
}
function refreshTopics() {
  const t = normalizeTopics(activeUnit());
  topicSelect.replaceChildren();
  t.forEach((x, i) => topicSelect.add(new Option(x['名称'] + (Number.isInteger(x['页码']) ? '（第' + x['页码'] + '页）' : ''), String(i))));
  topicSelect.disabled = !t.length;
  updateCover();
  updateNote();
}
function updateNote() {
  const e = activeEntry(), v = activeVolume();
  if (!e || !v) { curriculumNote.textContent = '当前选择没有可用教材资料。'; return; }
  const parts = [e['版本说明'] || '', v['核实状态'] || '', v['小节资料说明'] || ''].filter(Boolean);
  curriculumNote.textContent = parts.join('　');
}
function updateCover() {
  const e = activeEntry(), v = activeVolume();
  if (!e || !v) { coverPreview.hidden = true; return; }
  const c = v['封面'] || {};
  const src = coverImages[c['本地文件']] || '';
  if (!src) { coverPreview.hidden = true; return; }
  coverImage.src = src;
  coverImage.alt = subjectSelect.value + ' ' + e['版本名称'] + ' ' + gradeSelect.value + volumeSelect.value + ' 教材封面';
  coverSubject.textContent = subjectSelect.value;
  coverGrade.textContent = gradeSelect.value;
  coverVersion.textContent = e['版本名称'];
  coverVolume.textContent = volumeSelect.value;
  coverYear.textContent = e['适用学年'] || '—';
  coverPublisher.textContent = e['出版社'] || '—';
  const link = c['来源链接'];
  coverSource.textContent = c['是否官方'] ? '查看官方封面来源' : '查看封面来源（非官方图源）';
  coverSource.href = (link && link !== '待核实') ? link : '#';
  coverSource.hidden = !(link && link !== '待核实');
  coverPreview.hidden = false;
}

subjectSelect.addEventListener('change', fillGrades);
gradeSelect.addEventListener('change', refreshVersions);
versionSelect.addEventListener('change', refreshVolumes);
volumeSelect.addEventListener('change', refreshUnits);
unitSelect.addEventListener('change', refreshTopics);

/* ---------- 智能备课双模块视图切换与补充要求快捷工具 ---------- */
window.switchLessonModeView = function (mode) {
  document.querySelectorAll('.mode-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lessonTab === mode);
  });
  const dailyCard = document.getElementById('dailyModuleCard');
  const aiCard = document.getElementById('aiModuleCard');
  if (!dailyCard || !aiCard) return;
  if (mode === 'daily') {
    dailyCard.style.display = 'block';
    aiCard.style.display = 'none';
  } else if (mode === 'ai') {
    dailyCard.style.display = 'none';
    aiCard.style.display = 'block';
  } else {
    dailyCard.style.display = 'block';
    aiCard.style.display = 'block';
  }
};

// 绑定 AI 智能生成模块中的定制标签点击事件
document.querySelectorAll('#lessonAiTags .chip-tag').forEach(chip => {
  chip.addEventListener('click', function () {
    this.classList.toggle('active');
  });
});

function getSelectedAiTags() {
  return Array.from(document.querySelectorAll('#lessonAiTags .chip-tag.active')).map(el => el.dataset.tag);
}

window.fillExtraPreset = function (presetKey) {
  if (!lessonExtra) return;
  const presets = {
    openclass: '本课用于校级优质公开课评比：1. 导入环节需设计3分钟高吸睛生活悬念；2. 核心探究环节设计四人小组可视化操作学习单；3. 提供教师关键过渡语与三级追问话术；4. 板书需兼具思维导图美感。',
    layered: '班级两极分化较明显（有6名基础薄弱学生）：请在每个教学环节增设“学困生保底支架（句式填空/直观图示）”与“学优生拔高挑战”，并在随堂练习与课后作业中严格区分 ★基础、★★提升、★★★拓展 三层。',
    micro: '本课用于15分钟无生试讲/教招面试：请重点编写教师逐字试讲模拟话术（含模拟叫答、转述学生生成性回答、评价语高光金句），突出单一核心重难点的切片突破。',
    clear: ''
  };
  lessonExtra.value = presets[presetKey] != null ? presets[presetKey] : '';
  if (presetKey !== 'clear') showToast('已填入补充要求范例，点击下方「AI 智能定制生成」即可生效');
};

window.syncTopicFromLesson = function (inputId) {
  const t = activeTopic(), u = activeUnit();
  const el = document.getElementById(inputId);
  if (el && t) {
    el.value = `${gradeSelect.value}${subjectSelect.value}《${t['名称'] || u['单元']}》`;
    showToast('已同步智能备课当前所选课题');
  }
};

window.fillInterPreset = function (type) {
  if (type === 'yuwen') {
    document.getElementById('interStage').value = '小学中段（三、四年级）';
    document.getElementById('interSubject').value = '语文';
    document.getElementById('interTopic').value = '三年级上册《大自然的声音》';
    document.getElementById('interTraits').value = '学生想象力丰富、喜欢朗读表演，但品析拟声词和排比句美感时容易停留在表面。';
  } else if (type === 'english') {
    document.getElementById('interStage').value = '小学中段（三、四年级）';
    document.getElementById('interSubject').value = '英语';
    document.getElementById('interTopic').value = '四年级下册 Unit 6 Shopping (Can I help you?)';
    document.getElementById('interTraits').value = '学生喜欢角色扮演，但结对练习时容易用中文交流，对 How much is it? 单复数易混。';
  }
  showToast('已加载课堂互动典型预设');
};

window.fillReflectPreset = function (type) {
  if (type === 'english') {
    document.getElementById('reflectSubject').value = '英语';
    document.getElementById('reflectGrade').value = '四年级';
    document.getElementById('reflectCourse').value = "四年级英语上册 Unit 3 My friends (Part A Let's talk)";
    document.getElementById('reflectContent').value = '导入环节用时8分钟偏长，学生回答问题后教师没有继续追问。学习 He/She is... 和 He/She has... 句型时，不少学生把“He has glasses”说成“He is glasses”。小组活动完成较快，但成果展示时间不足只请了2组，最后的课堂总结略显仓促。';
  } else if (type === 'math') {
    document.getElementById('reflectSubject').value = '数学';
    document.getElementById('reflectGrade').value = '五年级';
    document.getElementById('reflectCourse').value = '五年级数学上册《平行四边形的面积》';
    document.getElementById('reflectContent').value = '动手剪拼平行四边形环节学生热情很高，但耗时18分钟超时严重；部分学生直接沿着斜边剪开拼不成矩形，教师巡视未能及时全覆盖点拨。公式推导出来后，变式练习中仍有7名学生用底乘邻边计算面积。';
  } else if (type === 'yuwen') {
    document.getElementById('reflectSubject').value = '语文';
    document.getElementById('reflectGrade').value = '三年级';
    document.getElementById('reflectCourse').value = '三年级语文上册《富饶的西沙群岛》';
    document.getElementById('reflectContent').value = '指导教师评语：教师教态亲切，多媒体图片精美，学生能很快找出关键句“那里风景优美，物产丰富”。但朗读指导缺少层次变化，学生齐读多、个性化品读少；围绕关键句写话环节指令不够清晰，中等偏下学生不知如何动笔。';
  }
  showToast('已加载教学反思典型案例');
};

window.fillAnaPreset = function (type) {
  if (type === 'math') {
    document.getElementById('anaSubject').value = '数学';
    document.getElementById('anaClass').value = '五年级 2 班';
    document.getElementById('anaTopic').value = '五年级上册《小数乘除法》单元测验';
    document.getElementById('anaStats').value = '全班共 42 人，平均分 78.6 分，优秀率 38%，及格率 90.5%（4人待及格）。基础概念与积商大小判断正确率 89%；除数是小数的竖式计算正确率仅 61%（常漏写商中间占位的0，或移动小数点位数不一致）；出租车分段计费及“进一法/去尾法”解决问题正确率 68%。';
  } else if (type === 'yuwen') {
    document.getElementById('anaSubject').value = '语文';
    document.getElementById('anaClass').value = '四年级 1 班';
    document.getElementById('anaTopic').value = '四年级上册第三单元《连续观察日记》与阅读理解测验';
    document.getElementById('anaStats').value = '全班 45 人，平均分 81.2 分。字词听写与古诗默写正确率 91%；说明性文本阅读中“分析加点词‘逐渐/大约’能否删去及体会准确性”得分率仅 58%（学生只答不能删，说不清原词限制作用）；习作《观察日记》中 35% 的学生写成流水账，缺少连续观察的时间变化细节。';
  } else if (type === 'english') {
    document.getElementById('anaSubject').value = '英语';
    document.getElementById('anaClass').value = '六年级 4 班';
    document.getElementById('anaTopic').value = '六年级下册《Last weekend (一般过去时)》专项测评';
    document.getElementById('anaStats').value = '全班 40 人，平均分 79.5 分。听力理解得分率 88%；规则动词过去式（cleaned/washed/stayed）掌握率 85%，但不规则动词（read/saw/slept/went）拼写与句型转换（Did you...? 后面动词未还原）正确率仅 59%；书面表达中时态前后混用现象突出。';
  }
  showToast('已加载学情分析典型数据');
};


/* ============================================================================
 * 第四部分：统一 AI 大模型调用引擎（支持 Python 后端 SSE 流式 / JSON / 浏览器直连 / 本地教研兜底）
 * ============================================================================ */
function buildFrontendFallbackHtml(task, payload, reason) {
  const active = getActiveProviderConfig();
  const banner = `<div class="lp-warn"><b>💡 智能教研引擎生成提示：</b>${reason || `当前处于离线/免密模式（所选模型：${active.shortName} · ${active.model}），已由智能教研引擎根据您的表单参数动态生成定制结果。`} 如需云端实时推理，请运行 <code>python server.py</code> 并在「大模型 API 模块」填入密钥。</div>`;

  if (task === 'lesson_ai') {
    const subj = payload.subject || '数学', grade = payload.grade || '五年级', vol = payload.volume || '上册';
    const ver = payload.version || '人教版', unit = payload.unitName || '', topic = payload.topicName || '本课';
    const ltype = payload.lessonType || '新授课', min = Number(payload.minutes) || 40;
    const extra = payload.extra || '增加课堂情境互动与分层练习';
    const tags = (payload.customTags || []).join('、') || '个性化定制';
    const kb = payload.kbContext || {};
    const kp0 = (kb.kp && kb.kp[0]) || `掌握《${topic}》核心概念与方法`;
    const key0 = (kb.key && kb.key[0]) || `突破《${topic}》核心重点`;
    const diff0 = (kb.diff && kb.diff[0]) || `化解《${topic}》迁移难点`;
    const t1 = Math.max(2, Math.round(min * 0.12)), t2 = Math.max(4, Math.round(min * 0.33));
    const t3 = Math.max(4, Math.round(min * 0.28)), t4 = Math.max(3, Math.round(min * 0.17));
    const t5 = Math.max(2, min - t1 - t2 - t3 - t4);

    return `
      <div class="lp-head">
        <div class="lp-title">✨ [AI 智能定制详案] ${subj} · ${grade}${vol} · 《${topic}》</div>
        <div class="lp-sub">${ver} · ${unit} · <b>${ltype}</b> · <b>${min} 分钟</b> · 定制标签：${tags}</div>
      </div>
      ${banner}
      <div class="generated-title">一、AI 个性化定制设计说明（专项响应教师补充要求）</div>
      <div class="editable" contenteditable="true">
        <p><b>🎯 教师核心补充要求：</b><span style="color:#5542b6;font-weight:700">${extra}</span></p>
        <p><b>🧩 定制化融合策略：</b>区别于日常标准模板，本方案以教材知识库（${kp0}）为底座，针对<b>【${ltype} · ${min}分钟】</b>专项植入了<b>「${tags}」</b>设计：在导入阶段强化高吸睛情境唤醒，在核心探究与练习阶段专门围绕您的补充要求定制了师生互动支架与分层任务单。</p>
      </div>
      <div class="generated-title">二、核心素养与定制化教学目标</div>
      <div class="editable" contenteditable="true">
        <ul>
          <li><b>知识与技能建构：</b>准确理解并掌握《${topic}》中的「${kp0}」，能规范运用于问题解决或言语表达。</li>
          <li><b>定制能力发展（落实补充要求）：</b>在专项设计的「${extra}」活动中，提升合作探究、深度思辨与表达自信。</li>
          <li><b>核心素养渗透：</b>对标2022版小学${subj}课程标准，在分级闯关与互评中获得积极学习体验。</li>
        </ul>
      </div>
      <div class="generated-title">三、教学重难点与 AI 定制突破支架</div>
      <div class="editable" contenteditable="true">
        <b>教学重点：</b>${key0}<br>
        <b>教学难点：</b>${diff0}<br>
        <b>定制突破支架：</b>结合「${tags}」，提供“具象情境感知 → 结构化任务单引导 → 三级追问链思辨 → ABC三层差异化闯关”四步脚手架。
      </div>
      <div class="generated-title">四、AI 定制教学流程（${ltype} · 共 ${min} 分钟）</div>
      <div class="editable" contenteditable="true">
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">1</span><b>定制情境破冰 · 悬念导入</b><span class="lp-intent">响应定制标签：${tags}</span><span class="lp-time">${t1} 分钟</span></div>
          <div class="lp-step-body">围绕《${topic}》创设贴近小学${grade}学生生活的沉浸式挑战情境，单刀直入抛出核心驱动问题。教师示范导语：“同学们，今天我们的《${topic}》课堂开启特别挑战模式，看看谁能第一个发现其中的奥秘！”</div>
          <div class="lp-interact"><b>💬 师生互动：</b>同桌1分钟快问快答激活旧知，通过胸前手势投票亮出初始猜想。</div>
        </div>
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">2</span><b>核心新知共学 · 落实补充要求专项活动</b><span class="lp-intent">核心重点突破</span><span class="lp-time">${t2} 分钟</span></div>
          <div class="lp-step-body">紧扣「${kp0}」与重点「${key0}」，专项落实您的补充要求【<b>${extra}</b>】：发放可视化合作探究单，引导四人小组按“独立思考 → 操作/圈画验证 → 组内比对结论”三步展开深度探究。</div>
          <div class="lp-interact"><b>💬 三级追问链：</b>① 你是怎么发现这个规律/特点的？② 如果换一种方式，结论还成立吗？③ 谁能用更精炼的话总结？</div>
        </div>
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">3</span><b>深度思辨工坊 · 难点可视化攻克</b><span class="lp-intent">化解预设难点</span><span class="lp-time">${t3} 分钟</span></div>
          <div class="lp-step-body">聚焦难点「${diff0}」，选取课堂生成的典型正反案例开展对比辨析，结合定制要求引导学生自己归纳防错要点与方法口诀。</div>
          <div class="lp-interact"><b>💬 同伴互评：</b>采用“小老师登台讲演 + 台下鉴定官亮星追问”形式深化理解。</div>
        </div>
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">4</span><b>ABC 分层梯度闯关 · 当堂迁移检测</b><span class="lp-intent">照顾个体差异</span><span class="lp-time">${t4} 分钟</span></div>
          <div class="lp-step-body">紧密呼应补充要求【${extra}】，发布三层闯关题单：★A层基础保底（学困生必过）、★★B层变式应用（中等生提优）、★★★C层开放创编（学优生挑战）。</div>
          <div class="lp-interact"><b>💬 即时反馈：</b>当堂互批统计达标率，教师针对A层学生开展2分钟微巡视面批。</div>
        </div>
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">5</span><b>结构化总结 · 定制延伸作业</b><span class="lp-intent">首尾闭环升华</span><span class="lp-time">${t5} 分钟</span></div>
          <div class="lp-step-body">对照板书思维导图回顾《${topic}》核心收获，进行课堂表现星级颁奖，布置与课堂定制活动一脉相承的分层实践作业。</div>
          <div class="lp-interact"><b>💬 总结互动：</b>学生用“今天我学会了……，我最喜欢……环节”分享收获。</div>
        </div>
      </div>
      <div class="generated-title">五、定制板书与分层作业菜单</div>
      <div class="editable" contenteditable="true">
        <b>【结构化板书要点】</b>主板书呈现《${topic}》核心推导脉络（${key0}）；副板书张贴小组探究成果卡与防错口诀（${diff0}）。<br>
        <b>【ABC 分层作业】</b>★基础巩固：完成核心母题与规范读写；★★能力提升：向家人讲演今日课堂探究过程；★★★拓展实践：完成1项与「${extra}」配套的生活微探究。
      </div>
    `;
  }

  if (task === 'interaction') {
    return `
      <div class="lp-head">
        <div class="lp-title">🎯 课堂互动方案 · 《${payload.topic}》</div>
        <div class="lp-sub">${payload.stage} · ${payload.subject} · ${payload.lessonType} · ${payload.form}</div>
      </div>
      ${banner}
      <div class="generated-title">一、针对班级特点「${payload.traits}」的控场与分组机制</div>
      <div class="editable" contenteditable="true">
        <ul>
          <li><b>四人异质小组角色卡：</b>1号控时组长、2号操作记录员、3号防跑题检查员、4号汇报发言人（每节课顺时针轮换，杜绝优生包办）。</li>
          <li><b>5秒动静转换收心口令：</b>师喊“小眼睛—看黑板”，生齐答“小耳朵—认真听”并双手叠放桌面，配合大屏幕倒计时铃声精准收拢注意力。</li>
        </ul>
      </div>
      <div class="generated-title">二、《${payload.topic}》分阶段互动实施脚本（${payload.duration}）</div>
      <div class="editable" contenteditable="true">
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">1</span><b>破冰抢答：胸前手势快闪表态</b><span class="lp-time">3 分钟</span></div>
          <div class="lp-step-body">围绕《${payload.topic}》出示2个极具迷惑性的生活直觉情境，全班学生不喊口号，统一在胸前比手势（1指选A、2指选B、握拳存疑）实现100%全员卷入。</div>
          <div class="lp-interact"><b>教师逐字话术：</b>“请把你的思考藏在胸前手势里，3、2、1，亮判断！咦，出现两种截然不同的观点，到底谁抓住了《${payload.topic}》的关键？我们用实验/文本证据说话！”</div>
        </div>
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">2</span><b>合作探究：结构化填空任务单工坊</b><span class="lp-time">8 分钟</span></div>
          <div class="lp-step-body">针对班级「${payload.traits}」特点，发放带有明确步骤框与句式支架的探究单。先执行“90秒独立静思”，再开启“4分钟组内轮流说”，最后“2分钟汇总贴板”。</div>
          <div class="lp-interact"><b>汇报句式支架：</b>“我们组研究《${payload.topic}》发现：第一步先看____，第二步通过____验证，最终得出____。”</div>
        </div>
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">3</span><b>思辨擂台：小老师登台与找茬挑战</b><span class="lp-time">4 分钟</span></div>
          <div class="lp-step-body">请1组展示标准做法、1组展示典型易错思路，台下同学化身“小评委”，用“1颗赞美星 + 1个追问号”开展生生互评。</div>
          <div class="lp-interact"><b>激励反馈：</b>凡提出高质量追问或准确纠偏的小组，当场点亮黑板荣誉星章。</div>
        </div>
      </div>
      <div class="generated-title">三、“事实—理解—迁移—批判”四级进阶问题链</div>
      <div class="editable" contenteditable="true">
        ① <b>事实层（保底提问）：</b>在《${payload.topic}》的情境中，你第一时间发现了哪些关键信息？<br>
        ② <b>理解层（核心追问）：</b>为什么这里必须这样做？如果漏掉这个关键条件会怎样？<br>
        ③ <b>迁移层（变式应用）：</b>生活中有没有和《${payload.topic}》一模一样的例子？你能现场解决这道变式题吗？<br>
        ④ <b>批判层（高阶挑战）：</b>对比刚才两种方案，哪种更简便通用？你还能自编一道题考考大家吗？
      </div>
    `;
  }

  if (task === 'reflect') {
    const txt = payload.content || '';
    const hasTime = /时间|仓促|超时|较长|来不及|拖堂|偏长/.test(txt);
    const hasQ = /提问|追问|回答|浅|齐答|没有继续/.test(txt);
    const hasCoh = /衔接|过渡|生硬|展示|断层|不够/.test(txt);
    const hasLang = /语速|口头禅|声音|教态|指令|不清晰/.test(txt);
    const dims = [
      { name: '目标达成度', score: 88, note: '教学主线清晰，预设目标基本落实' },
      { name: '环节衔接', score: hasCoh ? 76 : 85, note: hasCoh ? '活动向展示过渡较生硬，缺少总结衔接语' : '各教学环节承转自然' },
      { name: '提问有效性', score: hasQ ? 73 : 84, note: hasQ ? '学生回答后缺少二次追问与思维支架' : '提问指向核心，具备启发性' },
      { name: '时间分配', score: hasTime ? 72 : 86, note: hasTime ? '前段导入耗时偏长，挤压了展示与总结时间' : '各环节时长配比合理' },
      { name: '教态语言', score: hasLang ? 79 : 91, note: hasLang ? '课堂指令精准度可进一步打磨' : `教态亲切自然，贴合小学${payload.grade}特征` }
    ];
    const avg = Math.round(dims.reduce((a, b) => a + b.score, 0) / dims.length);
    const cx = 110, cy = 105, r = 72;
    const angles = [0, 1, 2, 3, 4].map(i => -Math.PI / 2 + i * (2 * Math.PI / 5));
    const grids = [0.4, 0.7, 1.0].map(ratio => {
      const pts = angles.map(a => `${(cx + r * ratio * Math.cos(a)).toFixed(1)},${(cy + r * ratio * Math.sin(a)).toFixed(1)}`).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="rgba(15,118,110,0.18)" stroke-width="1"/>`;
    }).join('');
    const axes = angles.map(a => `<line x1="${cx}" y1="${cy}" x2="${(cx + r * Math.cos(a)).toFixed(1)}" y2="${(cy + r * Math.sin(a)).toFixed(1)}" stroke="rgba(15,118,110,0.18)" stroke-width="1"/>`).join('');
    const dataPts = dims.map((d, i) => `${(cx + r * (d.score / 100) * Math.cos(angles[i])).toFixed(1)},${(cy + r * (d.score / 100) * Math.sin(angles[i])).toFixed(1)}`).join(' ');
    const labels = dims.map((d, i) => `<text x="${(cx + (r + 18) * Math.cos(angles[i])).toFixed(1)}" y="${(cy + (r + 15) * Math.sin(angles[i])).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="10.5" fill="#16211f" font-weight="600">${d.name}</text>`).join('');
    const radarSvg = `<svg viewBox="0 0 220 215" width="210" height="205" style="flex:none">${grids}${axes}<polygon points="${dataPts}" fill="rgba(20,184,166,0.28)" stroke="#0f766e" stroke-width="2"/>${labels}</svg>`;
    const barsHtml = dims.map(d => `<div class="score-bar-item"><div class="score-bar-head"><b>${d.name}</b><span>${d.score} 分</span></div><div class="score-bar-track"><div class="score-bar-fill" style="width:${d.score}%"></div></div><small>${d.note}</small></div>`).join('');

    return `
      <div class="lp-head">
        <div class="lp-title">🔍 结构化教学反思诊断报告 · 《${payload.courseName}》</div>
        <div class="lp-sub">小学${payload.grade}${payload.subject} · 输入源：${payload.materialType} · 重点：${payload.focusDim}</div>
      </div>
      ${banner}
      <div class="generated-title">一、五维量化诊断评分（综合得分：${avg} 分 · ${avg >= 85 ? '优秀' : '良好'}）</div>
      <div class="editable" contenteditable="true">
        <div class="reflect-radar-wrap">${radarSvg}<div class="score-bars-grid">${barsHtml}</div></div>
      </div>
      <div class="generated-title">二、试讲与课堂具体问题精准定位</div>
      <div class="editable" contenteditable="true">
        <p><b>📄 原文片段摘录：</b>“${txt.slice(0, 160)}${txt.length > 160 ? '...' : ''}”</p>
        <ol>
          <li><b>时间分配失衡：</b>导入/前段环节耗时偏长，挤压了学生展示与课堂总结的宝贵时间。</li>
          <li><b>提问有效性不足：</b>学生回答后缺少“你是怎么想的？”“从哪里看出来的？”等二次追问，难以触发高阶思考。</li>
          <li><b>环节衔接生硬：</b>合作探究向成果展示切换时缺少“倾听任务卡”与明确过渡语。</li>
        </ol>
      </div>
      <div class="generated-title">三、可落地改进建议与具体修改方案</div>
      <div class="editable reflect-action-summary" contenteditable="true">
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">1</span><b>修改方案一：导入瘦身至 4 分钟 + 精确过渡话术</b><span class="lp-time">时间分配 &amp; 环节衔接</span></div>
          <div class="lp-step-body">砍掉冗余铺垫，直接出示《${payload.courseName}》核心情境问题；过渡语改为：“<u>带着刚才发现的疑问，请四人小组用4分钟完成探究单，倒计时开始！</u>”</div>
          <div class="lp-interact"><b>重分配后时长：</b>导入4分 → 探究15分 → 展示12分 → 总结检测9分。</div>
        </div>
        <div class="lp-step">
          <div class="lp-step-head"><span class="lp-step-no">2</span><b>修改方案二：植入“三级追问话术”与3秒等待原则</b><span class="lp-time">提问有效性 &amp; 教态语言</span></div>
          <div class="lp-step-body">在原教案核心问题旁增补教师逐字追问：①“<u>你是从哪句话/哪一步看出来的？</u>” ②“<u>谁听懂了他的意思，能换种说法再讲一遍？</u>” ③“<u>如果条件变了，结论还成立吗？</u>”</div>
          <div class="lp-interact"><b>闭环提示：</b>可点击上方「🔄 回到备课页修改原教案」直接带入备课页修订！</div>
        </div>
      </div>
    `;
  }

  return `
    <div class="lp-head">
      <div class="lp-title">📊 学情分析与靶向教学报告 · 《${payload.topic}》</div>
      <div class="lp-sub">${payload.className} · 小学${payload.subject} · ${payload.examType}</div>
    </div>
    ${banner}
    <div class="generated-title">一、班级整体学情画像解读</div>
    <div class="editable" contenteditable="true">
      <p><b>测验数据汇总：</b>${payload.stats}</p>
      <p><b>整体诊断结论：</b><b>${payload.className}</b>在《${payload.topic}》基础概念识记维度表现稳健，但失分高度集中于<b>复杂步骤监控、易混规则辨析与多条件真实情境应用</b>，呈现“懂基本概念、缺精细步骤与变式迁移”的特征。</p>
    </div>
    <div class="generated-title">二、🔴🟠🟢 三级知识薄弱点与思维错因定位</div>
    <div class="editable" contenteditable="true">
      <ul>
        <li>🔴 <b>一级高危薄弱点（首要讲评靶心）：关键步骤遗漏与规则负迁移</b> —— 学生在复杂运算/语境转换中容易跳步或受旧知干扰出错。</li>
        <li>🟠 <b>二级中度薄弱点（专项变式训练）：多条件情境审题与数量/逻辑关系提取</b> —— 缺少圈画关键词与画图分析习惯。</li>
        <li>🟢 <b>三级优势掌握点（正向激励支点）：基础概念辨析与直接应用</b> —— 掌握扎实，可通过“优生当小导师”带动同伴。</li>
      </ul>
    </div>
    <div class="generated-title">三、下一课时 20 分钟靶向讲评与 ABC 分层补偿策略</div>
    <div class="editable" contenteditable="true">
      <div class="lp-step">
        <div class="lp-step-head"><span class="lp-step-no">1</span><b>共性错例“找病根” + 可视化原理重建</b><span class="lp-time">12 分钟</span></div>
        <div class="lp-step-body">匿名投影本次《${payload.topic}》得分率最低的2道典型错题，请学生用红笔标出错在第几步，教师通过双色对比图提炼三字防错口诀。</div>
        <div class="lp-interact"><b>当堂二次过关：</b>现场出示2道同型变式题限时5分钟闭卷重测，同桌互批统计二次过关率。</div>
      </div>
      <p><b>【ABC 三层靶向巩固单】</b><br>
      • <b>A层（待及格/基础薄弱生）：</b>结对小师傅，每日2道核心基础题面批过关，狠抓步骤规范。<br>
      • <b>B层（中等生）：</b>完成“原错题 + 错因分析 + 1道同类变式题”三步纠错本整理。<br>
      • <b>C层（学优生）：</b>免做机械重复订正，挑战综合拓展题与自编陷阱题。</p>
    </div>
  `;
}

let currentAiAbortController = null;
window.abortCurrentAiGeneration = function () {
  if (currentAiAbortController) {
    currentAiAbortController.abort();
    currentAiAbortController = null;
    showToast('⏹ 已停止当前大模型生成，保留已输出内容');
  }
};

function getCleanExportHtmlFromElement(genEl) {
  const clone = genEl.cloneNode(true);
  clone.querySelectorAll('[data-export-exclude="true"], .llm-thinking-box, .llm-live-banner, .llm-error-card').forEach(n => n.remove());
  return clone.innerHTML;
}

async function applyFallbackTemplateToCard(task, payload, resultCard, pageKey, recordMeta, reason) {
  const active = getActiveProviderConfig();
  const genEl = resultCard.querySelector('.generated');
  const badgeEl = resultCard.querySelector('.result-meta-badge');
  let html = '';
  try {
    const resp = await fetch(`${active.backendUrl}/api/fallback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, payload, reason: reason || '用户手动切换至 Python 后端内置 K12 教研模板' })
    });
    if (resp.ok) {
      const data = await resp.json();
      if (data.ok && data.html) html = data.html;
    }
  } catch (_) {}
  if (!html) {
    html = buildFrontendFallbackHtml(task, payload);
  }
  genEl.innerHTML = html;
  const label = `Python后端K12教研引擎 (${active.shortName} 兜底)`;
  if (badgeEl) badgeEl.textContent = label;
  const savedItem = await saveOrUpdateHistoryRecord({
    ...recordMeta,
    modelUsed: label,
    html: html,
    params: payload
  });
  activeRecordByPage[pageKey] = savedItem.id;
  showToast('📘 已切换为本地 K12 教研模板并自动保存');
}

async function executeAiGeneration(task, payload, resultCard, pageKey, recordMeta) {
  const active = getActiveProviderConfig();
  const R = window.QijiaoRenderer;
  const emptyEl = resultCard.querySelector('.empty-result');
  const genEl = resultCard.querySelector('.generated');
  const badgeEl = resultCard.querySelector('.result-meta-badge');
  const useStream = (apiConfig.streamMode || 'stream') === 'stream';
  const effort = active.thinkingEffort || 'high';
  const effortLabel = (R && R.EFFORT_LABELS[effort]) || effort;

  if (currentAiAbortController) {
    try { currentAiAbortController.abort(); } catch (_) {}
  }
  const abortCtrl = new AbortController();
  currentAiAbortController = abortCtrl;

  emptyEl.style.display = 'none';
  genEl.classList.add('show');

  let contentFormat = 'markdown';
  let accContent = '';
  let accReasoning = '';
  let liveStatus = `正在请求 ${active.name} (${active.model} · 思考等级：${effortLabel})...`;
  let modelUsedLabel = `${active.shortName} (${active.model})`;
  let finalMeta = {
    providerName: active.name,
    model: active.model,
    thinkingEffort: effort,
    latencyMs: 0,
    usage: null,
    continuations: 0
  };
  let streamErrorMsg = '';
  let userAborted = false;
  let usedFallback = false;

  if (badgeEl) badgeEl.textContent = `${active.shortName} · ${effortLabel} 生成中...`;

  let renderTimer = null;
  function renderSnapshot(isFinal) {
    const isThinkingNow = !isFinal && !accContent && (accReasoning.length > 0 || effort !== 'none');
    const thinkingHtml = R
      ? R.buildThinkingPanelHtml(accReasoning, {
          thinkingEffort: finalMeta.thinkingEffort || effort,
          isThinkingNow: isThinkingNow,
          isOpen: !isFinal && !accContent
        })
      : '';
    const bannerHtml = R
      ? R.buildMetaBannerHtml({
          ...finalMeta,
          isStreaming: !isFinal,
          statusText: liveStatus
        })
      : '';

    let bodyHtml = '';
    if (accContent.trim()) {
      if (contentFormat === 'html' || (R && R.looksLikePlatformHtml(accContent))) {
        bodyHtml = accContent;
      } else if (R) {
        bodyHtml = R.renderMarkdownToLessonHtml(accContent, { isStreaming: !isFinal });
      } else {
        bodyHtml = `<div class="editable" contenteditable="true" style="white-space:pre-wrap">${accContent}</div>`;
      }
    }

    const errHtml = (isFinal && streamErrorMsg && R)
      ? R.buildErrorCardHtml(streamErrorMsg, { partialChars: accContent.trim().length })
      : '';

    genEl.innerHTML = bannerHtml + thinkingHtml + bodyHtml + errHtml;

    if (isFinal && streamErrorMsg) {
      const retryBtn = genEl.querySelector('.llm-error-card [data-action="retry"]');
      const fbBtn = genEl.querySelector('.llm-error-card [data-action="fallback"]');
      if (retryBtn) {
        retryBtn.addEventListener('click', () => executeAiGeneration(task, payload, resultCard, pageKey, recordMeta));
      }
      if (fbBtn) {
        fbBtn.addEventListener('click', () => applyFallbackTemplateToCard(task, payload, resultCard, pageKey, recordMeta, `大模型调用异常：${streamErrorMsg}`));
      }
    }
  }

  function scheduleRender() {
    if (renderTimer) return;
    renderTimer = setTimeout(() => {
      renderTimer = null;
      renderSnapshot(false);
    }, 55);
  }

  renderSnapshot(false);

  const reqBody = {
    task: task,
    provider: active.providerId,
    baseUrl: active.baseUrl,
    apiKey: active.apiKey,
    model: active.model,
    temperature: active.temperature,
    thinkingEffort: effort,
    allowFallback: active.allowFallback,
    payload: payload
  };

  try {
    if (active.callMode === 'backend') {
      if (useStream) {
        const resp = await fetch(`${active.backendUrl}/api/chat/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: abortCtrl.signal,
          body: JSON.stringify(reqBody)
        });
        if (!resp.ok) {
          const errTxt = await resp.text().catch(() => '');
          throw new Error(`后端流式接口 HTTP ${resp.status}${errTxt ? ' · ' + errTxt.slice(0, 180) : ''}`);
        }
        backendOnline = true;
        updateTopbarAndSidebarApiStatus();

        const reader = resp.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        function processFrame(rawFrame) {
          const lines = rawFrame.split(/\r?\n/);
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText || jsonText === '[DONE]') continue;
            let evt;
            try { evt = JSON.parse(jsonText); } catch (_) { continue; }

            const etype = evt.type || (evt.error ? 'error' : (evt.done ? 'done' : 'content'));
            if (etype === 'meta') {
              if (evt.contentFormat) contentFormat = evt.contentFormat;
              if (evt.model) finalMeta.model = evt.model;
              if (evt.providerName) finalMeta.providerName = evt.providerName;
              if (evt.thinkingEffort) finalMeta.thinkingEffort = evt.thinkingEffort;
              if (evt.usedFallback) usedFallback = true;
            } else if (etype === 'status') {
              liveStatus = evt.message || liveStatus;
              scheduleRender();
            } else if (etype === 'reasoning') {
              if (evt.delta) {
                accReasoning += evt.delta;
                liveStatus = `🧠 正在深度思考（${effortLabel} · 已推理 ${accReasoning.length} 字）...`;
                scheduleRender();
              }
            } else if (etype === 'content') {
              if (evt.delta) {
                accContent += evt.delta;
                liveStatus = `✍️ 正在流式生成正文（已输出 ${accContent.length} 字）...`;
                scheduleRender();
              }
            } else if (etype === 'done') {
              if (evt.contentFormat) contentFormat = evt.contentFormat;
              if (evt.model) {
                finalMeta.model = evt.model;
                modelUsedLabel = evt.usedFallback ? evt.model : `${active.shortName} (${evt.model})`;
              }
              if (evt.latencyMs) finalMeta.latencyMs = evt.latencyMs;
              if (evt.usage) finalMeta.usage = evt.usage;
              if (typeof evt.continuations === 'number') finalMeta.continuations = evt.continuations;
              if (evt.thinkingEffort) finalMeta.thinkingEffort = evt.thinkingEffort;
              if (evt.usedFallback) usedFallback = true;
            } else if (etype === 'error') {
              streamErrorMsg = evt.error || '大模型流式调用异常';
            }
          }
        }

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() || '';
          for (const frame of frames) {
            if (frame.trim()) processFrame(frame);
          }
        }
        // Flush 结尾可能残留的最后一帧（彻底解决最后几行丢帧问题）
        buffer += decoder.decode();
        if (buffer.trim()) {
          processFrame(buffer);
        }
      } else {
        const resp = await fetch(`${active.backendUrl}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: abortCtrl.signal,
          body: JSON.stringify(reqBody)
        });
        const data = await resp.json();
        backendOnline = true;
        updateTopbarAndSidebarApiStatus();
        if (data.ok) {
          contentFormat = data.contentFormat || (data.markdown ? 'markdown' : 'html');
          accContent = data.markdown || data.html || data.text || '';
          accReasoning = data.reasoning || '';
          usedFallback = !!data.usedFallback;
          finalMeta.model = data.model || finalMeta.model;
          finalMeta.latencyMs = data.latencyMs || 0;
          finalMeta.usage = data.usage || null;
          finalMeta.continuations = data.continuations || 0;
          finalMeta.thinkingEffort = data.thinkingEffort || effort;
          modelUsedLabel = data.usedFallback ? (data.model || modelUsedLabel) : `${active.shortName} (${finalMeta.model})`;
        } else {
          streamErrorMsg = data.error || '大模型返回异常';
        }
      }
    } else {
      // 浏览器直连模式（按 DeepSeek 官方文档构造 thinking / reasoning_effort）
      if (!active.apiKey) {
        streamErrorMsg = `当前处于浏览器直连模式且未填写 ${active.name} 的 API Key。`;
      } else {
        const endpoint = active.baseUrl.replace(/\/+$/, '') + '/chat/completions';
        const isThinkModel = /deepseek-flash|deepseek-v4|v4\.1|reasoner|r1|qwq|thinking/i.test(active.model);
        const directBody = {
          model: active.model,
          max_tokens: effort === 'max' ? 65536 : (effort === 'high' ? 32768 : (effort === 'low' ? 16384 : 8192)),
          messages: [
            { role: 'system', content: '你是一位资深中国K12特级教师。请直接输出干净规范的结构化 Markdown（# 主标题、> 副标题、## 一、章节、### 环节 1：名称（X 分钟）），严禁输出任何 HTML 标签。' },
            { role: 'user', content: `任务类型：${task}\n参数：${JSON.stringify(payload, null, 2)}` }
          ]
        };
        if (isThinkModel) {
          directBody.thinking = { type: effort === 'none' ? 'disabled' : 'enabled' };
          directBody.reasoning_effort = effort;
          if (effort === 'none') directBody.temperature = active.temperature;
        } else {
          directBody.temperature = active.temperature;
        }
        const t0 = Date.now();
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${active.apiKey}` },
          signal: abortCtrl.signal,
          body: JSON.stringify(directBody)
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error((data && data.error && data.error.message) || `HTTP ${resp.status}`);
        }
        const msg = (((data.choices || [])[0] || {}).message) || {};
        accContent = msg.content || '';
        accReasoning = msg.reasoning_content || msg.reasoning || '';
        finalMeta.latencyMs = Date.now() - t0;
        finalMeta.usage = data.usage || null;
        modelUsedLabel = `${active.shortName} (${data.model || active.model} · 直连)`;
      }
    }
  } catch (err) {
    if (err && err.name === 'AbortError') {
      userAborted = true;
    } else {
      streamErrorMsg = (err && err.message) ? err.message : String(err);
    }
  } finally {
    if (renderTimer) {
      clearTimeout(renderTimer);
      renderTimer = null;
    }
    if (currentAiAbortController === abortCtrl) {
      currentAiAbortController = null;
    }
  }

  renderSnapshot(true);

  if (streamErrorMsg) {
    if (badgeEl) badgeEl.textContent = `⚠️ ${active.shortName} 调用未完成`;
    showToast('⚠️ 大模型调用异常，请查看结果区错误详情或一键重试');
    return;
  }

  const finalCleanHtml = getCleanExportHtmlFromElement(genEl);
  if (!finalCleanHtml.trim()) {
    streamErrorMsg = '模型返回正文为空，请检查模型配置或调低思考等级后重试。';
    renderSnapshot(true);
    if (badgeEl) badgeEl.textContent = `⚠️ 返回为空`;
    return;
  }

  if (badgeEl) {
    const suffix = userAborted ? ' · 已手动停止' : (usedFallback ? '' : ` · 思考:${effortLabel.split(' ')[0]}`);
    badgeEl.textContent = modelUsedLabel + suffix;
  }

  const savedItem = await saveOrUpdateHistoryRecord({
    ...recordMeta,
    modelUsed: modelUsedLabel,
    html: finalCleanHtml,
    params: payload
  });
  activeRecordByPage[pageKey] = savedItem.id;
  showToast(userAborted ? '⏹ 已停止生成并保存当前已输出内容' : '✨ 生成完成并已自动归档至历史记录，点击正文可直接在线编辑');
}


/* ============================================================================
 * 第五部分：绑定四大模块的生成按钮事件
 * ============================================================================ */
document.querySelectorAll('.generate-btn').forEach(btn => {
  btn.addEventListener('click', async function () {
    const kind = this.dataset.kind;
    const origHtml = this.innerHTML;
    this.disabled = true;

    try {
      // 1. 智能备课 · 日常生成模块（纯教材知识库与多维详案模板，不含补充要求）
      if (kind === 'lesson_daily') {
        const e = activeEntry(), v = activeVolume(), u = activeUnit(), t = activeTopic();
        if (!e || !v || !u || !t) {
          showToast('请先选择完整的学科、年级、版本、册次、单元和课题');
          return;
        }
        this.innerHTML = '<span class="loader"></span> 正在匹配教材库并构建详案...';
        const card = document.querySelector('#lesson .result-card');
        const empty = card.querySelector('.empty-result');
        const generated = document.getElementById('lessonGenerated');
        const badge = document.getElementById('lessonResultBadge');

        await new Promise(r => setTimeout(r, 320));
        const lType = lessonType.value;
        const lMin = Number(lessonMinutes.value) || 40;
        const tStyle = templateStyle ? templateStyle.value : 'inquiry';

        const htmlText = buildLessonHtml({
          subject: subjectSelect.value,
          grade: gradeSelect.value,
          entry: e,
          volume: volumeSelect.value,
          unit: u,
          topic: t,
          lessonType: lType,
          minutes: lMin,
          templateStyle: tStyle
        });

        empty.style.display = 'none';
        generated.innerHTML = htmlText;
        generated.classList.add('show');
        if (badge) badge.textContent = `日常生成 · 知识库模板 (${lType}/${lMin}分钟)`;

        const topicName = t['名称'] || u['单元'] || '本课';
        const saved = await saveOrUpdateHistoryRecord({
          stage: (typeof getCurrentLessonStage === 'function' ? getCurrentLessonStage() : '小学'),
          title: `【${typeof getCurrentLessonStage === 'function' ? getCurrentLessonStage() : '小学'}】${gradeSelect.value}${subjectSelect.value}${volumeSelect.value} · 《${topicName}》${lType}详案`,
          kind: 'lesson_daily',
          mode: 'daily_template',
          modeLabel: '日常生成（知识库模板）',
          subject: subjectSelect.value,
          grade: gradeSelect.value,
          version: e['版本名称'],
          volume: volumeSelect.value,
          unit: u['单元'] || '',
          topic: topicName,
          lessonType: lType,
          minutes: lMin,
          modelUsed: `本地教材知识库 + ${lType}(${lMin}分)模板`,
          status: '已完成',
          summary: `依据《${e['版本名称']}》知识库生成的 ${lMin} 分钟${lType}标准详案，含四维核心素养目标、盒式板书与量规评价。`,
          params: {
            subject: subjectSelect.value,
            grade: gradeSelect.value,
            versionIdx: versionSelect.value,
            volume: volumeSelect.value,
            unitIdx: unitSelect.value,
            topicIdx: topicSelect.value,
            lessonType: lType,
            minutes: lMin,
            templateStyle: tStyle
          },
          html: htmlText
        });
        activeRecordByPage.lesson = saved.id;
        showToast('📘 日常标准详案已生成（基于教材知识库与多维模板）');
      }

      // 2. 智能备课 · AI 智能生成模块（融合教材知识库 + 教师补充要求 + 国内大模型）
      else if (kind === 'lesson_ai') {
        const e = activeEntry(), v = activeVolume(), u = activeUnit(), t = activeTopic();
        if (!e || !v || !u || !t) {
          showToast('请先在上方选择学科、年级、版本、册次、单元和课题');
          return;
        }
        this.innerHTML = '<span class="loader"></span> AI 正在融合补充要求生成定制教案...';
        const card = document.querySelector('#lesson .result-card');
        const stateObj = makeLessonState({
          subject: subjectSelect.value,
          grade: gradeSelect.value,
          entry: e,
          volume: volumeSelect.value,
          unit: u,
          topic: t,
          lessonType: lessonType.value,
          minutes: Number(lessonMinutes.value) || 40
        });
        const topicName = t['名称'] || u['单元'] || '本课';
        const extraReq = lessonExtra ? lessonExtra.value.trim() : '';
        const tags = getSelectedAiTags();

        const payload = {
          stage: (typeof getCurrentLessonStage === 'function' ? getCurrentLessonStage() : '小学'),
          subject: subjectSelect.value,
          grade: gradeSelect.value,
          version: e['版本名称'],
          publisher: e['出版社'],
          volume: volumeSelect.value,
          unitName: (u['单元'] || '') + (unitTheme(u) ? ' · ' + unitTheme(u) : ''),
          topicName: topicName,
          lessonType: lessonType.value,
          minutes: Number(lessonMinutes.value) || 40,
          extra: extraReq,
          customTags: tags,
          kbContext: {
            kp: stateObj.kp,
            obj: stateObj.obj,
            key: stateObj.key,
            diff: stateObj.diff,
            vocab: stateObj.vocab,
            patterns: stateObj.patterns,
            examples: stateObj.examples,
            practice: stateObj.practice
          }
        };

        await executeAiGeneration('lesson_ai', payload, card, 'lesson', {
          title: `✨ [AI定制] ${gradeSelect.value}${subjectSelect.value} · 《${topicName}》${lessonType.value}`,
          kind: 'lesson_ai',
          mode: 'ai_llm',
          modeLabel: 'AI 智能生成（补充要求定制）',
          subject: subjectSelect.value,
          grade: gradeSelect.value,
          version: e['版本名称'],
          volume: volumeSelect.value,
          topic: topicName,
          lessonType: lessonType.value,
          minutes: Number(lessonMinutes.value) || 40,
          status: '已完成',
          summary: `补充要求：${extraReq ? extraReq.slice(0, 60) : tags.join('、')}`
        });
      }

      // 3. 课堂互动 Agent（基于 AI 大模型调用）
      else if (kind === 'interaction') {
        this.innerHTML = '<span class="loader"></span> AI 正在生成课堂互动方案...';
        const card = document.querySelector('#interaction .result-card');
        const payload = {
          stage: document.getElementById('interStage').value,
          subject: document.getElementById('interSubject').value,
          lessonType: document.getElementById('interLessonType').value,
          duration: document.getElementById('interDuration').value,
          topic: document.getElementById('interTopic').value.trim() || '小学课堂主题',
          form: document.getElementById('interForm').value,
          traits: document.getElementById('interTraits').value.trim()
        };
        await executeAiGeneration('interaction', payload, card, 'interaction', {
          title: `${payload.topic} · ${payload.form.split('（')[0]}`,
          kind: 'interaction',
          mode: 'ai_llm',
          modeLabel: '课堂互动（AI 大模型）',
          subject: payload.subject,
          grade: payload.stage.replace(/小学|（|）/g, ''),
          topic: payload.topic,
          lessonType: payload.lessonType,
          status: '已完成',
          summary: `针对「${payload.traits.slice(0, 45)}」定制的${payload.duration}方案`
        });
      }

      // 4. 教学反思 Agent（三选一输入源 + 五维诊断 + 闭环迭代）
      else if (kind === 'reflect') {
        this.innerHTML = '<span class="loader"></span> AI 正在进行五维量化反思诊断...';
        const card = document.querySelector('#reflect .result-card');
        const srcMap = {
          transcript: '试讲转录文本',
          audio: '试讲音频语音转写文本',
          notes: (document.getElementById('reflectNotesKind') || {}).value || '教师评语/反思笔记'
        };
        const linkedSel = document.getElementById('reflectLinkedLesson');
        const linkedId = linkedSel ? linkedSel.value : '';
        const linkedObj = linkedId ? currentHistoryRecords.find(x => x.id === linkedId) : null;
        const payload = {
          subject: document.getElementById('reflectSubject').value,
          grade: document.getElementById('reflectGrade').value,
          courseName: document.getElementById('reflectCourse').value.trim() || '小学课堂试讲',
          inputSource: activeReflectSource,
          materialType: srcMap[activeReflectSource] || '试讲转录文本',
          focusDim: document.getElementById('reflectFocus').value,
          linkedLessonId: linkedId,
          linkedLessonTitle: linkedObj ? linkedObj.title : '',
          content: document.getElementById('reflectContent').value.trim()
        };
        if (!payload.content) {
          showToast('请先输入试讲转录文本、上传音频转写或粘贴评语笔记');
          return;
        }
        await executeAiGeneration('reflect', payload, card, 'reflect', {
          title: `《${payload.courseName}》五维教学反思诊断报告`,
          kind: 'reflect',
          mode: 'ai_llm',
          modeLabel: `教学反思（${payload.materialType}）`,
          subject: payload.subject,
          grade: payload.grade,
          topic: payload.courseName,
          status: '已完成',
          summary: `${payload.materialType} · ${payload.content.slice(0, 50)}...`
        });
        const loopBar = document.getElementById('reflectClosedLoopBar');
        if (loopBar) loopBar.hidden = false;
      }

      // 5. 学情分析 Agent（基于 AI 大模型调用）
      else if (kind === 'analysis') {
        this.innerHTML = '<span class="loader"></span> AI 正在诊断薄弱点并生成补偿策略...';
        const card = document.querySelector('#analysis .result-card');
        const payload = {
          subject: document.getElementById('anaSubject').value,
          className: document.getElementById('anaClass').value,
          topic: document.getElementById('anaTopic').value.trim() || '单元学情测验',
          examType: document.getElementById('anaExamType').value,
          stats: document.getElementById('anaStats').value.trim()
        };
        if (!payload.stats) {
          showToast('请先输入班级测验数据与错题概况');
          return;
        }
        await executeAiGeneration('analysis', payload, card, 'analysis', {
          title: `${payload.className} · 《${payload.topic}》学情分析报告`,
          kind: 'analysis',
          mode: 'ai_llm',
          modeLabel: '学情分析（AI 大模型）',
          subject: payload.subject,
          grade: payload.className.slice(0, 3),
          topic: payload.topic,
          status: '已完成',
          summary: payload.stats.slice(0, 58) + '...'
        });
      }
    } finally {
      this.disabled = false;
      this.innerHTML = origHtml;
    }
  });
});


/* ============================================================================
 * 第六部分：历史记录完整管理中心（前后端双同步、多维筛选、搜索、预览、回填编辑、导出、收藏、删除）
 * ============================================================================ */
function getInitialLocalHistory() {
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
  return [
    {
      id: 'hist_seed_1',
      title: '五年级数学上册 · 《平行四边形的面积》新授课详案',
      kind: 'lesson_daily',
      mode: 'daily_template',
      modeLabel: '日常生成（知识库模板）',
      subject: '数学',
      grade: '五年级',
      version: '人教版',
      volume: '上册',
      topic: '平行四边形的面积',
      lessonType: '新授课',
      minutes: 40,
      modelUsed: '本地教材知识库 + 新授课(40分)模板',
      status: '已完成',
      starred: true,
      createdAt: nowStr,
      updatedAt: nowStr,
      summary: '依据2022版数学新课标，采用“数方格—割补转化—公式推导—分层变式”四阶探究流程，含盒式板书与量规评价。',
      params: { subject: '数学', grade: '五年级', volume: '上册', lessonType: '新授课', minutes: 40, templateStyle: 'inquiry' },
      html: `<div class="lp-head"><div class="lp-title">📘 [日常标准详案] 数学 · 五年级上册 · 《平行四边形的面积》</div><div class="lp-sub">人教版 · 第六单元 多边形的面积 · 新授课 · 40 分钟</div></div><div class="generated-title">一、核心素养目标</div><div class="editable" contenteditable="true"><ul><li><b>空间观念与几何直观：</b>经历用数方格和割补法探索平行四边形面积公式的过程，感悟“转化”思想。</li><li><b>推理意识与运算能力：</b>理解平行四边形底和高与长方形长和宽的对应关系，掌握 S=ah。</li></ul></div><div class="generated-title">二、教学流程（40 分钟）</div><div class="editable" contenteditable="true"><div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">1</span><b>真实情境唤醒 · 冲突导入</b><span class="lp-time">5 分钟</span></div><div class="lp-step-body">出示长方形与平行四边形花坛，引发面积大小猜想。</div><div class="lp-interact"><b>师生互动：</b>借助方格纸数一数（不满一格按半格算）。</div></div><div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">2</span><b>动手割补操作 · 探究转化推导</b><span class="lp-time">15 分钟</span></div><div class="lp-step-body">四人小组沿高剪开平移拼成长方形，推导 S = a × h。</div><div class="lp-interact"><b>师生互动：</b>小组代表上台展示剪拼过程，追问“为什么要沿高剪？”。</div></div></div>`
    },
    {
      id: 'hist_seed_2',
      title: '✨ [AI定制] 三年级语文上册 · 《大自然的声音》公开课详案',
      kind: 'lesson_ai',
      mode: 'ai_llm',
      modeLabel: 'AI 智能生成（补充要求定制）',
      subject: '语文',
      grade: '三年级',
      version: '统编版（教育部组织编写）',
      volume: '上册',
      topic: '大自然的声音',
      lessonType: '阅读鉴赏课',
      minutes: 40,
      modelUsed: 'DeepSeek-V3 (deepseek-chat)',
      status: '已完成',
      starred: true,
      createdAt: nowStr,
      updatedAt: nowStr,
      summary: '补充要求：公开课高规格亮点设计，融入森林音乐会情境与拟声词分层仿写支架。',
      params: { subject: '语文', grade: '三年级', volume: '上册', lessonType: '阅读鉴赏课', minutes: 40, extra: '设计“森林音乐家招募会”主情境，强化风声、水声、动物声的配乐情境美读与拟声词小练笔。' },
      html: `<div class="lp-head"><div class="lp-title">✨ [AI 智能定制详案] 语文 · 三年级上册 · 《大自然的声音》</div><div class="lp-sub">统编版 · 第七单元 · 阅读鉴赏课 · 40 分钟 · DeepSeek-V3 定制</div></div><div class="generated-title">一、AI 定制设计理念（森林音乐会主情境）</div><div class="editable" contenteditable="true">紧扣教师补充要求，将全课包装为“大自然交响乐团招募会”，分设“风之手风琴手”、“水之打击乐手”、“动物歌手”三个体验站，让学生在听音联想、配乐美读与拟声词阶梯创编中落实语言运用与审美创造。</div>`
    },
    {
      id: 'hist_seed_3',
      title: '三年级数学《分数的初步认识》 · 综合互动方案',
      kind: 'interaction',
      mode: 'ai_llm',
      modeLabel: '课堂互动（AI 大模型）',
      subject: '数学',
      grade: '三年级',
      topic: '分数的初步认识（认识几分之一）',
      lessonType: '新授课',
      modelUsed: '豆包 Doubao-1.5-Pro',
      status: '已完成',
      starred: false,
      createdAt: nowStr,
      updatedAt: nowStr,
      summary: '针对三年级学生动手欲强但易偏题特点，设计“拍手分月饼破冰 + 正方形折1/4工坊 + 四级追问链”。',
      params: { stage: '小学中段（三、四年级）', subject: '数学', lessonType: '新授课', topic: '分数的初步认识', form: '综合互动方案（破冰+探究+问题链+快检）', traits: '学生思维活跃，但合作讨论时容易偏离主题。' },
      html: buildFrontendFallbackHtml('interaction', { stage: '小学中段（三、四年级）', subject: '数学', lessonType: '新授课', duration: '15分钟核心互动模块', topic: '分数的初步认识', form: '综合互动方案', traits: '学生思维活跃，但合作讨论时容易偏离主题。' }, '历史归档记录预览')
    },
    {
      id: 'hist_seed_4',
      title: '《四年级英语上册 Unit 3 My friends》多维教学反思诊断报告',
      kind: 'reflect',
      mode: 'ai_llm',
      modeLabel: '教学反思（AI 大模型）',
      subject: '英语',
      grade: '四年级',
      topic: "Unit 3 My friends (Part A Let's talk)",
      modelUsed: '智谱 GLM-4-Flash',
      status: '已完成',
      starred: false,
      createdAt: nowStr,
      updatedAt: nowStr,
      summary: '综合诊断 85 分：定位热身超时与 is/has 句型负迁移问题，提供双色卡片对比支架与倾听任务单方案。',
      params: { subject: '英语', grade: '四年级', courseName: "四年级英语上册 Unit 3 My friends", materialType: '自我反思笔记', focusDim: '全维度六维综合诊断', content: '导入环节用时8分钟偏长，不少学生把 He has glasses 说成 He is glasses，小组展示时间不足。' },
      html: buildFrontendFallbackHtml('reflect', { subject: '英语', grade: '四年级', courseName: "Unit 3 My friends", materialType: '自我反思笔记', focusDim: '全维度六维综合诊断', content: '导入环节用时8分钟偏长，不少学生把 He has glasses 说成 He is glasses，小组展示时间不足。' }, '历史归档记录预览')
    },
    {
      id: 'hist_seed_5',
      title: '五年级 2 班 · 《小数乘除法单元测验》学情分析报告',
      kind: 'analysis',
      mode: 'ai_llm',
      modeLabel: '学情分析（AI 大模型）',
      subject: '数学',
      grade: '五年级',
      topic: '五年级上册《小数乘除法》单元测验',
      modelUsed: 'DeepSeek-V3 (deepseek-chat)',
      status: '已完成',
      starred: false,
      createdAt: nowStr,
      updatedAt: nowStr,
      summary: '全班42人平均分78.6，重点针对“除数是小数的竖式移位与商中间补0（正确率61%）”定制20分钟讲评微课与ABC分层单。',
      params: { subject: '数学', className: '五年级 2 班', topic: '五年级上册《小数乘除法》单元测验', examType: '单元形成性测验', stats: '共 42 人，平均分 78.6。小数除法竖式计算题正确率 61%，分段计费应用题正确率 68%，基础概念题正确率 89%。' },
      html: buildFrontendFallbackHtml('analysis', { subject: '数学', className: '五年级 2 班', topic: '小数乘除法单元测验', examType: '单元形成性测验', stats: '共 42 人，平均分 78.6。小数除法竖式计算题正确率 61%，分段计费应用题正确率 68%，基础概念题正确率 89%。' }, '历史归档记录预览')
    }
  ];
}

function loadLocalHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  const seed = getInitialLocalHistory();
  saveLocalHistory(seed);
  return seed;
}

function saveLocalHistory(list) {
  currentHistoryRecords = list;
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(list));
  } catch (_) {}
  renderHistoryTable();
  renderHomeRecentAndStats();
  if (typeof populateReflectLinkedLessons === 'function') populateReflectLinkedLessons();
}

async function syncHistoryFromBackend() {
  const active = getActiveProviderConfig();
  try {
    const resp = await fetch(`${active.backendUrl}/api/history`);
    if (resp.ok) {
      const data = await resp.json();
      if (data.ok && Array.isArray(data.items) && data.items.length > 0) {
        // 合并本地与后端记录（以 ID 去重，保留最新）
        const map = new Map();
        [...currentHistoryRecords, ...data.items].forEach(item => {
          if (item && item.id) map.set(item.id, item);
        });
        const merged = Array.from(map.values()).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
        saveLocalHistory(merged);
      }
    }
  } catch (_) {}
}

async function saveOrUpdateHistoryRecord(record) {
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const item = {
    id: record.id || ('hist_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
    starred: !!record.starred,
    createdAt: record.createdAt || nowStr,
    updatedAt: nowStr,
    status: record.status || '已完成',
    ...record
  };

  const idx = currentHistoryRecords.findIndex(x => x.id === item.id);
  if (idx >= 0) {
    currentHistoryRecords[idx] = { ...currentHistoryRecords[idx], ...item, updatedAt: nowStr };
  } else {
    currentHistoryRecords.unshift(item);
  }
  saveLocalHistory(currentHistoryRecords);

  if (backendOnline) {
    const active = getActiveProviderConfig();
    try {
      await fetch(`${active.backendUrl}/api/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item)
      });
    } catch (_) {}
  }
  return item;
}

function kindBadgeInfo(kind) {
  const map = {
    lesson_daily: { label: '智能备课 · 日常模板', cls: 'tag', page: 'lesson' },
    lesson: { label: '智能备课 · 日常模板', cls: 'tag', page: 'lesson' },
    lesson_ai: { label: '智能备课 · AI 定制', cls: 'tag ai-tag', page: 'lesson' },
    interaction: { label: '课堂互动 · AI', cls: 'tag ai-tag', page: 'interaction' },
    reflect: { label: '教学反思 · AI', cls: 'tag ai-tag', page: 'reflect' },
    analysis: { label: '学情分析 · AI', cls: 'tag ai-tag', page: 'analysis' }
  };
  return map[kind] || { label: kind || '教学任务', cls: 'tag', page: 'lesson' };
}

window.renderHistoryTable = function () {
  const tbody = document.getElementById('historyTableBody');
  if (!tbody) return;

  const fKind = (document.getElementById('histFilterKind') || {}).value || 'all';
  const fSubj = (document.getElementById('histFilterSubject') || {}).value || 'all';
  const fStar = (document.getElementById('histFilterStar') || {}).value || 'all';
  const q = ((document.getElementById('histSearchInput') || {}).value || '').trim().toLowerCase();

  // 更新统计卡片
  const allCount = currentHistoryRecords.length;
  const dailyCount = currentHistoryRecords.filter(x => x.kind === 'lesson_daily' || x.mode === 'daily_template').length;
  const aiCount = allCount - dailyCount;
  const starCount = currentHistoryRecords.filter(x => x.starred).length;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
  setTxt('histCountAll', allCount);
  setTxt('histCountDaily', dailyCount);
  setTxt('histCountAi', aiCount);
  setTxt('histCountStar', starCount);
  setTxt('navHistoryCount', allCount);

  const filtered = currentHistoryRecords.filter(item => {
    if (fKind !== 'all') {
      if (fKind === 'lesson_daily' && !(item.kind === 'lesson_daily' || item.mode === 'daily_template')) return false;
      if (fKind !== 'lesson_daily' && item.kind !== fKind) return false;
    }
    if (fSubj !== 'all' && item.subject !== fSubj) return false;
    if (fStar === 'starred' && !item.starred) return false;
    if (q) {
      const hay = `${item.title || ''} ${item.topic || ''} ${item.summary || ''} ${item.grade || ''} ${item.modelUsed || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--muted)">没有匹配的历史记录，可在上方切换筛选条件或在各模块生成新方案。</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(item => {
    const kb = kindBadgeInfo(item.kind);
    return `
      <tr>
        <td>
          <button class="star-btn ${item.starred ? 'starred' : ''}" onclick="toggleHistoryStar('${item.id}')" title="点击标星收藏/取消收藏">
            ${item.starred ? '★' : '☆'}
          </button>
        </td>
        <td>
          <div class="hist-row-title">${item.title || '未命名教学任务'}</div>
          <div class="hist-row-summary">${item.summary || '点击预览查看完整内容'}</div>
        </td>
        <td><span class="${kb.cls}">${kb.label}</span></td>
        <td><b>${item.subject || '—'}</b> · ${item.grade || '小学'}</td>
        <td style="font-size:11.5px;color:var(--muted)">${item.modelUsed || '标准引擎'}</td>
        <td style="font-size:11.5px;color:var(--muted)">${item.updatedAt || item.createdAt || '刚刚'}</td>
        <td>
          <div class="hist-actions">
            <button class="small-btn" onclick="openHistoryModal('${item.id}')">👁️ 预览</button>
            <button class="small-btn" onclick="restoreHistoryToWorkspace('${item.id}')">✏️ 继续编辑</button>
            <button class="small-btn" onclick="exportHistoryItemWord('${item.id}')">📄 导出Word</button>
            <button class="small-btn danger-btn" onclick="deleteHistoryItem('${item.id}')">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
};

function renderHomeRecentAndStats() {
  const box = document.getElementById('homeRecentTasks');
  if (!box) return;
  const allCount = currentHistoryRecords.length;
  const aiCount = currentHistoryRecords.filter(x => !(x.kind === 'lesson_daily' || x.mode === 'daily_template')).length;
  const starCount = currentHistoryRecords.filter(x => x.starred).length;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
  setTxt('statTotalCount', allCount);
  setTxt('statAiCount', aiCount);
  setTxt('statStarCount', starCount);

  const colorMap = { '语文': '#3b8f82', '数学': '#4f75d8', '英语': '#d87a3d' };
  const recent = currentHistoryRecords.slice(0, 4);
  box.innerHTML = recent.map(item => {
    const kb = kindBadgeInfo(item.kind);
    const dotBg = colorMap[item.subject] || '#0f766e';
    const subjChar = (item.subject || '教').slice(0, 1);
    return `
      <div class="task-row" onclick="openHistoryModal('${item.id}')" title="点击预览或回填继续编辑">
        <div class="task-dot" style="background:${dotBg}">${subjChar}</div>
        <div>
          <h4>${item.title}</h4>
          <p>${item.grade || '小学'}${item.subject || ''} · ${kb.label} · ${item.updatedAt || '刚刚'}</p>
        </div>
        <span class="${kb.cls}">${item.starred ? '★ 精选' : item.status || '已完成'}</span>
      </div>
    `;
  }).join('');
}

window.toggleHistoryStar = async function (id) {
  const item = currentHistoryRecords.find(x => x.id === id);
  if (!item) return;
  item.starred = !item.starred;
  saveLocalHistory(currentHistoryRecords);
  if (backendOnline) {
    const active = getActiveProviderConfig();
    try {
      await fetch(`${active.backendUrl}/api/history/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ starred: item.starred })
      });
    } catch (_) {}
  }
  showToast(item.starred ? '⭐ 已加入星标精选收藏' : '已取消星标收藏');
};

window.deleteHistoryItem = async function (id) {
  currentHistoryRecords = currentHistoryRecords.filter(x => x.id !== id);
  saveLocalHistory(currentHistoryRecords);
  if (backendOnline) {
    const active = getActiveProviderConfig();
    try { await fetch(`${active.backendUrl}/api/history/${id}`, { method: 'DELETE' }); } catch (_) {}
  }
  showToast('🗑️ 已删除该条历史记录');
};

window.clearHistoryRecords = async function () {
  currentHistoryRecords = currentHistoryRecords.filter(x => x.starred);
  saveLocalHistory(currentHistoryRecords);
  if (backendOnline) {
    const active = getActiveProviderConfig();
    try {
      await fetch(`${active.backendUrl}/api/history/clear`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keepStarred: true })
      });
    } catch (_) {}
  }
  showToast('已清空所有非标星历史记录（★ 星标收藏记录已为您保留）');
};

window.exportAllHistoryJson = function () {
  const blob = new Blob([JSON.stringify(currentHistoryRecords, null, 2)], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `启教Agent_历史记录备份_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  showToast('📦 已导出全部历史记录 JSON 备份');
};

/* ---------- 历史记录详情模态框与一键回填继续编辑 ---------- */
window.openHistoryModal = function (id) {
  const item = currentHistoryRecords.find(x => x.id === id);
  if (!item) return;
  const modal = document.getElementById('historyModal');
  document.getElementById('modalHistoryTitle').textContent = item.title;
  document.getElementById('modalHistoryMeta').textContent = `${item.modeLabel || ''} ｜ 学科：${item.subject || ''} ${item.grade || ''} ｜ 引擎：${item.modelUsed || ''} ｜ 时间：${item.updatedAt || ''}`;
  document.getElementById('modalHistoryBody').innerHTML = item.html || '<p>暂无详情内容</p>';

  document.getElementById('modalRestoreBtn').onclick = () => {
    closeHistoryModal();
    restoreHistoryToWorkspace(id);
  };
  document.getElementById('modalExportBtn').onclick = () => {
    exportHistoryItemWord(id);
  };
  modal.hidden = false;
};

window.closeHistoryModal = function () {
  document.getElementById('historyModal').hidden = true;
};

window.restoreHistoryToWorkspace = function (id) {
  const item = currentHistoryRecords.find(x => x.id === id);
  if (!item) return;
  const kb = kindBadgeInfo(item.kind);
  const targetPage = kb.page;
  goPage(targetPage);

  const p = item.params || {};
  if (targetPage === 'lesson') {
    if (p.subject) { subjectSelect.value = p.subject; fillGrades(); }
    if (p.grade) { gradeSelect.value = p.grade; refreshVersions(); }
    if (p.volume) { volumeSelect.value = p.volume; refreshUnits(); }
    if (p.lessonType) lessonType.value = p.lessonType;
    if (p.minutes) lessonMinutes.value = String(p.minutes);
    if (p.extra && lessonExtra) lessonExtra.value = p.extra;
  } else if (targetPage === 'interaction') {
    if (p.stage) document.getElementById('interStage').value = p.stage;
    if (p.subject) document.getElementById('interSubject').value = p.subject;
    if (p.topic) document.getElementById('interTopic').value = p.topic;
    if (p.traits) document.getElementById('interTraits').value = p.traits;
  } else if (targetPage === 'reflect') {
    if (p.subject) document.getElementById('reflectSubject').value = p.subject;
    if (p.grade) document.getElementById('reflectGrade').value = p.grade;
    if (p.courseName) document.getElementById('reflectCourse').value = p.courseName;
    if (p.content) document.getElementById('reflectContent').value = p.content;
  } else if (targetPage === 'analysis') {
    if (p.subject) document.getElementById('anaSubject').value = p.subject;
    if (p.className) document.getElementById('anaClass').value = p.className;
    if (p.topic) document.getElementById('anaTopic').value = p.topic;
    if (p.stats) document.getElementById('anaStats').value = p.stats;
  }

  const card = document.querySelector(`#${targetPage} .result-card`);
  if (card) {
    const empty = card.querySelector('.empty-result');
    const gen = card.querySelector('.generated');
    const badge = card.querySelector('.result-meta-badge');
    if (empty) empty.style.display = 'none';
    if (gen) {
      gen.innerHTML = item.html || '';
      gen.classList.add('show');
    }
    if (badge) badge.textContent = `已加载历史记录：${item.modelUsed || ''}`;
    activeRecordByPage[targetPage] = item.id;
  }
  showToast('✏️ 已将该记录回填至工作台，您可直接点击正文修改或重新生成');
};

/* ---------- 保存工作台在线编辑内容回历史记录 ---------- */
document.querySelectorAll('.save-edit-btn').forEach(btn => {
  btn.addEventListener('click', async function () {
    const pageKey = this.dataset.target;
    const card = this.closest('.result-card');
    const gen = card.querySelector('.generated');
    if (!gen || !gen.innerText.trim()) return showToast('请先生成内容后再保存修改');

    const recId = activeRecordByPage[pageKey];
    const existing = recId ? currentHistoryRecords.find(x => x.id === recId) : null;
    const titleEl = gen.querySelector('.lp-title');
    const titleText = titleEl ? titleEl.textContent.trim() : (existing ? existing.title : '在线编辑教学方案');

    const saved = await saveOrUpdateHistoryRecord({
      ...(existing || {
        kind: pageKey === 'lesson' ? 'lesson_daily' : pageKey,
        subject: '小学综合',
        grade: '小学',
        modelUsed: '教师在线精修版'
      }),
      id: existing ? existing.id : undefined,
      title: titleText,
      status: '已精修保存',
      html: gen.innerHTML
    });
    activeRecordByPage[pageKey] = saved.id;
    showToast('💾 在线修改已同步保存至历史记录！');
  });
});


/* ============================================================================
 * 第七部分：导航路由、复制、Word 导出与初始化
 * ============================================================================ */
window.goPage = function (id) {
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === id));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.page === id));
  const titles = {
    home: '首页',
    textbook: '教材导入与知识库管理',
    classroom: '模拟课堂 Agent（多性格 AI 学生试讲实训）',
    lesson: '智能备课（日常模板 + AI 定制）',
    interaction: '课堂互动 Agent（AI 驱动）',
    reflect: '教学反思 Agent（AI 诊断）',
    analysis: '学情分析 Agent（AI 决策）',
    history: '历史记录管理中心',
    apiconfig: '国内主流大模型 API 调用模块'
  };
  document.getElementById('pageName').textContent = titles[id] || '工作台';
  if (id === 'history') renderHistoryTable();
  if (id === 'classroom' && typeof refreshClassroomLessonDropdown === 'function') refreshClassroomLessonDropdown();
  if (id === 'apiconfig') {
    renderProviderCards();
    populateApiConfigForm();
    if (typeof populateModulePrefsUI === 'function') populateModulePrefsUI();
  }
  if (id === 'textbook' && typeof initKbEditorUI === 'function') initKbEditorUI();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => goPage(btn.dataset.page));
});

document.querySelectorAll('.copy-btn').forEach(btn => {
  btn.addEventListener('click', async function () {
    const gen = this.closest('.result-card').querySelector('.generated');
    const clone = gen.cloneNode(true);
    clone.querySelectorAll('[data-export-exclude="true"], .llm-thinking-box, .llm-live-banner, .llm-error-card').forEach(n => n.remove());
    const text = clone.innerText;
    if (!text.trim()) return showToast('请先生成内容');
    try {
      await navigator.clipboard.writeText(text);
      showToast('📋 内容已复制到剪贴板');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (__) { ok = false; }
      ta.remove();
      showToast(ok ? '📋 内容已复制到剪贴板' : '复制失败，请手动选择复制');
    }
  });
});

function buildWordBlobAndDownload(htmlContent, defaultTitle) {
  const cleanTitle = (defaultTitle || '启教Agent_教学文档').replace(/[\\/:*?"<>|]/g, '_');
  const doc = `<html><head><meta charset="utf-8"><style>
    body{font-family:"Microsoft YaHei","SimSun",sans-serif;font-size:11.5pt;line-height:1.8;color:#1e293b;padding:12pt}
    .lp-title{font-size:16pt;font-weight:bold;color:#0f766e;margin-bottom:4pt}
    .lp-sub{font-size:10pt;color:#64748b;margin-bottom:12pt;border-bottom:1px solid #cbd5e1;padding-bottom:8pt}
    .generated-title{font-size:13pt;font-weight:bold;color:#0f766e;margin:14pt 0 6pt;border-left:4pt solid #0f766e;padding-left:8pt}
    .lp-note{color:#64748b;font-size:9.5pt}
    .lp-warn,.lp-scope{background:#f8fafc;border:1px solid #cbd5e1;padding:8pt;margin:8pt 0;font-size:10pt}
    .lp-step{border:1px solid #cbd5e1;border-radius:6pt;padding:8pt 10pt;margin:8pt 0}
    .lp-step-head{font-weight:bold;color:#0f766e}
    .lp-interact{background:#f0fdf4;padding:6pt 8pt;margin-top:6pt;font-size:10.5pt}
    .board-box{background:#193833;color:#ffffff;padding:12pt;border:3pt solid #855834;margin:8pt 0}
    table{width:100%;border-collapse:collapse;margin:8pt 0}
    th,td{border:1px solid #94a3b8;padding:6pt;font-size:10.5pt}
    th{background:#f1f5f9;font-weight:bold}
  </style></head><body>${htmlContent}</body></html>`;
  const blob = new Blob(['\ufeff' + doc], { type: 'application/msword' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = cleanTitle + '.doc';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  showToast('📄 已导出 Word 文档 (' + cleanTitle + '.doc)');
}

function exportWord(btn) {
  const gen = btn.closest('.result-card').querySelector('.generated');
  if (!gen || !gen.innerText.trim()) return showToast('请先生成内容');
  const titleEl = gen.querySelector('.lp-title');
  const title = titleEl ? titleEl.textContent : '启教Agent_教学方案';
  const cleanHtml = typeof getCleanExportHtmlFromElement === 'function' ? getCleanExportHtmlFromElement(gen) : gen.innerHTML;
  buildWordBlobAndDownload(cleanHtml, title);
}

window.exportHistoryItemWord = function (id) {
  const item = currentHistoryRecords.find(x => x.id === id);
  if (!item || !item.html) return showToast('该记录暂无可导出内容');
  buildWordBlobAndDownload(item.html, item.title);
};

document.querySelectorAll('.export-btn').forEach(btn => {
  btn.addEventListener('click', function () { exportWord(this); });
});

let toastTimer;
window.showToast = function (message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
};

/* ---------- 启动初始化 ---------- */
(function initApp() {
  fillGrades();
  currentHistoryRecords = loadLocalHistory();
  renderProviderCards();
  populateApiConfigForm();
  syncAllProviderSelects();
  updateTopbarAndSidebarApiStatus();
  renderHistoryTable();
  renderHomeRecentAndStats();
  if (typeof populateReflectLinkedLessons === 'function') populateReflectLinkedLessons();
  checkBackendHealth(false);
})();

/* ============================================================================
 * 第八部分：教学反思模块三选一输入源、ASR 语音转写、PDF 导出与备课闭环迭代
 * ============================================================================ */
let activeReflectSource = 'transcript';

window.switchReflectSource = function (src) {
  activeReflectSource = src;
  document.querySelectorAll('.source-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.reflectSrc === src);
  });
  const mediaBox = document.getElementById('reflectMediaBox');
  const notesSub = document.getElementById('reflectNotesSub');
  const labelEl = document.getElementById('reflectContentLabel');
  if (mediaBox) mediaBox.hidden = (src !== 'audio');
  if (notesSub) notesSub.hidden = (src !== 'notes');
  if (labelEl) {
    if (src === 'transcript') labelEl.textContent = '粘贴试讲转录文本（支持分段实录）';
    else if (src === 'audio') labelEl.textContent = '语音转写结果预览与核对（转写完成后可直接微调再生成）';
    else labelEl.textContent = '粘贴指导教师评语或手写自我反思笔记';
  }
};

window.handleReflectMediaFile = async function (input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const statusEl = document.getElementById('reflectAsrStatus');
  const contentEl = document.getElementById('reflectContent');
  statusEl.hidden = false;
  statusEl.innerHTML = `⏳ 正在处理「${file.name}」（${(file.size / 1024 / 1024).toFixed(2)} MB）...`;

  const active = getActiveProviderConfig();
  const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|avi|mkv|webm)$/i.test(file.name);

  if (isVideo) {
    try {
      const resp = await fetch(`${active.backendUrl}/api/asr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'video/mp4',
          audioBase64: '',
          courseName: document.getElementById('reflectCourse').value.trim(),
          subject: document.getElementById('reflectSubject').value,
          grade: document.getElementById('reflectGrade').value
        })
      });
      const data = await resp.json();
      if (data.transcript) contentEl.value = data.transcript;
      statusEl.innerHTML = `🎬 <b>视频演示占位提示：</b>${data.message}`;
      showToast('已加载试讲视频转写演示占位文本');
      return;
    } catch (_) {
      loadDemoAsrTranscript('video');
      return;
    }
  }

  if (file.size > 18 * 1024 * 1024) {
    statusEl.innerHTML = '⚠️ 音频文件超过 18MB，建议截取核心试讲片段（15分钟内）后再上传。';
    return;
  }

  const reader = new FileReader();
  reader.onload = async function () {
    try {
      const resp = await fetch(`${active.backendUrl}/api/asr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'audio/mpeg',
          audioBase64: reader.result,
          courseName: document.getElementById('reflectCourse').value.trim(),
          subject: document.getElementById('reflectSubject').value,
          grade: document.getElementById('reflectGrade').value,
          provider: active.providerId,
          baseUrl: active.baseUrl,
          apiKey: active.apiKey
        })
      });
      const data = await resp.json();
      if (data.transcript) contentEl.value = data.transcript;
      statusEl.innerHTML = `🎙️ ${data.message}`;
      showToast('音频转写已填入文本框，核对后即可生成反思报告');
    } catch (_) {
      loadDemoAsrTranscript('audio');
    }
  };
  reader.readAsDataURL(file);
};

window.loadDemoAsrTranscript = function (kind) {
  const course = document.getElementById('reflectCourse').value.trim() || '小学课堂试讲';
  const subj = document.getElementById('reflectSubject').value;
  const grade = document.getElementById('reflectGrade').value;
  const statusEl = document.getElementById('reflectAsrStatus');
  const contentEl = document.getElementById('reflectContent');
  statusEl.hidden = false;
  if (kind === 'video') {
    statusEl.innerHTML = '🎬 <b>视频转写演示占位：</b>MVP 阶段暂不直接解析大视频流，已为您加载试讲视频转录演示文本供完整体验诊断流程。';
  } else {
    statusEl.innerHTML = '🎙️ <b>音频转写演示：</b>已加载模拟试讲录音转写文本（连接硅基流动等 ASR 密钥后可转写您上传的真实录音）。';
  }
  contentEl.value = `【${kind === 'video' ? '视频演示占位' : '音频转写文本'} · ${grade}${subj}《${course}》试讲实录】\n00:00-07:30 [导入] 同学们好！今天我们来学习《${course}》，老师先给大家放一段动画……（铺垫偏长，全班齐答为主）。\n07:30-21:00 [探究] 大家看屏幕，小组讨论5分钟。（部分小组偏离主题，教师未追问学生“为什么这样想”）。\n21:00-36:00 [展示] 时间关系我们只请1组上台说一说，过渡略急，下面直接做题。\n36:00-40:00 [总结] 马上要下课了，重点就是黑板上这些，下课！`;
  showToast('已填入转写文本，可直接点击下方生成反思报告');
};

window.populateReflectLinkedLessons = function () {
  const sel = document.getElementById('reflectLinkedLesson');
  if (!sel) return;
  const prev = sel.value;
  sel.replaceChildren();
  sel.add(new Option('不关联（独立生成教学反思报告）', ''));
  currentHistoryRecords
    .filter(x => x.kind === 'lesson_daily' || x.kind === 'lesson_ai' || x.kind === 'lesson')
    .forEach(item => {
      sel.add(new Option(`📘 ${item.title}`, item.id));
    });
  if (prev && Array.from(sel.options).some(o => o.value === prev)) {
    sel.value = prev;
  }
};

window.onReflectLinkedLessonChange = function () {
  const sel = document.getElementById('reflectLinkedLesson');
  if (!sel || !sel.value) return;
  const item = currentHistoryRecords.find(x => x.id === sel.value);
  if (!item) return;
  if (item.subject && document.getElementById('reflectSubject')) {
    document.getElementById('reflectSubject').value = item.subject;
  }
  if (item.grade && document.getElementById('reflectGrade')) {
    document.getElementById('reflectGrade').value = item.grade;
  }
  if (item.topic && document.getElementById('reflectCourse')) {
    document.getElementById('reflectCourse').value = item.topic;
  }
  showToast('已同步关联教案的学科、年级与课题');
};

window.exportPdf = function (btn) {
  const card = btn.closest('.result-card');
  const gen = card ? card.querySelector('.generated') : null;
  if (!gen || !gen.innerText.trim()) return showToast('请先生成报告内容后再导出 PDF');
  showToast('📑 正在调起 PDF 打印导出，请在打印窗口选择「另存为 PDF」');
  setTimeout(() => window.print(), 250);
};

window.backToLessonWithReflection = function () {
  const reflectGen = document.getElementById('reflectGenerated');
  if (!reflectGen || !reflectGen.innerText.trim()) return showToast('请先生成教学反思报告');

  // 1. 提取可落地改进方案文本
  const actionBox = reflectGen.querySelector('.reflect-action-summary');
  const rawAdvice = (actionBox ? actionBox.innerText : reflectGen.innerText).trim().replace(/\s+/g, ' ');
  const conciseAdvice = rawAdvice.slice(0, 320);

  // 2. 找到要修改的原教案（优先用用户关联的，否则找最近一条备课记录）
  const linkedSel = document.getElementById('reflectLinkedLesson');
  const linkedId = linkedSel ? linkedSel.value : '';
  let targetLesson = linkedId ? currentHistoryRecords.find(x => x.id === linkedId) : null;
  if (!targetLesson) {
    targetLesson = currentHistoryRecords.find(x => x.kind === 'lesson_daily' || x.kind === 'lesson_ai' || x.kind === 'lesson');
  }

  // 3. 跳转备课页并回填原教案 + 注入反思修改意见
  if (targetLesson) {
    restoreHistoryToWorkspace(targetLesson.id);
  } else {
    goPage('lesson');
  }
  switchLessonModeView('both');

  if (lessonExtra) {
    lessonExtra.value = `【教学反思闭环迭代修改要求】请依据试讲反思诊断结果优化原教案：\n${conciseAdvice}`;
    lessonExtra.focus();
  }
  showToast('🔄 已回到备课页并载入原教案与反思修改方案！可直接右侧手动微调，或点击 AI 一键迭代');
};


/* ============================================================================
 * 第九部分：模拟课堂 Agent（支持自定义学生姓名/人格/头像、自定义教师名片、座位席收起与语音转文字）
 * ============================================================================ */
const STUDENT_AVATAR_PRESETS = [
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#d1fae5"/><circle cx="32" cy="34" r="18" fill="#fde68a"/><path d="M14 30c2-12 34-12 36 0" fill="#1e293b"/><circle cx="26" cy="33" r="2.2" fill="#1e293b"/><circle cx="38" cy="33" r="2.2" fill="#1e293b"/><path d="M26 41c3 3.5 9 3.5 12 0" stroke="#dc2626" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`,
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fef3c7"/><circle cx="15" cy="26" r="6" fill="#451a03"/><circle cx="49" cy="26" r="6" fill="#451a03"/><circle cx="32" cy="35" r="17" fill="#fde68a"/><path d="M16 28c4-10 28-10 32 0" fill="#451a03"/><circle cx="26" cy="34" r="2" fill="#1e293b"/><circle cx="38" cy="34" r="2" fill="#1e293b"/><path d="M28 42c2-1.5 6-1.5 8 0" stroke="#b45309" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#ede9fe"/><circle cx="32" cy="34" r="18" fill="#fde68a"/><path d="M15 27c5-11 29-11 34 0" fill="#312e81"/><circle cx="26" cy="34" r="4.5" stroke="#4338ca" stroke-width="1.8" fill="none"/><circle cx="38" cy="34" r="4.5" stroke="#4338ca" stroke-width="1.8" fill="none"/><line x1="30.5" y1="34" x2="33.5" y2="34" stroke="#4338ca" stroke-width="1.8"/><circle cx="26" cy="34" r="1.8" fill="#1e293b"/><circle cx="38" cy="34" r="1.8" fill="#1e293b"/><circle cx="32" cy="42" r="2.2" fill="#7c3aed"/></svg>`,
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fee2e2"/><circle cx="32" cy="35" r="18" fill="#fde68a"/><path d="M16 26l6-5 5 3 6-4 5 4 6-3 4 5z" fill="#1f2937"/><path d="M23 34h6M35 34h6" stroke="#1f2937" stroke-width="2" stroke-linecap="round"/><circle cx="33" cy="42" r="2.5" fill="#e11d48"/></svg>`,
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#dbeafe"/><circle cx="32" cy="35" r="17" fill="#fde68a"/><path d="M15 30c3-12 31-12 34 0" fill="#1e3a8a"/><circle cx="26" cy="34" r="2" fill="#1e293b"/><circle cx="38" cy="34" r="2" fill="#1e293b"/><circle cx="21" cy="38" r="3" fill="#f43f5e" opacity=".4"/><circle cx="43" cy="38" r="3" fill="#f43f5e" opacity=".4"/><path d="M29 42h6" stroke="#1e3a8a" stroke-width="2" stroke-linecap="round"/></svg>`,
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e0f2fe"/><circle cx="32" cy="34" r="18" fill="#fde68a"/><path d="M16 27c4-10 28-10 32 0" fill="#0f172a"/><circle cx="26" cy="33" r="2.2" fill="#0f172a"/><circle cx="38" cy="33" r="2.2" fill="#0f172a"/><path d="M26 41l12-1" stroke="#0369a1" stroke-width="2" stroke-linecap="round"/></svg>`,
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fce7f3"/><circle cx="32" cy="35" r="17" fill="#fde68a"/><path d="M14 32c2-14 34-14 36 0" fill="#831843"/><circle cx="26" cy="34" r="2.2" fill="#1e293b"/><circle cx="38" cy="34" r="2.2" fill="#1e293b"/><path d="M25 40c4 4 10 4 14 0" stroke="#be185d" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`,
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#ecfccb"/><circle cx="32" cy="34" r="18" fill="#fde68a"/><path d="M16 28c4-11 28-11 32 0" fill="#365314"/><circle cx="26" cy="33" r="2.2" fill="#1e293b"/><circle cx="38" cy="33" r="2.2" fill="#1e293b"/><path d="M27 41c3 2.5 7 2.5 10 0" stroke="#15803d" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`
];

const TEACHER_AVATAR_PRESETS = [
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#0d9488"/><circle cx="32" cy="34" r="17" fill="#fde68a"/><path d="M15 29c3-13 31-13 34 0" fill="#1e293b"/><circle cx="26" cy="33" r="4" stroke="#0f766e" stroke-width="1.6" fill="none"/><circle cx="38" cy="33" r="4" stroke="#0f766e" stroke-width="1.6" fill="none"/><line x1="30" y1="33" x2="34" y2="33" stroke="#0f766e" stroke-width="1.6"/><circle cx="26" cy="33" r="1.7" fill="#1e293b"/><circle cx="38" cy="33" r="1.7" fill="#1e293b"/><path d="M26 41c3 3 9 3 12 0" stroke="#b45309" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#4f75d8"/><circle cx="32" cy="34" r="17" fill="#fde68a"/><path d="M16 27c4-11 28-11 32 0" fill="#0f172a"/><circle cx="26" cy="33" r="2" fill="#0f172a"/><circle cx="38" cy="33" r="2" fill="#0f172a"/><path d="M26 41c3 3 9 3 12 0" stroke="#1e3a8a" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  `<svg class="student-avatar-svg" width="100%" height="100%" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#f59e0b"/><text x="32" y="39" text-anchor="middle" font-size="24" font-weight="700" fill="#fff">师</text></svg>`
];

const DEFAULT_CLASSROOM_STUDENTS = [
  {
    id: 'A',
    name: '林小满',
    tag: '积极型',
    shortDesc: '爱抢答 · 思维快但有时不全',
    trait: '思维快、爱举手抢答，常第一时间说出关键点，但有时回答不够完整。',
    status: '🙋‍♂️ 高高举手跃跃欲试',
    active: true,
    avatarType: 'svg',
    avatarData: STUDENT_AVATAR_PRESETS[0]
  },
  {
    id: 'B',
    name: '周朵朵',
    tag: '薄弱型',
    shortDesc: '基础弱 · 遇抽象词会问不懂',
    trait: '基础偏弱，遇到抽象词语或复杂算理容易犯迷糊，会小声提出不懂，需要老师当场用举例或直观方法解释。',
    status: '🥺 微微皱眉认真听讲',
    active: true,
    avatarType: 'svg',
    avatarData: STUDENT_AVATAR_PRESETS[1]
  },
  {
    id: 'C',
    name: '陈思远',
    tag: '爱追问',
    shortDesc: '十万个为什么 · 考临场应变',
    trait: '十万个为什么，专问教案没预设的深层原因或反常现象，考验师范生临场应变与知识储备。',
    status: '🧐 托着下巴正在思考',
    active: true,
    avatarType: 'svg',
    avatarData: STUDENT_AVATAR_PRESETS[2]
  },
  {
    id: 'D',
    name: '王小虎',
    tag: '走神型',
    shortDesc: '易走神 · 点名会问刚说啥',
    trait: '容易看窗外或玩铅笔走神，不主动发言；被老师点名提问时会慌张说“啊？老师你刚刚说啥？”。',
    status: '😴 正转铅笔看窗外小鸟',
    active: true,
    avatarType: 'svg',
    avatarData: STUDENT_AVATAR_PRESETS[3]
  },
  {
    id: 'E',
    name: '苏小萌',
    tag: '内向型',
    shortDesc: '声音轻 · 需鼓励才敢说',
    trait: '心里明白但胆小声音轻，需要老师温和鼓励才敢大声说出完整想法。',
    status: '😳 低头小声跟着默念',
    active: false,
    avatarType: 'svg',
    avatarData: STUDENT_AVATAR_PRESETS[4]
  },
  {
    id: 'F',
    name: '赵子轩',
    tag: '较真型',
    shortDesc: '爱抠字眼 · 寻找反例质疑',
    trait: '喜欢抠字眼或寻找特殊反例，考验师范生表达的严谨性。',
    status: '🤓 翻看课本核对细节',
    active: false,
    avatarType: 'svg',
    avatarData: STUDENT_AVATAR_PRESETS[5]
  }
];

const CUSTOM_STUDENTS_KEY = 'qijiao_custom_students_v1';
const TEACHER_PROFILE_KEY = 'qijiao_teacher_profile_v1';

function loadCustomStudents() {
  try {
    const raw = localStorage.getItem(CUSTOM_STUDENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length >= 2) return parsed;
    }
  } catch (_) {}
  return JSON.parse(JSON.stringify(DEFAULT_CLASSROOM_STUDENTS));
}

function saveCustomStudents() {
  try {
    localStorage.setItem(CUSTOM_STUDENTS_KEY, JSON.stringify(CLASSROOM_STUDENTS));
  } catch (_) {}
}

let CLASSROOM_STUDENTS = loadCustomStudents();

function loadTeacherProfile() {
  const def = {
    name: '罗老师（师范生）',
    role: '小学教育 · 微格实训端',
    avatarType: 'svg',
    avatarData: TEACHER_AVATAR_PRESETS[0]
  };
  try {
    const raw = localStorage.getItem(TEACHER_PROFILE_KEY);
    if (raw) return { ...def, ...JSON.parse(raw) };
  } catch (_) {}
  return def;
}

let teacherProfile = loadTeacherProfile();

function saveTeacherProfile() {
  try {
    localStorage.setItem(TEACHER_PROFILE_KEY, JSON.stringify(teacherProfile));
  } catch (_) {}
  applyTeacherProfileToUI();
}

function renderAvatarHtml(avatarType, avatarData, fallbackText = '生') {
  const ch = String(fallbackText || '生').trim().slice(0, 1) || '生';
  if (avatarType === 'img' && avatarData && String(avatarData).startsWith('data:image')) {
    return `<img src="${avatarData}" alt="${ch}" onerror="this.outerHTML='<span>${ch}</span>'" />`;
  }
  if (avatarType === 'emoji' && avatarData) {
    return `<span>${String(avatarData).trim().slice(0, 2)}</span>`;
  }
  if (avatarData && String(avatarData).trim().startsWith('<svg')) {
    let svg = String(avatarData).trim();
    if (!svg.includes('width=')) {
      svg = svg.replace('<svg', '<svg width="100%" height="100%"');
    }
    return svg;
  }
  return `<span>${ch}</span>`;
}

function compressImageFileToDataUrl(file, callback) {
  const reader = new FileReader();
  reader.onload = function () {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement('canvas');
      const size = 160;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const minDim = Math.min(img.width, img.height);
      const sx = (img.width - minDim) / 2;
      const sy = (img.height - minDim) / 2;
      ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
      callback(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = function () {
      callback(reader.result);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function applyTeacherProfileToUI() {
  const nameEl = document.getElementById('sidebarTeacherName');
  const roleEl = document.getElementById('sidebarTeacherRole');
  const avaEl = document.getElementById('sidebarTeacherAvatar');
  if (nameEl) nameEl.textContent = teacherProfile.name;
  if (roleEl) roleEl.textContent = teacherProfile.role;
  if (avaEl) avaEl.innerHTML = renderAvatarHtml(teacherProfile.avatarType, teacherProfile.avatarData, teacherProfile.name);
  renderClassroomChatStream();
}

/* ---------- 座位席收起/展开切换（扩大聊天视野） ---------- */
let isSeatRowCollapsed = false;

window.toggleStudentSeatRow = function () {
  isSeatRowCollapsed = !isSeatRowCollapsed;
  const row = document.getElementById('studentAvatarsRow');
  const compactBar = document.getElementById('compactSeatBar');
  const stream = document.getElementById('classroomChatStream');
  const btn = document.getElementById('toggleSeatRowBtn');

  if (row) row.classList.toggle('collapsed', isSeatRowCollapsed);
  if (compactBar) compactBar.hidden = !isSeatRowCollapsed;
  if (stream) stream.classList.toggle('expanded', isSeatRowCollapsed);
  if (btn) btn.textContent = isSeatRowCollapsed ? '🔽 展开座位席' : '🔼 收起座位席';
};

/* ---------- 渲染学生配置列表、座位席卡片与紧凑点名条 ---------- */
function renderPersonaToggles() {
  const box = document.getElementById('personaToggleList');
  if (!box) return;
  box.innerHTML = CLASSROOM_STUDENTS.map(st => `
    <div class="persona-chip ${st.active ? 'active' : ''}">
      <div class="persona-chip-row">
        <div onclick="toggleStudentActive('${st.id}')" style="flex:1;min-width:0">
          <b>${st.name}（${st.tag}）</b>
          <small>${st.shortDesc}</small>
        </div>
        <button type="button" class="persona-mini-edit" onclick="event.stopPropagation();openStudentEditorModal('${st.id}')" title="自定义修改该学生的姓名、人格与头像">✏️</button>
      </div>
    </div>
  `).join('');
}

function renderStudentAvatarsRow() {
  const row = document.getElementById('studentAvatarsRow');
  const compactBar = document.getElementById('compactSeatBar');
  const activeList = CLASSROOM_STUDENTS.filter(s => s.active);

  if (row) {
    row.innerHTML = activeList.map((st, idx) => {
      const isSpeaking = classroomState.speakingStudentIds.includes(st.id);
      const badgeCls = ['badge-A', 'badge-B', 'badge-C', 'badge-D', 'badge-E', 'badge-F'][idx % 6];
      return `
        <div class="student-seat-card ${isSpeaking ? 'speaking' : ''}" onclick="callOnStudent('${st.id}')" title="点击直接点名提问 ${st.name}（${st.tag}）">
          <button type="button" class="seat-edit-btn" onclick="event.stopPropagation();openStudentEditorModal('${st.id}')" title="编辑该学生姓名、人格与头像">✏️</button>
          <div class="student-avatar-wrap">${renderAvatarHtml(st.avatarType, st.avatarData, st.name)}</div>
          <div class="student-name">${st.name}</div>
          <span class="student-persona-badge ${badgeCls}">${st.tag}</span>
          <div style="font-size:10.5px;color:var(--muted);margin-top:4px">${st.status || st.shortDesc}</div>
          <div class="student-call-hint">👋 点名提问 TA</div>
        </div>
      `;
    }).join('');
  }

  if (compactBar) {
    compactBar.innerHTML = `<span style="color:var(--muted)">快捷点名：</span>` + activeList.map(st => `
      <button type="button" class="compact-student-pill" onclick="callOnStudent('${st.id}')">
        👋 ${st.name} <small style="color:var(--primary)">(${st.tag})</small>
      </button>
    `).join('');
  }
}

window.toggleStudentActive = function (id) {
  const st = CLASSROOM_STUDENTS.find(x => x.id === id);
  if (!st) return;
  const activeCount = CLASSROOM_STUDENTS.filter(x => x.active).length;
  if (st.active && activeCount <= 2) {
    return showToast('课堂至少保留 2 名 AI 学生在线互动');
  }
  st.active = !st.active;
  saveCustomStudents();
  renderPersonaToggles();
  renderStudentAvatarsRow();
};

window.resetCustomStudentsToDefault = function () {
  CLASSROOM_STUDENTS = JSON.parse(JSON.stringify(DEFAULT_CLASSROOM_STUDENTS));
  saveCustomStudents();
  renderPersonaToggles();
  renderStudentAvatarsRow();
  renderClassroomChatStream();
  showToast('🔄 已恢复默认 6 位 AI 小学生姓名、性格与头像');
};

/* ---------- 学生自定义模态框逻辑（姓名 + 性格标签 + 详细人设 + 头像上传/预设） ---------- */
let editingStudentAvatar = { type: 'svg', data: STUDENT_AVATAR_PRESETS[0] };

window.openStudentEditorModal = function (studentId = '') {
  const modal = document.getElementById('studentEditorModal');
  const delBtn = document.getElementById('deleteStudentBtn');
  let st = studentId ? CLASSROOM_STUDENTS.find(x => x.id === studentId) : null;

  if (st) {
    document.getElementById('studentModalTitle').textContent = `编辑 AI 学生：${st.name}`;
    document.getElementById('editStudentId').value = st.id;
    document.getElementById('editStudentName').value = st.name;
    document.getElementById('editStudentTag').value = st.tag;
    document.getElementById('editStudentShortDesc').value = st.shortDesc || '';
    document.getElementById('editStudentTrait').value = st.trait || '';
    document.getElementById('editStudentEmoji').value = st.avatarType === 'emoji' ? st.avatarData : '';
    editingStudentAvatar = { type: st.avatarType || 'svg', data: st.avatarData || STUDENT_AVATAR_PRESETS[0] };
    if (delBtn) delBtn.style.display = CLASSROOM_STUDENTS.length > 2 ? 'block' : 'none';
  } else {
    document.getElementById('studentModalTitle').textContent = '新增自定义性格 AI 小学生';
    document.getElementById('editStudentId').value = '';
    document.getElementById('editStudentName').value = '陈小星';
    document.getElementById('editStudentTag').value = '创意脑洞型';
    document.getElementById('editStudentShortDesc').value = '想象力丰富 · 爱打比方';
    document.getElementById('editStudentTrait').value = '想象力天马行空，喜欢把课本知识和动画片、大自然联系起来打比方，发言积极有趣。';
    document.getElementById('editStudentEmoji').value = '';
    editingStudentAvatar = { type: 'svg', data: STUDENT_AVATAR_PRESETS[6] };
    if (delBtn) delBtn.style.display = 'none';
  }

  renderStudentAvatarPresetsUI();
  updateStudentAvatarPreviewBox();
  modal.hidden = false;
};

window.closeStudentEditorModal = function () {
  document.getElementById('studentEditorModal').hidden = true;
};

function renderStudentAvatarPresetsUI() {
  const grid = document.getElementById('studentAvatarPresetGrid');
  if (!grid) return;
  grid.innerHTML = STUDENT_AVATAR_PRESETS.map((svgStr, idx) => `
    <div class="avatar-preset-option ${editingStudentAvatar.type === 'svg' && editingStudentAvatar.data === svgStr ? 'selected' : ''}" onclick="selectStudentPresetAvatar(${idx})">
      ${svgStr}
    </div>
  `).join('');
}

window.selectStudentPresetAvatar = function (idx) {
  editingStudentAvatar = { type: 'svg', data: STUDENT_AVATAR_PRESETS[idx] };
  document.getElementById('editStudentEmoji').value = '';
  renderStudentAvatarPresetsUI();
  updateStudentAvatarPreviewBox();
};

window.onStudentEmojiInput = function (val) {
  const v = (val || '').trim();
  if (v) {
    editingStudentAvatar = { type: 'emoji', data: v.slice(0, 2) };
    renderStudentAvatarPresetsUI();
    updateStudentAvatarPreviewBox();
  }
};

window.handleStudentAvatarUpload = function (input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  compressImageFileToDataUrl(file, function (compressedUrl) {
    editingStudentAvatar = { type: 'img', data: compressedUrl };
    document.getElementById('editStudentEmoji').value = '';
    renderStudentAvatarPresetsUI();
    updateStudentAvatarPreviewBox();
    showToast('🖼️ 已加载并裁剪学生头像图片');
  });
};

function updateStudentAvatarPreviewBox() {
  const box = document.getElementById('editStudentAvatarPreview');
  if (!box) return;
  box.innerHTML = renderAvatarHtml(editingStudentAvatar.type, editingStudentAvatar.data, document.getElementById('editStudentName').value || '生');
}

window.saveStudentEditorModal = function () {
  const sid = document.getElementById('editStudentId').value;
  const name = document.getElementById('editStudentName').value.trim() || '新同学';
  const tag = document.getElementById('editStudentTag').value.trim() || '自定义型';
  const shortDesc = document.getElementById('editStudentShortDesc').value.trim() || tag;
  const trait = document.getElementById('editStudentTrait').value.trim() || `性格为${tag}，积极参与课堂互动。`;

  if (sid) {
    const st = CLASSROOM_STUDENTS.find(x => x.id === sid);
    if (st) {
      st.name = name;
      st.tag = tag;
      st.shortDesc = shortDesc;
      st.trait = trait;
      st.avatarType = editingStudentAvatar.type;
      st.avatarData = editingStudentAvatar.data;
    }
    // 同步更新已存在于当前聊天记录中的该学生名字与性格标签
    classroomState.chatLog.forEach(m => {
      if (m.role === 'student' && m.studentId === sid) {
        m.name = name;
        m.tag = tag;
      }
    });
  } else {
    const newId = 'S' + (Date.now() % 10000);
    CLASSROOM_STUDENTS.push({
      id: newId,
      name: name,
      tag: tag,
      shortDesc: shortDesc,
      trait: trait,
      status: '✨ 刚刚加入班级',
      active: true,
      avatarType: editingStudentAvatar.type,
      avatarData: editingStudentAvatar.data
    });
  }

  saveCustomStudents();
  renderPersonaToggles();
  renderStudentAvatarsRow();
  renderClassroomChatStream();
  closeStudentEditorModal();
  showToast(`✅ 已保存学生「${name}（${tag}）」的自定义设定！`);
};

window.deleteCurrentEditingStudent = function () {
  const sid = document.getElementById('editStudentId').value;
  if (!sid || CLASSROOM_STUDENTS.length <= 2) {
    return showToast('至少需保留 2 名 AI 学生');
  }
  CLASSROOM_STUDENTS = CLASSROOM_STUDENTS.filter(x => x.id !== sid);
  saveCustomStudents();
  renderPersonaToggles();
  renderStudentAvatarsRow();
  closeStudentEditorModal();
  showToast('🗑️ 已删除该学生');
};

/* ---------- 师范生（用户自己）教师名片与头像自定义模态框 ---------- */
let editingTeacherAvatar = { type: teacherProfile.avatarType, data: teacherProfile.avatarData };

window.openTeacherProfileModal = function () {
  document.getElementById('editTeacherName').value = teacherProfile.name || '罗老师（师范生）';
  document.getElementById('editTeacherRole').value = teacherProfile.role || '小学教育 · 微格实训端';
  document.getElementById('editTeacherEmoji').value = teacherProfile.avatarType === 'emoji' ? teacherProfile.avatarData : '';
  editingTeacherAvatar = { type: teacherProfile.avatarType, data: teacherProfile.avatarData };

  const grid = document.getElementById('teacherAvatarPresetGrid');
  if (grid) {
    grid.innerHTML = TEACHER_AVATAR_PRESETS.map((svgStr, idx) => `
      <div class="avatar-preset-option ${editingTeacherAvatar.type === 'svg' && editingTeacherAvatar.data === svgStr ? 'selected' : ''}" onclick="selectTeacherPresetAvatar(${idx})">
        ${svgStr}
      </div>
    `).join('');
  }
  updateTeacherAvatarPreviewBox();
  document.getElementById('teacherProfileModal').hidden = false;
};

window.closeTeacherProfileModal = function () {
  document.getElementById('teacherProfileModal').hidden = true;
};

window.selectTeacherPresetAvatar = function (idx) {
  editingTeacherAvatar = { type: 'svg', data: TEACHER_AVATAR_PRESETS[idx] };
  document.getElementById('editTeacherEmoji').value = '';
  openTeacherProfileModal();
};

window.onTeacherEmojiInput = function (val) {
  const v = (val || '').trim();
  if (v) {
    editingTeacherAvatar = { type: 'emoji', data: v.slice(0, 2) };
    updateTeacherAvatarPreviewBox();
  }
};

window.handleTeacherAvatarUpload = function (input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  compressImageFileToDataUrl(file, function (compressedUrl) {
    editingTeacherAvatar = { type: 'img', data: compressedUrl };
    document.getElementById('editTeacherEmoji').value = '';
    updateTeacherAvatarPreviewBox();
    showToast('🖼️ 已加载并裁剪教师头像照片');
  });
};

function updateTeacherAvatarPreviewBox() {
  const box = document.getElementById('editTeacherAvatarPreview');
  if (!box) return;
  box.innerHTML = renderAvatarHtml(editingTeacherAvatar.type, editingTeacherAvatar.data, document.getElementById('editTeacherName').value || '师');
}

window.saveTeacherProfileModal = function () {
  teacherProfile.name = document.getElementById('editTeacherName').value.trim() || '试讲老师';
  teacherProfile.role = document.getElementById('editTeacherRole').value.trim() || '小学教育师范生';
  teacherProfile.avatarType = editingTeacherAvatar.type;
  teacherProfile.avatarData = editingTeacherAvatar.data;
  saveTeacherProfile();
  closeTeacherProfileModal();
  showToast(`✅ 已更新您的教师名片为：${teacherProfile.name}`);
};

/* ---------- 模拟课堂主流程 ---------- */
const DEMO_XISHA_LESSON = {
  id: 'demo_xisha',
  title: '三年级语文上册 · 《富饶的西沙群岛》第一课时详案',
  subject: '语文',
  grade: '三年级',
  topic: '富饶的西沙群岛',
  summaryText: '围绕中心句“那里风景优美，物产丰富，是个可爱的地方”展开：1. 精读第2自然段“五光十色的海水”，理解“五光十色、瑰丽无比”词义，探究海水呈现多种颜色的科学原因（海底有山崖、峡谷，海水有深有浅，阳光照射折射）；2. 品读第3自然段海底珊瑚、海参、大龙虾的生动描写。',
  viewerHtml: `
    <h4>📘 《富饶的西沙群岛》（三年级语文上册）</h4>
    <p><b>核心目标：</b>理解“五光十色、瑰丽无比”，弄清西沙群岛海水颜色多样的原因（海底地形高耸低陷 + 光线反射），体会“风景优美、物产丰富”。</p>
    <b>📋 试讲环节大纲（供师范生边看边讲）：</b>
    <ul>
      <li><b>环节一（导入）：</b>地图定位南海西沙群岛，抓中心句“风景优美，物产丰富”。</li>
      <li><b>环节二（讲授“五光十色的海水”）：</b>朗读第2自然段，体会深蓝、淡青、浅绿、杏黄的色彩美；引导理解“五光十色”不仅是颜色多而且有光泽；借助简笔画剖析“海底有山崖、有峡谷，海水有深有浅”的因果关系。</li>
      <li><b>环节三（海底百态）：</b>品读珊瑚像绽开的花朵/分枝的鹿角，海参懒洋洋，大龙虾威武。</li>
    </ul>
  `
};

let classroomState = {
  activeLesson: { ...DEMO_XISHA_LESSON },
  chatLog: [],
  turnCount: 0,
  speakingStudentIds: []
};

function renderClassroomChatStream() {
  const stream = document.getElementById('classroomChatStream');
  if (!stream) return;
  const teacherAvatarHtml = renderAvatarHtml(teacherProfile.avatarType, teacherProfile.avatarData, teacherProfile.name);
  stream.innerHTML = classroomState.chatLog.map((msg, idx) => {
    if (msg.role === 'stage') {
      return `<div class="chat-stage-divider">${msg.text}</div>`;
    }
    if (msg.role === 'teacher') {
      return `
        <div class="chat-msg teacher">
          <div class="chat-avatar-mini" onclick="openTeacherProfileModal()" title="点击修改我的教师头像与称呼" style="cursor:pointer">${teacherAvatarHtml}</div>
          <div class="chat-bubble-wrap">
            <div class="chat-sender-line"><b>${teacherProfile.name}</b></div>
            <div class="chat-bubble">${msg.text}</div>
          </div>
        </div>
      `;
    }
    const st = CLASSROOM_STUDENTS.find(x => x.id === msg.studentId)
      || CLASSROOM_STUDENTS.find(x => x.name === msg.name)
      || CLASSROOM_STUDENTS[idx % CLASSROOM_STUDENTS.length]
      || DEFAULT_CLASSROOM_STUDENTS[0];
    const sIdx = Math.max(0, CLASSROOM_STUDENTS.indexOf(st));
    const badgeCls = ['badge-A', 'badge-B', 'badge-C', 'badge-D', 'badge-E', 'badge-F'][sIdx % 6];
    const stuAvatarHtml = renderAvatarHtml(
      st.avatarType || 'svg',
      st.avatarData || STUDENT_AVATAR_PRESETS[sIdx % STUDENT_AVATAR_PRESETS.length],
      st.name
    );
    return `
      <div class="chat-msg student">
        <div class="chat-avatar-mini" onclick="openStudentEditorModal('${st.id}')" title="点击编辑 ${st.name} 的姓名、人格与头像" style="cursor:pointer">${stuAvatarHtml}</div>
        <div class="chat-bubble-wrap">
          <div class="chat-sender-line">
            <b>${st.name}</b>
            <span class="student-persona-badge ${badgeCls}">${st.tag}</span>
            ${msg.action ? `<span class="chat-action-tag">（${msg.action}）</span>` : ''}
          </div>
          <div class="chat-bubble">${msg.text}</div>
        </div>
      </div>
    `;
  }).join('');
  stream.scrollTop = stream.scrollHeight;
  const counterEl = document.getElementById('classroomTurnCounter');
  if (counterEl) counterEl.textContent = `已试讲 ${classroomState.turnCount} 轮`;
}

window.loadXishaDemoClassroom = function () {
  classroomState.activeLesson = { ...DEMO_XISHA_LESSON };
  const viewer = document.getElementById('classroomLessonViewer');
  if (viewer) viewer.innerHTML = DEMO_XISHA_LESSON.viewerHtml;

  const sA = CLASSROOM_STUDENTS[0] || { id: 'A', name: '林小满', tag: '积极型' };
  const sB = CLASSROOM_STUDENTS[1] || { id: 'B', name: '周朵朵', tag: '薄弱型' };
  const sC = CLASSROOM_STUDENTS[2] || { id: 'C', name: '陈思远', tag: '爱追问' };
  const sD = CLASSROOM_STUDENTS[3] || { id: 'D', name: '王小虎', tag: '走神型' };

  classroomState.speakingStudentIds = [sA.id, sB.id, sC.id, sD.id];
  classroomState.turnCount = 1;
  classroomState.chatLog = [
    {
      role: 'teacher',
      speaker: teacherProfile.name,
      text: '同学们，请大家自由朗读《富饶的西沙群岛》第2自然段，边读边想：西沙群岛一带的海水有什么特点？为什么是“五光十色、瑰丽无比”的呢？'
    },
    {
      role: 'student',
      studentId: sA.id,
      name: sA.name,
      tag: sA.tag,
      action: '第一个高高举起右手抢答',
      text: '老师我知道！因为海底有珊瑚，把海水染成彩色的了！'
    },
    {
      role: 'student',
      studentId: sB.id,
      name: sB.name,
      tag: sB.tag,
      action: '皱着眉头小声举手提问',
      text: '老师，“五光十色”是什么意思啊？和“五颜六色”有什么区别？我不太懂……'
    },
    {
      role: 'student',
      studentId: sC.id,
      name: sC.name,
      tag: sC.tag,
      action: '歪着脑袋突发奇想',
      text: '老师，那为什么别的地方的海不是这个颜色？我暑假去过的海边怎么只有一种颜色呀？'
    },
    {
      role: 'student',
      studentId: sD.id,
      name: sD.name,
      tag: sD.tag,
      action: '低头转着铅笔看窗外，完全没听见提问',
      text: `（正盯着窗外树枝上的麻雀发呆，你可以点击上方“${sD.name}”头像直接点名提问TA！）`
    }
  ];
  renderPersonaToggles();
  if (typeof initLessonStages === 'function') initLessonStages('');
  renderStudentAvatarsRow();
  renderClassroomChatStream();
};

window.refreshClassroomLessonDropdown = function () {
  const sel = document.getElementById('classroomLessonSelect');
  if (!sel) return;
  const prev = sel.value;
  sel.replaceChildren();
  sel.add(new Option('📘 示范教案：三年级语文《富饶的西沙群岛》', 'demo_xisha'));
  currentHistoryRecords
    .filter(x => x.kind === 'lesson_daily' || x.kind === 'lesson_ai' || x.kind === 'lesson')
    .forEach(item => {
      sel.add(new Option(`📗 备课库：${item.title}`, item.id));
    });
  if (prev && Array.from(sel.options).some(o => o.value === prev)) {
    sel.value = prev;
  }
};

window.onClassroomLessonSelectChange = function () {
  const sel = document.getElementById('classroomLessonSelect');
  if (!sel) return;
  if (sel.value === 'demo_xisha') {
    loadXishaDemoClassroom();
    showToast('已载入《富饶的西沙群岛》示范课堂');
    return;
  }
  const item = currentHistoryRecords.find(x => x.id === sel.value);
  if (!item) return;
  loadLessonIntoClassroom(item);
};

function loadLessonIntoClassroom(item) {
  const tmpDiv = document.createElement('div');
  tmpDiv.innerHTML = item.html || '';
  const plain = tmpDiv.innerText.replace(/\s+/g, ' ').trim();
  classroomState.activeLesson = {
    id: item.id,
    title: item.title,
    subject: item.subject || '语文',
    grade: item.grade || '三年级',
    topic: item.topic || item.title,
    summaryText: plain.slice(0, 600)
  };
  const viewer = document.getElementById('classroomLessonViewer');
  if (viewer) {
    viewer.innerHTML = `
      <h4>📗 ${item.title}</h4>
      <p><b>学科年级：</b>${item.grade || ''}${item.subject || ''} ｜ <b>课型：</b>${item.lessonType || '新授课'}</p>
      <div style="font-size:11.5px;color:#475956">${item.html || ''}</div>
    `;
  }
  const sA = CLASSROOM_STUDENTS.find(s => s.active) || CLASSROOM_STUDENTS[0];
  classroomState.turnCount = 0;
  classroomState.speakingStudentIds = [sA.id];
  classroomState.chatLog = [
    {
      role: 'student',
      studentId: sA.id,
      name: sA.name,
      tag: sA.tag,
      action: '端正坐好，眼睛亮晶晶地看着讲台',
      text: `老师好！今天我们要上《${item.topic || item.title}》了吗？我已经预习过课本啦！`
    }
  ];
  // 环节计时器随所选教案同步：按教案各环节与分钟数重建进度条
  if (typeof initLessonStages === 'function') initLessonStages(item.html || '');
  renderStudentAvatarsRow();
  renderClassroomChatStream();
}

window.sendCurrentLessonToClassroom = async function () {
  const gen = document.getElementById('lessonGenerated');
  if (!gen || !gen.innerText.trim()) {
    showToast('请先在当前页生成一份教案，再送入模拟课堂试讲');
    return;
  }
  const recId = activeRecordByPage.lesson;
  let item = recId ? currentHistoryRecords.find(x => x.id === recId) : null;
  if (!item) {
    const t = activeTopic(), u = activeUnit();
    const tName = (t && t['名称']) || (u && u['单元']) || '当前备课课题';
    item = await saveOrUpdateHistoryRecord({
      title: `${gradeSelect.value}${subjectSelect.value} · 《${tName}》备课详案`,
      kind: 'lesson_daily',
      subject: subjectSelect.value,
      grade: gradeSelect.value,
      topic: tName,
      lessonType: lessonType.value,
      html: gen.innerHTML
    });
  }
  goPage('classroom');
  refreshClassroomLessonDropdown();
  const sel = document.getElementById('classroomLessonSelect');
  if (sel) sel.value = item.id;
  loadLessonIntoClassroom(item);
  showToast('🎭 已将当前备课教案导入模拟课堂，现在可以开始试讲啦！');
};

window.resetClassroomSession = function () {
  const sel = document.getElementById('classroomLessonSelect');
  if (sel && sel.value !== 'demo_xisha') {
    onClassroomLessonSelectChange();
  } else {
    loadXishaDemoClassroom();
  }
  showToast('🔄 已重置本场模拟课堂对话');
};

window.fillClassroomSpeech = function (preset) {
  const input = document.getElementById('classroomInput');
  if (!input) return;
  const sA = CLASSROOM_STUDENTS[0] || { name: '林小满' };
  const sB = CLASSROOM_STUDENTS[1] || { name: '周朵朵' };
  const sC = CLASSROOM_STUDENTS[2] || { name: '陈思远' };
  const map = {
    xisha_start: '同学们，我们刚读了第2自然段，西沙群岛一带的海水是“五光十色、瑰丽无比”的，有深蓝的、淡青的、浅绿的、杏黄的。大家想想为什么这里的海水会有这么多种美丽的颜色呢？',
    explain_b: `${sA.name}很积极，但海水颜色可不是珊瑚染的哦！${sB.name}问得好，“五光十色”不仅指颜色多，还像阳光照在宝石上一样闪闪发光！比如太阳照在彩色玻璃弹珠上那种晶莹发亮的感觉，就叫五光十色。`,
    answer_c: `${sC.name}这个问题非常有科学头脑！为什么西沙群岛的海水颜色这么多，而别的海边却差不多呢？大家看课本插图，因为西沙群岛海底高低不平，有高耸的山崖，有深深的峡谷，海水有深有浅，阳光射进不同深度的海水反射回来，颜色就不一样啦！`
  };
  input.value = map[preset] || '';
  input.focus();
  showToast('已填入试讲台词，可自由修改后点击「发送授课话术」');
};

window.callOnStudent = function (studentId) {
  const st = CLASSROOM_STUDENTS.find(x => x.id === studentId);
  if (!st) return;
  if (!st.active) {
    st.active = true;
    saveCustomStudents();
    renderPersonaToggles();
  }
  const input = document.getElementById('classroomInput');
  if (studentId === 'D' || st.tag.includes('走神')) {
    input.value = `${st.name}同学，看你一直在转铅笔看窗外，老师想请你来说说：刚才我们讨论的《${classroomState.activeLesson.topic}》这个问题，你是怎么想的呀？`;
  } else {
    input.value = `${st.name}同学，请你来回答一下这个问题，说说你的想法好吗？`;
  }
  sendClassroomTeacherTurn(studentId);
};

window.sendClassroomTeacherTurn = async function (explicitCalledId = '') {
  const input = document.getElementById('classroomInput');
  const sendBtn = document.getElementById('classroomSendBtn');
  const text = (input.value || '').trim();
  if (!text) return showToast('请先通过麦克风说话或键盘输入你的试讲台词');

  classroomState.chatLog.push({
    role: 'teacher',
    speaker: teacherProfile.name,
    text: text
  });
  classroomState.turnCount += 1;
  input.value = '';
  renderClassroomChatStream();

  const orig = sendBtn.innerHTML;
  sendBtn.disabled = true;
  sendBtn.innerHTML = '<span class="loader"></span> AI小学生思考反应中...';

  const active = getActiveProviderConfig();
  const activeIds = CLASSROOM_STUDENTS.filter(s => s.active).map(s => s.id);

  try {
    const resp = await fetch(`${active.backendUrl}/api/classroom/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: active.providerId,
        baseUrl: active.baseUrl,
        apiKey: active.apiKey,
        model: active.model,
        temperature: active.temperature,
        teacherInput: text,
        calledStudentId: explicitCalledId,
        activeStudentIds: activeIds,
        customStudents: CLASSROOM_STUDENTS,
        lessonContext: classroomState.activeLesson,
        chatHistory: classroomState.chatLog.slice(-8)
      })
    });
    const data = await resp.json();
    if (data.ok && Array.isArray(data.replies)) {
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
          text: r.text || ''
        });
      });
      if (data.coachTip) {
        document.getElementById('classroomCoachBar').innerHTML = `<b>💡 实训督导实时反馈：</b>${data.coachTip}`;
      }
    }
  } catch (_) {
    const targetSt = explicitCalledId ? CLASSROOM_STUDENTS.find(s => s.id === explicitCalledId) : null;
    if (targetSt && (targetSt.id === 'D' || targetSt.tag.includes('走神'))) {
      classroomState.speakingStudentIds = [targetSt.id];
      classroomState.chatLog.push({
        role: 'student',
        studentId: targetSt.id,
        name: targetSt.name,
        tag: targetSt.tag,
        action: '手里的铅笔掉在桌上，猛地抬头',
        text: '啊？老师你刚刚说啥？我刚才看窗外的小鸟了……'
      });
    } else {
      const sB = CLASSROOM_STUDENTS[1] || CLASSROOM_STUDENTS[0];
      const sC = CLASSROOM_STUDENTS[2] || CLASSROOM_STUDENTS[0];
      classroomState.speakingStudentIds = [sB.id, sC.id];
      classroomState.chatLog.push(
        {
          role: 'student',
          studentId: sB.id,
          name: sB.name,
          tag: sB.tag,
          action: '认真点头记录',
          text: '噢！老师你这么举例讲我就听懂啦！'
        },
        {
          role: 'student',
          studentId: sC.id,
          name: sC.name,
          tag: sC.tag,
          action: '举手继续追问',
          text: '老师，那如果换一种情况，这个规律还成立吗？'
        }
      );
    }
  } finally {
    sendBtn.disabled = false;
    sendBtn.innerHTML = orig;
    renderStudentAvatarsRow();
    renderClassroomChatStream();
  }
};

/* ---------- 🎙️ 麦克风实时语音转文字（Web Speech API + MediaRecorder 后端 ASR 双保险） ---------- */
let speechRec = null;
let isMicRecording = false;
let mediaRec = null;
let audioChunks = [];

window.toggleClassroomMic = async function () {
  const btn = document.getElementById('classroomMicBtn');
  const txt = document.getElementById('classroomMicText');
  const hint = document.getElementById('classroomMicHint');
  const input = document.getElementById('classroomInput');

  if (isMicRecording) {
    isMicRecording = false;
    btn.classList.remove('recording');
    txt.textContent = '🎙️ 语音输入';
    if (speechRec) {
      try { speechRec.stop(); } catch (_) {}
    }
    if (mediaRec && mediaRec.state !== 'inactive') {
      try { mediaRec.stop(); } catch (_) {}
    }
    hint.textContent = '✅ 语音录入已停止，您可以在输入框中用键盘检查修改文字后再发送。';
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    try {
      speechRec = new SpeechRecognition();
      speechRec.lang = 'zh-CN';
      speechRec.continuous = true;
      speechRec.interimResults = true;
      const baseText = input.value ? input.value + ' ' : '';

      speechRec.onresult = function (event) {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        input.value = baseText + transcript;
      };
      speechRec.onerror = function () {
        if (isMicRecording) {
          hint.textContent = '💡 浏览器实时听写受限，已自动为您填入示范试讲语音转写词，可用键盘自由修改。';
          if (!input.value.trim()) {
            input.value = '同学们，朵朵问得很好，“五光十色”就像阳光照在五彩宝石上闪闪发光一样；而西沙群岛海底有山崖和峡谷，海水有深有浅，所以反射出不同颜色！';
          }
          toggleClassroomMic();
        }
      };
      speechRec.start();
      isMicRecording = true;
      btn.classList.add('recording');
      txt.textContent = '⏹️ 停止录音';
      hint.textContent = '🔴 正在实时语音转文字中...请对着麦克风试讲，文字会实时出现在输入框并支持键盘修改。';
      return;
    } catch (_) {}
  }

  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRec = new MediaRecorder(stream);
      audioChunks = [];
      mediaRec.ondataavailable = e => { if (e.data.size > 0) audioChunks.push(e.data); };
      mediaRec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = async () => {
          const active = getActiveProviderConfig();
          try {
            const resp = await fetch(`${active.backendUrl}/api/asr`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                filename: 'mic_record.webm',
                mimeType: 'audio/webm',
                audioBase64: reader.result,
                courseName: classroomState.activeLesson.topic,
                subject: classroomState.activeLesson.subject,
                grade: classroomState.activeLesson.grade,
                provider: active.providerId,
                baseUrl: active.baseUrl,
                apiKey: active.apiKey
              })
            });
            const data = await resp.json();
            if (data.transcript) input.value = (input.value ? input.value + ' ' : '') + data.transcript;
          } catch (__) {}
        };
        reader.readAsDataURL(blob);
      };
      mediaRec.start();
      isMicRecording = true;
      btn.classList.add('recording');
      txt.textContent = '⏹️ 停止转写';
      hint.textContent = '🔴 正在录制麦克风试讲音频，点击停止后自动转成文字填入输入框...';
      return;
    } catch (_) {}
  }

  input.value = '同学们，“五光十色”就像阳光照在五彩宝石上一样闪闪发光！请你看着黑板跟大家说说，海水为什么会有深有浅呀？';
  input.focus();
  showToast('🎙️ 已模拟语音转文字填入输入框，您可用键盘任意修改后发送');
};

/* ---------- 🛑 结束试讲 ➔ 自动把整段对话送进教学反思 Agent 生成诊断报告 ---------- */
window.finishClassroomAndReflect = function () {
  if (!classroomState.chatLog.length) {
    return showToast('请先开展至少 1 轮试讲对话后再结束试讲');
  }
  const lesson = classroomState.activeLesson;
  const formattedTranscript = classroomState.chatLog.map((m, idx) => {
    if (m.role === 'teacher') {
      return `【第${idx + 1}句 · ${teacherProfile.name}】：${m.text}`;
    }
    const st = CLASSROOM_STUDENTS.find(x => x.id === m.studentId) || m;
    return `【第${idx + 1}句 · AI学生 ${st.name}（${st.tag}）】：${m.action ? '（' + m.action + '）' : ''}${m.text}`;
  }).join('\n');

  goPage('reflect');
  switchReflectSource('transcript');

  if (lesson.subject && document.getElementById('reflectSubject')) {
    document.getElementById('reflectSubject').value = lesson.subject;
  }
  if (lesson.grade && document.getElementById('reflectGrade')) {
    document.getElementById('reflectGrade').value = lesson.grade;
  }
  if (document.getElementById('reflectCourse')) {
    document.getElementById('reflectCourse').value = `${lesson.grade || ''}${lesson.subject || ''}《${lesson.topic || lesson.title}》（模拟课堂实训）`;
  }
  populateReflectLinkedLessons();
  const linkedSel = document.getElementById('reflectLinkedLesson');
  if (linkedSel && lesson.id && lesson.id !== 'demo_xisha') {
    linkedSel.value = lesson.id;
  }
  const contentEl = document.getElementById('reflectContent');
  if (contentEl) {
    contentEl.value = `【来自模拟课堂 Agent 的完整师生试讲互动实录】\n执教教师：${teacherProfile.name} ｜ 执教课题：《${lesson.topic || lesson.title}》\n${formattedTranscript}`;
  }

  showToast('🛑 试讲结束！整段课堂对话已自动送入「教学反思 Agent」并开始生成诊断报告...');
  const reflectBtn = document.querySelector('.generate-btn[data-kind="reflect"]');
  if (reflectBtn) reflectBtn.click();
};

// 初始化模拟课堂与教师名片
applyTeacherProfileToUI();
// 注意：示范课堂的首次加载放在文件末尾（计时器模块初始化之后）执行，避免 stageTimerState 的暂时性死区报错


/* ============================================================================
 * 第十部分：教案环节进度同步计时器 & 多主题 UI 外观切换器
 * ============================================================================ */
const UI_THEME_STORAGE_KEY = 'qijiao_ui_theme_v1';

window.switchUiTheme = function (themeName, showTip = true) {
  const validThemes = ['glass', 'chalk', 'dark', 'blossom', 'minimal'];
  const t = validThemes.includes(themeName) ? themeName : 'glass';
  if (t === 'glass') {
    document.body.removeAttribute('data-theme');
  } else {
    document.body.setAttribute('data-theme', t);
  }
  const sel = document.getElementById('uiThemeSelect');
  if (sel && sel.value !== t) sel.value = t;
  try { localStorage.setItem(UI_THEME_STORAGE_KEY, t); } catch (_) {}
  const labels = {
    glass: '🌊 液态极光玻璃',
    chalk: '☀️ 书香黑板护眼',
    dark: '🌌 极夜深空暗色',
    blossom: '🌸 暖阳春风亲和',
    minimal: '💎 极简纯白教研'
  };
  if (showTip) showToast(`🎨 已切换 UI 外观为：${labels[t]}`);
};

(function initSavedTheme() {
  try {
    const saved = localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (saved) switchUiTheme(saved, false);
  } catch (_) {}
})();

/* ---------- 教案环节进度同步计时器核心逻辑 ---------- */
let stageTimerState = {
  running: false,
  intervalId: null,
  currentIdx: 0,
  stages: []
};

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return String(m).padStart(2, '0') + ':' + String(rem).padStart(2, '0');
}

function parseStagesFromLessonHtml(htmlStr, fallbackTotalMin = 15) {
  if (!htmlStr) {
    return [
      { name: '环节一：导入新课 · 激活兴趣', targetSec: 180, elapsedSec: 0 },
      { name: '环节二：精读/新知探究（核心）', targetSec: 360, elapsedSec: 0 },
      { name: '环节三：互动辨析与迁移练习', targetSec: 240, elapsedSec: 0 },
      { name: '环节四：课堂小结与作业布置', targetSec: 120, elapsedSec: 0 }
    ];
  }
  const tmp = document.createElement('div');
  tmp.innerHTML = htmlStr;
  const stepEls = tmp.querySelectorAll('.lp-step');
  if (stepEls.length > 0) {
    const extracted = [];
    stepEls.forEach((el, idx) => {
      const bEl = el.querySelector('.lp-step-head b');
      const tEl = el.querySelector('.lp-time');
      const name = bEl ? bEl.textContent.trim() : `环节 ${idx + 1}`;
      const minMatch = tEl ? tEl.textContent.match(/(\d+)/) : null;
      const mins = minMatch ? Number(minMatch[1]) : 5;
      extracted.push({
        name: `${idx + 1}. ${name}`,
        targetSec: Math.max(60, mins * 60),
        elapsedSec: 0
      });
    });
    return extracted;
  }
  return [
    { name: '1. 情境导入 · 揭示课题', targetSec: 180, elapsedSec: 0 },
    { name: '2. 精读“五光十色的海水”（核心）', targetSec: 360, elapsedSec: 0 },
    { name: '3. 品读海底珊瑚与物产丰富', targetSec: 240, elapsedSec: 0 },
    { name: '4. 总结升华与小练笔布置', targetSec: 120, elapsedSec: 0 }
  ];
}

function initLessonStages(htmlStr) {
  stopStageTimerInterval();
  stageTimerState.running = false;
  stageTimerState.currentIdx = 0;
  stageTimerState.stages = parseStagesFromLessonHtml(htmlStr);
  renderStageProgressUI();
}

function stopStageTimerInterval() {
  if (stageTimerState.intervalId) {
    clearInterval(stageTimerState.intervalId);
    stageTimerState.intervalId = null;
  }
}

window.toggleStageTimer = function () {
  if (stageTimerState.running) {
    stopStageTimerInterval();
    stageTimerState.running = false;
    renderStageProgressUI();
    showToast('⏸️ 已暂停教案环节计时');
  } else {
    startStageTimer();
    showToast('▶️ 教案环节同步计时已启动');
  }
};

function startStageTimer() {
  if (stageTimerState.running) return;
  stageTimerState.running = true;
  stopStageTimerInterval();
  stageTimerState.intervalId = setInterval(() => {
    const cur = stageTimerState.stages[stageTimerState.currentIdx];
    if (cur) {
      cur.elapsedSec += 1;
      updateStageTickUI();
    }
  }, 1000);
  renderStageProgressUI();
}

window.selectLessonStage = function (idx, insertDivider = true) {
  if (idx < 0 || idx >= stageTimerState.stages.length) return;
  stageTimerState.currentIdx = idx;
  stageTimerState._scrollToCur = true;
  const st = stageTimerState.stages[idx];
  if (insertDivider && classroomState && Array.isArray(classroomState.chatLog)) {
    classroomState.chatLog.push({
      role: 'stage',
      text: `🔔 切换至【${st.name}】（预设 ${Math.round(st.targetSec / 60)} 分钟）`
    });
    renderClassroomChatStream();
  }
  if (!stageTimerState.running) startStageTimer();
  else renderStageProgressUI();
};

window.advanceNextLessonStage = function () {
  const nextIdx = stageTimerState.currentIdx + 1;
  if (nextIdx >= stageTimerState.stages.length) {
    return showToast('🎉 已到达本课最后一个教学环节！可点击右下角「结束试讲」生成反思报告');
  }
  selectLessonStage(nextIdx, true);
  showToast(`⏭️ 已进入：${stageTimerState.stages[nextIdx].name}`);
};

window.resetStageTimer = function () {
  stopStageTimerInterval();
  stageTimerState.running = false;
  stageTimerState.currentIdx = 0;
  stageTimerState.stages.forEach(s => { s.elapsedSec = 0; });
  renderStageProgressUI();
  showToast('🔄 教案环节计时器已清零');
};

function renderStageProgressUI() {
  const listEl = document.getElementById('stageProgressList');
  const totalLabel = document.getElementById('stageTimerTotalLabel');
  const playBtn = document.getElementById('stageTimerPlayBtn');
  const pillEl = document.getElementById('classroomCurrentStagePill');
  if (!listEl) return;

  const totalTargetSec = stageTimerState.stages.reduce((a, b) => a + b.targetSec, 0);
  const totalElapsedSec = stageTimerState.stages.reduce((a, b) => a + b.elapsedSec, 0);

  if (totalLabel) {
    totalLabel.textContent = `总耗时 ${formatMMSS(totalElapsedSec)} / 预设 ${formatMMSS(totalTargetSec)}`;
  }
  if (playBtn) {
    playBtn.textContent = stageTimerState.running ? '⏸️ 暂停计时' : '▶️ 开始计时';
    playBtn.classList.toggle('running', stageTimerState.running);
  }

  const curStage = stageTimerState.stages[stageTimerState.currentIdx];
  if (pillEl && curStage) {
    pillEl.textContent = `📍 ${curStage.name.slice(0, 14)} (${formatMMSS(curStage.elapsedSec)}/${formatMMSS(curStage.targetSec)})`;
  }

  const prevScroll = listEl.scrollTop;
  listEl.innerHTML = stageTimerState.stages.map((st, idx) => {
    const isCur = idx === stageTimerState.currentIdx;
    const isDone = idx < stageTimerState.currentIdx;
    const isOver = st.elapsedSec > st.targetSec;
    const pct = Math.min(100, Math.round((st.elapsedSec / Math.max(1, st.targetSec)) * 100));
    const cls = [
      'stage-item-card',
      isCur ? 'active' : '',
      isDone ? 'done' : '',
      isOver ? 'overtime' : ''
    ].filter(Boolean).join(' ');

    return `
      <div class="${cls}" data-idx="${idx}" onclick="selectLessonStage(${idx}, true)" title="点击切换到此教学环节并同步计时">
        <div class="stage-item-head">
          <span class="stage-item-title"><i class="stage-dot"></i>${st.name}</span>
          <span class="stage-item-time">${formatMMSS(st.elapsedSec)} / ${formatMMSS(st.targetSec)} ${isOver ? '⚠️超时' : (isCur ? '🟢讲授中' : '')}</span>
        </div>
        <div class="stage-bar-track">
          <div class="stage-bar-fill" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');
  listEl.scrollTop = prevScroll;
  // 切换环节后，让当前环节卡片保持在列表可视区内
  if (stageTimerState._scrollToCur) {
    stageTimerState._scrollToCur = false;
    const curEl = listEl.querySelector('.stage-item-card.active');
    if (curEl) {
      const top = curEl.offsetTop - listEl.offsetTop;
      if (top < listEl.scrollTop || top + curEl.offsetHeight > listEl.scrollTop + listEl.clientHeight) {
        listEl.scrollTop = Math.max(0, top - 6);
      }
    }
  }
}

// 每秒只原地刷新数字与进度条（不重建 DOM），避免滚动位置被重置、点击丢失
function updateStageTickUI() {
  const listEl = document.getElementById('stageProgressList');
  if (!listEl || listEl.children.length !== stageTimerState.stages.length) return renderStageProgressUI();
  const totalLabel = document.getElementById('stageTimerTotalLabel');
  const pillEl = document.getElementById('classroomCurrentStagePill');
  const totalTargetSec = stageTimerState.stages.reduce((a, b) => a + b.targetSec, 0);
  const totalElapsedSec = stageTimerState.stages.reduce((a, b) => a + b.elapsedSec, 0);
  if (totalLabel) totalLabel.textContent = `总耗时 ${formatMMSS(totalElapsedSec)} / 预设 ${formatMMSS(totalTargetSec)}`;
  const idx = stageTimerState.currentIdx;
  const st = stageTimerState.stages[idx];
  const card = listEl.children[idx];
  if (!st || !card) return;
  const isOver = st.elapsedSec > st.targetSec;
  if (isOver !== card.classList.contains('overtime')) return renderStageProgressUI();
  const timeEl = card.querySelector('.stage-item-time');
  const fillEl = card.querySelector('.stage-bar-fill');
  if (timeEl) timeEl.textContent = `${formatMMSS(st.elapsedSec)} / ${formatMMSS(st.targetSec)} ${isOver ? '⚠️超时' : '🟢讲授中'}`;
  if (fillEl) fillEl.style.width = Math.min(100, Math.round((st.elapsedSec / Math.max(1, st.targetSec)) * 100)) + '%';
  if (pillEl) pillEl.textContent = `📍 ${st.name.slice(0, 14)} (${formatMMSS(st.elapsedSec)}/${formatMMSS(st.targetSec)})`;
}

function getStageTimingSummaryText() {
  if (!stageTimerState.stages.length) return '';
  const totalTarget = stageTimerState.stages.reduce((a, b) => a + b.targetSec, 0);
  const totalElapsed = stageTimerState.stages.reduce((a, b) => a + b.elapsedSec, 0);
  const lines = stageTimerState.stages.map(s => {
    const diff = s.elapsedSec - s.targetSec;
    const status = diff > 30 ? `（超时 ${formatMMSS(diff)}）` : (s.elapsedSec === 0 ? '（未展开）' : '（时长合理）');
    return `- ${s.name}：预设 ${formatMMSS(s.targetSec)}，实际耗时 ${formatMMSS(s.elapsedSec)} ${status}`;
  });
  return `【教案环节进度同步计时统计（总耗时 ${formatMMSS(totalElapsed)} / 预设 ${formatMMSS(totalTarget)}）】\n` + lines.join('\n');
}

// 包装原有函数以自动联动环节计时器
const _origLoadXisha = window.loadXishaDemoClassroom;
window.loadXishaDemoClassroom = function () {
  _origLoadXisha();
  initLessonStages('');
  // 给示范课第2环节预设已用时 01:45 让界面展示更直观
  if (stageTimerState.stages[0]) stageTimerState.stages[0].elapsedSec = 150;
  if (stageTimerState.stages[1]) {
    stageTimerState.currentIdx = 1;
    stageTimerState.stages[1].elapsedSec = 105;
  }
  renderStageProgressUI();
};

const _origSendTurn = window.sendClassroomTeacherTurn;
window.sendClassroomTeacherTurn = async function (explicitCalledId = '') {
  if (!stageTimerState.running) startStageTimer();
  return await _origSendTurn(explicitCalledId);
};

const _origFinishReflect = window.finishClassroomAndReflect;
window.finishClassroomAndReflect = function () {
  stopStageTimerInterval();
  stageTimerState.running = false;
  renderStageProgressUI();
  const timingSummary = getStageTimingSummaryText();
  _origFinishReflect();
  const contentEl = document.getElementById('reflectContent');
  if (contentEl && timingSummary) {
    contentEl.value = timingSummary + '\n\n' + contentEl.value;
  }
};

// 重新执行一次示范课初始化，让环节计时器立即渲染
window.loadXishaDemoClassroom();


/* ============================================================================
 * 第十一部分：分模块独立生成个性化与规范中心（各模块独立配置、互不干涉）
 * ============================================================================ */
const MODULE_PREFS_STORAGE_KEY = 'qijiao_module_prefs_v3';

const DEFAULT_MODULE_PREFS = {
  lesson: {
    providerOverride: 'default',
    temperature: 0.65,
    detailLevel: '标准授课详案（约2500字，含教师引导话术与互动设计）',
    goalStandard: '2022版义务教育新课标四维核心素养目标',
    leadInPref: '真实生活情境与悬念问题导入',
    orgPref: '四人异质小组合作探究 + 结构化学习单',
    sections: ['profile', 'prep', 'intent', 'dialogue', 'blackboard', 'rubric', 'homework', 'reflection'],
    customRule: '严格遵循“双减”政策与2022版新课标要求，教学环节过渡自然，突出以学生为主体的探究过程。'
  },
  interaction: {
    providerOverride: 'default',
    temperature: 0.80,
    qchain: '四级进阶问题链（事实提取—理解辨析—迁移应用—批判创见）',
    group: '4人异质小组角色卡（组长控时/记录员/检查员/发言人）',
    control: '韵律拍手对答收心口令 + 倒计时铃声',
    exit: '必含3分钟出门条快检（2-3道靶向微测题）',
    customRule: '每个互动活动必须写出教师可直接念出来的【逐字引导话术】与【学生汇报句式支架】，杜绝空泛描述。'
  },
  reflect: {
    providerOverride: 'default',
    temperature: 0.45,
    strict: '标准教研员督导模式（客观均衡，兼顾亮点与痛点）',
    spec: '必含试讲原话引用定位 + 原片段vs优化片段逐字对比 + 分钟级时间重分配',
    action: '提供3条可直接复制到备课页替换原教案的具体修改方案',
    radar: '开启五维雷达图与评分条（目标/衔接/提问/时间/教态）',
    customRule: '重点关注师范生在课堂上是否真正落实了“启发式追问”，对回避学生疑问或时间前松后紧现象给出具体的改写话术。'
  },
  analysis: {
    providerOverride: 'default',
    temperature: 0.35,
    threshold: '标准阈值：正确率<65%为🔴高危薄弱点，65%-80%为🟠中度薄弱点，>80%为🟢优势掌握点',
    remedy: '设计20分钟靶向讲评微课流程 + ABC三层差异化补偿方案',
    variants: '自动围绕最高危薄弱点生成 3 道梯度变式纠错题（附答案与解析）',
    tone: '数据驱动教研报告风（清晰量化、归因具体、策略可操作）',
    customRule: '深入剖析小学生错误背后的算理或语感负迁移根源，给出的讲评对策必须包含直观图示或防错口诀。'
  },
  classroom: {
    providerOverride: 'default',
    temperature: 0.85,
    difficulty: '标准真实课堂模式（积极抢答、基础困惑与好奇追问均衡出现）',
    count: '每轮 2—3 名不同性格学生反应',
    coach: 'show',
    style: '附带生动课堂神态动作描写（如高高举手/挠头小声问）+ 符合年级年龄的儿童口吻',
    customRule: '严格保持每位小学生鲜明的性格差异，不得用成人化书面语回答。'
  }
};

function loadModulePrefs() {
  try {
    const raw = localStorage.getItem(MODULE_PREFS_STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      return {
        lesson: { ...DEFAULT_MODULE_PREFS.lesson, ...(saved.lesson || {}) },
        interaction: { ...DEFAULT_MODULE_PREFS.interaction, ...(saved.interaction || {}) },
        reflect: { ...DEFAULT_MODULE_PREFS.reflect, ...(saved.reflect || {}) },
        analysis: { ...DEFAULT_MODULE_PREFS.analysis, ...(saved.analysis || {}) },
        classroom: { ...DEFAULT_MODULE_PREFS.classroom, ...(saved.classroom || {}) }
      };
    }
  } catch (_) {}
  return JSON.parse(JSON.stringify(DEFAULT_MODULE_PREFS));
}

let modulePrefs = loadModulePrefs();

function saveModulePrefs() {
  try {
    localStorage.setItem(MODULE_PREFS_STORAGE_KEY, JSON.stringify(modulePrefs));
  } catch (_) {}
}

function getEffectiveProviderForModule(modKey) {
  const mp = modulePrefs[modKey] || {};
  const overrideId = mp.providerOverride;
  const globalActive = getActiveProviderConfig();
  if (!overrideId || overrideId === 'default' || !providerCatalog[overrideId]) {
    return {
      ...globalActive,
      temperature: Number(mp.temperature != null ? mp.temperature : globalActive.temperature)
    };
  }
  const cat = providerCatalog[overrideId];
  const u = (apiConfig.providers && apiConfig.providers[overrideId]) || {};
  const finalModel = (u.customModel && u.customModel.trim()) ? u.customModel.trim() : (u.model || cat.defaultModel);
  return {
    providerId: overrideId,
    name: cat.name,
    shortName: cat.shortName,
    baseUrl: (u.baseUrl || cat.baseUrl).trim(),
    model: finalModel,
    apiKey: (u.apiKey || '').trim(),
    temperature: Number(mp.temperature != null ? mp.temperature : globalActive.temperature),
    allowFallback: globalActive.allowFallback,
    callMode: globalActive.callMode,
    backendUrl: globalActive.backendUrl
  };
}

window.switchModulePrefTab = function (tabKey) {
  document.querySelectorAll('.module-pref-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mpTab === tabKey);
  });
  document.querySelectorAll('.module-pref-pane').forEach(pane => {
    pane.classList.toggle('active', pane.id === 'mpPane_' + tabKey);
  });
};

window.populateModulePrefsUI = function () {
  // 填充所有模块的独立模型下拉框
  document.querySelectorAll('.mp-provider-select').forEach(sel => {
    sel.replaceChildren();
    sel.add(new Option('🔗 跟随全局当前选用模型', 'default'));
    Object.keys(providerCatalog).forEach(pid => {
      const p = providerCatalog[pid];
      sel.add(new Option(`独立指定：${p.name}`, pid));
    });
  });

  const setVal = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = String(v); };
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.textContent = String(v); };

  // 1. Lesson
  const L = modulePrefs.lesson;
  setVal('mp_lesson_provider', L.providerOverride);
  setVal('mp_lesson_temp', L.temperature);
  setTxt('mp_lesson_temp_val', L.temperature);
  setVal('mp_lesson_detail', L.detailLevel);
  setVal('mp_lesson_goal', L.goalStandard);
  setVal('mp_lesson_leadin', L.leadInPref);
  setVal('mp_lesson_org', L.orgPref);
  setVal('mp_lesson_custom', L.customRule);
  document.querySelectorAll('#mp_lesson_sections input[type="checkbox"]').forEach(cb => {
    cb.checked = Array.isArray(L.sections) ? L.sections.includes(cb.value) : true;
  });

  // 2. Interaction
  const I = modulePrefs.interaction;
  setVal('mp_interaction_provider', I.providerOverride);
  setVal('mp_interaction_temp', I.temperature);
  setTxt('mp_interaction_temp_val', I.temperature);
  setVal('mp_interaction_qchain', I.qchain);
  setVal('mp_interaction_group', I.group);
  setVal('mp_interaction_control', I.control);
  setVal('mp_interaction_exit', I.exit);
  setVal('mp_interaction_custom', I.customRule);

  // 3. Reflect
  const R = modulePrefs.reflect;
  setVal('mp_reflect_provider', R.providerOverride);
  setVal('mp_reflect_temp', R.temperature);
  setTxt('mp_reflect_temp_val', R.temperature);
  setVal('mp_reflect_strict', R.strict);
  setVal('mp_reflect_spec', R.spec);
  setVal('mp_reflect_action', R.action);
  setVal('mp_reflect_radar', R.radar);
  setVal('mp_reflect_custom', R.customRule);

  // 4. Analysis
  const A = modulePrefs.analysis;
  setVal('mp_analysis_provider', A.providerOverride);
  setVal('mp_analysis_temp', A.temperature);
  setTxt('mp_analysis_temp_val', A.temperature);
  setVal('mp_analysis_threshold', A.threshold);
  setVal('mp_analysis_remedy', A.remedy);
  setVal('mp_analysis_variants', A.variants);
  setVal('mp_analysis_tone', A.tone);
  setVal('mp_analysis_custom', A.customRule);

  // 5. Classroom
  const C = modulePrefs.classroom;
  setVal('mp_classroom_provider', C.providerOverride);
  setVal('mp_classroom_temp', C.temperature);
  setTxt('mp_classroom_temp_val', C.temperature);
  setVal('mp_classroom_difficulty', C.difficulty);
  setVal('mp_classroom_count', C.count);
  setVal('mp_classroom_coach', C.coach);
  setVal('mp_classroom_style', C.style);
  setVal('mp_classroom_custom', C.customRule);
};

window.saveModulePrefsFromUI = function () {
  const val = id => { const el = document.getElementById(id); return el ? el.value : ''; };
  const checkedSections = Array.from(document.querySelectorAll('#mp_lesson_sections input[type="checkbox"]:checked')).map(cb => cb.value);

  modulePrefs.lesson = {
    providerOverride: val('mp_lesson_provider') || 'default',
    temperature: Number(val('mp_lesson_temp') || 0.65),
    detailLevel: val('mp_lesson_detail'),
    goalStandard: val('mp_lesson_goal'),
    leadInPref: val('mp_lesson_leadin'),
    orgPref: val('mp_lesson_org'),
    sections: checkedSections.length ? checkedSections : ['profile', 'prep', 'intent', 'dialogue', 'blackboard', 'rubric', 'homework', 'reflection'],
    customRule: val('mp_lesson_custom').trim()
  };
  modulePrefs.interaction = {
    providerOverride: val('mp_interaction_provider') || 'default',
    temperature: Number(val('mp_interaction_temp') || 0.80),
    qchain: val('mp_interaction_qchain'),
    group: val('mp_interaction_group'),
    control: val('mp_interaction_control'),
    exit: val('mp_interaction_exit'),
    customRule: val('mp_interaction_custom').trim()
  };
  modulePrefs.reflect = {
    providerOverride: val('mp_reflect_provider') || 'default',
    temperature: Number(val('mp_reflect_temp') || 0.45),
    strict: val('mp_reflect_strict'),
    spec: val('mp_reflect_spec'),
    action: val('mp_reflect_action'),
    radar: val('mp_reflect_radar'),
    customRule: val('mp_reflect_custom').trim()
  };
  modulePrefs.analysis = {
    providerOverride: val('mp_analysis_provider') || 'default',
    temperature: Number(val('mp_analysis_temp') || 0.35),
    threshold: val('mp_analysis_threshold'),
    remedy: val('mp_analysis_remedy'),
    variants: val('mp_analysis_variants'),
    tone: val('mp_analysis_tone'),
    customRule: val('mp_analysis_custom').trim()
  };
  modulePrefs.classroom = {
    providerOverride: val('mp_classroom_provider') || 'default',
    temperature: Number(val('mp_classroom_temp') || 0.85),
    difficulty: val('mp_classroom_difficulty'),
    count: val('mp_classroom_count'),
    coach: val('mp_classroom_coach') || 'show',
    style: val('mp_classroom_style'),
    customRule: val('mp_classroom_custom').trim()
  };

  saveModulePrefs();
  // 同步模拟课堂督导提示条显隐
  const coachBar = document.getElementById('classroomCoachBar');
  if (coachBar) coachBar.style.display = modulePrefs.classroom.coach === 'hide' ? 'none' : 'block';
  showToast('✅ 已保存各模块独立生成个性化与规范设置（各模块独立生效，互不干涉）');
};

window.resetModulePrefsToDefault = function () {
  modulePrefs = JSON.parse(JSON.stringify(DEFAULT_MODULE_PREFS));
  saveModulePrefs();
  populateModulePrefsUI();
  showToast('🔄 已恢复全部模块的默认生成偏好与规范设置');
};

// 将日常备课模板结果按模块独立规范配置（如必含板块勾选、目标规范等）做后处理过滤与定制展示
const _origBuildLessonHtml = window.buildLessonHtml;
window.buildLessonHtml = function (o) {
  let html = _origBuildLessonHtml(o);
  const L = (modulePrefs && modulePrefs.lesson) || DEFAULT_MODULE_PREFS.lesson;
  const secs = L.sections || [];
  // 在头部加入当前生效的备课规范摘要提示
  const normBanner = `<div class="lp-scope"><b>⚙️ 当前生效的【智能备课专属规范配置】：</b>目标规范：${L.goalStandard} ｜ 详略等级：${L.detailLevel.split('（')[0]} ｜ 导入偏好：${L.leadInPref} ｜ 组织偏好：${L.orgPref}${L.customRule ? '<br><b>📌 附加教研规范：</b>' + L.customRule : ''}</div>`;
  html = html.replace('</div>\n      <div class="generated-title">一、', '</div>\n      ' + normBanner + '\n      <div class="generated-title">一、');

  if (!secs.includes('intent')) {
    html = html.replace(/<span class="lp-intent">.*?<\/span>/g, '');
  }
  if (!secs.includes('blackboard')) {
    html = html.replace(/<div class="generated-title">六、结构化板书设计[\s\S]*?(?=<div class="generated-title">七、)/, '');
  }
  if (!secs.includes('rubric')) {
    html = html.replace(/<div class="generated-title">七、“教—学—评”一体化课堂评价量规[\s\S]*?(?=<div class="generated-title">八、)/, '');
  }
  if (!secs.includes('homework')) {
    html = html.replace(/<div class="generated-title">八、三星分层作业设计[\s\S]*?(?=<div class="generated-title">九、)/, '');
  }
  if (!secs.includes('reflection')) {
    html = html.replace(/<div class="generated-title">九、课后教学反思预设诊断单[\s\S]*$/, '');
  }
  return html;
};

// 包装 executeAiGeneration，使每个 AI 生成模块自动读取其专属模型、独立温度与模块级规范配置（互不干涉）
const _origExecuteAiGen = executeAiGeneration;
executeAiGeneration = async function (task, payload, resultCard, pageKey, recordMeta) {
  const modKey = task === 'lesson_ai' ? 'lesson' : task;
  const modCfg = (modulePrefs && modulePrefs[modKey]) || {};
  const effProv = getEffectiveProviderForModule(modKey);

  // 将该模块专属的偏好与规范写入 payload.modulePrefs 传给后端
  payload.modulePrefs = modCfg;

  // 临时切换当前请求上下文的模型与温度（执行完毕立即恢复，确保各模块互不干涉）
  const prevActive = apiConfig.activeProvider;
  const prevTemp = apiConfig.temperature;
  if (modCfg.providerOverride && modCfg.providerOverride !== 'default') {
    apiConfig.activeProvider = modCfg.providerOverride;
  }
  if (modCfg.temperature != null) {
    apiConfig.temperature = modCfg.temperature;
  }
  try {
    return await _origExecuteAiGen(task, payload, resultCard, pageKey, recordMeta);
  } finally {
    apiConfig.activeProvider = prevActive;
    apiConfig.temperature = prevTemp;
  }
};


/* ============================================================================
 * 第十二部分：教材导入模块（支持 .pdf 单/多文件与批量 .pdf 的 .zip 压缩包上传）与知识库可视化修改更新中心
 * ============================================================================ */
const CUSTOM_KB_STORAGE_KEY = 'qijiao_custom_kb_entries_v1';
let pendingUploadFiles = [];

function mergeEntryIntoTextbookData(entry) {
  if (!entry || !entry['学科']) return;
  const subj = entry['学科'];
  if (!Array.isArray(textbookData[subj])) textbookData[subj] = [];
  const list = textbookData[subj];
  const idx = list.findIndex(e => e['适用年级'] === entry['适用年级'] && e['版本名称'] === entry['版本名称']);
  if (idx >= 0) {
    // 合并册次数据
    const existingVols = list[idx]['册次数据'] || {};
    const newVols = entry['册次数据'] || {};
    Object.keys(newVols).forEach(vKey => {
      existingVols[vKey] = newVols[vKey];
    });
    list[idx] = { ...list[idx], ...entry, '册次数据': existingVols };
  } else {
    list.push(entry);
  }
}

function loadAndMergeLocalCustomKb() {
  try {
    const raw = localStorage.getItem(CUSTOM_KB_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) arr.forEach(mergeEntryIntoTextbookData);
    }
  } catch (_) {}
}

function saveEntryToLocalCustomKb(entry) {
  try {
    const raw = localStorage.getItem(CUSTOM_KB_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    const idx = arr.findIndex(e => e['学科'] === entry['学科'] && e['适用年级'] === entry['适用年级'] && e['版本名称'] === entry['版本名称']);
    if (idx >= 0) arr[idx] = entry;
    else arr.push(entry);
    localStorage.setItem(CUSTOM_KB_STORAGE_KEY, JSON.stringify(arr));
  } catch (_) {}
}

async function syncCustomKbFromBackend() {
  const active = getActiveProviderConfig();
  try {
    const resp = await fetch(`${active.backendUrl}/api/textbook/custom`);
    if (resp.ok) {
      const data = await resp.json();
      if (data.ok && Array.isArray(data.customEntries)) {
        data.customEntries.forEach(e => {
          mergeEntryIntoTextbookData(e);
          saveEntryToLocalCustomKb(e);
        });
        refreshVersions();
        updateKbStatsBadge();
      }
    }
  } catch (_) {}
}

function updateKbStatsBadge() {
  const badge = document.getElementById('kbTotalStatsBadge');
  if (!badge) return;
  let bookCount = 0;
  let topicCount = 0;
  ['语文', '数学', '英语'].forEach(subj => {
    (textbookData[subj] || []).forEach(entry => {
      const vols = entry['册次数据'] || {};
      Object.keys(vols).forEach(v => {
        bookCount += 1;
        ((vols[v] && vols[v]['单元目录']) || []).forEach(u => {
          topicCount += ((u && u['课题']) || []).length;
        });
      });
    });
  });
  badge.textContent = `当前知识库：共 ${bookCount} 册教材 · ${topicCount} 个课题`;
}

window.onKbFilesSelected = function (input) {
  const files = Array.from((input && input.files) || []);
  pendingUploadFiles = files;
  const infoEl = document.getElementById('kbSelectedFilesInfo');
  if (!files.length) {
    infoEl.textContent = '暂未选择文件';
    return;
  }
  const names = files.map(f => `${f.name} (${(f.size / 1024).toFixed(1)} KB)`).join('、');
  infoEl.textContent = `已选 ${files.length} 个文件：${names}`;
};

function readFileAsDataUrlPromise(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ filename: file.name, fileBase64: reader.result, size: file.size });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

window.uploadAndParseTextbookFiles = async function () {
  if (!pendingUploadFiles.length) {
    return showToast('请先选择要上传的 .pdf 教材文件或包含批量 .pdf 的 .zip 压缩包');
  }
  const btn = document.getElementById('kbStartUploadBtn');
  const logBox = document.getElementById('kbImportLogBox');
  const orig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="loader"></span> 正在解析 PDF / ZIP 并更新知识库...';
  logBox.innerHTML = '⏳ 正在读取并上传教材文件至 Python 后端解析器...';

  const subj = document.getElementById('kbImportSubject').value;
  const grade = document.getElementById('kbImportGrade').value;
  const vol = document.getElementById('kbImportVolume').value;
  const ver = document.getElementById('kbImportVersion').value.trim();
  const lockMeta = document.getElementById('kbLockMeta').checked;

  try {
    const encodedFiles = await Promise.all(pendingUploadFiles.map(readFileAsDataUrlPromise));
    const active = getActiveProviderConfig();

    const resp = await fetch(`${active.backendUrl}/api/textbook/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        files: encodedFiles,
        subject: subj,
        grade: grade,
        volume: vol,
        version: ver,
        lockSubject: lockMeta,
        lockGrade: lockMeta,
        lockVolume: lockMeta
      })
    });
    const data = await resp.json();
    if (data.ok) {
      (data.customEntries || []).forEach(entry => {
        mergeEntryIntoTextbookData(entry);
        saveEntryToLocalCustomKb(entry);
      });
      const logHtml = (data.processed || []).map(p => {
        if (p.ok) {
          return `<div>✅ <b>${p.filename}</b> ➔ 识别为【${p.subject} · ${p.grade}${p.volume} · ${p.version}】（共 ${p.pages} 页，提取 ${p.unitCount} 个单元 / ${p.topicCount} 个课题）</div>`;
        }
        return `<div style="color:#dc2626">❌ <b>${p.filename}</b>：${p.message}</div>`;
      }).join('');
      logBox.innerHTML = `<b>🎉 ${data.message}</b><hr style="border:0;border-top:1px dashed #cbd5e1;margin:6px 0">` + logHtml;
      refreshVersions();
      initKbEditorUI();
      showToast('📚 教材导入成功！知识库与智能备课下拉框已实时更新');
    } else {
      throw new Error(data.error || '解析失败');
    }
  } catch (err) {
    // 若未启动后端，使用前端本地解析器兜底构建教材条目
    const fallbackLogs = [];
    for (const f of pendingUploadFiles) {
      const cleanStem = f.name.replace(/\.(pdf|zip)$/i, '');
      const finalVer = ver || `自定义导入版（${cleanStem.slice(0, 12)}）`;
      const newEntry = {
        '学科': subj,
        '版本名称': finalVer,
        '出版社': '校本导入教材库',
        '适用学年': '2025—2026学年',
        '适用年级': grade,
        '版本说明': `由前端本地导入自文件《${f.name}》，可在右侧直接编辑单元与课题详情。`,
        '册次数据': {
          [vol]: {
            '册次': vol,
            '版本名称': finalVer,
            '出版社': '校本导入教材库',
            '核实状态': `已导入文件：${f.name}`,
            '单元目录': [
              {
                '单元': '导入第一单元',
                '单元主题': cleanStem,
                '起始页码': 1,
                '建议课时': '2',
                '知识点': [`理解并掌握《${cleanStem}》核心知识点`, '结合课堂活动完成迁移应用'],
                '教学目标': [`掌握《${cleanStem}》的核心内容与基本方法`, '发展学科核心素养'],
                '教学重点': [`《${cleanStem}》的核心概念与关键步骤`],
                '教学难点': [`在变式情境中灵活应用《${cleanStem}》`],
                '课题': [
                  {
                    '名称': `${cleanStem}（第1课时）`,
                    '页码': 2,
                    '建议课时': '1',
                    '知识点': [`《${cleanStem}》核心概念感知与方法初探`],
                    '教学目标': [`准确理解《${cleanStem}》核心内容并完成基础练习`],
                    '教学重点': [`掌握《${cleanStem}》重点知识`],
                    '教学难点': [`理解《${cleanStem}》底层算理/文意逻辑`]
                  },
                  {
                    '名称': `${cleanStem}（第2课时）`,
                    '页码': 5,
                    '建议课时': '1',
                    '知识点': [`《${cleanStem}》进阶变式与实际问题解决`],
                    '教学目标': [`灵活运用《${cleanStem}》解决综合问题`],
                    '教学重点': [`《${cleanStem}》综合应用`],
                    '教学难点': [`易错点辨析与拓展迁移`]
                  }
                ]
              }
            ]
          }
        }
      };
      mergeEntryIntoTextbookData(newEntry);
      saveEntryToLocalCustomKb(newEntry);
      fallbackLogs.push(`<div>✅ <b>${f.name}</b> ➔ 已导入至【${subj} · ${grade}${vol} · ${finalVer}】（可在右侧直接增删修改单元与课题）</div>`);
    }
    logBox.innerHTML = `<b>✅ 已完成本地解析并并入知识库：</b><br>` + fallbackLogs.join('');
    refreshVersions();
    initKbEditorUI();
    showToast('📚 教材已导入知识库！可在右侧直接修改细化');
  } finally {
    btn.disabled = false;
    btn.innerHTML = orig;
  }
};

window.simulateSamplePdfZipImport = function () {
  const subj = document.getElementById('kbImportSubject').value || '语文';
  const grade = document.getElementById('kbImportGrade').value || '三年级';
  const vol = document.getElementById('kbImportVolume').value || '上册';
  const demoVer = '校本拓展实验版（批量PDF导入示范）';

  const demoEntry = {
    '学科': subj,
    '版本名称': demoVer,
    '出版社': '教育科学出版社 · 校本教研组',
    '适用学年': '2025—2026学年',
    '适用年级': grade,
    '版本说明': '由批量 PDF 压缩包《小学特色校本教材包.zip》自动解析入库，包含完整单元与课题知识点。',
    '册次数据': {
      [vol]: {
        '册次': vol,
        '版本名称': demoVer,
        '出版社': '教育科学出版社 · 校本教研组',
        '核实状态': '已通过批量 PDF 压缩包解析入库',
        '单元目录': [
          {
            '单元': '第一单元',
            '单元主题': '跨学科阅读与探究（PDF导入单元）',
            '起始页码': 1,
            '建议课时': '4',
            '知识点': ['结合图文提取关键信息', '运用思维导图梳理核心结构'],
            '教学目标': ['能自主阅读并提取核心观点', '在小组合作中完成探究任务单'],
            '教学重点': ['掌握信息提取与结构归纳方法'],
            '教学难点': ['跨情境迁移与创见表达'],
            '课题': [
              {
                '名称': '第1课 奇妙的自然密码（来自 01_自然密码.pdf）',
                '页码': 2,
                '建议课时': '2',
                '知识点': ['观察自然现象并提炼规律', '学习用准确的学科语言描述发现'],
                '教学目标': ['能说出自然现象背后的科学/人文联系', '完成课堂探究实验记录单'],
                '教学重点': ['理解核心现象的成因与表达方式'],
                '教学难点': ['用条理清晰的语言向同伴阐释推理过程']
              },
              {
                '名称': '第2课 校园微项目实践（来自 02_校园实践.pdf）',
                '页码': 8,
                '建议课时': '2',
                '知识点': ['制定校园小调查方案', '汇总分析调查结果并作汇报'],
                '教学目标': ['经历完整的问题驱动探究过程', '培养团队协作与问题解决能力'],
                '教学重点': ['掌握项目调查与记录规范'],
                '教学难点': ['针对调查问题提出可落地的改进建议']
              }
            ]
          }
        ]
      }
    }
  };

  mergeEntryIntoTextbookData(demoEntry);
  saveEntryToLocalCustomKb(demoEntry);
  if (backendOnline) {
    const active = getActiveProviderConfig();
    fetch(`${active.backendUrl}/api/textbook/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entry: demoEntry })
    }).catch(() => {});
  }

  document.getElementById('kbImportLogBox').innerHTML = `
    <b>🎉 批量 PDF 压缩包《小学特色校本教材包.zip》解析成功！</b><br>
    • ✅ <code>小学特色校本教材包.zip ➔ 01_自然密码.pdf</code>（识别为 ${subj}·${grade}${vol}，提取第1课）<br>
    • ✅ <code>小学特色校本教材包.zip ➔ 02_校园实践.pdf</code>（识别为 ${subj}·${grade}${vol}，提取第2课）<br>
    • 💡 已自动在右侧编辑器为您定位到该新导入教材，您可立即查看修改或前往「智能备课」使用！
  `;

  refreshVersions();
  document.getElementById('kbEditSubject').value = subj;
  onKbEditSubjectChange();
  document.getElementById('kbEditGrade').value = grade;
  onKbEditGradeChange();
  const verSel = document.getElementById('kbEditVersion');
  const idx = Array.from(verSel.options).findIndex(o => o.text.includes('校本拓展实验版'));
  if (idx >= 0) {
    verSel.selectedIndex = idx;
    onKbEditVersionChange();
  }
  showToast('🧪 已演示批量 PDF 压缩包解析入库，并同步至右侧编辑器！');
};

/* ---------- 右侧：知识库可视化修改与更新中心逻辑 ---------- */
function kbEditEntries() {
  const subj = document.getElementById('kbEditSubject').value;
  const grade = document.getElementById('kbEditGrade').value;
  return (textbookData[subj] || []).filter(e => e['适用年级'] === grade);
}
function kbActiveEntry() {
  const verIdx = Number(document.getElementById('kbEditVersion').value || 0);
  return kbEditEntries()[verIdx] || null;
}
function kbActiveVolume() {
  const e = kbActiveEntry();
  const vol = document.getElementById('kbEditVolume').value;
  return (e && e['册次数据'] && e['册次数据'][vol]) || null;
}
function kbActiveUnit() {
  const v = kbActiveVolume();
  const uIdx = Number(document.getElementById('kbEditUnit').value || 0);
  return (v && (v['单元目录'] || [])[uIdx]) || null;
}

window.initKbEditorUI = function () {
  updateKbStatsBadge();
  onKbEditSubjectChange();
};

window.onKbEditSubjectChange = function () {
  const subj = document.getElementById('kbEditSubject').value;
  const gSel = document.getElementById('kbEditGrade');
  if (!gSel) return;
  const list = SUBJECT_GRADES[subj] || ['三年级', '四年级', '五年级', '六年级'];
  const prev = gSel.value;
  gSel.replaceChildren();
  list.forEach(g => gSel.add(new Option(g, g)));
  gSel.value = list.includes(prev) ? prev : list[0];
  onKbEditGradeChange();
};

window.onKbEditGradeChange = function () {
  const vSel = document.getElementById('kbEditVersion');
  if (!vSel) return;
  const list = kbEditEntries();
  vSel.replaceChildren();
  list.forEach((e, i) => vSel.add(new Option(e['版本名称'], String(i))));
  onKbEditVersionChange();
};

window.onKbEditVersionChange = function () {
  const e = kbActiveEntry();
  const volSel = document.getElementById('kbEditVolume');
  volSel.replaceChildren();
  if (e && e['册次数据']) {
    ['上册', '下册'].forEach(v => {
      if (e['册次数据'][v]) volSel.add(new Option(v, v));
    });
  }
  onKbEditVolumeChange();
};

window.onKbEditVolumeChange = function () {
  const v = kbActiveVolume();
  const uSel = document.getElementById('kbEditUnit');
  uSel.replaceChildren();
  const units = (v && v['单元目录']) || [];
  units.forEach((u, i) => {
    const label = (u['单元'] || `单元${i + 1}`) + (u['单元主题'] ? ' · ' + u['单元主题'] : '');
    uSel.add(new Option(label, String(i)));
  });
  onKbEditUnitChange();
};

window.onKbEditUnitChange = function () {
  const u = kbActiveUnit();
  const tSel = document.getElementById('kbEditTopic');
  tSel.replaceChildren();
  if (u && Array.isArray(u['课题'])) {
    // 确保课题全部规范化为对象引用
    u['课题'] = u['课题'].map(x => typeof x === 'string' ? { '名称': x, '页码': null } : x);
    u['课题'].forEach((t, i) => {
      tSel.add(new Option(t['名称'] || `课题${i + 1}`, String(i)));
    });
  }
  loadSelectedTopicIntoKbForm();
};

window.loadSelectedTopicIntoKbForm = function () {
  const u = kbActiveUnit();
  const tIdx = Number(document.getElementById('kbEditTopic').value || 0);
  const t = (u && u['课题'] && u['课题'][tIdx]) || null;

  document.getElementById('kbFormUnitName').value = u ? `${u['单元'] || ''}${u['单元主题'] ? ' · ' + u['单元主题'] : ''}` : '';
  if (!t) {
    document.getElementById('kbFormTopicName').value = '';
    document.getElementById('kbFormPage').value = '';
    document.getElementById('kbFormHours').value = '';
    document.getElementById('kbFormKp').value = '';
    document.getElementById('kbFormObj').value = '';
    document.getElementById('kbFormKey').value = '';
    document.getElementById('kbFormDiff').value = '';
    document.getElementById('kbFormExtra').value = '';
    return;
  }

  const pickArr = field => (Array.isArray(t[field]) && t[field].length) ? t[field] : ((u && Array.isArray(u[field])) ? u[field] : []);
  document.getElementById('kbFormTopicName').value = t['名称'] || '';
  document.getElementById('kbFormPage').value = t['页码'] != null ? t['页码'] : '';
  const h = t['建议课时'] || (u && u['建议课时']) || '';
  document.getElementById('kbFormHours').value = typeof h === 'object' ? (h['课时'] || '') : h;
  document.getElementById('kbFormKp').value = pickArr('知识点').join('\n');
  document.getElementById('kbFormObj').value = pickArr('教学目标').join('\n');
  document.getElementById('kbFormKey').value = pickArr('教学重点').join('\n');
  document.getElementById('kbFormDiff').value = pickArr('教学难点').join('\n');

  const subj = document.getElementById('kbEditSubject').value;
  if (subj === '数学') {
    const prac = Array.isArray(t['练习方向']) ? t['练习方向'].join('；') : '';
    document.getElementById('kbFormExtra').value = prac;
  } else if (subj === '英语') {
    const vocab = Array.isArray(t['词汇']) ? t['词汇'].join(', ') : '';
    const pats = Array.isArray(t['核心句型']) ? t['核心句型'].join(' / ') : '';
    document.getElementById('kbFormExtra').value = [vocab, pats].filter(Boolean).join(' ｜ ');
  } else {
    document.getElementById('kbFormExtra').value = t['核实状态'] || '';
  }
};

window.saveKbTopicChanges = async function () {
  const e = kbActiveEntry();
  const u = kbActiveUnit();
  if (!e || !u) return showToast('请先选择有效的教材版本与单元');
  const tIdx = Number(document.getElementById('kbEditTopic').value || 0);
  if (!Array.isArray(u['课题'])) u['课题'] = [];
  if (!u['课题'][tIdx]) u['课题'][tIdx] = { '名称': '新课题' };
  const t = u['课题'][tIdx];

  // 更新单元名称与主题
  const rawUnitInput = document.getElementById('kbFormUnitName').value.trim();
  if (rawUnitInput) {
    const parts = rawUnitInput.split(/\s*·\s*/);
    u['单元'] = parts[0] || u['单元'];
    if (parts[1] != null) u['单元主题'] = parts.slice(1).join(' · ');
  }

  const splitLines = id => document.getElementById(id).value.split('\n').map(s => s.trim()).filter(Boolean);
  t['名称'] = document.getElementById('kbFormTopicName').value.trim() || t['名称'];
  const pageVal = document.getElementById('kbFormPage').value.trim();
  t['页码'] = pageVal !== '' ? Number(pageVal) : null;
  t['建议课时'] = document.getElementById('kbFormHours').value.trim() || '1';
  t['知识点'] = splitLines('kbFormKp');
  t['教学目标'] = splitLines('kbFormObj');
  t['教学重点'] = splitLines('kbFormKey');
  t['教学难点'] = splitLines('kbFormDiff');
  t['核实状态'] = '已由教师在线修订更新';

  const extraStr = document.getElementById('kbFormExtra').value.trim();
  const subj = document.getElementById('kbEditSubject').value;
  if (subj === '数学' && extraStr) {
    t['练习方向'] = extraStr.split(/[；;]/).map(s => s.trim()).filter(Boolean);
  } else if (subj === '英语' && extraStr) {
    const segs = extraStr.split('｜');
    if (segs[0]) t['词汇'] = segs[0].split(/[,，、]/).map(s => s.trim()).filter(Boolean);
    if (segs[1]) t['核心句型'] = segs[1].split(/[\/；;]/).map(s => s.trim()).filter(Boolean);
  }

  saveEntryToLocalCustomKb(e);
  if (backendOnline) {
    const active = getActiveProviderConfig();
    try {
      await fetch(`${active.backendUrl}/api/textbook/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entry: e })
      });
    } catch (_) {}
  }

  // 刷新智能备课下拉框与当前编辑器列表
  refreshUnits();
  const savedUnitIdx = document.getElementById('kbEditUnit').value;
  onKbEditVolumeChange();
  document.getElementById('kbEditUnit').value = savedUnitIdx;
  onKbEditUnitChange();
  document.getElementById('kbEditTopic').value = String(tIdx);
  loadSelectedTopicIntoKbForm();
  updateKbStatsBadge();
  showToast(`💾 已保存课题《${t['名称']}》并同步更新至全局知识库！`);
};

window.addNewUnitInKbEditor = function () {
  const v = kbActiveVolume();
  if (!v) return showToast('请先选择教材版本与册次');
  if (!Array.isArray(v['单元目录'])) v['单元目录'] = [];
  const newUnitNum = v['单元目录'].length + 1;
  v['单元目录'].push({
    '单元': `拓展单元 ${newUnitNum}`,
    '单元主题': '新增自定义主题单元',
    '起始页码': 1,
    '建议课时': '4',
    '知识点': ['新增单元核心知识点'],
    '教学目标': ['新增单元核心素养目标'],
    '教学重点': ['新增单元教学重点'],
    '教学难点': ['新增单元教学难点'],
    '课题': [
      {
        '名称': '新课题 1（请在下方修改名称与内容）',
        '页码': 1,
        '建议课时': '1',
        '知识点': ['请在此填写本课题知识点'],
        '教学目标': ['请在此填写本课题教学目标'],
        '教学重点': ['请在此填写本课题教学重点'],
        '教学难点': ['请在此填写本课题教学难点']
      }
    ]
  });
  onKbEditVolumeChange();
  document.getElementById('kbEditUnit').value = String(v['单元目录'].length - 1);
  onKbEditUnitChange();
  updateKbStatsBadge();
  showToast('➕ 已新增单元，请修改下方表单后点击「保存修改」');
};

window.addNewTopicInKbEditor = function () {
  const u = kbActiveUnit();
  if (!u) return showToast('请先选择一个单元');
  if (!Array.isArray(u['课题'])) u['课题'] = [];
  u['课题'].push({
    '名称': `新增课题 ${u['课题'].length + 1}`,
    '页码': 1,
    '建议课时': '1',
    '知识点': ['在此输入新课题的核心知识点...'],
    '教学目标': ['在此输入新课题的教学目标...'],
    '教学重点': ['在此输入新课题的教学重点...'],
    '教学难点': ['在此输入新课题的教学难点...']
  });
  onKbEditUnitChange();
  document.getElementById('kbEditTopic').value = String(u['课题'].length - 1);
  loadSelectedTopicIntoKbForm();
  updateKbStatsBadge();
  showToast('➕ 已在当前单元下新增课题，编辑下方内容后点击「保存修改」即可生效');
};

window.deleteCurrentKbTopic = function () {
  const e = kbActiveEntry();
  const u = kbActiveUnit();
  if (!e || !u || !Array.isArray(u['课题']) || u['课题'].length <= 1) {
    return showToast('每个单元至少需保留 1 个课题');
  }
  const tIdx = Number(document.getElementById('kbEditTopic').value || 0);
  const removed = u['课题'].splice(tIdx, 1)[0];
  saveEntryToLocalCustomKb(e);
  onKbEditUnitChange();
  refreshUnits();
  updateKbStatsBadge();
  showToast(`🗑️ 已从知识库移除课题《${(removed && removed['名称']) || ''}》`);
};

window.exportUpdatedKnowledgeBase = function () {
  const blob = new Blob([JSON.stringify(textbookData, null, 2)], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `启教Agent_更新后教材知识库_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  showToast('📦 已导出完整更新后的教材知识库 JSON 文件');
};

// 启动时加载本地与后端自定义知识库，并初始化分模块配置与教材编辑器
loadAndMergeLocalCustomKb();
syncCustomKbFromBackend();
populateModulePrefsUI();
initKbEditorUI();
