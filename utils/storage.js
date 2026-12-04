// utils/storage.js
const STORAGE_KEY = 'questionRecords';

const GRADE_OPTIONS = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];
const TERM_OPTIONS = ['上册', '下册'];
const DIFFICULTY_MAP = {
  basic: { label: '基础题', color: '#52C41A' },
  intermediate: { label: '综合题', color: '#4A90D9' },
  advanced: { label: '进阶题', color: '#FA8C16' }
};

function getAllRecords() {
  return wx.getStorageSync(STORAGE_KEY) || [];
}

function addRecord(record) {
  const records = getAllRecords();
  const newRecord = {
    id: Date.now().toString(),
    grade: record.grade || '',
    term: record.term || '',
    difficulty: record.difficulty || '',
    questionType: record.questionType || '',
    knowledgePoints: record.knowledgePoints || [],
    answer: record.answer || '',
    autoAnalyzed: record.autoAnalyzed || false,
    ...record,
    createTime: new Date().toISOString(),
    updateTime: new Date().toISOString()
  };
  records.unshift(newRecord);
  wx.setStorageSync(STORAGE_KEY, records);
  return newRecord;
}

function updateRecord(id, updates) {
  const records = getAllRecords();
  const index = records.findIndex(r => r.id === id);
  if (index > -1) {
    records[index] = { ...records[index], ...updates, updateTime: new Date().toISOString() };
    wx.setStorageSync(STORAGE_KEY, records);
    return records[index];
  }
  return null;
}

function deleteRecord(id) {
  const records = getAllRecords();
  const filtered = records.filter(r => r.id !== id);
  wx.setStorageSync(STORAGE_KEY, filtered);
  return filtered.length < records.length;
}

function getRecordById(id) {
  return getAllRecords().find(r => r.id === id) || null;
}

function getBySubject(subject) {
  const records = getAllRecords();
  if (!subject || subject === '全部') return records;
  return records.filter(r => r.subject === subject);
}

function getByGrade(grade) {
  if (!grade || grade === '全部') return getAllRecords();
  return getAllRecords().filter(r => r.grade === grade);
}

function getByTerm(term) {
  if (!term || term === '全部') return getAllRecords();
  return getAllRecords().filter(r => r.term === term);
}

function getByGradeAndTerm(grade, term) {
  return getAllRecords().filter(r => {
    if (grade && grade !== '全部' && r.grade !== grade) return false;
    if (term && term !== '全部' && r.term !== term) return false;
    return true;
  });
}

function getByDifficulty(difficulty) {
  if (!difficulty || difficulty === '全部') return getAllRecords();
  return getAllRecords().filter(r => r.difficulty === difficulty);
}

function getByQuestionType(type) {
  if (!type || type === '全部') return getAllRecords();
  return getAllRecords().filter(r => r.questionType === type);
}

function getByKnowledgePoint(kp) {
  if (!kp) return getAllRecords();
  return getAllRecords().filter(r =>
    (r.knowledgePoints || []).some(p => p === kp)
  );
}

function getByDate(dateStr) {
  const records = getAllRecords();
  return records.filter(r => {
    const recordDate = r.createTime ? r.createTime.split('T')[0] : '';
    return recordDate === dateStr;
  });
}

function getWrongQuestions() {
  return getAllRecords().filter(r => r.isWrong === true);
}

function getWrongQuestionsByDate(dateStr) {
  return getByDate(dateStr).filter(r => r.isWrong === true);
}

function searchQuestions(keyword) {
  const records = getAllRecords();
  if (!keyword) return records;
  const lowerKeyword = keyword.toLowerCase();
  return records.filter(r =>
    (r.questionText && r.questionText.toLowerCase().includes(lowerKeyword)) ||
    (r.subject && r.subject.toLowerCase().includes(lowerKeyword)) ||
    (r.category && r.category.toLowerCase().includes(lowerKeyword)) ||
    (r.questionType && r.questionType.toLowerCase().includes(lowerKeyword)) ||
    (r.grade && r.grade.toLowerCase().includes(lowerKeyword)) ||
    (r.knowledgePoints || []).some(kp => kp.toLowerCase().includes(lowerKeyword))
  );
}

function getStatistics() {
  const records = getAllRecords();
  const total = records.length;
  const wrong = records.filter(r => r.isWrong === true).length;
  const correct = total - wrong;
  const bySubject = {};
  records.forEach(r => {
    const subject = r.subject || '其他';
    if (!bySubject[subject]) bySubject[subject] = { total: 0, correct: 0, wrong: 0 };
    bySubject[subject].total++;
    if (r.isWrong) bySubject[subject].wrong++;
    else bySubject[subject].correct++;
  });
  const byDate = {};
  records.forEach(r => {
    const date = r.createTime ? r.createTime.split('T')[0] : '未知';
    if (!byDate[date]) byDate[date] = { total: 0, correct: 0, wrong: 0 };
    byDate[date].total++;
    if (r.isWrong) byDate[date].wrong++;
    else byDate[date].correct++;
  });
  const byReason = {};
  records.filter(r => r.isWrong && r.reasons).forEach(r => {
    const reasons = Array.isArray(r.reasons) ? r.reasons : [r.reasons];
    reasons.forEach(reason => {
      if (!byReason[reason]) byReason[reason] = 0;
      byReason[reason]++;
    });
  });
  const byGrade = {};
  records.forEach(r => {
    const g = r.grade || '未设置';
    if (!byGrade[g]) byGrade[g] = { total: 0, correct: 0, wrong: 0 };
    byGrade[g].total++;
    if (r.isWrong) byGrade[g].wrong++;
    else byGrade[g].correct++;
  });
  const byDifficulty = {};
  records.forEach(r => {
    const d = r.difficulty || '未标注';
    if (!byDifficulty[d]) byDifficulty[d] = { total: 0, correct: 0, wrong: 0 };
    byDifficulty[d].total++;
    if (r.isWrong) byDifficulty[d].wrong++;
    else byDifficulty[d].correct++;
  });
  const byQuestionType = {};
  records.forEach(r => {
    const t = r.questionType || '未分类';
    if (!byQuestionType[t]) byQuestionType[t] = { total: 0, correct: 0, wrong: 0 };
    byQuestionType[t].total++;
    if (r.isWrong) byQuestionType[t].wrong++;
    else byQuestionType[t].correct++;
  });
  return {
    total, correct, wrong,
    accuracy: total > 0 ? Math.round(correct / total * 100) : 0,
    errorRate: total > 0 ? Math.round(wrong / total * 100) : 0,
    bySubject, byDate, byReason, byGrade, byDifficulty, byQuestionType
  };
}

function getKnowledgeProgress(grade, term) {
  const records = getByGradeAndTerm(grade, term);
  const kpMap = {};
  records.forEach(r => {
    const kps = r.knowledgePoints && r.knowledgePoints.length > 0
      ? r.knowledgePoints
      : (r.category ? [r.category] : ['未分类']);
    kps.forEach(kp => {
      if (!kpMap[kp]) kpMap[kp] = { name: kp, total: 0, correct: 0, wrong: 0 };
      kpMap[kp].total++;
      if (r.isWrong) kpMap[kp].wrong++;
      else kpMap[kp].correct++;
    });
  });
  return Object.values(kpMap).map(kp => ({
    ...kp,
    accuracy: kp.total > 0 ? Math.round(kp.correct / kp.total * 100) : 0
  })).sort((a, b) => a.accuracy - b.accuracy);
}

function getOverallProgress() {
  const records = getAllRecords();
  const total = records.length;
  const wrong = records.filter(r => r.isWrong === true).length;
  const correct = total - wrong;
  const byGrade = {};
  GRADE_OPTIONS.forEach(g => {
    const gradeRecords = records.filter(r => r.grade === g);
    if (gradeRecords.length > 0) {
      const gCorrect = gradeRecords.filter(r => !r.isWrong).length;
      byGrade[g] = {
        total: gradeRecords.length,
        correct: gCorrect,
        wrong: gradeRecords.length - gCorrect,
        accuracy: Math.round(gCorrect / gradeRecords.length * 100)
      };
    }
  });
  return {
    total,
    correct,
    wrong,
    accuracy: total > 0 ? Math.round(correct / total * 100) : 0,
    byGrade
  };
}

function getAllSubjects() {
  const records = getAllRecords();
  const subjects = new Set();
  records.forEach(r => { if (r.subject) subjects.add(r.subject); });
  return ['全部', ...Array.from(subjects)];
}

function getAllGrades() {
  const records = getAllRecords();
  const grades = new Set();
  records.forEach(r => { if (r.grade) grades.add(r.grade); });
  return ['全部', ...GRADE_OPTIONS.filter(g => grades.has(g))];
}

function getAllTerms() {
  return ['全部', ...TERM_OPTIONS];
}

function getAllDifficulties() {
  const records = getAllRecords();
  const diffs = new Set();
  records.forEach(r => { if (r.difficulty) diffs.add(r.difficulty); });
  return ['全部', ...Array.from(diffs)];
}

function getAllQuestionTypes() {
  const records = getAllRecords();
  const types = new Set();
  records.forEach(r => { if (r.questionType) types.add(r.questionType); });
  return ['全部', ...Array.from(types)];
}

function getAllKnowledgePoints() {
  const records = getAllRecords();
  const kps = new Set();
  records.forEach(r => {
    (r.knowledgePoints || []).forEach(kp => kps.add(kp));
  });
  return Array.from(kps);
}

function getAllDates() {
  const records = getAllRecords();
  const dates = new Set();
  records.forEach(r => { if (r.createTime) dates.add(r.createTime.split('T')[0]); });
  return Array.from(dates).sort().reverse();
}

function getDifficultyInfo(key) {
  return DIFFICULTY_MAP[key] || { label: key || '未标注', color: '#999' };
}

module.exports = {
  GRADE_OPTIONS, TERM_OPTIONS, DIFFICULTY_MAP,
  getAllRecords, addRecord, updateRecord, deleteRecord, getRecordById,
  getBySubject, getByGrade, getByTerm, getByGradeAndTerm,
  getByDifficulty, getByQuestionType, getByKnowledgePoint,
  getByDate, getWrongQuestions, getWrongQuestionsByDate,
  searchQuestions, getStatistics, getKnowledgeProgress, getOverallProgress,
  getAllSubjects, getAllGrades, getAllTerms, getAllDifficulties, getAllQuestionTypes,
  getAllKnowledgePoints, getAllDates, getDifficultyInfo
};