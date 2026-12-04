// pages/library/library.js
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    keyword: '', filterSubject: '全部', filterResult: 'all',
    filterGrade: '全部', filterTerm: '全部',
    filterDifficulty: '全部', filterQuestionType: '全部',

    subjects: ['全部'],
    grades: ['全部'],
    terms: ['全部'],
    difficulties: ['全部'],
    questionTypes: ['全部'],

    resultOptions: [
      { value: 'all', label: '全部', type: 'all' },
      { value: 'wrong', label: '只看错题', type: 'wrong' },
      { value: 'correct', label: '只看对题', type: 'correct' }
    ],
    results: []
  },
  onLoad() { this.initFilters(); },
  onShow() { this.initFilters(); this.doSearch(); },

  initFilters() {
    const subjects = storage.getAllSubjects();
    const grades = storage.getAllGrades();
    const terms = storage.getAllTerms();
    const difficulties = storage.getAllDifficulties();
    const questionTypes = storage.getAllQuestionTypes();
    this.setData({ subjects, grades, terms, difficulties, questionTypes });
  },

  onSearchInput(e) { this.setData({ keyword: e.detail.value }); },
  clearSearch() { this.setData({ keyword: '' }); this.doSearch(); },

  doSearch() {
    let records = storage.getAllRecords();
    const { keyword, filterSubject, filterResult, filterGrade, filterTerm, filterDifficulty, filterQuestionType } = this.data;

    if (keyword) {
      const lowerKeyword = keyword.toLowerCase();
      records = records.filter(r =>
        (r.questionText && r.questionText.toLowerCase().includes(lowerKeyword)) ||
        (r.subject && r.subject.toLowerCase().includes(lowerKeyword)) ||
        (r.category && r.category.toLowerCase().includes(lowerKeyword)) ||
        (r.questionType && r.questionType.toLowerCase().includes(lowerKeyword)) ||
        (r.grade && r.grade.toLowerCase().includes(lowerKeyword)) ||
        (r.knowledgePoints || []).some(kp => kp.toLowerCase().includes(lowerKeyword))
      );
    }
    if (filterSubject && filterSubject !== '全部') records = records.filter(r => r.subject === filterSubject);
    if (filterGrade && filterGrade !== '全部') records = records.filter(r => r.grade === filterGrade);
    if (filterTerm && filterTerm !== '全部') records = records.filter(r => r.term === filterTerm);
    if (filterDifficulty && filterDifficulty !== '全部') records = records.filter(r => r.difficulty === filterDifficulty);
    if (filterQuestionType && filterQuestionType !== '全部') records = records.filter(r => r.questionType === filterQuestionType);

    if (filterResult === 'wrong') records = records.filter(r => r.isWrong);
    else if (filterResult === 'correct') records = records.filter(r => !r.isWrong);

    const results = records.map(r => ({
      ...r,
      dateStr: r.createTime ? util.formatDate(r.createTime, 'YYYY-MM-DD') : '',
      reasons: r.reasons || [],
      difficultyInfo: storage.getDifficultyInfo(r.difficulty)
    }));
    this.setData({ results });
  },

  setSubjectFilter(e) { this.setData({ filterSubject: e.currentTarget.dataset.value }, () => this.doSearch()); },
  setResultFilter(e) { this.setData({ filterResult: e.currentTarget.dataset.value }, () => this.doSearch()); },
  setGradeFilter(e) { this.setData({ filterGrade: e.currentTarget.dataset.value }, () => this.doSearch()); },
  setTermFilter(e) { this.setData({ filterTerm: e.currentTarget.dataset.value }, () => this.doSearch()); },
  setDifficultyFilter(e) { this.setData({ filterDifficulty: e.currentTarget.dataset.value }, () => this.doSearch()); },
  setQuestionTypeFilter(e) { this.setData({ filterQuestionType: e.currentTarget.dataset.value }, () => this.doSearch()); },

  goDetail(e) { wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` }); },
  goUpload() { wx.switchTab({ url: '/pages/upload/upload' }); }
});