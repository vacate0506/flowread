import { useSyncExternalStore } from 'react'
import type { Article } from '../types'
import { plainText } from './utils'

export type SpeechStatus = 'idle' | 'playing' | 'paused'

export interface SpeechState {
  articleId?: string
  articleTitle?: string
  status: SpeechStatus
  supported: boolean
  error?: string
}

const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
let state: SpeechState = { status: 'idle', supported }
const listeners = new Set<() => void>()
let queue: SpeechSynthesisUtterance[] = []

function emit(): void {
  for (const listener of listeners) listener()
}

function setState(next: SpeechState): void {
  state = next
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): SpeechState {
  return state
}

/** Reactive speech-synthesis state shared by every "listen" button. */
export function useSpeechState(): SpeechState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

function detectLanguage(text: string): string {
  const len = Math.max(1, text.length)
  const kana = (text.match(/[\u3040-\u30ff]/g) ?? []).length
  if (kana > len * 0.06) return 'ja-JP'
  const hangul = (text.match(/[\uac00-\ud7af]/g) ?? []).length
  if (hangul > len * 0.1) return 'ko-KR'
  const cjk = (text.match(/[\u3400-\u9fff]/g) ?? []).length
  if (cjk > len * 0.15) return 'zh-CN'
  return 'en-US'
}

function chunkText(text: string, maxLength = 220): string[] {
  const sentences = text.match(/[^。！？.!?\n]+[。！？.!?]?/g) ?? [text]
  const chunks: string[] = []
  let current = ''
  for (const sentence of sentences) {
    const trimmed = sentence.trim()
    if (!trimmed) continue
    if (current && current.length + trimmed.length > maxLength) {
      chunks.push(current)
      current = ''
    }
    if (trimmed.length > maxLength) {
      for (let index = 0; index < trimmed.length; index += maxLength) {
        chunks.push(trimmed.slice(index, index + maxLength))
      }
    } else {
      current += trimmed
    }
  }
  if (current) chunks.push(current)
  return chunks.slice(0, 120)
}

function articleText(article: Article): string {
  const html = article.extractedHtml ?? article.contentHtml
  const text = plainText(html)
  return `${article.title}。${text}`.slice(0, 30_000)
}

let activeSession = 0

/** Start reading an article aloud, or stop it if it is already playing. Returns false if unsupported. */
export function toggleSpeech(article: Article): boolean {
  if (!supported) {
    setState({ status: 'idle', supported: false, error: 'unsupported' })
    return false
  }
  if (state.articleId === article.id && state.status === 'playing') {
    stopSpeech()
    return true
  }
  return startSpeech(article)
}

export function startSpeech(article: Article): boolean {
  if (!supported) {
    setState({ status: 'idle', supported: false, error: 'unsupported' })
    return false
  }
  const session = ++activeSession
  window.speechSynthesis.cancel()
  queue = []
  const text = articleText(article).trim()
  if (!text) return false

  const lang = detectLanguage(text)
  const chunks = chunkText(text)
  queue = chunks.map((chunk) => {
    const utterance = new SpeechSynthesisUtterance(chunk)
    utterance.lang = lang
    utterance.rate = 1
    return utterance
  })
  const total = queue.length
  queue.forEach((utterance, index) => {
    utterance.onend = () => {
      if (session !== activeSession) return
      if (index === total - 1) {
        queue = []
        setState({ status: 'idle', supported })
      }
    }
    utterance.onerror = (event) => {
      if (session !== activeSession) return
      if (event.error === 'canceled' || event.error === 'interrupted') return
      window.speechSynthesis.cancel()
      queue = []
      setState({ status: 'idle', supported, error: event.error || 'error' })
    }
  })

  setState({ articleId: article.id, articleTitle: article.title, status: 'playing', supported })
  for (const utterance of queue) window.speechSynthesis.speak(utterance)
  return true
}

export function pauseSpeech(): void {
  if (!supported || state.status !== 'playing') return
  window.speechSynthesis.pause()
  setState({ ...state, status: 'paused' })
}

export function resumeSpeech(): void {
  if (!supported || state.status !== 'paused') return
  window.speechSynthesis.resume()
  setState({ ...state, status: 'playing' })
}

export function stopSpeech(): void {
  activeSession += 1
  if (!supported) return
  window.speechSynthesis.cancel()
  queue = []
  setState({ status: 'idle', supported })
}
