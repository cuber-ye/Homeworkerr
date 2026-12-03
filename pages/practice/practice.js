// pages/practice/practice.js
const app = getApp();
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    selectedDate: '', dateWrongQuestions: [], selectedQuestions: [],
    selectedCount: 0, generating: false, exporting: false, practiceQuestions: [],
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
      if (i === 0) label = '今天'; else if (i === 1) label = '昨天'; else if (i === 2) label = '前天'; else label = `${i}天前`;
      quickDates.push({ value, label });
    }
    this.setData({ quickDates });
  },
  onDateChange(e) { this.setData({ selectedDate: e.detail.value, quickDate: '' }); this.loadDateQuestions(e.detail.value); },
  setQuickDate(e) { const value = e.currentTarget.dataset.value; this.setData({ selectedDate: value, quickDate: value }); this.loadDateQuestions(value); },
  loadDateQuestions(date) {
    const questions = storage.getWrongQuestionsByDate(date).map(q => ({ ...q, _checked: false }));
    this.setData({ dateWrongQuestions: questions, selectedQuestions: [], selectedCount: 0, practiceQuestions: [] });
  },
  toggleCheck(e) {
    const questions = [...this.data.dateWrongQuestions];
    questions[e.currentTarget.dataset.index]._checked = !questions[e.currentTarget.dataset.index]._checked;
    const selectedQuestions = questions.filter(q => q._checked);
    this.setData({ dateWrongQuestions: questions, selectedQuestions, selectedCount: selectedQuestions.length });
  },
  async generatePractice() {
    if (this.data.selectedCount === 0) return util.showToast('请至少选择一道题');
    this.setData({ generating: true });
    util.showLoading('AI生成中...');
    try {
      const { selectedQuestions } = this.data;
      const prompt = this.buildPracticePrompt(selectedQuestions);
      const result = await app.callAI(prompt);
      let practiceQuestions;
      try {
        let cleanResult = result.replace(/```json\s*/g, '').replace(/```\s*/g, '');
        const parsed = JSON.parse(cleanResult);
        if (Array.isArray(parsed)) practiceQuestions = parsed;
        else if (parsed.questions && Array.isArray(parsed.questions)) practiceQuestions = parsed.questions;
        else throw new Error('格式不对');
        practiceQuestions = practiceQuestions.map(q => typeof q === 'string' ? { text: q, sourceQuestion: '' } : { text: q.question || q.text || q.content || JSON.stringify(q), sourceQuestion: '' });
      } catch (e) {
        const matches = result.match(/\d+[.、)）]\s*([^\n]+)/g);
        if (matches && matches.length > 0) practiceQuestions = matches.map(m => ({ text: m.replace(/^\d+[.、)）]\s*/, ''), sourceQuestion: '' }));
        else practiceQuestions = [{ text: result, sourceQuestion: '' }];
      }
      if (!practiceQuestions || practiceQuestions.length === 0) practiceQuestions = this.getMockPractice(selectedQuestions);
      const finalPractice = [];
      selectedQuestions.forEach(q => {
        const relatedCount = Math.ceil(practiceQuestions.length / selectedQuestions.length);
        for (let i = 0; i < relatedCount && finalPractice.length < practiceQuestions.length; i++) {
          finalPractice.push({ ...practiceQuestions[finalPractice.length], sourceQuestion: q.questionText.substring(0, 30) });
        }
      });
      this.setData({ practiceQuestions: finalPractice });
      util.showToast('生成成功！', 'success');
    } catch (error) { util.showToast('生成失败，请重试'); }
    finally { this.setData({ generating: false }); util.hideLoading(); }
  },
  buildPracticePrompt(questions) {
    const questionText = questions.map((q, i) => `${i + 1}. 【${q.subject || '未知'}】${q.category || ''}: ${q.questionText}`).join('\n');
    return `请根据以下错题，为每道题生成3-5道相似的练习题（举一反三），帮助小学生巩固这类题型。\n\n错题列表：\n${questionText}\n\n要求：\n1. 每道练习题都应该和原题同类型、同难度\n2. 题目内容要有变化，但解题思路相同\n3. 适合小学生理解\n4. 不要给出答案\n\n请返回JSON格式：["题目1", "题目2", "题目3", ...]`;
  },
  getMockPractice(questions) {
    const mockTemplates = {
      '数学': ['小明有20颗糖，分给弟弟8颗，又得到3颗，还剩多少颗？', '树上有12只鸟，飞走了4只，又飞来6只，现在有多少只？', '妈妈买了18个鸡蛋，用了9个做蛋糕，又买了6个，现在有多少个？', '一本书有50页，第一天看了15页，第二天看了20页，还剩多少页？', '爸爸有30元钱，买水果花了12元，又赚了8元，现在有多少钱？'],
      '语文': ['请用"高兴"写一个句子', '请解释"春暖花开"这个词的意思', '请写出"春"字的组词（至少3个）', '请把下面的句子改成反问句', '请用"因为...所以..."造一个句子'],
      '英语': ['Please translate: 我喜欢吃苹果', 'Write a sentence using "happy"', '请写出3个动物的英文单词', 'Please complete: I ___ a student.', 'Translate: 我有一本书']
    };
    const subject = questions[0]?.subject || '数学';
    return mockTemplates[subject] || mockTemplates['数学'];
  },
  async generateDocument() {
    if (this.data.practiceQuestions.length === 0) return;
    this.setData({ exporting: true });
    try {
      const { practiceQuestions, selectedDate } = this.data;
      const htmlContent = util.generateWordDocument(`${selectedDate} 举一反三练习题`, null, practiceQuestions);
      await util.saveAndOpenFile(htmlContent, `举一反三_${selectedDate}.doc`);
      util.showToast('导出成功！', 'success');
    } catch (error) { util.showToast('导出失败，请重试'); }
    finally { this.setData({ exporting: false }); }
  }
});