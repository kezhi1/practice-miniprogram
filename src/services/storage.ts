import Taro from '@tarojs/taro'
import type { Bank, Draft, ParsedQuestion, Question, Session } from '../core/types'
import type { NoteChunk, NoteDoc, ParsedNote } from '../core/noteChunker'
import { stemKey, uid, type DrawMode } from '../core/draw'

interface DBData {
  banks: Bank[]
  questions: Question[]
  sessions: Session[]
  drafts: Record<string, Draft>
  notes: NoteDoc[]
  noteChunks: NoteChunk[]
}

const DATA_FILE = `${Taro.env.USER_DATA_PATH}/practice_db_v1.json`
const DRAW_MODE_KEY = 'practice.drawMode'
const FONT_SCALE_KEY = 'practice.fontScale'
const HOME_TIPS_KEY = 'practice.homeTips'
const QUIZ_LIMIT_KEY = 'practice.quizLimit'

export type FontScale = 'sm' | 'md' | 'lg'

export interface HomeTipsConfig {
  showCountdown: boolean
  examName: string
  examDate: string // YYYY-MM-DD
  showDailyGoal: boolean
  dailyGoal: number
  showQuote: boolean
}

const DEFAULT_HOME_TIPS: HomeTipsConfig = {
  showCountdown: false,
  examName: '目标考试',
  examDate: '',
  showDailyGoal: false,
  dailyGoal: 30,
  showQuote: false,
}

let cache: DBData | null = null

function emptyData(): DBData {
  return { banks: [], questions: [], sessions: [], drafts: {}, notes: [], noteChunks: [] }
}

function readAll(): DBData {
  if (cache) return cache
  try {
    const fs = Taro.getFileSystemManager()
    const raw = fs.readFileSync(DATA_FILE, 'utf8') as string
    const parsed = JSON.parse(raw) as Partial<DBData>
    cache = {
      banks: Array.isArray(parsed.banks) ? parsed.banks : [],
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      drafts: parsed.drafts && typeof parsed.drafts === 'object' ? parsed.drafts : {},
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      noteChunks: Array.isArray(parsed.noteChunks) ? parsed.noteChunks : [],
    }
    return cache
  } catch {
    cache = emptyData()
    return cache
  }
}

function writeAll(data: DBData): void {
  cache = data
  try {
    const fs = Taro.getFileSystemManager()
    fs.writeFileSync(DATA_FILE, JSON.stringify(data), 'utf8')
  } catch (err) {
    console.error('Failed to persist practice DB', err)
  }
}

export const storage = {
  // ---- Preferences ----
  loadDrawMode(): DrawMode {
    const v = Taro.getStorageSync(DRAW_MODE_KEY)
    return v === 'unseen' || v === 'weak' ? v : 'random'
  },
  saveDrawMode(mode: DrawMode): void {
    Taro.setStorageSync(DRAW_MODE_KEY, mode)
  },
  loadQuizLimit(): number {
    const v = Number(Taro.getStorageSync(QUIZ_LIMIT_KEY))
    return Number.isFinite(v) && v >= 1 ? Math.floor(v) : 20
  },
  saveQuizLimit(limit: number): void {
    if (Number.isFinite(limit) && limit >= 1) {
      Taro.setStorageSync(QUIZ_LIMIT_KEY, Math.floor(limit))
    }
  },
  loadFontScale(): FontScale {
    const v = Taro.getStorageSync(FONT_SCALE_KEY)
    return v === 'sm' || v === 'lg' ? v : 'md'
  },
  saveFontScale(scale: FontScale): void {
    Taro.setStorageSync(FONT_SCALE_KEY, scale)
  },
  loadHomeTips(): HomeTipsConfig {
    const saved = Taro.getStorageSync(HOME_TIPS_KEY) as Partial<HomeTipsConfig> | undefined
    return { ...DEFAULT_HOME_TIPS, ...(saved || {}) }
  },
  saveHomeTips(cfg: HomeTipsConfig): void {
    Taro.setStorageSync(HOME_TIPS_KEY, cfg)
  },
  todayAnsweredCount(): number {
    const now = new Date()
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    return readAll()
      .sessions.filter((s) => s.finishedAt >= startOfDay)
      .reduce((sum, s) => sum + s.total, 0)
  },

  // ---- Banks ----
  listBanks(): Bank[] {
    return [...readAll().banks].sort((a, b) => b.updatedAt - a.updatedAt)
  },
  getBank(bankId: string): Bank | undefined {
    return readAll().banks.find((b) => b.id === bankId)
  },
  bankStats(bankId: string): { total: number; lastScore?: number; attempts: number } {
    const db = readAll()
    const total = db.questions.filter((q) => q.bankId === bankId).length
    const sessions = db.sessions
      .filter((s) => s.bankId === bankId)
      .sort((a, b) => b.finishedAt - a.finishedAt)
    const latest = sessions[0]
    return {
      total,
      attempts: sessions.length,
      lastScore:
        latest && latest.total > 0 ? Math.round((latest.score / latest.total) * 100) : undefined,
    }
  },
  deleteBank(bankId: string): void {
    const db = readAll()
    writeAll({
      ...db,
      banks: db.banks.filter((b) => b.id !== bankId),
      questions: db.questions.filter((q) => q.bankId !== bankId),
      sessions: db.sessions.filter((s) => s.bankId !== bankId),
    })
  },

  /** 导入题库（支持新建或追加到已有题库，自动按题干去重） */
  importBank(params: {
    title: string
    tags: string[]
    questions: ParsedQuestion[]
    targetBankId?: string
  }): { bankId: string; added: number; skipped: number } {
    const db = readAll()
    const now = Date.now()
    let bankId = params.targetBankId
    let banks = [...db.banks]

    if (bankId) {
      banks = banks.map((b) => (b.id === bankId ? { ...b, updatedAt: now } : b))
    } else {
      bankId = uid()
      banks.push({
        id: bankId,
        title: params.title.trim() || '未命名题库',
        tags: params.tags,
        createdAt: now,
        updatedAt: now,
      })
    }

    const existingKeys = new Set(
      db.questions.filter((q) => q.bankId === bankId).map((q) => stemKey(q.stem))
    )

    const addedQuestions: Question[] = []
    let skipped = 0
    for (const pq of params.questions) {
      const k = stemKey(pq.stem)
      if (existingKeys.has(k)) {
        skipped++
        continue
      }
      existingKeys.add(k)
      addedQuestions.push({
        id: uid(),
        bankId,
        type: pq.type,
        stem: pq.stem,
        options: pq.options,
        answer: pq.answer,
        explanation: pq.explanation,
        difficulty: pq.difficulty,
        tags: pq.tags,
        wrongCount: 0,
        createdAt: now,
        updatedAt: now,
      })
    }

    writeAll({
      ...db,
      banks,
      questions: [...db.questions, ...addedQuestions],
    })

    return { bankId, added: addedQuestions.length, skipped }
  },

  // ---- Questions ----
  listAllQuestions(): Question[] {
    return readAll().questions
  },
  listBankQuestions(bankId: string): Question[] {
    return readAll().questions.filter((q) => q.bankId === bankId)
  },
  updateQuestion(id: string, patch: Partial<Question>): void {
    const db = readAll()
    writeAll({
      ...db,
      questions: db.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    })
  },
  bulkUpdateQuestions(updates: Array<{ id: string; patch: Partial<Question> }>): void {
    const map = new Map(updates.map((u) => [u.id, u.patch]))
    const db = readAll()
    writeAll({
      ...db,
      questions: db.questions.map((q) => {
        const p = map.get(q.id)
        return p ? { ...q, ...p } : q
      }),
    })
  },

  // ---- Sessions ----
  listSessions(): Session[] {
    return [...readAll().sessions].sort((a, b) => b.finishedAt - a.finishedAt)
  },
  getSession(id: string): Session | undefined {
    return readAll().sessions.find((s) => s.id === id)
  },
  saveSession(session: Session): void {
    const db = readAll()
    writeAll({
      ...db,
      sessions: [session, ...db.sessions],
    })
  },

  // ---- Drafts ----
  getDraft(sourceKey: string): Draft | undefined {
    return readAll().drafts[sourceKey]
  },
  saveDraft(draft: Draft): void {
    const db = readAll()
    writeAll({
      ...db,
      drafts: { ...db.drafts, [draft.sourceKey]: draft },
    })
  },
  deleteDraft(sourceKey: string): void {
    const db = readAll()
    if (!(sourceKey in db.drafts)) return
    const next = { ...db.drafts }
    delete next[sourceKey]
    writeAll({ ...db, drafts: next })
  },

  // ---- Notes (Local RAG) ----
  listNotes(): NoteDoc[] {
    return [...readAll().notes].sort((a, b) => b.updatedAt - a.updatedAt)
  },
  listAllNoteChunks(): NoteChunk[] {
    return readAll().noteChunks
  },
  importNote(parsed: ParsedNote): { noteId: string; chunkCount: number } {
    const db = readAll()
    const now = Date.now()
    const noteId = uid()
    const note: NoteDoc = {
      id: noteId,
      title: parsed.title,
      tags: parsed.tags,
      chunkCount: parsed.chunks.length,
      createdAt: now,
      updatedAt: now,
    }
    const chunks: NoteChunk[] = parsed.chunks.map((c) => ({
      id: uid(),
      noteId,
      noteTitle: parsed.title,
      headingPath: c.headingPath,
      content: c.content,
      order: c.order,
    }))
    writeAll({
      ...db,
      notes: [note, ...db.notes],
      noteChunks: [...db.noteChunks, ...chunks],
    })
    return { noteId, chunkCount: chunks.length }
  },
  deleteNote(noteId: string): void {
    const db = readAll()
    writeAll({
      ...db,
      notes: db.notes.filter((n) => n.id !== noteId),
      noteChunks: db.noteChunks.filter((c) => c.noteId !== noteId),
    })
  },
}
