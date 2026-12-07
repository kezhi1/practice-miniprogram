export interface NoteDoc {
  id: string
  title: string
  tags: string[]
  chunkCount: number
  createdAt: number
  updatedAt: number
}

export interface NoteChunk {
  id: string
  noteId: string
  noteTitle: string
  /** 章节路径，例如 "计算机网络 > 传输层 > TCP 三次握手" */
  headingPath: string
  content: string
  order: number
}

export interface ParsedNote {
  title: string
  tags: string[]
  chunks: Array<{ headingPath: string; content: string; order: number }>
}

const MAX_CHUNK_CHARS = 600

function stripFrontMatter(raw: string): { title?: string; tags: string[]; body: string } {
  const normalized = raw.replace(/\r\n/g, '\n')
  const fmMatch = normalized.match(/^---\n([\s\S]*?)\n---\n?/)
  if (!fmMatch) return { tags: [], body: normalized }

  const fm = fmMatch[1]
  const body = normalized.slice(fmMatch[0].length)
  const titleMatch = fm.match(/^title:\s*(.+)$/m)
  const tagsMatch = fm.match(/^tags:\s*\[([^\]]*)\]/m)
  const tags = tagsMatch
    ? tagsMatch[1]
        .split(/[,，]/)
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean)
    : []

  return {
    title: titleMatch ? titleMatch[1].trim().replace(/^['"]|['"]$/g, '') : undefined,
    tags,
    body,
  }
}

/**
 * 将 Markdown 笔记按标题层级切片（Structure-aware Chunking）：
 * - 保留每段所属的完整标题路径（Breadcrumb）
 * - 超长章节按自然段进一步切分，保证单个 Chunk 聚焦
 */
export function chunkMarkdownNote(raw: string, fileName?: string): ParsedNote {
  const { title: fmTitle, tags, body } = stripFrontMatter(raw)
  const lines = body.split('\n')

  let docTitle = fmTitle || (fileName ? fileName.replace(/\.(md|txt)$/i, '') : '')
  const headingStack: Array<{ level: number; text: string }> = []
  const sections: Array<{ headingPath: string; lines: string[] }> = []

  let currentLines: string[] = []
  let currentPath = docTitle || '正文'

  const flushSection = () => {
    const text = currentLines.join('\n').trim()
    if (text) {
      sections.push({ headingPath: currentPath, lines: currentLines })
    }
    currentLines = []
  }

  for (const line of lines) {
    const m = line.match(/^(#{1,4})\s+(.+?)\s*$/)
    if (m) {
      flushSection()
      const level = m[1].length
      const headingText = m[2].replace(/\s*#+\s*$/, '').trim()
      if (level === 1 && !docTitle) {
        docTitle = headingText
      }
      while (headingStack.length > 0 && headingStack[headingStack.length - 1].level >= level) {
        headingStack.pop()
      }
      headingStack.push({ level, text: headingText })
      currentPath = headingStack.map((h) => h.text).join(' > ')
    } else {
      currentLines.push(line)
    }
  }
  flushSection()

  const finalTitle = docTitle || '未命名笔记'
  const chunks: Array<{ headingPath: string; content: string; order: number }> = []
  let order = 0

  for (const sec of sections) {
    const fullText = sec.lines.join('\n').trim()
    if (!fullText) continue

    if (fullText.length <= MAX_CHUNK_CHARS) {
      chunks.push({ headingPath: sec.headingPath, content: fullText, order: order++ })
      continue
    }

    // 超长章节按空行分段合并，避免单块过长稀释检索相关性
    const paras = fullText.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
    let buf = ''
    for (const p of paras) {
      if (buf && buf.length + p.length + 2 > MAX_CHUNK_CHARS) {
        chunks.push({ headingPath: sec.headingPath, content: buf, order: order++ })
        buf = p
      } else {
        buf = buf ? `${buf}\n\n${p}` : p
      }
    }
    if (buf) {
      chunks.push({ headingPath: sec.headingPath, content: buf, order: order++ })
    }
  }

  return { title: finalTitle, tags, chunks }
}
