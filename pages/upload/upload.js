// pages/upload/upload.js
const app = getApp();
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    imagePath: '', questionText: '', subject: '',
    subjectOptions: ['语文', '数学', '英语', '科学', '其他'],
    showSubjectModal: false, category: '',
    isWrong: null, reasons: [],
    reasonOptions: ['读题不认真', '计算粗心', '知识点不熟', '公式记错', '题目太难', '理解偏差', '漏了条件', '其他原因'],
    recognizing: false, recognized: false,

    gradeOptions: storage.GRADE_OPTIONS,
    termOptions: storage.TERM_OPTIONS,
    showGradeModal: false, showTermModal: false,
    grade: '', term: '',

    difficultyOptions: [
      { value: 'basic', label: '基础题', color: '#52C41A' },
      { value: 'intermediate', label: '综合题', color: '#4A90D9' },
      { value: 'advanced', label: '进阶题', color: '#FA8C16' }
    ],
    difficulty: '',

    questionType: '',
    knowledgePoints: [],
    autoAnalyzed: false,
    smartAnalyzing: false
  },
  onLoad() {
    const subjects = wx.getStorageSync('subjects') || this.data.subjectOptions;
    this.setData({ subjectOptions: subjects });
  },
  chooseImage() {
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], camera: 'back',
      success: (res) => {
        this.setData({ imagePath: res.tempFiles[0].tempFilePath, recognized: false, questionText: '', autoAnalyzed: false });
      },
      fail: (err) => { if (err.errMsg.indexOf('cancel') === -1) util.showToast('选择图片失败'); }
    });
  },
  previewImage() {
    wx.previewImage({ urls: [this.data.imagePath], current: this.data.imagePath });
  },
  clearImage() {
    this.setData({
      imagePath: '', questionText: '', recognized: false,
      subject: '', category: '', isWrong: null, reasons: [],
      grade: '', term: '', difficulty: '', questionType: '',
      knowledgePoints: [], autoAnalyzed: false
    });
  },

  async recognizeText() {
    if (!this.data.imagePath) return;
    this.setData({ recognizing: true });
    try {
      const base64 = await util.imageToBase64(this.data.imagePath);
      const result = await app.callAI('请识别这道题的文字内容，并判断是什么学科。返回JSON格式：{"text":"题目完整文字","subject":"学科"}', base64);
      let parsedResult;
      try {
        let cleanResult = result.replace(/```json\s*/g, '').replace(/```\s*/g, '');
        parsedResult = JSON.parse(cleanResult);
      } catch (e) {
        parsedResult = { text: result, subject: '' };
      }
      this.setData({ questionText: parsedResult.text || '', subject: parsedResult.subject || '', recognized: true });
      util.showToast('识别成功！', 'success');
    } catch (error) {
      util.showToast('识别失败，请重试');
    } finally {
      this.setData({ recognizing: false });
    }
  },

  async smartAnalyze() {
    if (!this.data.imagePath) return util.showToast('请先选择图片');
    this.setData({ smartAnalyzing: true });
    util.showLoading('AI智能分析中...');
    try {
      const base64 = await util.imageToBase64(this.data.imagePath);
      const prompt = `请对这道题进行全面的智能分析，返回JSON格式，包含以下字段：
{
  "text": "题目完整文字（如已识别过请原样返回）",
  "subject": "学科",
  "grade": "所属年级（一年级到六年级）",
  "term": "所属学期（上册或下册）",
  "difficulty": "难度等级，只能是 basic（基础题）、intermediate（综合题）、advanced（进阶/奥数题）三者之一",
  "questionType": "题型分类名称，如鸡兔同笼、行程问题、几何图形等，请根据题目自由判断最合适的分类名",
  "knowledgePoints": ["涉及的知识点1", "知识点2"],
  "isWrong": true或false（判断这道题学生是否做错了，基于图片中学生的答题痕迹判断）,
  "answer": "这道题的正确答案",
  "reasons": ["可能的错误原因1", "原因2"],
  "keyInfoHighlight": [{"text": "关键信息文字", "type": "类型如数量/条件/动作"}]
}

请严格按照以上JSON格式返回，不要包含其他解释文字。`;
      const result = await app.callAI(prompt, base64);
      let parsedResult;
      try {
        let cleanResult = result.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
        const jsonStart = cleanResult.indexOf('{');
        const jsonEnd = cleanResult.lastIndexOf('}') + 1;
        if (jsonStart > -1 && jsonEnd > jsonStart) {
          cleanResult = cleanResult.substring(jsonStart, jsonEnd);
        }
        parsedResult = JSON.parse(cleanResult);
      } catch (e) {
        console.error('智能分析JSON解析失败:', e, result);
        parsedResult = { text: result, subject: '' };
      }
      this.setData({
        questionText: parsedResult.text || this.data.questionText || '',
        subject: parsedResult.subject || this.data.subject || '',
        grade: parsedResult.grade || '',
        term: parsedResult.term || '',
        difficulty: parsedResult.difficulty || '',
        questionType: parsedResult.questionType || '',
        knowledgePoints: Array.isArray(parsedResult.knowledgePoints) ? parsedResult.knowledgePoints : [],
        isWrong: typeof parsedResult.isWrong === 'boolean' ? parsedResult.isWrong : null,
        reasons: Array.isArray(parsedResult.reasons) && parsedResult.isWrong ? parsedResult.reasons : [],
        autoAnalyzed: true,
        recognized: true
      });
      util.hideLoading();
      util.showToast('AI分析完成！', 'success');
    } catch (error) {
      util.hideLoading();
      util.showToast('智能分析失败，请重试');
    } finally {
      this.setData({ smartAnalyzing: false });
    }
  },

  onTextInput(e) { this.setData({ questionText: e.detail.value }); },
  onCategoryInput(e) { this.setData({ category: e.detail.value }); },
  onQuestionTypeInput(e) { this.setData({ questionType: e.detail.value }); },

  showSubjectPicker() { this.setData({ showSubjectModal: true }); },
  hideSubjectPicker() { this.setData({ showSubjectModal: false }); },
  selectSubject(e) { this.setData({ subject: e.currentTarget.dataset.item, showSubjectModal: false }); },

  showGradePicker() { this.setData({ showGradeModal: true }); },
  hideGradePicker() { this.setData({ showGradeModal: false }); },
  selectGrade(e) { this.setData({ grade: e.currentTarget.dataset.item, showGradeModal: false }); },

  showTermPicker() { this.setData({ showTermModal: true }); },
  hideTermPicker() { this.setData({ showTermModal: false }); },
  selectTerm(e) { this.setData({ term: e.currentTarget.dataset.item, showTermModal: false }); },

  setDifficulty(e) {
    this.setData({ difficulty: e.currentTarget.dataset.value });
  },

  setJudge(e) {
    const value = e.currentTarget.dataset.value === 'true';
    this.setData({ isWrong: value });
    if (!value) this.setData({ reasons: [] });
  },
  toggleReason(e) {
    const item = e.currentTarget.dataset.item;
    let reasons = [...this.data.reasons];
    const index = reasons.indexOf(item);
    if (index > -1) reasons.splice(index, 1);
    else reasons.push(item);
    this.setData({ reasons });
  },
  toggleKnowledgePoint(e) {
    const item = e.currentTarget.dataset.item;
    let kps = [...this.data.knowledgePoints];
    const index = kps.indexOf(item);
    if (index > -1) kps.splice(index, 1);
    else kps.push(item);
    this.setData({ knowledgePoints: kps });
  },
  onKnowledgeInput(e) {
    const val = e.detail.value.trim();
    if (!val) return;
    const kps = [...this.data.knowledgePoints];
    if (!kps.includes(val)) kps.push(val);
    this.setData({ knowledgePoints: kps });
  },

  async saveRecord() {
    const { imagePath, questionText, subject, category, isWrong, reasons,
            grade, term, difficulty, questionType, knowledgePoints, autoAnalyzed } = this.data;
    if (!imagePath) return util.showToast('请先选择图片');
    if (!questionText.trim()) return util.showToast('请先识别或输入题目内容');
    if (!subject) return util.showToast('请选择学科');
    if (isWrong === null) return util.showToast('请判断这道题的对错');

    util.showLoading('保存中...');
    try {
      const savedImagePath = await this.saveImageToLocal(imagePath);
      const record = storage.addRecord({
        imagePath: savedImagePath, questionText: questionText.trim(),
        subject, category, isWrong, reasons: isWrong ? reasons : [],
        grade, term, difficulty, questionType,
        knowledgePoints, autoAnalyzed,
        practiceQuestions: []
      });
      util.hideLoading();
      util.showToast('保存成功！', 'success');
      setTimeout(() => {
        this.clearImage();
        if (isWrong) {
          wx.showModal({
            title: '保存成功', content: '这是一道错题，是否现在进行错题原因分析？',
            confirmText: '去分析', cancelText: '稍后再说',
            success: (res) => { if (res.confirm) wx.navigateTo({ url: `/pages/reason/reason?id=${record.id}` }); }
          });
        }
      }, 500);
    } catch (error) {
      util.hideLoading();
      util.showToast('保存失败');
    }
  },
  saveImageToLocal(tempPath) {
    return new Promise((resolve, reject) => {
      const fs = wx.getFileSystemManager();
      const ext = tempPath.split('.').pop();
      const filename = `${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const destPath = `${wx.env.USER_DATA_PATH}/images/${filename}`;
      try { fs.accessSync(`${wx.env.USER_DATA_PATH}/images`); } catch (e) { fs.mkdirSync(`${wx.env.USER_DATA_PATH}/images`, true); }
      fs.copyFile({ srcPath: tempPath, destPath, success: () => resolve(destPath), fail: reject });
    });
  }
});