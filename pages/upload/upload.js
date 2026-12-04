// pages/upload/upload.js
var app = getApp();
var storage = require('../../utils/storage.js');
var util = require('../../utils/util.js');

var EMPTY_QUESTION = function () {
  return {
    questionText: '', subject: '', category: '',
    isWrong: null, reasons: [],
    grade: '', term: '', difficulty: '',
    questionType: '', knowledgePoints: [],
    autoAnalyzed: false, answer: ''
  };
};

var extractFields = function (raw) {
  var result = {};
  if (!raw || typeof raw !== 'string') return result;
  var clean = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  var kvRe = /"([a-zA-Z]+)"\s*:\s*(?:"([^"]*)"|(true|false|null|\d+))/g;
  var m;
  while ((m = kvRe.exec(clean)) !== null) {
    var key = m[1];
    var val = m[2] !== undefined ? m[2] : m[3];
    if (val === 'true') val = true;
    else if (val === 'false') val = false;
    else if (val === 'null') val = null;
    result[key] = val;
  }
  var arrRe = /"([a-zA-Z]+)"\s*:\s*\[([^\]]*)\]/g;
  while ((m = arrRe.exec(clean)) !== null) {
    var akey = m[1];
    var inner = m[2];
    var items = [];
    var sm;
    var sRe = /"([^"]*)"/g;
    while ((sm = sRe.exec(inner)) !== null) {
      items.push(sm[1]);
    }
    if (items.length > 0) result[akey] = items;
  }
  return result;
};

var extractAllObjects = function (raw) {
  if (!raw || typeof raw !== 'string') return [];
  var items = [];
  var braceRe = /\{[^{}]+\}/g;
  var m;
  var seen = {};
  while ((m = braceRe.exec(raw)) !== null) {
    var obj = extractFields(m[0]);
    var sig = JSON.stringify(obj);
    if (!seen[sig]) {
      seen[sig] = true;
      items.push(obj);
    }
  }
  return items;
};

var parseAIJSON = function (raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    var clean = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    var start = clean.indexOf('[');
    var end = clean.lastIndexOf(']') + 1;
    if (start > -1 && end > start) {
      var arrPart = clean.substring(start, end);
      var parsed = JSON.parse(arrPart);
      if (Array.isArray(parsed)) return parsed;
      return [parsed];
    }
    start = clean.indexOf('{');
    end = clean.lastIndexOf('}') + 1;
    if (start > -1 && end > start) {
      var obj = JSON.parse(clean.substring(start, end));
      return [obj];
    }
    return null;
  } catch (e1) {
    console.log('[parseAIJSON] JSON.parse失败，改用正则提取:', e1.message);
    var objs = extractAllObjects(raw);
    if (objs && objs.length > 0) {
      console.log('[parseAIJSON] 正则提取到 ' + objs.length + ' 个对象');
      return objs;
    }
    var single = extractFields(raw);
    if (single && (single.text || single.subject || single.grade)) {
      return [single];
    }
    return null;
  }
};

var splitTextByQuestionNos = function (text) {
  if (!text || typeof text !== 'string') return null;
  var patterns = [
    /(?=(?:^|\n)\s*\d+[\.、)）:：])/g,
    /(?=(?:^|\n)\s*\(\d+\))/g,
    /(?=(?:^|\n)\s*（\d+）)/g,
    /(?=(?:^|\n)\s*\d+[\.]\(\d+\))/g
  ];
  for (var i = 0; i < patterns.length; i++) {
    var segs = text.split(patterns[i]);
    if (segs.length >= 2) {
      var cleaned = [];
      for (var j = 0; j < segs.length; j++) {
        var s = segs[j].trim();
        if (s && s.length > 5) cleaned.push(s);
      }
      if (cleaned.length >= 2) return cleaned;
    }
  }
  return null;
};

var extractTextList = function (raw) {
  if (!raw) return null;
  var parsed = parseAIJSON(raw);
  if (parsed && parsed.length > 0) {
    var result = [];
    for (var i = 0; i < parsed.length; i++) {
      var item = parsed[i];
      var normalized = normalizeItem(item);
      var text = normalized.text || '';
      var extras = {};
      for (var k in normalized) { if (k !== 'text') extras[k] = normalized[k]; }
      var split = splitTextByQuestionNos(text);
      if (split && split.length >= 2) {
        for (var j = 0; j < split.length; j++) {
          var merged = { text: split[j] };
          for (var kk in extras) merged[kk] = extras[kk];
          result.push(merged);
        }
      } else {
        result.push(normalized);
      }
    }
    console.log('[多题解析] 结果: ' + result.length + '道', JSON.stringify(result).substring(0, 500));
    if (result.length >= 1) return result;
  }
  var lines = raw.split(/\n+/);
  var result2 = [];
  for (var i2 = 0; i2 < lines.length; i2++) {
    var line = lines[i2].trim();
    if (line && line.length > 10 && !line.match(/^[{"\[\]}\s]+$/)) {
      result2.push({ text: line });
    }
  }
  if (result2.length > 0) return result2;
  return [{ text: raw }];
};

var FIELD_ALIAS = {
  '学科': 'subject', '科目': 'subject',
  '年级': 'grade',
  '学期': 'term',
  '难度': 'difficulty', '难度等级': 'difficulty',
  '题型': 'questionType', '题目类型': 'questionType',
  '知识点': 'knowledgePoints', '知识点列表': 'knowledgePoints',
  '是否错误': 'isWrong', '对错': 'isWrong', '错题': 'isWrong',
  '正确答案': 'answer', '答案': 'answer',
  '错误原因': 'reasons', '原因': 'reasons',
  '题目': 'text', '内容': 'text', '题干': 'text'
};

var DIFFICULTY_MAP = {
  '基础': 'basic', '基础题': 'basic', '简单': 'basic', 'easy': 'basic',
  '综合': 'intermediate', '综合题': 'intermediate', '中等': 'intermediate', 'middle': 'intermediate',
  '进阶': 'advanced', '进阶题': 'advanced', '难题': 'advanced', '奥赛': 'advanced', '奥数': 'advanced', 'hard': 'advanced'
};

var normalizeItem = function (item) {
  if (typeof item === 'string') return { text: item };
  if (!item || typeof item !== 'object') return { text: String(item) };
  var out = {};
  for (var k in item) {
    var realKey = FIELD_ALIAS[k] || k;
    var val = item[k];
    if (realKey === 'difficulty' && typeof val === 'string') {
      out[realKey] = DIFFICULTY_MAP[val] || val;
    } else if (realKey === 'knowledgePoints' && typeof val === 'string') {
      out[realKey] = val.split(/[,，、;；]/).map(function (s) { return s.trim(); }).filter(Boolean);
    } else if (realKey === 'reasons' && typeof val === 'string') {
      out[realKey] = val.split(/[,，、;；]/).map(function (s) { return s.trim(); }).filter(Boolean);
    } else {
      out[realKey] = val;
    }
  }
  if (!out.subject && out.knowledgePoints && out.knowledgePoints.length > 0) {
    out.subject = guessSubjectFromPoints(out.knowledgePoints);
  }
  return out;
};

var SUBJECT_KEYWORDS = {
  '数学': ['数', '计算', '运算', '几何', '图形', '方程', '应用', '分数', '小数', '加减', '乘除', '长度', '面积', '体积'],
  '语文': ['字', '词', '句', '课文', '阅读', '写作', '拼音', '成语', '古诗', '文言文', '标点'],
  '英语': ['字母', '单词', '英语', '英文', 'grammar', 'vocabulary'],
  '科学': ['科学', '物理', '化学', '生物', '自然', '实验']
};
var guessSubjectFromPoints = function (points) {
  var joined = points.join('');
  var best = null, bestCount = 0;
  for (var s in SUBJECT_KEYWORDS) {
    var kw = SUBJECT_KEYWORDS[s];
    var c = 0;
    for (var i = 0; i < kw.length; i++) { if (joined.indexOf(kw[i]) > -1) c++; }
    if (c > bestCount) { bestCount = c; best = s; }
  }
  return bestCount >= 2 ? best : '';
};

Page({
  data: {
    imagePath: '',
    subjectOptions: ['语文', '数学', '英语', '科学', '其他'],
    showSubjectModal: false,
    reasonOptions: ['读题不认真', '计算粗心', '知识点不熟', '公式记错', '题目太难', '理解偏差', '漏了条件', '其他原因'],
    recognizing: false,
    recognized: false,

    gradeOptions: storage.GRADE_OPTIONS,
    termOptions: storage.TERM_OPTIONS,
    showGradeModal: false,
    showTermModal: false,

    difficultyOptions: [
      { value: 'basic', label: '基础题', color: '#52C41A' },
      { value: 'intermediate', label: '综合题', color: '#4A90D9' },
      { value: 'advanced', label: '进阶题', color: '#FA8C16' }
    ],

    questions: [],
    currentIdx: 0,
    editingQuestion: null,

    questionText: '', subject: '', category: '',
    isWrong: null, reasons: [],
    grade: '', term: '', difficulty: '',
    questionType: '', knowledgePoints: [],
    autoAnalyzed: false,
    smartAnalyzing: false
  },

  onLoad: function () {
    var subjects = wx.getStorageSync('subjects') || this.data.subjectOptions;
    var q = EMPTY_QUESTION();
    this.setData({
      subjectOptions: subjects,
      questions: [q],
      editingQuestion: q
    });
  },

  chooseImage: function () {
    var that = this;
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], camera: 'back',
      success: function (res) {
        var q = EMPTY_QUESTION();
        that.setData({
          imagePath: res.tempFiles[0].tempFilePath,
          recognized: false,
          questions: [q],
          currentIdx: 0,
          editingQuestion: q,
          questionText: '', subject: '', category: '',
          isWrong: null, reasons: [],
          grade: '', term: '', difficulty: '',
          questionType: '', knowledgePoints: [],
          autoAnalyzed: false
        });
      },
      fail: function (err) { if (err.errMsg.indexOf('cancel') === -1) util.showToast('选择图片失败'); }
    });
  },

  previewImage: function () {
    wx.previewImage({ urls: [this.data.imagePath], current: this.data.imagePath });
  },

  clearImage: function () {
    var q = EMPTY_QUESTION();
    this.setData({
      imagePath: '', recognized: false,
      questions: [q], currentIdx: 0, editingQuestion: q,
      questionText: '', subject: '', category: '',
      isWrong: null, reasons: [],
      grade: '', term: '', difficulty: '', questionType: '',
      knowledgePoints: [], autoAnalyzed: false
    });
  },

  switchToQuestion: function (e) {
    var idx;
    if (e && e.currentTarget && e.currentTarget.dataset) {
      idx = Number(e.currentTarget.dataset.idx);
    } else {
      idx = Number(e);
    }
    var q = this.data.questions[idx];
    if (!q) { console.log('[switchToQuestion] 无此题 idx=' + idx); return; }
    console.log('[switchToQuestion] 切换到第' + (idx+1) + '题, 字段: subject=' + q.subject + ' grade=' + q.grade + ' difficulty=' + q.difficulty + ' qtype=' + q.questionType + ' kps=' + (q.knowledgePoints||[]).join(','));
    this.setData({
      currentIdx: idx,
      editingQuestion: q,
      questionText: q.questionText || '',
      subject: q.subject || '',
      category: q.category || '',
      isWrong: q.isWrong,
      reasons: q.reasons || [],
      grade: q.grade || '',
      term: q.term || '',
      difficulty: q.difficulty || '',
      questionType: q.questionType || '',
      knowledgePoints: q.knowledgePoints || [],
      autoAnalyzed: !!q.autoAnalyzed
    });
  },

  addQuestion: function () {
    var q = EMPTY_QUESTION();
    var list = this.data.questions.concat([q]);
    this.setData({ questions: list });
    this.switchToQuestion(list.length - 1);
  },

  removeQuestion: function (e) {
    var idx = Number(e.currentTarget.dataset.idx);
    var list = this.data.questions.slice();
    if (list.length <= 1) {
      list = [EMPTY_QUESTION()];
    } else {
      list.splice(idx, 1);
    }
    var target = idx >= list.length ? list.length - 1 : idx;
    this.setData({ questions: list });
    this.switchToQuestion(target);
  },

  async recognizeText() {
    if (!this.data.imagePath) return;
    this.setData({ recognizing: true });
    try {
      var base64 = await util.imageToBase64(this.data.imagePath);
      var prompt = '请识别图片中所有的题目文字并拆分。图片里通常有很多道题，按题号拆分：\n' +
        '题号格式举例：1. 2. 3. / (1) (2) (3) / 8.(1) 8.(2) / ① ② ③ / 一、二、三\n' +
        '一个独立的题号就是一道独立的题，必须拆成单独的数组元素。\n' +
        '\n' +
        '错误示范（禁止这样）：\n' +
        '[{"text":"1.小明有5个苹果...2.小红有3支铅笔...3.计算8+5=?"}]  ← 把所有题塞在一个text里\n' +
        '\n' +
        '正确示范（必须这样）：\n' +
        '[{"text":"小明有5个苹果，分给小红2个，还剩几个？","subject":"数学"},\n' +
        ' {"text":"小红有3支铅笔，又买了2支，一共有几支？","subject":"数学"},\n' +
        ' {"text":"计算：8 + 5 = ?","subject":"数学"}]\n' +
        '\n' +
        '图片里有几道独立的题，就返回几个数组元素。严格只返回JSON数组，不要任何其他文字。';
      var result = await app.callAI(prompt, base64);
      var parsed = extractTextList(result);
      var questions;
      if (parsed && parsed.length > 0) {
        questions = parsed.map(function (item) {
          var q = EMPTY_QUESTION();
          q.questionText = item.text || '';
          q.subject = item.subject || '';
          return q;
        });
      } else {
        var q = EMPTY_QUESTION();
        q.questionText = result || '未能识别';
        questions = [q];
      }
      this.setData({ questions: questions });
      this.switchToQuestion(0);
      util.showToast('识别到 ' + questions.length + ' 道题', 'success');
    } catch (error) {
      util.showToast('识别失败，请重试');
    } finally {
      this.setData({ recognizing: false });
    }
  },

  async smartAnalyze() {
    if (!this.data.imagePath) return util.showToast('请先选择图片');
    this.setData({ smartAnalyzing: true });
    util.showLoading('第1/2步：识别所有题目...');
    try {
      var base64 = await util.imageToBase64(this.data.imagePath);
      var splitPrompt = '你是一个OCR和题目拆分专家。请识别图片中所有的题目文字，并按题号拆分成独立题目。\n' +
        '题号格式：1. 2. 3.  /  (1)(2)(3)  /  8.(1) 8.(2)  /  ①②③  /  一、二、三\n' +
        '规则：一个独立题号 = 一道独立题目。图片里有几道独立的题，就返回几个元素。\n' +
        '只返回JSON数组，格式：[{"text":"题目1文字"},{"text":"题目2文字"}]\n' +
        '【重要】每个text值里绝对不能出现双引号"，也不能有换行，用中文引号""或单引号代替。';
      var splitResult = await app.callAI(splitPrompt, base64);
      var splitList = extractTextList(splitResult);
      var questionTexts = [];
      if (splitList && splitList.length > 0) {
        for (var i = 0; i < splitList.length; i++) {
          var t = splitList[i].text || '';
          if (t && t.length > 5) questionTexts.push(t);
        }
      }
      if (questionTexts.length === 0) {
        questionTexts = ['未能识别题目，请手动输入'];
      }
      console.log('[smartAnalyze] 阶段1识别出 ' + questionTexts.length + ' 道题');

      util.showLoading('第2/2步：逐题智能分析（0/' + questionTexts.length + '）...');

      var questions = [];
      var sharedSubject = '', sharedGrade = '', sharedTerm = '';
      for (var i2 = 0; i2 < questionTexts.length; i2++) {
        var text = questionTexts[i2];
        try {
          var analyzePrompt = '你是小学题目分析专家。分析下面这1道小学题，返回1个JSON对象：\n' +
            '题目：' + text + '\n' +
            '字段要求：\n' +
            '  subject: 学科（数学/语文/英语/科学）\n' +
            '  grade: 年级（一年级~六年级）\n' +
            '  term: 上册或下册\n' +
            '  difficulty: basic(基础)/intermediate(综合)/advanced(奥数)\n' +
            '  questionType: 题型（填空/选择/计算/应用/判断/操作/综合等）\n' +
            '  knowledgePoints: 数组，2-4个知识点名\n' +
            '  isWrong: true或false，判断学生这道题可能做错了吗\n' +
            '  answer: 正确答案\n' +
            '  reasons: 数组，isWrong为true时列出1-3个可能错误原因，否则空数组\n' +
            '【格式禁忌】所有字符串值里禁止出现双引号"，禁止出现换行符。用中文引号""或单引号代替。只返回JSON对象本身，不要```json包裹，不要解释文字。';
          var oneResult = await app.callAI(analyzePrompt, null);
          console.log('[smartAnalyze] 第' + (i2+1) + '题 AI原始返回:', oneResult);
          var oneParsed = parseAIJSON(oneResult);
          console.log('[smartAnalyze] 第' + (i2+1) + '题 parseAIJSON结果:', JSON.stringify(oneParsed).substring(0, 300));
          var item = (oneParsed && oneParsed.length > 0) ? oneParsed[0] : {};
          var norm = normalizeItem(item);
          console.log('[smartAnalyze] 第' + (i2+1) + '题 normalize后:', JSON.stringify(norm).substring(0, 300));
          var q = EMPTY_QUESTION();
          q.questionText = text;
          q.subject = norm.subject || sharedSubject;
          q.grade = norm.grade || sharedGrade;
          q.term = norm.term || sharedTerm;
          if (q.subject) sharedSubject = q.subject;
          if (q.grade) sharedGrade = q.grade;
          if (q.term) sharedTerm = q.term;
          q.difficulty = norm.difficulty || '';
          q.questionType = norm.questionType || '';
          q.knowledgePoints = Array.isArray(norm.knowledgePoints) ? norm.knowledgePoints : [];
          q.isWrong = typeof norm.isWrong === 'boolean' ? norm.isWrong : null;
          q.reasons = Array.isArray(norm.reasons) && q.isWrong ? norm.reasons : [];
          q.answer = norm.answer || '';
          q.autoAnalyzed = true;
          questions.push(q);
          console.log('[smartAnalyze] 第' + (i2+1) + '题 最终入库:', 'subject=' + q.subject + ' grade=' + q.grade + ' term=' + q.term + ' diff=' + q.difficulty + ' qtype=' + q.questionType + ' kps=' + (q.knowledgePoints||[]).join(',') + ' wrong=' + q.isWrong);
        } catch (oneErr) {
          console.error('[smartAnalyze] 第' + (i2+1) + '题 分析异常:', oneErr);
          var qFallback = EMPTY_QUESTION();
          qFallback.questionText = text;
          qFallback.subject = sharedSubject;
          qFallback.grade = sharedGrade;
          qFallback.term = sharedTerm;
          questions.push(qFallback);
        }
        util.showLoading('第2/2步：逐题智能分析（' + (i2 + 1) + '/' + questionTexts.length + '）...');
      }

      console.log('[smartAnalyze] 完成，共 ' + questions.length + ' 道');
      this.setData({ questions: questions, recognized: true });
      this.switchToQuestion(0);
      util.hideLoading();
      util.showToast('AI分析完成，共 ' + questions.length + ' 道题', 'success');
    } catch (error) {
      util.hideLoading();
      console.error('[smartAnalyze] 失败:', error);
      util.showToast('智能分析失败，请重试');
    } finally {
      this.setData({ smartAnalyzing: false });
    }
  },

  syncCurrent: function () {
    var idx = this.data.currentIdx;
    var list = this.data.questions.slice();
    if (!list[idx]) return;
    list[idx] = {
      questionText: this.data.questionText,
      subject: this.data.subject,
      category: this.data.category,
      isWrong: this.data.isWrong,
      reasons: this.data.reasons,
      grade: this.data.grade,
      term: this.data.term,
      difficulty: this.data.difficulty,
      questionType: this.data.questionType,
      knowledgePoints: this.data.knowledgePoints,
      autoAnalyzed: this.data.autoAnalyzed,
      answer: list[idx].answer || ''
    };
    this.setData({ questions: list });
  },

  onTextInput: function (e) { this.setData({ questionText: e.detail.value }); this.syncCurrent(); },
  onCategoryInput: function (e) { this.setData({ category: e.detail.value }); this.syncCurrent(); },
  onQuestionTypeInput: function (e) { this.setData({ questionType: e.detail.value }); this.syncCurrent(); },

  showSubjectPicker: function () { this.setData({ showSubjectModal: true }); },
  hideSubjectPicker: function () { this.setData({ showSubjectModal: false }); },
  selectSubject: function (e) { this.setData({ subject: e.currentTarget.dataset.item, showSubjectModal: false }); this.syncCurrent(); },

  showGradePicker: function () { this.setData({ showGradeModal: true }); },
  hideGradePicker: function () { this.setData({ showGradeModal: false }); },
  selectGrade: function (e) { this.setData({ grade: e.currentTarget.dataset.item, showGradeModal: false }); this.syncCurrent(); },

  showTermPicker: function () { this.setData({ showTermModal: true }); },
  hideTermPicker: function () { this.setData({ showTermModal: false }); },
  selectTerm: function (e) { this.setData({ term: e.currentTarget.dataset.item, showTermModal: false }); this.syncCurrent(); },

  setDifficulty: function (e) { this.setData({ difficulty: e.currentTarget.dataset.value }); this.syncCurrent(); },
  setJudge: function (e) {
    var value = e.currentTarget.dataset.value === 'true';
    this.setData({ isWrong: value, reasons: value ? this.data.reasons : [] });
    this.syncCurrent();
  },
  toggleReason: function (e) {
    var item = e.currentTarget.dataset.item;
    var reasons = this.data.reasons.slice();
    var index = reasons.indexOf(item);
    if (index > -1) reasons.splice(index, 1);
    else reasons.push(item);
    this.setData({ reasons: reasons });
    this.syncCurrent();
  },
  toggleKnowledgePoint: function (e) {
    var item = e.currentTarget.dataset.item;
    var kps = this.data.knowledgePoints.slice();
    var index = kps.indexOf(item);
    if (index > -1) kps.splice(index, 1);
    else kps.push(item);
    this.setData({ knowledgePoints: kps });
    this.syncCurrent();
  },
  onKnowledgeInput: function (e) {
    var val = e.detail.value.trim();
    if (!val) return;
    var kps = this.data.knowledgePoints.slice();
    if (!kps.includes(val)) kps.push(val);
    this.setData({ knowledgePoints: kps });
    this.syncCurrent();
  },

  async saveAllRecords() {
    var that = this;
    var list = this.data.questions.slice();
    var valid = [];
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      if (!q.questionText || !q.questionText.trim()) continue;
      if (!q.subject) continue;
      if (q.isWrong === null) continue;
      valid.push(q);
    }
    if (valid.length === 0) {
      return util.showToast('请至少完整填写一道题');
    }

    util.showLoading('正在保存 ' + valid.length + ' 道题...');
    try {
      var savedImagePath = await this.saveImageToLocal(this.data.imagePath);
      var savedIds = [];
      for (var j = 0; j < valid.length; j++) {
        var q2 = valid[j];
        var rec = storage.addRecord({
          imagePath: savedImagePath,
          questionText: q2.questionText.trim(),
          subject: q2.subject,
          category: q2.category,
          isWrong: q2.isWrong,
          reasons: q2.isWrong ? (q2.reasons || []) : [],
          grade: q2.grade,
          term: q2.term,
          difficulty: q2.difficulty,
          questionType: q2.questionType,
          knowledgePoints: q2.knowledgePoints || [],
          autoAnalyzed: !!q2.autoAnalyzed,
          practiceQuestions: []
        });
        savedIds.push(rec.id);
      }
      util.hideLoading();
      util.showToast('成功保存 ' + savedIds.length + ' 道题！', 'success');
      var firstIsWrong = valid[0].isWrong;
      setTimeout(function () {
        that.clearImage();
        if (savedIds.length === 1 && firstIsWrong) {
          wx.showModal({
            title: '保存成功', content: '这是一道错题，是否现在进行错题原因分析？',
            confirmText: '去分析', cancelText: '稍后再说',
            success: function (res) { if (res.confirm) wx.navigateTo({ url: '/pages/reason/reason?id=' + savedIds[0] }); }
          });
        }
      }, 600);
    } catch (error) {
      util.hideLoading();
      util.showToast('保存失败');
    }
  },

  saveImageToLocal: function (tempPath) {
    return new Promise(function (resolve, reject) {
      var fs = wx.getFileSystemManager();
      var ext = tempPath.split('.').pop();
      var filename = Date.now() + '_' + Math.random().toString(36).slice(2) + '.' + ext;
      var destPath = wx.env.USER_DATA_PATH + '/images/' + filename;
      try { fs.accessSync(wx.env.USER_DATA_PATH + '/images'); } catch (e) { fs.mkdirSync(wx.env.USER_DATA_PATH + '/images', true); }
      fs.copyFile({ srcPath: tempPath, destPath: destPath, success: function () { resolve(destPath); }, fail: reject });
    });
  }
});