import { shuffle } from './util'
import type { Question } from './types'

export const WRONG_BANK_ID = '__wrong__'
export const FAV_BANK_ID = '__fav__'
export const REVIEW_BANK_ID = '__review__'

export type DrawMode = 'random' | 'unseen' | 'weak'

export const DRAW_MODE_LABEL: Record<DrawMode, string> = {
  random: '随机',
  unseen: '优先没做过',
  weak: '优先错题',
}

export function uid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

/** 归一化题干，用于同库去重 */
export function stemKey(stem: string): string {
  return stem.replace(/\s+/g, '').replace(/[，。；、,.;:：!！?？]/g, '').toLowerCase()
}

/**
 * 从题目池里抽题：
 * random：纯随机；unseen：没做过的排前面；weak：错过的排前面。
 */
export function drawQuestions(pool: Question[], mode: DrawMode, limit = 50): Question[] {
  if (mode === 'random') return shuffle(pool).slice(0, limit)

  if (mode === 'unseen') {
    const unseen = shuffle(pool.filter((q) => (q.seenCount ?? 0) === 0))
    const seen = shuffle(pool.filter((q) => (q.seenCount ?? 0) > 0))
    return [...unseen, ...seen].slice(0, limit)
  }

  // weak：按错题次数降序，同次数随机
  const weak = shuffle(pool.filter((q) => q.wrongCount > 0)).sort((a, b) => b.wrongCount - a.wrongCount)
  const rest = shuffle(pool.filter((q) => q.wrongCount === 0))
  return [...weak, ...rest].slice(0, limit)
}
