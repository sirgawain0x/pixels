import { useCallback, useMemo, useState } from 'react'
import type { TimelineSegment, MusicTrack } from '../../types/timeline'
import { getSegmentDurationMs } from '../../types/timeline'
import { formatTimeMs, formatRulerMarkMs, getRulerTickStep } from '../../utils/time-format'

type TimelineRulerProps = {
  segments: TimelineSegment[]
  musicTrack?: MusicTrack | null
  targetDurationSeconds: number
  onSegmentTrim?: (segmentId: string, trimStartMs: number, trimDurationMs: number) => void
  onClearSegmentTrim?: (segmentId: string) => void
}

export default function TimelineRuler({
  segments,
  musicTrack,
  targetDurationSeconds,
  onSegmentTrim,
  onClearSegmentTrim,
}: TimelineRulerProps) {
  const totalSegmentMs = segments.reduce((acc, s) => acc + getSegmentDurationMs(s), 0)
  const musicDurationMs = musicTrack?.durationMs ?? 0
  const maxDurationMs = Math.max(
    targetDurationSeconds * 1000,
    totalSegmentMs,
    musicDurationMs,
    1000
  )
  const [editingSegmentId, setEditingSegmentId] = useState<string | null>(null)

  const toPercent = useCallback(
    (ms: number) => (ms / maxDurationMs) * 100,
    [maxDurationMs]
  )

  const rulerTicks = useMemo(() => {
    const stepMs = getRulerTickStep(maxDurationMs)
    const ticks: { ms: number; pct: number }[] = []
    for (let t = 0; t <= maxDurationMs; t += stepMs) {
      ticks.push({ ms: t, pct: (t / maxDurationMs) * 100 })
    }
    if (ticks.length > 0 && ticks[ticks.length - 1].ms < maxDurationMs) {
      ticks.push({ ms: maxDurationMs, pct: 100 })
    }
    return ticks
  }, [maxDurationMs])

  let offsetMs = 0
  const segmentBlocks = segments.map((seg) => {
    const durationMs = getSegmentDurationMs(seg)
    const startPct = toPercent(offsetMs)
    const widthPct = toPercent(durationMs)
    offsetMs += durationMs
    return { ...seg, startPct, widthPct, displayDurationMs: durationMs }
  })

  if (segmentBlocks.length === 0 && !musicTrack) return null

  return (
    <div className="rounded-lg border border-gray-700 bg-gray-800/50 p-3 space-y-3">
      <h4 className="text-xs font-medium text-gray-400 uppercase tracking-wider">Timeline</h4>
      <div className="space-y-2">
        {musicTrack && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-amber-400 w-12">Music</span>
            <div className="flex-1 h-6 rounded bg-gray-700 overflow-hidden relative">
              <div
                className="absolute inset-y-0 left-0 bg-amber-600/60 rounded"
                style={{ width: `${toPercent(musicDurationMs)}%` }}
              />
            </div>
            <span className="text-xs text-gray-500 tabular-nums">{formatTimeMs(musicDurationMs)}</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <span className="text-xs text-cyan-400 w-12">Video</span>
          <div className="flex-1 h-8 rounded bg-gray-800 overflow-hidden relative">
            {segmentBlocks.map((block, i) => (
              <div
                key={block.id}
                className="absolute top-1 bottom-1 rounded overflow-hidden group"
                style={{
                  left: `${block.startPct}%`,
                  width: `${block.widthPct}%`,
                  minWidth: 4,
                }}
              >
                <div className="absolute inset-0 bg-cyan-700/70 hover:bg-cyan-600/80 transition-colors flex items-center justify-center">
                  {block.thumbnail && (
                    <img src={block.thumbnail} alt="" className="absolute inset-0 w-full h-full object-cover opacity-60" />
                  )}
                  <span className="relative text-[10px] font-medium text-white drop-shadow">
                    {formatTimeMs(block.displayDurationMs)}
                  </span>
                </div>
                {onSegmentTrim && block.durationMs > 500 && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingSegmentId((id) => (id === block.id ? null : block.id))
                    }
                    className="absolute right-0.5 top-1/2 -translate-y-1/2 w-4 h-4 rounded bg-gray-900/80 opacity-0 group-hover:opacity-100 hover:bg-cyan-500 text-white flex items-center justify-center text-[10px]"
                    aria-label="Trim segment"
                  >
                    ✂
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="relative flex w-full py-1">
          {rulerTicks.map(({ ms, pct }) => (
            <div
              key={ms}
              className="absolute flex flex-col items-center -translate-x-1/2"
              style={{ left: `${pct}%` }}
            >
              <div className="w-px h-1.5 bg-gray-600" />
              <span className="text-[10px] text-gray-500 tabular-nums mt-0.5">
                {formatRulerMarkMs(ms)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {editingSegmentId && onSegmentTrim && (() => {
        const seg = segments.find((s) => s.id === editingSegmentId)
        if (!seg) return null
        const trimStart = seg.trimStartMs ?? 0
        const trimDur = seg.trimDurationMs ?? Math.max(0, seg.durationMs - trimStart)
        return (
          <div className="pt-2 border-t border-gray-700 space-y-2">
            <span className="text-xs text-gray-400">Trim segment</span>
            <div className="flex flex-wrap gap-3 items-center">
              <label className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500">Start</span>
                <input
                  type="number"
                  min={0}
                  max={seg.durationMs - 100}
                  step={100}
                  value={Math.round(trimStart)}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(seg.durationMs - 100, Number(e.target.value)))
                    onSegmentTrim(seg.id, v, Math.min(trimDur, seg.durationMs - v))
                  }}
                  className="w-20 rounded bg-gray-700 px-2 py-1 text-xs"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500">Duration</span>
                <input
                  type="number"
                  min={100}
                  max={seg.durationMs - trimStart}
                  step={100}
                  value={Math.round(trimDur)}
                  onChange={(e) => {
                    const v = Math.max(100, Math.min(seg.durationMs - trimStart, Number(e.target.value)))
                    onSegmentTrim(seg.id, trimStart, v)
                  }}
                  className="w-20 rounded bg-gray-700 px-2 py-1 text-xs"
                />
              </label>
              {onClearSegmentTrim && (
                <button
                  type="button"
                  onClick={() => {
                    onClearSegmentTrim(seg.id)
                    setEditingSegmentId(null)
                  }}
                  className="text-xs text-cyan-400 hover:text-cyan-300"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingSegmentId(null)}
                className="text-xs text-gray-500 hover:text-gray-400"
              >
                Done
              </button>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
