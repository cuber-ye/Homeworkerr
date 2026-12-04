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
    try {
      var clean2 = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
      var m = clean2.match(/"text"\s*:\s*"([^"]+)"/);
      if (m && m[1]) {
        return [{ text: m[1] }];
      }
    } catch (e2) {}
    return null;
  }
};

var extractTextList = function (raw) {
  if (!raw) return null;
  var parsed = parseAIJSON(raw);
  if (parsed && parsed.length > 0) {
    return parsed.map(function (item) {
      if (typeof item === 'string') return { text: item };
      return item;
    });
  }
  var lines = raw.split(/\n+/);
  var result = [];
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (line && line.length > 10 && !line.match(/^[{"\[\]}\s]+$/)) {
      result.push({ text: line });
    }
  }
  if (result.length > 0) return result;
  return [{ text: raw }];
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

  switchToQuestion: function (idx) {
    idx = Number(idx);
    var q = this.data.questions[idx];
    if (!q) return;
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
      var prompt = '请识别图片中所有的题目文字。图片通常包含多道题，请按题号拆分（题号格式如 1. 2. 3. 或 (1) (2) (3) 或 8.(1) 8.(2) 等），一个独立题号就是一道题。返回JSON数组，每个元素对应一道题：[{"text":"第1题完整文字","subject":"学科"},{"text":"第2题完整文字","subject":"学科"}]。每道题的text字段只写这道题自身的文字，不要包含其他题目的文字。图片里有几道独立的题，就返回几个元素。严格返回JSON数组，不要加任何解释文字。';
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
    util.showLoading('AI智能分析中...');
    try {
      var base64 = await util.imageToBase64(this.data.imagePath);
      var prompt = '请对图片中所有题目进行全面的智能分析。图片通常包含多道题，请按题号拆分（题号格式如 1. 2. 3. 或 (1) (2) (3) 或 8.(1) 8.(2) 等），一个独立题号就是一道题。每道题都单独分析，返回JSON数组，数组长度必须与图片中的独立题目数量一致。JSON格式如下：\n' +
        '[\n' +
        '  {\n' +
        '    "text": "这道题的完整文字",\n' +
        '    "subject": "学科（语文/数学/英语/科学）",\n' +
        '    "grade": "所属年级（一年级到六年级）",\n' +
        '    "term": "所属学期（上册或下册）",\n' +
        '    "difficulty": "basic 或 intermediate 或 advanced",\n' +
        '    "questionType": "题型分类名",\n' +
        '    "knowledgePoints": ["知识点1", "知识点2"],\n' +
        '    "isWrong": true或false,\n' +
        '    "answer": "正确答案",\n' +
        '    "reasons": ["错误原因1"]\n' +
        '  }\n' +
        ']\n' +
        '重要：图片里有几道独立的题，就返回几个数组元素。严格返回JSON数组，不要包含任何解释性文字。';
      var result = await app.callAI(prompt, base64);
      var parsed = extractTextList(result);
      var questions;
      if (parsed && parsed.length > 0) {
        questions = parsed.map(function (item) {
          var q = EMPTY_QUESTION();
          q.questionText = item.text || '';
          q.subject = item.subject || '';
          q.grade = item.grade || '';
          q.term = item.term || '';
          q.difficulty = item.difficulty || '';
          q.questionType = item.questionType || '';
          q.knowledgePoints = Array.isArray(item.knowledgePoints) ? item.knowledgePoints : [];
          q.isWrong = typeof item.isWrong === 'boolean' ? item.isWrong : null;
          q.reasons = Array.isArray(item.reasons) && item.isWrong ? item.reasons : [];
          q.answer = item.answer || '';
          q.autoAnalyzed = true;
          return q;
        });
      } else {
        var fallback = EMPTY_QUESTION();
        fallback.questionText = (result || '').replace(/[\[\]{}"]/g, '').trim() || 'AI解析异常，请重试';
        questions = [fallback];
      }
      this.setData({ questions: questions, recognized: true });
      this.switchToQuestion(0);
      util.hideLoading();
      util.showToast('AI分析完成，共 ' + questions.length + ' 道题', 'success');
    } catch (error) {
      util.hideLoading();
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