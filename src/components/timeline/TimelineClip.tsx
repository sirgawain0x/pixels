import type { TimelineSegment } from '../../types/timeline'
import { cn } from '../../lib/utils'

type TimelineClipProps = {
  segment: TimelineSegment
  index: number
  isDragging?: boolean
  onRemove: (id: string) => void
  onDragStart: (index: number) => void
  onDragOver: (index: number) => void
  onDrop: (toIndex: number) => void
}

export default function TimelineClip({
  segment,
  index,
  isDragging = false,
  onRemove,
  onDragStart,
  onDragOver,
  onDrop,
}: TimelineClipProps) {
  const durationSec = (segment.durationMs / 1000).toFixed(1)

  const handleKeyDown = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onRemove(id)
    }
  }

  return (
    <div
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        onDragOver(index)
      }}
      onDrop={(e) => {
        e.preventDefault()
        onDrop(index)
      }}
      className={cn(
        'flex items-center gap-2 rounded-lg border border-gray-700 bg-gray-800 p-2 min-w-[120px] cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-50'
      )}
      role="button"
      tabIndex={0}
      aria-label={`Segment ${index + 1}, ${durationSec} seconds. Press Enter to remove.`}
      onKeyDown={(e) => handleKeyDown(e, segment.id)}
    >
      <div className="h-12 w-20 flex-shrink-0 overflow-hidden rounded bg-black">
        {segment.thumbnail ? (
          <img src={segment.thumbnail} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-gray-600 text-xs">clip</div>
        )}
      </div>
      <span className="text-sm text-gray-300">{durationSec}s</span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onRemove(segment.id)
        }}
        className="ml-auto rounded p-1 text-gray-400 hover:bg-gray-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
        aria-label="Remove segment"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  )
}
