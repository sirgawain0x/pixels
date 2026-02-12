import { useState, useCallback } from 'react'
import type { TimelineSegment } from '../../types/timeline'
import type { TimelineState } from '../../types/timeline'
import TimelineClip from './TimelineClip'
import TargetDurationInput from './TargetDurationInput'
import MusicTrackClip from './MusicTrackClip'
import TimelineRuler from './TimelineRuler'
import { getTotalDurationMs } from '../../types/timeline'
import { cn } from '../../lib/utils'

type TimelineProps = {
  state: TimelineState
  onReorder: (fromIndex: number, toIndex: number) => void
  onRemoveSegment: (id: string) => void
  onTargetDurationChange: (seconds: number) => void
  onMusicUploadClick?: () => void
  onMusicRemove?: () => void
  onSegmentTrim?: (segmentId: string, trimStartMs: number, trimDurationMs: number) => void
  onClearSegmentTrim?: (segmentId: string) => void
  isMusicUploading?: boolean
  musicUploadProgress?: number | null
  musicInputRef?: React.RefObject<HTMLInputElement | null>
  className?: string
}

export default function Timeline({
  state,
  onReorder,
  onRemoveSegment,
  onTargetDurationChange,
  onMusicUploadClick,
  onMusicRemove,
  onSegmentTrim,
  onClearSegmentTrim,
  isMusicUploading = false,
  musicUploadProgress = null,
  musicInputRef,
  className,
}: TimelineProps) {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const totalMs = getTotalDurationMs(state.segments)

  const handleDragStart = useCallback((index: number) => {
    setDraggedIndex(index)
  }, [])

  const handleDrop = useCallback(
    (toIndex: number) => {
      if (draggedIndex === null) return
      if (draggedIndex !== toIndex) onReorder(draggedIndex, toIndex)
      setDraggedIndex(null)
    },
    [draggedIndex, onReorder]
  )

  const handleDragEnd = useCallback(() => {
    setDraggedIndex(null)
  }, [])

  return (
    <div
      className={cn('rounded-xl border border-gray-800 bg-gray-800/50 p-4', className)}
      onDragEnd={handleDragEnd}
    >
      <h3 className="text-sm font-semibold text-gray-300 mb-3">Timeline</h3>
      <div className="mb-4">
        <MusicTrackClip
          musicTrack={state.musicTrack}
          onRemove={onMusicRemove ?? (() => {})}
          onUploadClick={onMusicUploadClick ?? (() => {})}
          isUploading={isMusicUploading}
          uploadProgress={musicUploadProgress}
          inputRef={musicInputRef ?? { current: null }}
        />
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        {state.segments.map((segment: TimelineSegment, index: number) => (
          <TimelineClip
            key={segment.id}
            segment={segment}
            index={index}
            isDragging={draggedIndex === index}
            onRemove={onRemoveSegment}
            onDragStart={handleDragStart}
            onDragOver={() => {}}
            onDrop={handleDrop}
          />
        ))}
      </div>
      <TargetDurationInput
        valueSeconds={state.targetDurationSeconds}
        onChange={onTargetDurationChange}
        totalDurationMs={totalMs}
      />
      <TimelineRuler
        segments={state.segments}
        musicTrack={state.musicTrack}
        targetDurationSeconds={state.targetDurationSeconds}
        onSegmentTrim={onSegmentTrim ?? undefined}
        onClearSegmentTrim={onClearSegmentTrim ?? undefined}
      />
    </div>
  )
}
