// pages/detail/detail.js
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    record: null, dateStr: '',
    showCarelessWarning: false, isCareless: false, carelessTip: ''
  },
  onLoad(options) { if (options.id) this.loadRecord(options.id); },
  onShow() { if (this.data.record) this.loadRecord(this.data.record.id); },
  loadRecord(id) {
    const record = storage.getRecordById(id);
    if (!record) return;

    let showCarelessWarning = false;
    let isCareless = false;
    let carelessTip = '';

    if (record.isWrong) {
      const reasons = (record.reasons || []).join('');
      const hasCareless = reasons.indexOf('粗心') > -1 || reasons.indexOf('不认真') > -1 ||
                          reasons.indexOf('读题') > -1 || reasons.indexOf('漏') > -1 ||
                          reasons.indexOf('看错') > -1;
      const isBasic = record.difficulty === 'basic';

      if (hasCareless || (isBasic && record.isWrong)) {
        showCarelessWarning = true;
        isCareless = true;
        if (hasCareless) {
          carelessTip = '这道题因为' + (record.reasons || []).join('、') + '做错了，下次要细心哦！';
        } else if (isBasic) {
          carelessTip = '这是一道基础题，但是做错了，是不是粗心啦？一定要看清题目再下笔～';
        }
      }
    }

    this.setData({
      record,
      dateStr: record.createTime ? util.formatDate(record.createTime, 'YYYY年MM月DD日 HH:mm') : '',
      showCarelessWarning,
      isCareless,
      carelessTip
    });
  },
  hideCarelessWarning() { this.setData({ showCarelessWarning: false }); },
  previewImage() { if (this.data.record?.imagePath) wx.previewImage({ urls: [this.data.record.imagePath], current: this.data.record.imagePath }); },
  editRecord() { wx.showToast({ title: '编辑功能开发中', icon: 'none' }); },
  async deleteRecord() {
    const confirmed = await util.showModal('确定要删除这道题目吗？删除后无法恢复。');
    if (confirmed) { storage.deleteRecord(this.data.record.id); util.showToast('删除成功', 'success'); setTimeout(() => wx.navigateBack(), 1000); }
  },
  goAnalyze() { wx.navigateTo({ url: `/pages/reason/reason?id=${this.data.record.id}` }); },
  goExplanation() { wx.navigateTo({ url: `/pages/explanation/explanation?id=${this.data.record.id}` }); },
  goTraining() { wx.navigateTo({ url: '/pages/training/training' }); },
  goBack() { wx.switchTab({ url: '/pages/library/library' }); }
});