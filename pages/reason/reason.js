// pages/reason/reason.js
const app = getApp();
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    questionId: null, currentQuestion: null,
    filterSubject: '', filteredWrong: [],
    subjectOptions: ['全部', '语文', '数学', '英语', '科学', '其他'],
    showSubjectModal: false, analyzing: false, analysisResult: null, selectedReasons: [],
    reasonOptions: ['读题不认真', '计算粗心', '知识点不熟', '公式记错', '题目太难', '理解偏差', '漏了条件', '其他原因']
  },
  onLoad(options) {
    if (options.id) {
      const record = storage.getRecordById(options.id);
      if (record) this.setData({ questionId: options.id, currentQuestion: record, selectedReasons: record.reasons || [], analysisResult: record.analysisResult || null });
    }
    this.loadWrongQuestions();
  },
  onShow() { if (!this.data.currentQuestion) this.loadWrongQuestions(); },
  loadWrongQuestions() {
    let wrong = storage.getWrongQuestions();
    if (this.data.filterSubject && this.data.filterSubject !== '全部') wrong = wrong.filter(r => r.subject === this.data.filterSubject);
    const filteredWrong = wrong.map(q => ({ ...q, dateStr: q.createTime ? util.formatDate(q.createTime, 'MM-DD') : '' }));
    this.setData({ filteredWrong });
  },
  showSubjectPicker() { this.setData({ showSubjectModal: true }); },
  hideSubjectPicker() { this.setData({ showSubjectModal: false }); },
  setFilterSubject(e) { this.setData({ filterSubject: e.currentTarget.dataset.item === '全部' ? '' : e.currentTarget.dataset.item, showSubjectModal: false }, () => this.loadWrongQuestions()); },
  selectQuestion(e) {
    const record = storage.getRecordById(e.currentTarget.dataset.id);
    if (record) this.setData({ questionId: record.id, currentQuestion: record, selectedReasons: record.reasons || [], analysisResult: record.analysisResult || null });
  },
  backToList() { this.setData({ questionId: null, currentQuestion: null, analysisResult: null, selectedReasons: [] }); },
  previewImage() { if (this.data.currentQuestion?.imagePath) wx.previewImage({ urls: [this.data.currentQuestion.imagePath], current: this.data.currentQuestion.imagePath }); },
  async analyzeReason() {
    const question = this.data.currentQuestion;
    if (!question) return;
    this.setData({ analyzing: true });
    try {
      let base64 = null;
      if (question.imagePath) { try { base64 = await util.imageToBase64(question.imagePath); } catch (e) {} }
      const prompt = `请分析这道错题，给出以下信息：\n1. 这道题做错的主要原因\n2. 可能的几个原因选项\n3. 针对这个错误的改进建议\n\n题目内容：${question.questionText}\n学科：${question.subject || '未知'}\n分类：${question.category || '未知'}\n之前选择的原因：${(question.reasons || []).join('、') || '无'}\n\n请返回JSON格式：{"reasons": ["原因1", "原因2", "原因3"], "mainReason": "最主要的原因", "suggestion": "具体的改进建议"}`;
      const result = await app.callAI(prompt, base64);
      let parsedResult;
      try { let cleanResult = result.replace(/```json\s*/g, '').replace(/```\s*/g, ''); parsedResult = JSON.parse(cleanResult); } catch (e) {
        parsedResult = { reasons: ['知识点不熟', '需要多加练习'], mainReason: '知识点不熟', suggestion: '建议复习相关知识点，多做类似题目' };
      }
      this.setData({ analysisResult: parsedResult });
      storage.updateRecord(this.data.questionId, { analysisResult: parsedResult, reasons: parsedResult.reasons || [] });
      this.setData({ selectedReasons: parsedResult.reasons || [] });
      util.showToast('分析完成！', 'success');
    } catch (error) { util.showToast('分析失败，请重试'); }
    finally { this.setData({ analyzing: false }); }
  },
  toggleReason(e) {
    const item = e.currentTarget.dataset.item;
    let reasons = [...this.data.selectedReasons];
    const index = reasons.indexOf(item);
    if (index > -1) reasons.splice(index, 1); else reasons.push(item);
    this.setData({ selectedReasons: reasons });
  },
  saveReasons() {
    storage.updateRecord(this.data.questionId, { reasons: this.data.selectedReasons });
    util.showToast('保存成功！', 'success');
    const record = storage.getRecordById(this.data.questionId);
    if (record) this.setData({ currentQuestion: record });
  }
});