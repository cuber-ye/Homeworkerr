// pages/explanation/explanation.js
const app = getApp();
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    record: null,
    loading: true,
    loaded: false,

    answer: '',
    steps: [],
    keyPoints: [],
    tip: '',

    keyInfoHighlight: [],
    readingTip: '',

    isCareless: false,
    showCarelessWarning: false,

    diagramType: '',
    diagramData: null,

    canvasWidth: 0,
    canvasHeight: 0
  },

  onLoad(options) {
    if (options.id) {
      this.recordId = options.id;
      this.loadAndAnalyze(options.id);
    } else if (options.text) {
      this.tempText = decodeURIComponent(options.text);
      this.analyzeText(this.tempText, options.grade ? decodeURIComponent(options.grade) : '');
    }
  },

  onPullDownRefresh() {
    if (this.recordId) this.loadAndAnalyze(this.recordId);
    else if (this.tempText) this.analyzeText(this.tempText);
    wx.stopPullDownRefresh();
  },

  async loadAndAnalyze(id) {
    const record = storage.getRecordById(id);
    if (!record) {
      util.showToast('题目不存在');
      setTimeout(() => wx.navigateBack(), 1000);
      return;
    }
    this.setData({ record });
    await this.fetchExplanation(record.questionText, record.grade || '');
  },

  async analyzeText(text, grade) {
    await this.fetchExplanation(text, grade);
  },

  async fetchExplanation(questionText, grade) {
    this.setData({ loading: true, loaded: false });
    try {
      const prompt = `请对这道小学数学题进行详细的分步讲解，要求适合小学生理解，语言要简单易懂，不要用专业术语。

题目：${questionText}
${grade ? `年级：${grade}` : ''}

请返回严格的JSON格式：
{
  "answer": "最终正确答案，要写完整单位，如 13个 或 18元",
  "steps": [
    {"step": 1, "text": "第一步的讲解文字，口语化", "action": "这一步做了什么，如 用减法、找关系"},
    {"step": 2, "text": "第二步讲解", "action": "..."}
  ],
  "keyPoints": ["这道题最关键的知识点1", "关键知识点2"],
  "tip": "给小学生的小技巧或口诀，帮助记住这类题的解题思路",
  "keyInfoHighlight": [
    {"text": "题目中一个关键的数字或词语", "type": "数量/条件/动作"},
    {"text": "另一个关键内容", "type": "..."}
  ],
  "readingTip": "做这类题时读题要注意什么，比如要圈出什么词",
  "diagram": {
    "type": "bars 或 line 或 simple 或 none",
    "description": "如果画图能帮助理解，描述一下图形结构"
  },
  "diagramData": {
    "title": "图的标题",
    "items": [{"label": "名称", "value": 数值, "color": "颜色名如 blue/green/red/orange"}]
  }
}

如果题目是简单计算题，diagram.type 可以是 none。`;

      const result = await app.callAI(prompt);
      let parsed;
      try {
        let clean = result.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
        const s = clean.indexOf('{');
        const e = clean.lastIndexOf('}') + 1;
        if (s > -1 && e > s) clean = clean.substring(s, e);
        parsed = JSON.parse(clean);
      } catch (err) {
        console.error('JSON解析失败:', err, result);
        parsed = this.getFallbackExplanation();
      }

      const steps = (parsed.steps || []).map((s, i) => ({
        step: i + 1,
        text: s.text || '',
        action: s.action || '',
        expanded: i === 0
      }));

      const isCareless = this.judgeCareless();
      const showCarelessWarning = isCareless;

      this.setData({
        answer: parsed.answer || '请再仔细算一遍',
        steps,
        keyPoints: parsed.keyPoints || [],
        tip: parsed.tip || '',
        keyInfoHighlight: parsed.keyInfoHighlight || [],
        readingTip: parsed.readingTip || '',
        isCareless,
        showCarelessWarning,
        diagramType: parsed.diagram ? parsed.diagram.type : 'none',
        diagramData: parsed.diagramData || null,
        loading: false,
        loaded: true
      }, () => {
        this.drawDiagram();
      });
    } catch (error) {
      console.error(error);
      this.setData({
        answer: '解析失败，请稍后重试',
        steps: [],
        loading: false,
        loaded: true
      });
    }
  },

  judgeCareless() {
    const r = this.data.record;
    if (!r || !r.isWrong) return false;
    if (r.difficulty === 'basic') return true;
    const reasons = (r.reasons || []).join('');
    if (reasons.indexOf('粗心') > -1 || reasons.indexOf('读题') > -1 ||
        reasons.indexOf('不认真') > -1 || reasons.indexOf('漏') > -1) {
      return true;
    }
    return false;
  },

  getFallbackExplanation() {
    return {
      answer: '请再仔细分析题目',
      steps: [
        { step: 1, text: '先仔细读题，把题目中的重要信息圈出来', action: '读题找关键' },
        { step: 2, text: '想清楚这道题在问什么，需要用什么方法', action: '确定方法' },
        { step: 3, text: '一步一步认真计算，最后检查答案', action: '计算并检查' }
      ],
      keyPoints: ['认真读题很重要', '计算完要检查'],
      tip: '做题前先圈数字和关键动词，算完再检查一遍！',
      keyInfoHighlight: [],
      readingTip: '做题时可以用铅笔在题目上圈出数字和重要的词，帮助你看清条件。',
      diagram: { type: 'none' },
      diagramData: null
    };
  },

  toggleStep(e) {
    const index = e.currentTarget.dataset.index;
    const steps = this.data.steps.map((s, i) =>
      i === index ? { ...s, expanded: !s.expanded } : s
    );
    this.setData({ steps });
  },

  hideCarelessWarning() {
    this.setData({ showCarelessWarning: false });
  },

  drawDiagram() {
    if (!this.data.diagramData || this.data.diagramType === 'none') return;

    const query = wx.createSelectorQuery();
    query.select('#diagramCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const dpr = wx.getSystemInfoSync().pixelRatio;
        const w = res[0].width;
        const h = res[0].height;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        ctx.scale(dpr, dpr);

        const data = this.data.diagramData;
        const items = data.items || [];
        const colors = {
          blue: '#4A90D9', green: '#52C41A', red: '#FF6B6B',
          orange: '#FA8C16', purple: '#722ED1', pink: '#EB2F96'
        };

        ctx.clearRect(0, 0, w, h);

        const maxVal = Math.max(...items.map(i => i.value), 1);
        const barWidth = Math.min(80, (w - 60) / items.length - 20);
        const chartTop = 40;
        const chartHeight = h - 80;

        if (this.data.diagramType === 'bars') {
          items.forEach((item, i) => {
            const barH = (item.value / maxVal) * chartHeight * 0.8;
            const x = 30 + i * (barWidth + 20);
            const y = chartTop + chartHeight - barH;
            const color = colors[item.color] || '#4A90D9';

            ctx.fillStyle = color + '33';
            ctx.fillRect(x, chartTop, barWidth, chartHeight);

            ctx.fillStyle = color;
            ctx.fillRect(x, y, barWidth, barH);

            ctx.fillStyle = '#333';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(item.value, x + barWidth / 2, y - 6);

            ctx.fillStyle = '#666';
            ctx.font = '12px sans-serif';
            ctx.fillText(item.label, x + barWidth / 2, chartTop + chartHeight + 20);
          });
        } else if (this.data.diagramType === 'line') {
          const lineY = h / 2;
          ctx.strokeStyle = '#E8E8E8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(30, lineY);
          ctx.lineTo(w - 30, lineY);
          ctx.stroke();

          let cursorX = 40;
          items.forEach((item, i) => {
            const color = colors[item.color] || '#4A90D9';
            const itemW = (w - 80) / items.length;

            ctx.fillStyle = color;
            ctx.fillRect(cursorX, lineY - item.value * 4, 30, item.value * 4);

            ctx.fillStyle = '#333';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(item.value, cursorX + 15, lineY - item.value * 4 - 6);

            ctx.fillStyle = '#666';
            ctx.font = '12px sans-serif';
            ctx.fillText(item.label, cursorX + 15, lineY + 24);

            cursorX += itemW;
          });
        } else {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(20, 20, w - 40, h - 40);
          ctx.fillStyle = '#666';
          ctx.font = '14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(data.title || '示意图', w / 2, h / 2);
        }

        if (data.title) {
          ctx.fillStyle = '#333';
          ctx.font = 'bold 15px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(data.title, w / 2, 24);
        }
      });
  },

  goDetail() {
    if (this.recordId) wx.navigateTo({ url: `/pages/detail/detail?id=${this.recordId}` });
  },

  goLibrary() {
    wx.switchTab({ url: '/pages/library/library' });
  },

  refresh() {
    if (this.recordId) this.loadAndAnalyze(this.recordId);
    else if (this.tempText) this.analyzeText(this.tempText);
  }
});