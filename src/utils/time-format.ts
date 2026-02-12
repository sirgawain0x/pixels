/**
 * Time formatting utilities adapted from videoeditor.
 * All functions accept duration in milliseconds unless noted.
 */

export const FPS = 30

/** m:ss - compact format for durations */
export const formatTimeMs = (ms: number): string => {
  const sec = Math.floor(ms / 1000)
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

/** HH:MM:SS.mmm - professional timestamp format */
export const formatTimestampMs = (ms: number): string => {
  const totalMs = Math.max(0, Math.round(ms))
  const hours = Math.floor(totalMs / 3600000)
  const minutes = Math.floor((totalMs % 3600000) / 60000)
  const seconds = Math.floor((totalMs % 60000) / 1000)
  const milliseconds = totalMs % 1000

  const h = hours.toString().padStart(2, '0')
  const m = minutes.toString().padStart(2, '0')
  const s = seconds.toString().padStart(2, '0')
  const ms3 = milliseconds.toString().padStart(3, '0')

  return hours > 0 ? `${h}:${m}:${s}.${ms3}` : `${m}:${s}.${ms3}`
}

/** mm:ss or HH:MM:SS - for ruler labels, compact for short durations */
export const formatRulerMarkMs = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  const m = minutes.toString().padStart(2, '0')
  const s = seconds.toString().padStart(2, '0')

  if (hours > 0) {
    const h = hours.toString().padStart(2, '0')
    return `${h}:${m}:${s}`
  }
  return `${m}:${s}`
}

/** mm:ss:ff - frame notation for timeline */
export const formatFrameLabelMs = (ms: number): string => {
  const totalFrames = Math.round((ms / 1000) * FPS)
  const seconds = Math.floor(totalFrames / FPS)
  const frames = totalFrames % FPS
  const m = Math.floor((seconds % 3600) / 60)
    .toString()
    .padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  const ff = frames.toString().padStart(2, '0')
  return `${m}:${s}:${ff}`
}

/**
 * Compute nice tick intervals for a time ruler.
 * Returns step in ms for generating ruler marks.
 */
export const getRulerTickStep = (maxDurationMs: number, minTicks = 4, maxTicks = 10): number => {
  const maxSec = maxDurationMs / 1000
  const niceStepsSec = [1, 2, 5, 10, 15, 30, 60, 120, 300]
  for (const stepSec of niceStepsSec) {
    const count = maxSec / stepSec
    if (count >= minTicks && count <= maxTicks) return stepSec * 1000
    if (count <= maxTicks) return stepSec * 1000
  }
  return Math.max(1000, Math.floor(maxDurationMs / maxTicks / 1000) * 1000)
}

/**
 * Parse user time input. Supports:
 * - mm:ss.ms, mm:ss
 * - ss.ms, ss
 * - 120f (frame number at FPS)
 * Returns milliseconds or null if invalid.
 */
export const parseTimeToMs = (input: string): number | null => {
  const s = input.trim()
  if (!s) return null

  try {
    if (s.endsWith('f') || s.endsWith('F')) {
      const frameNum = parseInt(s.slice(0, -1), 10)
      if (Number.isNaN(frameNum)) return null
      return (frameNum / FPS) * 1000
    }

    if (s.includes(':')) {
      const parts = s.split(':')
      if (parts.length === 2) {
        const [min, secPart] = parts
        const minutes = parseInt(min, 10)
        let seconds: number
        if (secPart.includes('.')) {
          const [sec, ms] = secPart.split('.')
          seconds = parseInt(sec, 10) + parseFloat(`0.${ms}`)
        } else {
          seconds = parseFloat(secPart)
        }
        if (Number.isNaN(minutes) || Number.isNaN(seconds)) return null
        return (minutes * 60 + seconds) * 1000
      }
      if (parts.length === 3) {
        const [h, m, secPart] = parts
        const hours = parseInt(h, 10)
        const minutes = parseInt(m, 10)
        let seconds: number
        if (secPart.includes('.')) {
          const [sec, ms] = secPart.split('.')
          seconds = parseInt(sec, 10) + parseFloat(`0.${ms}`)
        } else {
          seconds = parseFloat(secPart)
        }
        if (Number.isNaN(hours) || Number.isNaN(minutes) || Number.isNaN(seconds)) return null
        return (hours * 3600 + minutes * 60 + seconds) * 1000
      }
    }

    const asFloat = parseFloat(s)
    if (Number.isNaN(asFloat)) return null
    return asFloat * 1000
  } catch {
    return null
  }
}
