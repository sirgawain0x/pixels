import { useRef, useState, useEffect } from 'react'
import type { MusicTrack } from '../../types/timeline'
import { formatTimeMs } from '../../utils/time-format'

type MusicTrackClipProps = {
  musicTrack?: MusicTrack | null
  onRemove: () => void
  onUploadClick: () => void
  isUploading?: boolean
  uploadProgress?: number | null
  inputRef: React.RefObject<HTMLInputElement | null>
}

export default function MusicTrackClip({
  musicTrack,
  onRemove,
  onUploadClick,
  isUploading = false,
  uploadProgress = null,
  inputRef,
}: MusicTrackClipProps) {
  const [isPlaying, setIsPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    if (!musicTrack) {
      audioRef.current?.pause()
      audioRef.current = null
      setIsPlaying(false)
      return
    }
    const audio = new Audio(musicTrack.gatewayUrl)
    audioRef.current = audio
    const handleEnded = () => setIsPlaying(false)
    audio.addEventListener('ended', handleEnded)
    return () => {
      audio.pause()
      audio.removeEventListener('ended', handleEnded)
      audioRef.current = null
      setIsPlaying(false)
    }
  }, [musicTrack?.id])

  const handlePlayStop = () => {
    const audio = audioRef.current
    if (!audio) return
    if (isPlaying) {
      audio.pause()
      audio.currentTime = 0
      setIsPlaying(false)
    } else {
      audio.play().catch(() => setIsPlaying(false))
      setIsPlaying(true)
    }
  }

  const showProgress = isUploading && typeof uploadProgress === 'number'
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-gray-700 bg-gray-800/70 p-3">
      <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm font-medium text-gray-400">Music</span>
      {musicTrack ? (
        <>
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="inline-flex items-center gap-1.5 rounded bg-amber-900/40 px-2 py-1 text-sm text-amber-200"
              title={musicTrack.filename}
            >
              <svg className="h-4 w-4 flex-shrink-0 text-amber-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden>
                <path d="M18 3a1 1 0 0 0-1.196-.98l-10 2A1 1 0 0 0 6 5v9.114A4.369 4.369 0 0 0 5 14c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V7.82l8-1.6v5.894A4.37 4.37 0 0 0 15 12c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V3z" />
              </svg>
              <span className="truncate max-w-[180px]">{musicTrack.filename}</span>
              <span className="text-amber-600/80 text-xs flex-shrink-0">{formatTimeMs(musicTrack.durationMs)}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handlePlayStop}
              className="rounded p-1.5 text-amber-400 hover:bg-gray-700 hover:text-amber-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              aria-label={isPlaying ? 'Stop preview' : 'Play preview'}
            >
              {isPlaying ? (
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={onUploadClick}
              disabled={isUploading}
              className="rounded p-1.5 text-gray-400 hover:bg-gray-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 disabled:opacity-50"
              aria-label="Replace music"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="rounded p-1.5 text-gray-400 hover:bg-gray-700 hover:text-red-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              aria-label="Remove music"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={onUploadClick}
          disabled={isUploading}
          className="flex items-center gap-2 rounded-lg border border-dashed border-gray-600 bg-gray-800/50 px-4 py-2 text-sm text-gray-400 hover:border-cyan-500 hover:bg-gray-800 hover:text-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 disabled:opacity-50 transition-colors"
          aria-label="Upload music"
        >
          {isUploading ? (
            <>
              <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden>
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Uploading…
            </>
          ) : (
            <>
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Upload music
            </>
          )}
        </button>
      )}
      {showProgress && (
        <div className="w-full h-1.5 rounded-full bg-gray-700 overflow-hidden" role="progressbar" aria-valuenow={uploadProgress} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="h-full bg-amber-500 transition-all duration-150 ease-out"
            style={{ width: `${Math.min(100, uploadProgress ?? 0)}%` }}
          />
        </div>
      )}
      </div>
    </div>
  )
}
