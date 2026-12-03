// pages/library/library.js
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    keyword: '', filterSubject: '全部', filterResult: 'all',
    subjects: ['全部'],
    resultOptions: [
      { value: 'all', label: '全部' },
      { value: 'wrong', label: '只看错题', type: 'wrong' },
      { value: 'correct', label: '只看对题', type: 'correct' }
    ],
    results: []
  },
  onLoad() { this.initSubjects(); },
  onShow() { this.initSubjects(); this.doSearch(); },
  initSubjects() { this.setData({ subjects: storage.getAllSubjects() }); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }); },
  clearSearch() { this.setData({ keyword: '' }); this.doSearch(); },
  doSearch() {
    let records = storage.getAllRecords();
    const { keyword, filterSubject, filterResult } = this.data;
    if (keyword) {
      const lowerKeyword = keyword.toLowerCase();
      records = records.filter(r =>
        (r.questionText && r.questionText.toLowerCase().includes(lowerKeyword)) ||
        (r.subject && r.subject.toLowerCase().includes(lowerKeyword)) ||
        (r.category && r.category.toLowerCase().includes(lowerKeyword))
      );
    }
    if (filterSubject && filterSubject !== '全部') records = records.filter(r => r.subject === filterSubject);
    if (filterResult === 'wrong') records = records.filter(r => r.isWrong);
    else if (filterResult === 'correct') records = records.filter(r => !r.isWrong);
    const results = records.map(r => ({ ...r, dateStr: r.createTime ? util.formatDate(r.createTime, 'YYYY-MM-DD') : '', reasons: r.reasons || [] }));
    this.setData({ results });
  },
  setSubjectFilter(e) { this.setData({ filterSubject: e.currentTarget.dataset.value }, () => this.doSearch()); },
  setResultFilter(e) { this.setData({ filterResult: e.currentTarget.dataset.value }, () => this.doSearch()); },
  goDetail(e) { wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` }); },
  goUpload() { wx.switchTab({ url: '/pages/upload/upload' }); }
});