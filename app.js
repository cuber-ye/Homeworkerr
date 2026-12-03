// app.js
App({
  onLaunch() {
    const records = wx.getStorageSync('questionRecords');
    if (!records) {
      wx.setStorageSync('questionRecords', []);
    }
    const subjects = wx.getStorageSync('subjects');
    if (!subjects) {
      wx.setStorageSync('subjects', ['语文', '数学', '英语', '科学', '其他']);
    }
  },

  globalData: {
    aiConfig: {
      apiUrl: 'https://your-ai-api.com/v1/chat/completions',
      apiKey: 'YOUR_API_KEY_HERE',
      model: 'gpt-4o',
      ocrUrl: 'https://your-ocr-api.com/recognize',
      ocrKey: 'YOUR_OCR_KEY_HERE'
    },
    userInfo: null,
    subjects: ['语文', '数学', '英语', '科学', '其他']
  },

  async callAI(prompt, imageBase64 = null) {
    const config = this.globalData.aiConfig;
    const hasRealApi = config.apiUrl && !config.apiUrl.includes('your-ai-api.com') &&
                       config.apiKey && !config.apiKey.includes('YOUR_API_KEY');
    if (!hasRealApi) {
      console.log('[AI] 未配置真实API，返回模拟数据');
      return this.getMockAIResponse(prompt);
    }
    try {
      const messages = [
        { role: 'system', content: '你是一个专业的小学生教育助手，擅长分析题目、发现错误原因、举一反三。请用简单易懂的语言回答，适合小学生和家长理解。' },
        {
          role: 'user',
          content: imageBase64
            ? [
                { type: 'text', text: prompt },
                { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } }
              ]
            : prompt
        }
      ];
      const res = await new Promise((resolve, reject) => {
        wx.request({
          url: config.apiUrl,
          method: 'POST',
          header: {
            'content-type': 'application/json',
            'Authorization': `Bearer ${config.apiKey}`
          },
          data: { model: config.model, messages, max_tokens: 1000 },
          success: resolve,
          fail: reject
        });
      });
      if (res.data && res.data.choices && res.data.choices.length > 0) {
        return res.data.choices[0].message.content;
      }
      throw new Error('AI返回格式错误');
    } catch (error) {
      console.error('AI调用失败:', error);
      return this.getMockAIResponse(prompt);
    }
  },

  getMockAIResponse(prompt) {
    if (prompt.includes('识别') || prompt.includes('OCR')) {
      return JSON.stringify({
        text: '小明有15个苹果，分给小红7个，又买了5个，还剩多少个？',
        subject: '数学'
      });
    }
    if (prompt.includes('分类') || prompt.includes('统计')) {
      return JSON.stringify({
        total: 10, correct: 6, wrong: 4,
        categories: [
          { name: '计算', total: 5, correct: 3, wrong: 2, accuracy: 60 },
          { name: '应用题', total: 3, correct: 2, wrong: 1, accuracy: 66.7 },
          { name: '几何', total: 2, correct: 1, wrong: 1, accuracy: 50 }
        ]
      });
    }
    if (prompt.includes('原因') || prompt.includes('分析')) {
      return JSON.stringify({
        reasons: ['读题不认真', '计算粗心', '知识点掌握不牢'],
        mainReason: '计算粗心',
        suggestion: '建议平时多做计算练习，养成检查的好习惯'
      });
    }
    if (prompt.includes('举一反三') || prompt.includes('相似题')) {
      return JSON.stringify([
        '小红有20颗糖，分给弟弟8颗，又得到3颗，还剩多少颗？',
        '树上有12只鸟，飞走了4只，又飞来6只，现在有多少只？',
        '妈妈买了18个鸡蛋，用了9个做蛋糕，又买了6个，现在有多少个？'
      ]);
    }
    return 'AI分析完成（模拟数据）';
  }
});