/**
 * 纯 TS 解析 .docx 内的 word/document.xml，提取纯文本段落（零外部依赖）
 */
function decodeXmlEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

export function extractTextFromDocumentXml(xml: string): string {
  if (!xml) return ''
  // 按 <w:p ...>...</w:p> 提取每个段落
  const paraMatches = xml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g)
  if (!paraMatches) return ''

  const paragraphs: string[] = []
  for (const p of paraMatches) {
    const textParts: string[] = []
    // 同时匹配文本节点、软换行(<w:br/>)和制表符(<w:tab/>)，保持原始顺序
    const tokenRegex =
      /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:br\b[^>]*\/?>|<w:tab\b[^>]*\/?>/g
    let m: RegExpExecArray | null
    while ((m = tokenRegex.exec(p)) !== null) {
      if (m[1] !== undefined) {
        textParts.push(decodeXmlEntities(m[1]))
      } else if (m[0].startsWith('<w:br')) {
        textParts.push('\n')
      } else if (m[0].startsWith('<w:tab')) {
        textParts.push('\t')
      }
    }
    const line = textParts
      .join('')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\n')
    if (line) paragraphs.push(line)
  }

  return paragraphs.join('\n')
}

/**
 * 将长文本按段落边界切分为适合单次处理的批次
 */
export function splitTextForAI(text: string, maxChars = 2800): string[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const batches: string[] = []
  let buf = ''

  for (const line of lines) {
    if (buf && buf.length + line.length + 1 > maxChars) {
      batches.push(buf)
      buf = line
    } else {
      buf = buf ? `${buf}\n${line}` : line
    }
  }
  if (buf) batches.push(buf)
  return batches
}
