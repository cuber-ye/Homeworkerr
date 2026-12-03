// pages/detail/detail.js
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: { record: null, dateStr: '' },
  onLoad(options) { if (options.id) this.loadRecord(options.id); },
  onShow() { if (this.data.record) this.loadRecord(this.data.record.id); },
  loadRecord(id) {
    const record = storage.getRecordById(id);
    if (record) this.setData({ record, dateStr: record.createTime ? util.formatDate(record.createTime, 'YYYY年MM月DD日 HH:mm') : '' });
  },
  previewImage() { if (this.data.record?.imagePath) wx.previewImage({ urls: [this.data.record.imagePath], current: this.data.record.imagePath }); },
  editRecord() { wx.showToast({ title: '编辑功能开发中', icon: 'none' }); },
  async deleteRecord() {
    const confirmed = await util.showModal('确定要删除这道题目吗？删除后无法恢复。');
    if (confirmed) { storage.deleteRecord(this.data.record.id); util.showToast('删除成功', 'success'); setTimeout(() => wx.navigateBack(), 1000); }
  },
  goAnalyze() { wx.navigateTo({ url: `/pages/reason/reason?id=${this.data.record.id}` }); },
  goBack() { wx.switchTab({ url: '/pages/library/library' }); }
});