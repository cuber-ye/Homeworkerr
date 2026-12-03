// pages/redo/redo.js
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    selectedDate: '', dateWrongQuestions: [], selectedQuestions: [],
    selectedCount: 0, allChecked: false, generating: false,
    quickDate: '', quickDates: []
  },
  onLoad() { this.initQuickDates(); },
  initQuickDates() {
    const quickDates = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const value = util.formatDate(date, 'YYYY-MM-DD');
      let label;
      if (i === 0) label = '今天';
      else if (i === 1) label = '昨天';
      else if (i === 2) label = '前天';
      else label = `${i}天前`;
      quickDates.push({ value, label });
    }
    this.setData({ quickDates });
  },
  onDateChange(e) { this.setData({ selectedDate: e.detail.value, quickDate: '' }); this.loadDateQuestions(e.detail.value); },
  setQuickDate(e) { const value = e.currentTarget.dataset.value; this.setData({ selectedDate: value, quickDate: value }); this.loadDateQuestions(value); },
  loadDateQuestions(date) {
    const questions = storage.getWrongQuestionsByDate(date).map(q => ({ ...q, _checked: false }));
    this.setData({ dateWrongQuestions: questions, selectedQuestions: [], selectedCount: 0, allChecked: false });
  },
  toggleCheck(e) {
    const questions = [...this.data.dateWrongQuestions];
    questions[e.currentTarget.dataset.index]._checked = !questions[e.currentTarget.dataset.index]._checked;
    const selectedQuestions = questions.filter(q => q._checked);
    const allChecked = questions.length > 0 && selectedQuestions.length === questions.length;
    this.setData({ dateWrongQuestions: questions, selectedQuestions, selectedCount: selectedQuestions.length, allChecked });
  },
  toggleSelectAll() {
    const allChecked = !this.data.allChecked;
    const questions = this.data.dateWrongQuestions.map(q => ({ ...q, _checked: allChecked }));
    const selectedQuestions = allChecked ? [...questions] : [];
    this.setData({ dateWrongQuestions: questions, selectedQuestions, selectedCount: selectedQuestions.length, allChecked });
  },
  async generateDocument() {
    if (this.data.selectedCount === 0) return util.showToast('请至少选择一道题');
    this.setData({ generating: true });
    try {
      const { selectedQuestions, selectedDate } = this.data;
      const htmlContent = util.generateWordDocument(`${selectedDate} 错题重做练习`, selectedQuestions, null);
      await util.saveAndOpenFile(htmlContent, `错题重做_${selectedDate}.doc`);
      util.showToast('文档生成成功！', 'success');
    } catch (error) { util.showToast('生成失败，请重试'); }
    finally { this.setData({ generating: false }); }
  }
});