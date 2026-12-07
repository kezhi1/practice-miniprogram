/**
 * 轻量行内 Markdown → 安全 HTML（供小程序 <RichText> 使用，零外部依赖）
 * 支持：**加粗**、*斜体*、`行内代码`、换行
 */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function renderInlineHtml(text: string): string {
  if (!text) return ''
  let html = escapeHtml(text)
  // 行内代码
  html = html.replace(
    /`([^`]+)`/g,
    '<code style="background:#f1f5f9;padding:1px 4px;border-radius:3px;font-family:monospace;font-size:0.92em;">$1</code>'
  )
  // 加粗
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  // 斜体
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>')
  // 换行
  html = html.replace(/\n/g, '<br/>')
  return html
}
