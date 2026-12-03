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
    recognizing: false, recognized: false
  },
  onLoad() {
    const subjects = wx.getStorageSync('subjects') || this.data.subjectOptions;
    this.setData({ subjectOptions: subjects });
  },
  chooseImage() {
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], camera: 'back',
      success: (res) => {
        this.setData({ imagePath: res.tempFiles[0].tempFilePath, recognized: false, questionText: '' });
      },
      fail: (err) => { if (err.errMsg.indexOf('cancel') === -1) util.showToast('选择图片失败'); }
    });
  },
  previewImage() {
    wx.previewImage({ urls: [this.data.imagePath], current: this.data.imagePath });
  },
  clearImage() {
    this.setData({ imagePath: '', questionText: '', recognized: false, subject: '', category: '', isWrong: null, reasons: [] });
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
  onTextInput(e) { this.setData({ questionText: e.detail.value }); },
  onCategoryInput(e) { this.setData({ category: e.detail.value }); },
  showSubjectPicker() { this.setData({ showSubjectModal: true }); },
  hideSubjectPicker() { this.setData({ showSubjectModal: false }); },
  selectSubject(e) { this.setData({ subject: e.currentTarget.dataset.item, showSubjectModal: false }); },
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
  async saveRecord() {
    const { imagePath, questionText, subject, category, isWrong, reasons } = this.data;
    if (!imagePath) return util.showToast('请先选择图片');
    if (!questionText.trim()) return util.showToast('请先识别或输入题目内容');
    if (!subject) return util.showToast('请选择学科');
    if (isWrong === null) return util.showToast('请判断这道题的对错');

    util.showLoading('保存中...');
    try {
      const savedImagePath = await this.saveImageToLocal(imagePath);
      const record = storage.addRecord({
        imagePath: savedImagePath, questionText: questionText.trim(),
        subject, category, isWrong, reasons: isWrong ? reasons : [], practiceQuestions: []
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