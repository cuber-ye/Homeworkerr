// pages/analysis/analysis.js
const storage = require('../../utils/storage.js');

Page({
  data: {
    stats: { total: 0, correct: 0, wrong: 0, accuracy: 0, errorRate: 0 },
    subjects: [], activeSubject: '全部',
    categories: [], reasonList: [], subjectStats: [],

    grades: [], activeGrade: '全部',
    gradeStats: [], difficultyStats: [], questionTypeStats: [],

    carelessRate: 0, basicWrongRate: 0, autoAnalyzedRate: 0
  },
  onLoad() { this.loadData(); },
  onShow() { this.loadData(); },

  loadData() {
    const allStats = storage.getStatistics();
    const subjects = storage.getAllSubjects().filter(s => s !== '全部');
    const grades = storage.getAllGrades();

    let records = storage.getAllRecords();
    if (this.data.activeSubject !== '全部') records = records.filter(r => r.subject === this.data.activeSubject);
    if (this.data.activeGrade !== '全部') records = records.filter(r => r.grade === this.data.activeGrade);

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

    const gradeStats = Object.entries(allStats.byGrade).map(([grade, data]) => ({
      grade, total: data.total, accuracy: data.total > 0 ? Math.round(data.correct / data.total * 100) : 0,
      color: data.accuracy >= 80 ? '#52C41A' : data.accuracy >= 60 ? '#4A90D9' : '#FF6B6B'
    }));

    const difficultyStats = Object.entries(allStats.byDifficulty).filter(([k]) => k !== '未标注').map(([key, data]) => ({
      key,
      name: storage.getDifficultyInfo(key).label,
      color: storage.getDifficultyInfo(key).color,
      total: data.total,
      accuracy: data.total > 0 ? Math.round(data.correct / data.total * 100) : 0,
      wrong: data.wrong
    }));

    const questionTypeStats = Object.entries(allStats.byQuestionType).filter(([k]) => k !== '未分类').map(([name, data]) => ({
      name, total: data.total, accuracy: data.total > 0 ? Math.round(data.correct / data.total * 100) : 0,
      wrong: data.wrong
    })).sort((a, b) => b.wrong - a.wrong).slice(0, 8);

    let carelessCount = 0;
    records.filter(r => r.isWrong).forEach(r => {
      const reasons = (r.reasons || []).join('');
      if (reasons.indexOf('粗心') > -1 || reasons.indexOf('不认真') > -1 ||
          reasons.indexOf('读题') > -1 || reasons.indexOf('漏') > -1) carelessCount++;
    });
    const basicWrongCount = records.filter(r => r.difficulty === 'basic' && r.isWrong).length;
    const autoAnalyzedCount = records.filter(r => r.autoAnalyzed).length;

    this.setData({
      stats: { total, correct, wrong, accuracy: total > 0 ? Math.round(correct / total * 100) : 0, errorRate: total > 0 ? Math.round(wrong / total * 100) : 0 },
      subjects, categories, reasonList, subjectStats,
      grades, gradeStats, difficultyStats, questionTypeStats,
      carelessRate: wrong > 0 ? Math.round(carelessCount / wrong * 100) : 0,
      basicWrongRate: total > 0 ? Math.round(basicWrongCount / total * 100) : 0,
      autoAnalyzedRate: total > 0 ? Math.round(autoAnalyzedCount / total * 100) : 0
    });
  },
  selectSubject(e) { this.setData({ activeSubject: e.currentTarget.dataset.value }, () => this.loadData()); },
  selectGrade(e) { this.setData({ activeGrade: e.currentTarget.dataset.value }, () => this.loadData()); }
});