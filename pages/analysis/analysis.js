// pages/analysis/analysis.js
const storage = require('../../utils/storage.js');

Page({
  data: {
    stats: { total: 0, correct: 0, wrong: 0, accuracy: 0, errorRate: 0 },
    subjects: [], activeSubject: '全部', categories: [], reasonList: [], subjectStats: []
  },
  onLoad() { this.loadData(); },
  onShow() { this.loadData(); },
  loadData() {
    const allStats = storage.getStatistics();
    const subjects = storage.getAllSubjects().filter(s => s !== '全部');
    let records = storage.getAllRecords();
    if (this.data.activeSubject !== '全部') records = records.filter(r => r.subject === this.data.activeSubject);
    const total = records.length;
    const wrong = records.filter(r => r.isWrong).length;
    const correct = total - wrong;
    const categoryMap = {};
    records.forEach(r => {
      const cat = r.category || '未分类';
      if (!categoryMap[cat]) categoryMap[cat] = { name: cat, total: 0, correct: 0, wrong: 0 };
      categoryMap[cat].total++;
      if (r.isWrong) categoryMap[cat].wrong++; else categoryMap[cat].correct++;
    });
    const categories = Object.values(categoryMap).map(c => ({
      ...c, accuracy: c.total > 0 ? Math.round(c.correct / c.total * 100) : 0
    })).sort((a, b) => b.total - a.total);
    const reasonMap = {};
    records.filter(r => r.isWrong && r.reasons).forEach(r => {
      const reasons = Array.isArray(r.reasons) ? r.reasons : [r.reasons];
      reasons.forEach(reason => { if (!reasonMap[reason]) reasonMap[reason] = 0; reasonMap[reason]++; });
    });
    const maxReasonCount = Math.max(...Object.values(reasonMap), 1);
    const reasonList = Object.entries(reasonMap).map(([name, count]) => ({
      name, count, percentage: Math.round(count / maxReasonCount * 100)
    })).sort((a, b) => b.count - a.count);
    const subjectStats = Object.entries(allStats.bySubject).map(([subject, data]) => ({
      subject, total: data.total, accuracy: data.total > 0 ? Math.round(data.correct / data.total * 100) : 0
    })).sort((a, b) => a.accuracy - b.accuracy);
    this.setData({
      stats: { total, correct, wrong, accuracy: total > 0 ? Math.round(correct / total * 100) : 0, errorRate: total > 0 ? Math.round(wrong / total * 100) : 0 },
      subjects, categories, reasonList, subjectStats
    });
  },
  selectSubject(e) { this.setData({ activeSubject: e.currentTarget.dataset.value }, () => this.loadData()); }
});