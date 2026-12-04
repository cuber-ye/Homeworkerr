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
    const savedAI = wx.getStorageSync('aiConfig');
    if (savedAI && savedAI.apiUrl && savedAI.apiKey) {
      this.globalData.aiConfig.apiUrl = savedAI.apiUrl;
      this.globalData.aiConfig.apiKey = savedAI.apiKey;
      this.globalData.aiConfig.model = savedAI.model || this.globalData.aiConfig.model;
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
    subjects: ['语文', '数学', '英语', '科学', '其他'],
    gradeOptions: ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'],
    termOptions: ['上册', '下册'],
    difficultyMap: {
      basic: { label: '基础题', color: '#52C41A' },
      intermediate: { label: '综合题', color: '#4A90D9' },
      advanced: { label: '进阶题', color: '#FA8C16' }
    }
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
          data: { model: config.model, messages, max_tokens: 2000 },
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
    if (prompt.indexOf('识别图片中所有的') > -1 || prompt.indexOf('拆分成独立的') > -1) {
      return JSON.stringify([
        { text: '小明有15个苹果，分给小红7个，又买了5个，还剩多少个？', subject: '数学' },
        { text: '计算：36 + 28 = ？', subject: '数学' },
        { text: '一个长方形长8厘米，宽5厘米，求它的周长。', subject: '数学' }
      ]);
    }
    if (prompt.indexOf('智能分析') > -1 || prompt.indexOf('返回JSON数组') > -1) {
      return JSON.stringify([
        {
          text: '小明有15个苹果，分给小红7个，又买了5个，还剩多少个？',
          subject: '数学', grade: '二年级', term: '上册', difficulty: 'basic',
          questionType: '整数加减应用题',
          knowledgePoints: ['减法运算', '加法运算', '应用题'],
          isWrong: false, answer: '15 - 7 + 5 = 13（个）', reasons: []
        },
        {
          text: '计算：36 + 28 = ？',
          subject: '数学', grade: '二年级', term: '上册', difficulty: 'basic',
          questionType: '计算',
          knowledgePoints: ['加法运算', '进位加法'],
          isWrong: true, answer: '64', reasons: ['计算粗心', '进位处理错误']
        },
        {
          text: '一个长方形长8厘米，宽5厘米，求它的周长。',
          subject: '数学', grade: '三年级', term: '上册', difficulty: 'intermediate',
          questionType: '几何图形',
          knowledgePoints: ['长方形周长公式', '几何图形'],
          isWrong: true, answer: '(8 + 5) × 2 = 26（厘米）', reasons: ['公式记错', '忘记乘2']
        }
      ]);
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
    if (prompt.includes('原因') || prompt.includes('分析错题')) {
      return JSON.stringify({
        reasons: ['读题不认真', '计算粗心', '知识点掌握不牢'],
        mainReason: '计算粗心',
        suggestion: '建议平时多做计算练习，养成检查的好习惯',
        errorType: 'careless',
        keyInfoHighlight: [
          { text: '15个', type: '数量', missed: true },
          { text: '分给', type: '动作', missed: false }
        ],
        readingTip: '做应用题时，先圈出题目中的数字和关键动作词（如"分给"、"买了"），再确定是加法还是减法。'
      });
    }
    if (prompt.includes('讲解') || prompt.includes('正确答案')) {
      return JSON.stringify({
        answer: '15 - 7 + 5 = 13（个）',
        steps: [
          { step: 1, text: '小明一开始有15个苹果', visual: { type: 'bars', value: 15, label: '原有' } },
          { step: 2, text: '分给小红7个，用减法：15 - 7 = 8（个）', visual: { type: 'bars', value: 8, label: '分出去后' } },
          { step: 3, text: '又买了5个，用加法：8 + 5 = 13（个）', visual: { type: 'bars', value: 13, label: '现在' } }
        ],
        keyPoints: ['看清是"分出去"还是"买回来"', '分出去用减法，买回来用加法'],
        tip: '可以画小棒或圆圈来帮助理解，每一步都要想清楚是变多还是变少。'
      });
    }
    if (prompt.includes('举一反三') || prompt.includes('相似题')) {
      return JSON.stringify([
        '小红有20颗糖，分给弟弟8颗，又得到3颗，还剩多少颗？',
        '树上有12只鸟，飞走了4只，又飞来6只，现在有多少只？',
        '妈妈买了18个鸡蛋，用了9个做蛋糕，又买了6个，现在有多少个？'
      ]);
    }
    return JSON.stringify({
      subject: '数学',
      grade: '二年级',
      term: '上册',
      difficulty: 'basic',
      questionType: '计算题',
      knowledgePoints: ['加法运算', '进位加法'],
      isWrong: false,
      answer: '示例答案',
      reasons: []
    });
  }
});