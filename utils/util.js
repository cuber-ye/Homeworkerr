// utils/util.js
function formatDate(date, format = 'YYYY-MM-DD') {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  return format
    .replace('YYYY', year).replace('MM', month).replace('DD', day)
    .replace('HH', hours).replace('mm', minutes).replace('ss', seconds);
}

function relativeTime(date) {
  const diff = new Date().getTime() - new Date(date).getTime();
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
  return formatDate(date);
}

function todayStr() {
  return formatDate(new Date(), 'YYYY-MM-DD');
}

function imageToBase64(filePath) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath, encoding: 'base64',
      success: (res) => resolve(res.data),
      fail: reject
    });
  });
}

function generateWordDocument(title, questions, practiceQuestions = null) {
  let html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>
  body { font-family: '宋体', SimSun, serif; font-size: 14pt; line-height: 2; padding: 40px; }
  h1 { text-align: center; font-size: 22pt; margin-bottom: 10pt; }
  .subtitle { text-align: center; color: #666; margin-bottom: 30pt; font-size: 12pt; }
  h2 { font-size: 16pt; border-bottom: 2px solid #333; padding-bottom: 5pt; margin-top: 20pt; }
  .question { margin-bottom: 20pt; padding: 10pt; border-left: 3px solid #4A90D9; background: #f9f9f9; }
  .question-text { margin-bottom: 10pt; font-size: 14pt; }
  .subject { color: #4A90D9; font-size: 11pt; }
  .date { color: #999; font-size: 11pt; }
  .answer-area { border-bottom: 1px dashed #ccc; height: 60pt; margin-top: 10pt; }
  .practice { background: #FFF8E1; border-left-color: #FF9800; }
</style>
</head>
<body>
<h1>${title}</h1>
<p class="subtitle">生成时间：${formatDate(new Date(), 'YYYY年MM月DD日 HH:mm')}</p>`;

  if (questions && questions.length > 0) {
    html += `<h2>错题列表（共${questions.length}题）</h2>`;
    questions.forEach((q, index) => {
      html += `
<div class="question">
  <div class="question-text"><strong>${index + 1}.</strong> ${q.questionText || q.text || '（无题目文字）'}</div>
  <div class="subject">学科：${q.subject || '未知'} ${q.category ? '| 分类：' + q.category : ''}</div>
  <div class="date">上传日期：${q.createTime ? q.createTime.split('T')[0] : '未知'}</div>
  <div class="answer-area"></div>
</div>`;
    });
  }

  if (practiceQuestions && practiceQuestions.length > 0) {
    html += `<h2>举一反三练习题（共${practiceQuestions.length}题）</h2>`;
    practiceQuestions.forEach((q, index) => {
      let text = typeof q === 'string' ? q : (q.questionText || q.text || JSON.stringify(q));
      html += `
<div class="question practice">
  <div class="question-text"><strong>${index + 1}.</strong> ${text}</div>
  <div class="answer-area"></div>
</div>`;
    });
  }

  html += `</body></html>`;
  return html;
}

function saveAndOpenFile(content, filename) {
  return new Promise((resolve, reject) => {
    const fs = wx.getFileSystemManager();
    const filePath = `${wx.env.USER_DATA_PATH}/${filename}`;
    fs.writeFile({
      filePath, data: content, encoding: 'utf8',
      success: () => {
        wx.openDocument({
          filePath, showMenu: true, fileType: 'doc',
          success: resolve, fail: reject
        });
      },
      fail: reject
    });
  });
}

function showToast(title, icon = 'none', duration = 2000) {
  wx.showToast({ title, icon, duration });
}

function showLoading(title = '加载中...') {
  wx.showLoading({ title, mask: true });
}

function hideLoading() {
  wx.hideLoading();
}

function showModal(content, title = '提示') {
  return new Promise((resolve) => {
    wx.showModal({ title, content, success: (res) => resolve(res.confirm), fail: () => resolve(false) });
  });
}

module.exports = {
  formatDate, relativeTime, todayStr, imageToBase64,
  generateWordDocument, saveAndOpenFile,
  showToast, showLoading, hideLoading, showModal
};