export type TimelineSegment = {
  id: string
  /** lens:// URI for the video clip in Grove */
  uri: string
  /** Gateway URL for fetching the video (used for export) */
  gatewayUrl: string
  durationMs: number
  /** Data URL or gateway URL for thumbnail display */
  thumbnail?: string
  /** lens:// URI for thumbnail in Grove (for manifest persistence) */
  thumbnailUri?: string
  /** Trim: start offset in ms (crop from beginning) */
  trimStartMs?: number
  /** Trim: duration to use in ms (crop from end if less than remaining) */
  trimDurationMs?: number
}

export type MusicTrack = {
  id: string
  /** lens:// URI for the music file in Grove */
  uri: string
  /** Gateway URL for fetching the music (used for export) */
  gatewayUrl: string
  durationMs: number
  /** Original filename for display */
  filename: string
}

export type TimelineState = {
  segments: TimelineSegment[]
  musicTrack?: MusicTrack
  targetDurationSeconds: number
}

/** Manifest format stored as JSON in Grove */
export type TimelineManifest = {
  segments: Array<{
    id: string
    uri: string
    durationMs: number
    thumbnailUri?: string
    trimStartMs?: number
    trimDurationMs?: number
  }>
  musicTrack?: {
    id: string
    uri: string
    durationMs: number
    filename: string
  }
  targetDurationSeconds: number
}

export function getSegmentDurationMs(seg: TimelineSegment): number {
  if (seg.trimDurationMs != null) return seg.trimDurationMs
  if (seg.trimStartMs != null) return Math.max(0, seg.durationMs - seg.trimStartMs)
  return seg.durationMs
}

export function timelineStateToManifest(state: TimelineState): TimelineManifest {
  return {
    segments: state.segments.map((s) => ({
      id: s.id,
      uri: s.uri,
      durationMs: s.durationMs,
      thumbnailUri: s.thumbnailUri,
      trimStartMs: s.trimStartMs,
      trimDurationMs: s.trimDurationMs,
    })),
    musicTrack: state.musicTrack
      ? {
          id: state.musicTrack.id,
          uri: state.musicTrack.uri,
          durationMs: state.musicTrack.durationMs,
          filename: state.musicTrack.filename,
        }
      : undefined,
    targetDurationSeconds: state.targetDurationSeconds,
  }
}

export function manifestToTimelineState(
  manifest: TimelineManifest,
  resolveUri: (uri: string) => string
): TimelineState {
  return {
    segments: manifest.segments.map((s) => ({
      id: s.id,
      uri: s.uri,
      gatewayUrl: resolveUri(s.uri),
      durationMs: s.durationMs,
      thumbnail: s.thumbnailUri ? resolveUri(s.thumbnailUri) : undefined,
      thumbnailUri: s.thumbnailUri,
      trimStartMs: s.trimStartMs,
      trimDurationMs: s.trimDurationMs,
    })),
    musicTrack: manifest.musicTrack
      ? {
          id: manifest.musicTrack.id,
          uri: manifest.musicTrack.uri,
          gatewayUrl: resolveUri(manifest.musicTrack.uri),
          durationMs: manifest.musicTrack.durationMs,
          filename: manifest.musicTrack.filename,
        }
      : undefined,
    targetDurationSeconds: manifest.targetDurationSeconds,
  }
}

export const TIMELINE_ACTIONS = {
  ADD_SEGMENT: 'ADD_SEGMENT',
  REMOVE_SEGMENT: 'REMOVE_SEGMENT',
  REORDER_SEGMENTS: 'REORDER_SEGMENTS',
  SET_TARGET_DURATION: 'SET_TARGET_DURATION',
  SET_MUSIC_TRACK: 'SET_MUSIC_TRACK',
  REMOVE_MUSIC_TRACK: 'REMOVE_MUSIC_TRACK',
  UPDATE_SEGMENT_TRIM: 'UPDATE_SEGMENT_TRIM',
  LOAD_TIMELINE: 'LOAD_TIMELINE',
} as const

export type TimelineAction =
  | { type: 'ADD_SEGMENT'; payload: TimelineSegment }
  | { type: 'REMOVE_SEGMENT'; payload: { id: string } }
  | { type: 'REORDER_SEGMENTS'; payload: { fromIndex: number; toIndex: number } }
  | { type: 'SET_TARGET_DURATION'; payload: number }
  | { type: 'SET_MUSIC_TRACK'; payload: MusicTrack }
  | { type: 'REMOVE_MUSIC_TRACK' }
  | { type: 'UPDATE_SEGMENT_TRIM'; payload: { id: string; trimStartMs?: number; trimDurationMs?: number } }
  | { type: 'LOAD_TIMELINE'; payload: TimelineState }

export const initialTimelineState: TimelineState = {
  segments: [],
  targetDurationSeconds: 0,
}

export function timelineReducer(state: TimelineState, action: TimelineAction): TimelineState {
  switch (action.type) {
    case 'ADD_SEGMENT':
      return { ...state, segments: [...state.segments, action.payload] }
    case 'REMOVE_SEGMENT':
      return { ...state, segments: state.segments.filter((s) => s.id !== action.payload.id) }
    case 'REORDER_SEGMENTS': {
      const { fromIndex, toIndex } = action.payload
      const next = [...state.segments]
      const [removed] = next.splice(fromIndex, 1)
      if (!removed) return state
      next.splice(toIndex, 0, removed)
      return { ...state, segments: next }
    }
    case 'SET_TARGET_DURATION':
      return { ...state, targetDurationSeconds: Math.max(0, action.payload) }
    case 'SET_MUSIC_TRACK':
      return { ...state, musicTrack: action.payload }
    case 'REMOVE_MUSIC_TRACK':
      return { ...state, musicTrack: undefined }
    case 'UPDATE_SEGMENT_TRIM': {
      const { id, trimStartMs, trimDurationMs } = action.payload
      return {
        ...state,
        segments: state.segments.map((s) =>
          s.id === id ? { ...s, trimStartMs, trimDurationMs } : s
        ),
      }
    }
    case 'LOAD_TIMELINE':
      return action.payload
    default:
      return state
  }
}

export function getTotalDurationMs(segments: TimelineSegment[]): number {
  return segments.reduce((acc, s) => acc + getSegmentDurationMs(s), 0)
}
