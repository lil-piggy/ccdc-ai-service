/**
 * 知识库检索服务
 * 混合检索：向量相似度 + 关键词匹配
 */

const db = require('../db');
const { isEnabled: embeddingEnabled, getEmbedding } = require('./embedding');
const { callAI } = require('./aiService');

const DEFAULT_TOP_K = parseInt(process.env.KB_TOP_K || '5', 10);
const VECTOR_WEIGHT = 0.6;
const KEYWORD_WEIGHT = 0.4;

// bge-reranker 配置
const RERANKER_API_URL = process.env.RERANKER_API_URL || process.env.EMBEDDING_API_URL || '';
const RERANKER_API_KEY = process.env.RERANKER_API_KEY || process.env.EMBEDDING_API_KEY || '';
const RERANKER_MODEL = process.env.RERANKER_MODEL || 'bge-reranker-large';

const STOP_CHARS = new Set('的了吗呢吧啊哦嗯嗯在是和与或及而但为以被把从到对于关于由于随着通过作为之其这那有可以需要请一下一个一些是否怎么什么如何为什么哪些什么谁'.split(''));

function extractKeywords(text) {
  if (!text) return [];
  const words = [];
  // 英文单词（2字母以上）
  const en = (text.match(/[a-zA-Z0-9]{2,}/g) || []).map(w => w.toLowerCase());
  words.push(...en);
  // 中文字符（排除常见停用字）
  const zh = text.match(/[\u4e00-\u9fa5]/g) || [];
  zh.forEach(ch => { if (!STOP_CHARS.has(ch)) words.push(ch); });
  return [...new Set(words)];
}

function normalizeScore(items, scoreKey = 'score', desc = true) {
  if (!items || items.length === 0) return [];
  const values = items.map(i => i[scoreKey]).filter(v => typeof v === 'number' && !isNaN(v));
  if (values.length === 0) return items.map(i => ({ ...i, normScore: 0 }));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  return items.map(i => {
    let norm = 0;
    if (typeof i[scoreKey] === 'number' && !isNaN(i[scoreKey])) {
      norm = desc ? (i[scoreKey] - min) / range : 1 - (i[scoreKey] - min) / range;
    }
    return { ...i, normScore: norm };
  });
}

function dedupeByKey(items, keyFn) {
  const seen = new Set();
  return items.filter(i => {
    const k = keyFn(i);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * 查询改写：用 LLM 生成多个检索变体（同义词、专业术语、上下位词）
 */
async function rewriteQuery(query) {
  try {
    const prompt = `请将以下查询改写为 2 个不同的检索变体（包含同义词、专业术语、上下位词），用竖线分隔：\n${query}\n\n只返回变体，不要解释。`;
    const result = await callAI(prompt, '', { temperature: 0.3, maxTokens: 200 });
    const variants = result.split('|').map(s => s.trim()).filter(s => s.length > 0);
    return [query, ...variants.slice(0, 2)]; // 最多 3 个变体
  } catch (e) {
    console.error('[KB Retrieval] Query rewrite failed:', e.message);
    return [query];
  }
}

/**
 * bge-reranker 精排
 */
async function rerank(query, documents) {
  if (!RERANKER_API_URL || !RERANKER_API_KEY || documents.length === 0) {
    return documents;
  }

  try {
    const response = await fetch(`${RERANKER_API_URL}/rerank`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RERANKER_API_KEY}`,
        'Content-Type': 'application/json',
        ...(process.env.APP_SERIAL_NUMBER ? { 'app_serial_number': process.env.APP_SERIAL_NUMBER } : {})
      },
      body: JSON.stringify({
        model: RERANKER_MODEL,
        query,
        documents: documents.map(d => d.content)
      })
    });

    if (!response.ok) {
      console.warn('[KB Retrieval] Reranker API failed, using original order');
      return documents;
    }

    const data = await response.json();
    if (data.results && Array.isArray(data.results)) {
      // 按 reranker 返回的索引重排
      const reranked = [];
      data.results.forEach(r => {
        if (r.index !== undefined && documents[r.index]) {
          reranked.push({ ...documents[r.index], rerankScore: r.relevance_score });
        }
      });
      return reranked.length > 0 ? reranked : documents;
    }
    return documents;
  } catch (e) {
    console.error('[KB Retrieval] Reranker error:', e.message);
    return documents;
  }
}

/**
 * 混合检索：向量 + 关键词
 */
async function hybridSearch(userId, query, topK = DEFAULT_TOP_K) {
  // 1. 查询改写（生成检索变体）
  const variants = await rewriteQuery(query);
  const all = [];

  for (const variant of variants) {
    const keywords = extractKeywords(variant);

    // 向量检索
    if (embeddingEnabled() && keywords.length > 0) {
      try {
        const vector = await getEmbedding(variant);
        const vecResults = await db.searchKbChunksByVector(userId, vector, topK * 2);
        normalizeScore(vecResults, 'score', true).forEach(r => {
          const existing = all.find(x => x.id === r.id);
          if (existing) {
            existing.vecScore = Math.max(existing.vecScore, r.normScore);
          } else {
            all.push({ ...r, vecScore: r.normScore, kwScore: 0, source: 'vector' });
          }
        });
      } catch (e) {
        console.error('[KB Retrieval] Vector search failed:', e.message);
      }
    }

    // 关键词检索
    if (keywords.length > 0) {
      try {
        const kwResults = await db.searchKbChunksByKeywords(userId, keywords, topK * 2);
        normalizeScore(kwResults, 'score', true).forEach(r => {
          const existing = all.find(x => x.id === r.id);
          if (existing) {
            existing.kwScore = Math.max(existing.kwScore, r.normScore);
          } else {
            all.push({ ...r, vecScore: 0, kwScore: r.normScore, source: 'keyword' });
          }
        });
      } catch (e) {
        console.error('[KB Retrieval] Keyword search failed:', e.message);
      }
    }
  }

  // 2. 融合打分
  const fused = all.map(r => ({
    ...r,
    finalScore: r.vecScore * VECTOR_WEIGHT + r.kwScore * KEYWORD_WEIGHT
  }));

  // 3. 按文档去重（同一文档只保留最高分片段）
  const byDoc = {};
  fused.forEach(r => {
    const docId = r.doc_id;
    if (!byDoc[docId] || byDoc[docId].finalScore < r.finalScore) {
      byDoc[docId] = r;
    }
  });

  // 4. 排序取 Top-K
  const topResults = Object.values(byDoc)
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, topK);

  // 5. bge-reranker 精排（可选增强）
  if (topResults.length > 0) {
    try {
      const reranked = await rerank(query, topResults);
      return reranked;
    } catch (e) {
      console.error('[KB Retrieval] Reranker failed, using fused order');
      return topResults;
    }
  }

  return topResults;
}

/**
 * 降级检索：当无 embedding 配置或失败时，仅关键词
 */
async function keywordFallbackSearch(userId, query, topK = DEFAULT_TOP_K) {
  const keywords = extractKeywords(query);
  if (keywords.length === 0) return [];
  const results = await db.searchKbChunksByKeywords(userId, keywords, topK);
  return results.map(r => ({ ...r, finalScore: r.score || 0, source: 'keyword' }));
}

function formatKbContext(results) {
  if (!results || results.length === 0) return '';
  return '\n\n【知识库参考】\n' +
    results.map((r, i) => {
      const meta = typeof r.meta === 'string' ? JSON.parse(r.meta || '{}') : (r.meta || {});
      const source = meta.source || meta.filename || '未知来源';
      return `[${i + 1}] ${r.content}\n（来源: ${source}）`;
    }).join('\n\n') + '\n';
}

module.exports = {
  extractKeywords,
  hybridSearch,
  keywordFallbackSearch,
  formatKbContext,
  DEFAULT_TOP_K,
};
