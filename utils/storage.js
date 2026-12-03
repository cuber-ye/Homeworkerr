// utils/storage.js
const STORAGE_KEY = 'questionRecords';

function getAllRecords() {
  return wx.getStorageSync(STORAGE_KEY) || [];
}

function addRecord(record) {
  const records = getAllRecords();
  const newRecord = {
    id: Date.now().toString(),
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
    (r.category && r.category.toLowerCase().includes(lowerKeyword))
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
  records.filter(r => r.isWrong && r.reason).forEach(r => {
    const reasons = Array.isArray(r.reason) ? r.reason : [r.reason];
    reasons.forEach(reason => {
      if (!byReason[reason]) byReason[reason] = 0;
      byReason[reason]++;
    });
  });
  return {
    total, correct, wrong,
    accuracy: total > 0 ? Math.round(correct / total * 100) : 0,
    errorRate: total > 0 ? Math.round(wrong / total * 100) : 0,
    bySubject, byDate, byReason
  };
}

function getAllSubjects() {
  const records = getAllRecords();
  const subjects = new Set();
  records.forEach(r => { if (r.subject) subjects.add(r.subject); });
  return ['全部', ...Array.from(subjects)];
}

function getAllDates() {
  const records = getAllRecords();
  const dates = new Set();
  records.forEach(r => { if (r.createTime) dates.add(r.createTime.split('T')[0]); });
  return Array.from(dates).sort().reverse();
}

module.exports = {
  getAllRecords, addRecord, updateRecord, deleteRecord, getRecordById,
  getBySubject, getByDate, getWrongQuestions, getWrongQuestionsByDate,
  searchQuestions, getStatistics, getAllSubjects, getAllDates
};