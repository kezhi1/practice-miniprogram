import Taro from '@tarojs/taro'
import { extractTextFromDocumentXml } from '../core/docx'

/** 从微信聊天记录选择 .md / .txt 文件并读取 UTF-8 内容 */
export async function pickMarkdownFromWeChat(): Promise<{ name: string; content: string } | null> {
  try {
    const res = await Taro.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['md', 'txt'],
    })
    const file = res.tempFiles[0]
    if (!file) return null
    const fs = Taro.getFileSystemManager()
    const content = fs.readFileSync(file.path, 'utf8') as string
    return { name: file.name, content }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('cancel')) return null
    throw err
  }
}

/** 从微信聊天记录选择 .docx 文件，本地解压 word/document.xml 提取纯文本 */
export async function pickDocxFromWeChat(): Promise<{ name: string; text: string } | null> {
  try {
    const res = await Taro.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['docx', 'doc'],
    })
    const file = res.tempFiles[0]
    if (!file) return null
    if (/\.doc$/i.test(file.name)) {
      throw new Error('暂不支持老版本 .doc，请先在 WPS/Word 中另存为 .docx')
    }

    const fs = Taro.getFileSystemManager()
    const targetDir = `${Taro.env.USER_DATA_PATH}/docx_tmp_${Date.now()}`
    let text = ''
    try {
      await new Promise<void>((resolve, reject) => {
        fs.unzip({
          zipFilePath: file.path,
          targetPath: targetDir,
          success: () => resolve(),
          fail: (e) => reject(new Error(e.errMsg || '解压 .docx 失败')),
        })
      })

      const xml = fs.readFileSync(`${targetDir}/word/document.xml`, 'utf8') as string
      text = extractTextFromDocumentXml(xml)
    } finally {
      // 无论成功失败都清理临时解压目录
      try {
        fs.rmdir({ dirPath: targetDir, recursive: true })
      } catch {
        // 忽略清理失败
      }
    }

    if (!text.trim()) {
      throw new Error('未在 Word 中提取到纯文本（图片题暂不支持识别）')
    }
    return { name: file.name, text }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('cancel')) return null
    throw err
  }
}

/** 导出 Markdown：优先写入临时文件并调起微信转发，失败则复制到剪贴板 */
export async function exportMarkdownFile(filename: string, content: string): Promise<'shared' | 'copied'> {
  const safeName = filename.replace(/[\\/:*?"<>|]/g, '_')
  const filePath = `${Taro.env.USER_DATA_PATH}/${safeName}`
  try {
    const fs = Taro.getFileSystemManager()
    fs.writeFileSync(filePath, content, 'utf8')
    // 微信客户端支持 shareFileMessage 转发到文件传输助手
    const wxAny = Taro as unknown as {
      shareFileMessage?: (opts: { filePath: string; fileName: string }) => Promise<void>
    }
    if (typeof wxAny.shareFileMessage === 'function') {
      await wxAny.shareFileMessage({ filePath, fileName: safeName })
      return 'shared'
    }
  } catch {
    // 降级为复制剪贴板
  }
  await Taro.setClipboardData({ data: content })
  return 'copied'
}
