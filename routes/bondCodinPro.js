const express = require('express');
const db = require('../db');
const { buildSkillPrompt, getAvailableSkills } = require('../services/bondCodinSkills');
const { callAI } = require('../services/aiService');

const router = express.Router();

// ==================== Skill 列表 ====================
router.get('/skills', async (req, res) => {
  try {
    const skills = getAvailableSkills();
    // 按类别分组返回
    const grouped = {};
    skills.forEach(s => {
      if (!grouped[s.category]) grouped[s.category] = [];
      grouped[s.category].push({ key: s.key, name: s.name });
    });
    res.json({ skills: grouped });
  } catch (err) {
    console.error('[BondCodinPro] skills error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ==================== 项目级分析（支持多文件与跨文件依赖检查） ====================
router.post('/analyze', async (req, res) => {
  try {
    const { code, filename = 'Unknown.java', skills = [], query = '', language = 'java', files = [] } = req.body;
    if (!code && (!files || files.length === 0)) return res.status(400).json({ error: '缺少代码内容' });

    // 构建 Skill 化 Prompt
    const systemPrompt = buildSkillPrompt(skills, req.app.get('BOND_CODIN_PROMPT') || '', { language });

    // 构建用户 Prompt（支持多文件与跨文件依赖分析）
    let userPrompt = '';
    if (files && files.length > 0) {
      userPrompt = `请分析以下项目代码（共 ${files.length} 个文件）：\n\n`;
      files.forEach(f => {
        userPrompt += `\n\n===== 文件：${f.name} =====\n\`\`\`${f.language || language}\n${f.content}\n\`\`\``;
      });
      if (query) userPrompt = `用户特别关注：${query}\n\n` + userPrompt;
      userPrompt += '\n\n请进行项目级分析，包括：\n1. 每个文件的独立审计结果\n2. 跨文件依赖关系检查（Service 是否直接调用 Mapper、Logic 是否被正确注入、是否存在循环依赖）\n3. 整体架构合规性评估\n4. 风险汇总与优先级排序';
    } else {
      userPrompt = `请分析以下 ${language} 代码（文件名：${filename}）：\n\n${query ? `用户特别关注：${query}\n\n` : ''}\`\`\`${language}\n${code}\n\`\`\``;
    }

    // 调用 AI 进行 Skill 化分析
    const aiResult = await callAI(systemPrompt, userPrompt, {
      temperature: 0.3,
      maxTokens: 4096
    });

    // 尝试解析结构化结果
    let parsed = null;
    try {
      // 提取 JSON 部分（AI 可能返回带 markdown 的 JSON）
      const jsonMatch = aiResult.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.warn('[BondCodinPro] JSON parse failed, returning raw text');
    }

    // 保存审计历史
    const reportName = `${filename} - ${skills.length > 0 ? skills.join(',') : '通用审计'}`;
    const report = await db.createCodinReport({
      user_id: req.userId,
      report_name: reportName,
      skills: JSON.stringify(skills),
      risks: parsed ? JSON.stringify(parsed.risks || []) : '[]',
      fixed_code: parsed ? (parsed.fixedCode || '') : '',
      mermaid_diagram: parsed ? (parsed.mermaidDiagram || '') : '',
      summary: parsed ? (parsed.summary || aiResult.slice(0, 500)) : aiResult.slice(0, 500)
    });

    res.json({
      id: report.id,
      report_name: reportName,
      risks: parsed ? (parsed.risks || []) : [],
      fixedCode: parsed ? (parsed.fixedCode || '') : '',
      mermaidDiagram: parsed ? (parsed.mermaidDiagram || '') : '',
      summary: parsed ? (parsed.summary || aiResult) : aiResult,
      rawResult: aiResult
    });
  } catch (err) {
    console.error('[BondCodinPro] analyze error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ==================== 审计历史 ====================
router.get('/history', async (req, res) => {
  try {
    const { page = 1, pageSize = 20, skill = null } = req.query;
    const offset = (page - 1) * pageSize;
    const reports = await db.getCodinReports(req.userId, { skill, limit: parseInt(pageSize), offset });
    res.json(reports);
  } catch (err) {
    console.error('[BondCodinPro] history error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ==================== 报告详情 ====================
router.get('/report/:id', async (req, res) => {
  try {
    const report = await db.getCodinReportById(req.params.id, req.userId);
    if (!report) return res.status(404).json({ error: '报告不存在' });
    res.json(report);
  } catch (err) {
    console.error('[BondCodinPro] report error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ==================== 报告分享链接 ====================
router.get('/share/:id', async (req, res) => {
  try {
    const report = await db.getCodinReportById(req.params.id, req.userId);
    if (!report) return res.status(404).json({ error: '报告不存在' });
    // 生成分享链接（只读模式，无需登录）
    const shareToken = Buffer.from(JSON.stringify({ id: report.id, userId: req.userId, ts: Date.now() })).toString('base64');
    const shareUrl = `${req.protocol}://${req.get('host')}/share/codin/${shareToken}`;
    res.json({ shareUrl, reportName: report.report_name });
  } catch (err) {
    console.error('[BondCodinPro] share error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 分享报告查看（无需登录）
router.get('/shared/:token', async (req, res) => {
  try {
    const decoded = JSON.parse(Buffer.from(req.params.token, 'base64').toString('utf8'));
    const report = await db.getCodinReportById(decoded.id, decoded.userId);
    if (!report) return res.status(404).json({ error: '报告不存在或已过期' });
    // 返回只读报告数据
    res.json({
      report_name: report.report_name,
      risks: report.risks,
      summary: report.summary,
      mermaidDiagram: report.mermaid_diagram,
      created_at: report.created_at
    });
  } catch (err) {
    console.error('[BondCodinPro] shared report error:', err);
    res.status(400).json({ error: '无效的分享链接' });
  }
});

module.exports = router;
