// pages/progress/progress.js
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    gradeOptions: storage.GRADE_OPTIONS,
    termOptions: storage.TERM_OPTIONS,
    showGradeModal: false,
    showTermModal: false,
    currentGrade: '',
    currentTerm: '',

    overall: null,
    gradeProgressList: [],
    knowledgeList: [],
    currentGradeRecords: [],
    currentStats: null,

    emptyTips: ''
  },

  onShow() {
    this.loadSettings();
    this.loadData();
  },

  onPullDownRefresh() {
    this.loadData();
    wx.stopPullDownRefresh();
  },

  loadSettings() {
    const savedGrade = wx.getStorageSync('currentGrade') || '';
    const savedTerm = wx.getStorageSync('currentTerm') || '';
    this.setData({
      currentGrade: savedGrade,
      currentTerm: savedTerm
    });
  },

  saveSettings() {
    wx.setStorageSync('currentGrade', this.data.currentGrade);
    wx.setStorageSync('currentTerm', this.data.currentTerm);
  },

  showGradePicker() { this.setData({ showGradeModal: true }); },
  hideGradePicker() { this.setData({ showGradeModal: false }); },
  selectGrade(e) {
    const grade = e.currentTarget.dataset.item;
    this.setData({ currentGrade: grade, showGradeModal: false }, () => {
      this.saveSettings();
      this.loadData();
    });
  },
  clearGrade() {
    this.setData({ currentGrade: '', showGradeModal: false }, () => {
      this.saveSettings();
      this.loadData();
    });
  },

  showTermPicker() { this.setData({ showTermModal: true }); },
  hideTermPicker() { this.setData({ showTermModal: false }); },
  selectTerm(e) {
    const term = e.currentTarget.dataset.item;
    this.setData({ currentTerm: term, showTermModal: false }, () => {
      this.saveSettings();
      this.loadData();
    });
  },
  clearTerm() {
    this.setData({ currentTerm: '', showTermModal: false }, () => {
      this.saveSettings();
      this.loadData();
    });
  },

  loadData() {
    const overall = storage.getOverallProgress();
    const gradeProgressList = storage.GRADE_OPTIONS.map(g => {
      const gStat = overall.byGrade[g];
      if (!gStat) return { grade: g, hasData: false };
      return {
        grade: g,
        hasData: true,
        total: gStat.total,
        accuracy: gStat.accuracy,
        statusText: gStat.accuracy >= 80 ? '掌握良好' : (gStat.accuracy >= 60 ? '稳步提升' : '需要加油'),
        statusColor: gStat.accuracy >= 80 ? '#52C41A' : (gStat.accuracy >= 60 ? '#4A90D9' : '#FF6B6B')
      };
    });

    let knowledgeList = [];
    let currentStats = null;
    let currentGradeRecords = [];
    let emptyTips = '';

    if (this.data.currentGrade) {
      knowledgeList = storage.getKnowledgeProgress(this.data.currentGrade, this.data.currentTerm);
      currentGradeRecords = storage.getByGradeAndTerm(this.data.currentGrade, this.data.currentTerm);
      const gTotal = currentGradeRecords.length;
      const gWrong = currentGradeRecords.filter(r => r.isWrong).length;
      const gCorrect = gTotal - gWrong;
      currentStats = {
        total: gTotal,
        correct: gCorrect,
        wrong: gWrong,
        accuracy: gTotal > 0 ? Math.round(gCorrect / gTotal * 100) : 0
      };

      if (gTotal === 0) {
        emptyTips = `还没有收录 ${this.data.currentGrade}${this.data.currentTerm || ''} 的题目`;
      }
    } else {
      emptyTips = '请选择孩子当前的年级，查看该年级的学习进度';
    }

    this.setData({
      overall,
      gradeProgressList,
      knowledgeList,
      currentStats,
      currentGradeRecords,
      emptyTips
    });
  },

  goDetail(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` });
  },

  goUpload() {
    wx.switchTab({ url: '/pages/upload/upload' });
  }
});