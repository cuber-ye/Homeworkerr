// pages/training/training.js
const app = getApp();
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');

Page({
  data: {
    mode: 'type',
    typeStats: [],
    allTypesCount: 0,

    selectedType: '',
    selectedGrade: '',
    trainingMode: 'wrong',

    wrongQuestions: [],
    expandedQuestions: [],

    generating: false,
    exporting: false
  },

  onShow() { this.loadTypeStats(); },

  loadTypeStats() {
    const records = storage.getAllRecords();
    const typeMap = {};
    records.forEach(r => {
      const t = r.questionType || r.category || '未分类';
      if (!typeMap[t]) typeMap[t] = { name: t, total: 0, wrong: 0, grades: new Set() };
      typeMap[t].total++;
      if (r.isWrong) typeMap[t].wrong++;
      if (r.grade) typeMap[t].grades.add(r.grade);
    });
    const typeStats = Object.values(typeMap).map(t => ({
      ...t,
      gradeList: Array.from(t.grades).join('/'),
      accuracy: t.total > 0 ? Math.round((t.total - t.wrong) / t.total * 100) : 0
    })).sort((a, b) => b.wrong - a.wrong);

    this.setData({ typeStats, allTypesCount: records.length });

    if (this.data.selectedType) {
      this.loadTrainingContent();
    }
  },

  setMode(e) { this.setData({ mode: e.currentTarget.dataset.mode }); },

  selectType(e) {
    const t = e.currentTarget.dataset.type;
    this.setData({ selectedType: this.data.selectedType === t ? '' : t }, () => {
      if (this.data.selectedType) this.loadTrainingContent();
      else this.setData({ wrongQuestions: [], expandedQuestions: [] });
    });
  },

  selectGrade(e) {
    const g = e.currentTarget.dataset.grade;
    this.setData({ selectedGrade: this.data.selectedGrade === g ? '' : g }, () => {
      if (this.data.selectedType) this.loadTrainingContent();
    });
  },

  setTrainingMode(e) {
    this.setData({ trainingMode: e.currentTarget.dataset.mode }, () => {
      this.loadTrainingContent();
    });
  },

  loadTrainingContent() {
    const { selectedType, selectedGrade, trainingMode } = this.data;
    if (!selectedType) return;

    let records = storage.getAllRecords().filter(r => {
      const matchType = (r.questionType || r.category || '未分类') === selectedType;
      const matchGrade = !selectedGrade || r.grade === selectedGrade;
      return matchType && matchGrade;
    });

    if (trainingMode === 'wrong') records = records.filter(r => r.isWrong);

    const wrongQuestions = records.map(r => ({
      ...r,
      dateStr: r.createTime ? util.formatDate(r.createTime, 'MM-DD') : '',
      reasons: r.reasons || []
    }));

    this.setData({ wrongQuestions, expandedQuestions: [] });
  },

  async generateExpanded() {
    if (!this.data.selectedType) return util.showToast('请先选择题型');
    if (this.data.wrongQuestions.length === 0 && this.data.trainingMode === 'wrong') {
      return util.showToast('该类型暂无错题');
    }

    this.setData({ generating: true });
    util.showLoading('AI生成中...');
    try {
      const { selectedType, selectedGrade, wrongQuestions } = this.data;
      const questionText = wrongQuestions.length > 0
        ? wrongQuestions.slice(0, 3).map((q, i) => `${i + 1}. ${q.questionText}`).join('\n')
        : '暂无错题，请根据题型生成';

      const prompt = `请为小学生生成"${selectedType}"类型的举一反三练习题，帮助巩固这类题型的解题思路。
${selectedGrade ? `适用于${selectedGrade}学生。` : ''}

${wrongQuestions.length > 0 ? `参考错题：\n${questionText}\n` : ''}

要求：
1. 生成 5-8 道同类型的练习题，每道题都有变化但解题思路相同
2. 难度从易到难，循序渐进
3. 适合小学生理解，语言简单明确
4. 不要给出答案
5. 如果是数学题，尽量包含生活场景

请返回JSON格式：["题目1", "题目2", ...]`;

      const result = await app.callAI(prompt);
      let expanded = this.parsePracticeResult(result);

      if (!expanded || expanded.length === 0) {
        expanded = this.getMockPractice(selectedType);
      }

      expanded = expanded.map(q => ({
        display: typeof q === 'string' ? q : (q.question || q.text || '')
      }));
      this.setData({ expandedQuestions: expanded });
      util.hideLoading();
      util.showToast(`生成${expanded.length}道题！`, 'success');
    } catch (error) {
      util.hideLoading();
      util.showToast('生成失败，请重试');
    } finally {
      this.setData({ generating: false });
    }
  },

  parsePracticeResult(result) {
    try {
      let clean = result.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
      const start = clean.indexOf('[');
      const end = clean.lastIndexOf(']') + 1;
      if (start > -1 && end > start) clean = clean.substring(start, end);
      const parsed = JSON.parse(clean);
      if (Array.isArray(parsed)) return parsed.map(t => typeof t === 'string' ? t : (t.question || t.text || ''));
    } catch (e) {
      const matches = result.match(/\d+[.、)）]\s*([^\n]+)/g);
      if (matches && matches.length > 0) return matches.map(m => m.replace(/^\d+[.、)）]\s*/, ''));
    }
    return [];
  },

  getMockPractice(type) {
    const templates = {
      '鸡兔同笼': ['笼子里有鸡和兔子共20只，脚一共有56只，鸡和兔子各多少只？', '农场里鸡和鸭一共30只，腿有84条，鸡和鸭分别多少只？', '一个停车场有自行车和三轮车共15辆，轮子共40个，各有多少辆？', '小明有1角和5角的硬币共12枚，总金额4元4角，两种硬币各有多少？'],
      '行程问题': ['小明步行每小时走4千米，走了3小时，一共走了多少千米？', '汽车每小时行60千米，行驶240千米需要几小时？', '甲乙两地相距360千米，一辆车从甲到乙用了4小时，平均每小时行多少千米？', '小红骑自行车每分钟行200米，行了15分钟，走了多少米？'],
      '植树问题': ['一条路长100米，每隔10米种一棵树，两端都种，一共种多少棵？', '公园小道两侧各种12棵树，相邻两棵间隔5米，小道有多长？', '圆形花坛一圈种了20棵花，每两株间距3米，花坛周长多少米？'],
      '工程问题': ['一项工程甲单独做6天完成，乙单独做3天完成，两人合作几天完成？', '一条路长120米，每天修30米，需要几天修完？', '一本书每天读20页，15天读完，如果每天读30页，几天读完？'],
      '比例问题': ['把60个糖按3:2分给两个小朋友，各分多少个？', '班级有男生女生共50人，男女人数比是3:2，各有多少人？', '把一根48厘米的绳子按5:3两段，每段多长？'],
      '分数应用题': ['一桶油用了2/5，还剩30千克，这桶油原来多少千克？', '一本书第一天读了全书的1/3，第二天读了全书的1/4，还剩25页，全书多少页？', '小明有一些苹果，分给朋友1/4，还剩15个，原来多少个？'],
      '整数加减应用题': ['小明有25个苹果，分给弟弟8个，妈妈又买了6个，现在有多少个？', '树上有18只鸟，飞走7只，又飞来5只，现在有多少只？', '书架上有40本书，借走12本，又还回5本，现在有多少本？']
    };
    return templates[type] || templates['整数加减应用题'];
  },

  goDetail(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` });
  },

  async exportTraining() {
    if (this.data.wrongQuestions.length === 0 && this.data.expandedQuestions.length === 0) {
      return util.showToast('还没有训练内容');
    }
    this.setData({ exporting: true });
    try {
      const { selectedType, wrongQuestions, expandedQuestions } = this.data;
      let html = `<h1 style="text-align:center">${selectedType} 定向训练</h1>`;
      html += `<p style="color:#999;text-align:center">生成时间：${util.formatDate(new Date(), 'YYYY-MM-DD HH:mm')}</p>`;

      if (wrongQuestions.length > 0) {
        html += `<h2 style="color:#FF6B6B;margin-top:30px">一、错题重做（共${wrongQuestions.length}题）</h2>`;
        wrongQuestions.forEach((q, i) => {
          html += `<div style="margin:15px 0;padding:15px;background:#FFF9F9;border-radius:8px">
            <b style="color:#FF6B6B">${i + 1}.</b> ${q.questionText}<br>
            <span style="color:#999;font-size:12px">学科：${q.subject || '未分类'} · 年级：${q.grade || '未设置'} · 日期：${q.dateStr || ''}</span>
          </div>`;
        });
      }

      if (expandedQuestions.length > 0) {
        html += `<h2 style="color:#4A90D9;margin-top:30px">二、举一反三扩展题（共${expandedQuestions.length}题）</h2>`;
        expandedQuestions.forEach((q, i) => {
          html += `<div style="margin:15px 0;padding:15px;background:#F0F8FF;border-radius:8px">
            <b style="color:#4A90D9">${i + 1}.</b> ${q.display}
          </div>`;
        });
      }

      await util.saveAndOpenFile(html, `${selectedType}_定向训练_${util.formatDate(new Date(), 'MMDD')}.doc`);
      util.showToast('导出成功！', 'success');
    } catch (e) {
      util.showToast('导出失败');
    } finally {
      this.setData({ exporting: false });
    }
  }
});