// pages/index/index.js
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    stats: { total: 0, correct: 0, wrong: 0, accuracy: 0 },
    recentWrong: []
  },
  onShow() { this.loadData(); },
  onPullDownRefresh() { this.loadData(); wx.stopPullDownRefresh(); },
  loadData() {
    const stats = storage.getStatistics();
    const wrongQuestions = storage.getWrongQuestions();
    const recentWrong = wrongQuestions.slice(0, 5).map(q => ({
      ...q,
      dateStr: q.createTime ? util.formatDate(q.createTime, 'MM-DD') : ''
    }));
    this.setData({ stats, recentWrong });
  },
  goUpload() { wx.switchTab({ url: '/pages/upload/upload' }); },
  goAnalysis() { wx.navigateTo({ url: '/pages/analysis/analysis' }); },
  goReason() { wx.navigateTo({ url: '/pages/reason/reason' }); },
  goRedo() { wx.navigateTo({ url: '/pages/redo/redo' }); },
  goPractice() { wx.navigateTo({ url: '/pages/practice/practice' }); },
  goLibrary() { wx.switchTab({ url: '/pages/library/library' }); },
  goProgress() { wx.navigateTo({ url: '/pages/progress/progress' }); },
  goSettings() { wx.navigateTo({ url: '/pages/settings/settings' }); },
  goDetail(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` });
  }
});