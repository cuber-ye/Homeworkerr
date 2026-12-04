var PRESETS = {
  deepseek: {
    name: 'DeepSeek',
    apiUrl: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat',
    domain: 'api.deepseek.com',
    models: [
      { label: 'deepseek-chat（通用）', value: 'deepseek-chat' },
      { label: 'deepseek-reasoner（思考）', value: 'deepseek-reasoner' }
    ]
  },
  doubao: {
    name: '豆包（字节火山）',
    apiUrl: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
    model: 'doubao-1-5-pro-32k-250115',
    domain: 'ark.cn-beijing.volces.com',
    models: [
      { label: 'doubao-1.5-pro（推荐）', value: 'doubao-1-5-pro-32k-250115' },
      { label: 'doubao-1.5-lite（便宜）', value: 'doubao-1-5-lite-32k-250115' },
      { label: 'doubao-seed-1.6（视觉）', value: 'doubao-seed-1-6-250615' },
      { label: 'ep-20250101xxxxx（自建接入点）', value: 'ep-20250101xxxxx' }
    ]
  },
  tongyi: {
    name: '通义千问（阿里）',
    apiUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen-plus',
    domain: 'dashscope.aliyuncs.com',
    models: [
      { label: 'qwen-plus（推荐）', value: 'qwen-plus' },
      { label: 'qwen-turbo（快+便宜）', value: 'qwen-turbo' },
      { label: 'qwen-max（最强）', value: 'qwen-max' },
      { label: 'qwen-vl-plus（视觉）', value: 'qwen-vl-plus' }
    ]
  },
  siliconflow: {
    name: '硅基流动',
    apiUrl: 'https://api.siliconflow.cn/v1/chat/completions',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    domain: 'api.siliconflow.cn',
    models: [
      { label: 'Qwen2.5-7B-Instruct（快）', value: 'Qwen/Qwen2.5-7B-Instruct' },
      { label: 'Qwen2.5-14B-Instruct（平衡）', value: 'Qwen/Qwen2.5-14B-Instruct' },
      { label: 'Qwen2.5-32B-Instruct（强）', value: 'Qwen/Qwen2.5-32B-Instruct' },
      { label: 'deepseek-ai/DeepSeek-V3', value: 'deepseek-ai/DeepSeek-V3' },
      { label: 'moonshotai/Kimi-K2.5', value: 'moonshotai/Kimi-K2.5' }
    ]
  },
  custom: {
    name: '自定义',
    apiUrl: '',
    model: '',
    domain: '',
    models: []
  }
};

var PRESET_KEYS = ['deepseek', 'doubao', 'tongyi', 'siliconflow', 'custom'];

function mapLabels(arr) {
  var result = [];
  if (!arr) return result;
  for (var i = 0; i < arr.length; i++) {
    result.push(arr[i].label);
  }
  return result;
}
function mapValues(arr) {
  var result = [];
  if (!arr) return result;
  for (var i = 0; i < arr.length; i++) {
    result.push(arr[i].value);
  }
  return result;
}

Page({
  data: {
    presetKeys: PRESET_KEYS,
    presets: PRESETS,
    activePreset: 'deepseek',
    apiUrl: '',
    apiKey: '',
    model: '',
    modelIndex: 0,
    modelRangeLabels: [],
    modelRangeValues: [],
    testing: false,
    testResult: '',
    testSuccess: false,
    saved: false
  },

  onLoad: function () {
    var saved = wx.getStorageSync('aiConfig') || {};
    if (saved.apiUrl) {
      var presetKey = this.matchPreset(saved.apiUrl);
      var p = PRESETS[presetKey];
      var labels = mapLabels(p.models);
      var values = mapValues(p.models);
      var modelIndex = values.indexOf(saved.model);
      this.setData({
        apiUrl: saved.apiUrl || '',
        apiKey: saved.apiKey || '',
        model: saved.model || '',
        activePreset: presetKey,
        modelRangeLabels: labels,
        modelRangeValues: values,
        modelIndex: modelIndex >= 0 ? modelIndex : 0
      });
    } else {
      this.applyPreset('deepseek');
    }
  },

  matchPreset: function (url) {
    for (var i = 0; i < PRESET_KEYS.length; i++) {
      var key = PRESET_KEYS[i];
      var p = PRESETS[key];
      if (p.apiUrl && url === p.apiUrl) return key;
    }
    return 'custom';
  },

  applyPreset: function (key) {
    var p = PRESETS[key];
    var labels = mapLabels(p.models);
    var values = mapValues(p.models);
    this.setData({
      activePreset: key,
      apiUrl: p.apiUrl || '',
      modelRangeLabels: labels,
      modelRangeValues: values,
      modelIndex: 0,
      model: p.model || '',
      testResult: '',
      saved: false
    });
  },

  onModelPicker: function (e) {
    var idx = Number(e.detail.value);
    var values = this.data.modelRangeValues;
    this.setData({
      modelIndex: idx,
      model: values[idx]
    });
  },

  onPresetTap: function (e) {
    this.applyPreset(e.currentTarget.dataset.key);
  },

  onUrlInput: function (e) {
    this.setData({ apiUrl: e.detail.value, saved: false });
  },
  onKeyInput: function (e) {
    this.setData({ apiKey: e.detail.value, saved: false });
  },
  onModelInput: function (e) {
    this.setData({ model: e.detail.value, saved: false });
  },

  testConnection: function () {
    var that = this;
    var apiUrl = this.data.apiUrl;
    var apiKey = this.data.apiKey;
    var model = this.data.model;
    if (!apiUrl || !apiKey) {
      wx.showToast({ title: '请先填写URL和Key', icon: 'none' });
      return;
    }
    that.setData({ testing: true, testResult: '' });
    wx.request({
      url: apiUrl,
      method: 'POST',
      header: {
        'content-type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      data: {
        model: model || 'gpt-4o-mini',
        messages: [{ role: 'user', content: '你好，请回复"连接成功"' }],
        max_tokens: 20
      },
      timeout: 10000,
      success: function (res) {
        if (res.statusCode === 200 && res.data && res.data.choices && res.data.choices.length > 0) {
          var reply = res.data.choices[0].message.content.slice(0, 30);
          that.setData({
            testing: false,
            testResult: '✅ 连接成功！AI回复："' + reply + '"',
            testSuccess: true
          });
        } else if (res.statusCode === 401 || res.statusCode === 403) {
          that.setData({
            testing: false,
            testResult: '❌ API Key 无效（HTTP ' + res.statusCode + '），请检查Key是否正确',
            testSuccess: false
          });
        } else if (res.statusCode === 404 || res.statusCode === 405) {
          that.setData({
            testing: false,
            testResult: '❌ API URL 错误（HTTP ' + res.statusCode + '），请检查地址或请求方法',
            testSuccess: false
          });
        } else {
          var respText = JSON.stringify(res.data || {}).slice(0, 100);
          that.setData({
            testing: false,
            testResult: '❌ 返回异常（HTTP ' + res.statusCode + '）：' + respText,
            testSuccess: false
          });
        }
      },
      fail: function (err) {
        var msg = (err && err.errMsg) || String(err);
        var tip = msg;
        if (msg.indexOf('not in domain list') > -1 || msg.indexOf('不在以下 request 合法域名') > -1) {
          var domainTip = that.data.activePreset !== 'custom'
            ? PRESETS[that.data.activePreset].domain
            : '你的域名';
          tip = '❌ 域名未配置！请去微信小程序后台「开发 → 开发设置 → request 合法域名」添加域名：' + domainTip;
        } else if (msg.indexOf('timeout') > -1) {
          tip = '❌ 请求超时，请检查网络或API地址是否可达';
        }
        that.setData({ testing: false, testResult: tip, testSuccess: false });
      }
    });
  },

  saveConfig: function () {
    var apiUrl = this.data.apiUrl;
    var apiKey = this.data.apiKey;
    var model = this.data.model;
    if (!apiUrl) {
      wx.showToast({ title: '请填写API URL', icon: 'none' });
      return;
    }
    var config = {
      apiUrl: apiUrl.trim(),
      apiKey: apiKey.trim(),
      model: model.trim() || 'gpt-4o-mini'
    };
    wx.setStorageSync('aiConfig', config);
    var app = getApp();
    app.globalData.aiConfig.apiUrl = config.apiUrl;
    app.globalData.aiConfig.apiKey = config.apiKey;
    app.globalData.aiConfig.model = config.model;
    this.setData({ saved: true });
    wx.showToast({ title: '已保存 ✅', icon: 'success' });
  },

  clearConfig: function () {
    var that = this;
    wx.showModal({
      title: '确定清除？',
      content: '清除后将恢复为模拟数据模式',
      success: function (res) {
        if (res.confirm) {
          wx.removeStorageSync('aiConfig');
          var app = getApp();
          app.globalData.aiConfig = {
            apiUrl: 'https://your-ai-api.com/v1/chat/completions',
            apiKey: 'YOUR_API_KEY_HERE',
            model: 'gpt-4o'
          };
          that.setData({ apiKey: '', saved: false, testResult: '' });
          wx.showToast({ title: '已清除', icon: 'success' });
        }
      }
    });
  },

  copyDomain: function () {
    var domain = '';
    if (this.data.activePreset !== 'custom') {
      domain = PRESETS[this.data.activePreset].domain;
    }
    if (!domain) return;
    wx.setClipboardData({
      data: domain,
      success: function () {
        wx.showToast({ title: '域名已复制', icon: 'success' });
      }
    });
  }
});