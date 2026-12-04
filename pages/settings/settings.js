// pages/settings/settings.js
const PRESETS = {
  deepseek: {
    name: 'DeepSeek',
    apiUrl: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat',
    domain: 'api.deepseek.com'
  },
  doubao: {
    name: '豆包（字节火山）',
    apiUrl: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
    model: 'ep-20250101xxxxx',
    domain: 'ark.cn-beijing.volces.com'
  },
  tongyi: {
    name: '通义千问（阿里）',
    apiUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen-plus',
    domain: 'dashscope.aliyuncs.com'
  },
  siliconflow: {
    name: '硅基流动',
    apiUrl: 'https://api.siliconflow.cn/v1/chat/completions',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    domain: 'api.siliconflow.cn'
  },
  custom: {
    name: '自定义',
    apiUrl: '',
    model: '',
    domain: ''
  }
};

Page({
  data: {
    presetKeys: Object.keys(PRESETS),
    presets: PRESETS,
    activePreset: 'deepseek',
    apiUrl: '',
    apiKey: '',
    model: '',
    testing: false,
    testResult: '',
    testSuccess: false,
    saved: false
  },

  onLoad() {
    const saved = wx.getStorageSync('aiConfig') || {};
    if (saved.apiUrl) {
      this.setData({
        apiUrl: saved.apiUrl || '',
        apiKey: saved.apiKey || '',
        model: saved.model || '',
        activePreset: this.matchPreset(saved.apiUrl)
      });
    } else {
      this.applyPreset('deepseek');
    }
  },

  matchPreset(url) {
    for (const [key, p] of Object.entries(PRESETS)) {
      if (p.apiUrl && url === p.apiUrl) return key;
    }
    return 'custom';
  },

  applyPreset(key) {
    const p = PRESETS[key];
    this.setData({
      activePreset: key,
      apiUrl: p.apiUrl || this.data.apiUrl,
      model: p.model || this.data.model,
      testResult: '',
      saved: false
    });
  },

  onPresetTap(e) {
    this.applyPreset(e.currentTarget.dataset.key);
  },

  onUrlInput(e) {
    this.setData({ apiUrl: e.detail.value, saved: false });
  },
  onKeyInput(e) {
    this.setData({ apiKey: e.detail.value, saved: false });
  },
  onModelInput(e) {
    this.setData({ model: e.detail.value, saved: false });
  },

  async testConnection() {
    const { apiUrl, apiKey, model } = this.data;
    if (!apiUrl || !apiKey) {
      wx.showToast({ title: '请先填写URL和Key', icon: 'none' });
      return;
    }
    this.setData({ testing: true, testResult: '' });
    try {
      const res = await new Promise((resolve, reject) => {
        wx.request({
          url: apiUrl,
          method: 'POST',
          header: {
            'content-type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          data: {
            model: model || 'gpt-4o-mini',
            messages: [{ role: 'user', content: '你好，请回复"连接成功"' }],
            max_tokens: 20
          },
          timeout: 10000,
          success: resolve,
          fail: reject
        });
      });
      if (res.statusCode === 200 && res.data && res.data.choices && res.data.choices.length > 0) {
        this.setData({
          testing: false,
          testResult: `✅ 连接成功！AI回复："${res.data.choices[0].message.content.slice(0, 30)}"`,
          testSuccess: true
        });
      } else if (res.statusCode === 401 || res.statusCode === 403) {
        this.setData({
          testing: false,
          testResult: `❌ API Key 无效（HTTP ${res.statusCode}），请检查Key是否正确`,
          testSuccess: false
        });
      } else if (res.statusCode === 404 || res.statusCode === 405) {
        this.setData({
          testing: false,
          testResult: `❌ API URL 错误（HTTP ${res.statusCode}），请检查地址或请求方法`,
          testSuccess: false
        });
      } else {
        this.setData({
          testing: false,
          testResult: `❌ 返回异常（HTTP ${res.statusCode}）：${JSON.stringify(res.data || {}).slice(0, 100)}`,
          testSuccess: false
        });
      }
    } catch (err) {
      const msg = (err && err.errMsg) || String(err);
      let tip = msg;
      if (msg.indexOf('not in domain list') > -1 || msg.indexOf('不在以下 request 合法域名') > -1) {
        const domainTip = this.data.activePreset !== 'custom'
          ? PRESETS[this.data.activePreset].domain
          : '你的域名';
        tip = `❌ 域名未配置！请去微信小程序后台「开发 → 开发设置 → request 合法域名」添加域名：${domainTip}`;
      } else if (msg.indexOf('timeout') > -1) {
        tip = '❌ 请求超时，请检查网络或API地址是否可达';
      }
      this.setData({ testing: false, testResult: tip, testSuccess: false });
    }
  },

  saveConfig() {
    const { apiUrl, apiKey, model } = this.data;
    if (!apiUrl) {
      wx.showToast({ title: '请填写API URL', icon: 'none' });
      return;
    }
    const config = {
      apiUrl: apiUrl.trim(),
      apiKey: apiKey.trim(),
      model: model.trim() || 'gpt-4o-mini'
    };
    wx.setStorageSync('aiConfig', config);
    getApp().globalData.aiConfig = {
      ...getApp().globalData.aiConfig,
      ...config
    };
    this.setData({ saved: true });
    wx.showToast({ title: '已保存 ✅', icon: 'success' });
  },

  clearConfig() {
    wx.showModal({
      title: '确定清除？',
      content: '清除后将恢复为模拟数据模式',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('aiConfig');
          const app = getApp();
          app.globalData.aiConfig = {
            apiUrl: 'https://your-ai-api.com/v1/chat/completions',
            apiKey: 'YOUR_API_KEY_HERE',
            model: 'gpt-4o'
          };
          this.setData({ apiKey: '', saved: false, testResult: '' });
          wx.showToast({ title: '已清除', icon: 'success' });
        }
      }
    });
  },

  copyDomain() {
    const domain = this.data.activePreset !== 'custom'
      ? PRESETS[this.data.activePreset].domain
      : '';
    if (!domain) return;
    wx.setClipboardData({
      data: domain,
      success: () => wx.showToast({ title: '域名已复制', icon: 'success' })
    });
  }
});