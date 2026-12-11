import type { Question } from './types'
import type { SearchHit } from './search'
import { AI_IMPORT_PROMPT } from './importPrompt'

/**
 * 笔记整理 / 生成专用提示词（严格对齐 noteChunker.ts 的 600 字切片机制与 inlineMd.ts 渲染能力）：
 * 产出的文档既适合在「笔记库」系统精读，又能在刷题/错题本中被本地 BM25 精准召回。
 */
export const NOTE_IMPORT_PROMPT = `你是经验丰富的全能学科备考名师。请把我下面发送的资料（可能来自 Word 纯文本、课堂笔记或教材章节）整理为「墨·题」小程序专用的**系统精讲笔记**，只输出最终笔记正文，不要开场白、不要总结废话。

必须严格遵守以下格式与教学要求（否则会影响小程序排版与离线查词效果）：
1. 严禁用代码块（\`\`\`）包住整篇内容；开头先输出元信息：
---
title: 简明笔记标题
tags: [学科, 备考笔记]
---
2. 必须使用清晰的 **三级标题结构**：
   - \`# 笔记总标题\`
   - \`## 一、章节大模块\`
   - \`### 具体考点名称（带核心关键词）\`
3. **单卡字数控制（关键）**：每个 \`###\` 小节只讲 1 个独立考点，字数控制在 **150 ~ 450 字**（切勿超过 550 字），这样既方便手机阅读，又能在刷题查笔记时精准定位单条考点。
4. **高质量教学结构**：每个 \`###\` 考点尽量按以下层次组织：
   - **核心定义 / 规律**：用一句话讲透本质，关键词用 \`**加粗**\`，公式/词根/代码用 \`反引号\` 标出；
   - **易混对比 / 速记口诀**：用无序列表（\`- \`）把易混概念、常考公式或词组逐条对比清楚；
   - **考场避坑 / 例题例句**：点出命题人常设的陷阱，并附 1~2 个简短典型例句或手算例题。
5. **严格避开小程序不支持的语法**：
   - 严禁使用 Markdown 表格（\`| --- |\` 无法渲染）；一律改用无序列表对比；
   - 严禁使用 LaTeX 公式（\`$...$\`）和图片；数学/算法公式一律写成易读纯文本（如 \`n0 = n2 + 1\`、\`O(n log2 n)\`）；
   - 自动删除 Word 提取出的页码、页眉页脚和无意义空行。

输出示例：
---
title: 计算机网络核心精讲笔记
tags: [计算机网络, 备考]
---

# 计算机网络核心精讲笔记

## 一、传输层核心考点

### TCP 三次握手与四次挥手
- **三次握手（建立连接）**：① 客户端发 \`SYN=1\`；② 服务端回 \`SYN=1, ACK=1\`；③ 客户端发 \`ACK=1\`。
- **为什么必须三次**：**防止已失效的历史连接请求报文**突然传到服务端，避免服务端白白分配资源。
- **四次挥手（释放连接）**：因为 TCP 是**全双工**的，服务端收到 \`FIN\` 后可能还有数据未发完，需先回 \`ACK\`，发完数据再发 \`FIN\`。
- **考场避坑**：客户端发送最后一次 \`ACK\` 后会进入 \`TIME_WAIT\` 状态，等待 \`2MSL\`（最长报文段寿命的 2 倍）才彻底关闭。`

/**
 * 构建「本地 RAG 错题讲解」提示词：
 * 把题目 + 选项 + 正确答案 + 本地 BM25 召回的笔记片段拼装好，供用户一键复制到外部 AI 工具提问。
 */
export function buildRagExplainPrompt(q: Question, hits: SearchHit[]): string {
  const optionsText = q.options.map((o) => `${o.key}. ${o.text}`).join('\n')
  const contextText =
    hits.length > 0
      ? hits
          .map(
            (h, idx) =>
              `[笔记片段 ${idx + 1}] 出处：${h.chunk.headingPath}\n${h.chunk.content}`
          )
          .join('\n\n')
      : '（本地笔记库暂未检索到相关段落，请直接基于专业知识简洁讲解）'

  return [
    '你是一位简洁高效的学科备考名师。请优先结合我提供的【参考笔记片段】讲解下面这道题：1) 为什么选正确答案；2) 每个干扰项错在哪里；3) 总结一条 15 字以内的记忆口诀。请引用笔记出处，控制在 250 字以内。',
    '',
    '【题目】',
    q.stem,
    optionsText,
    `正确答案：${q.answer.join(', ')}`,
    '',
    '【参考笔记片段】',
    contextText,
  ]
    .filter((line) => line !== undefined)
    .join('\n')
}

/**
 * 构建「Word 纯文本转 Markdown」提示词，供用户复制到外部 AI 工具整理后再粘贴回小程序导入。
 */
export function buildDocxConvertPrompt(rawText: string, kind: 'bank' | 'note'): string {
  const instruction = kind === 'note' ? NOTE_IMPORT_PROMPT : AI_IMPORT_PROMPT
  return `${instruction}\n\n---\n\n${rawText.trim()}`
}
