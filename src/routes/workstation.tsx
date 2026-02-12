import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createBroadcast, createPlayer } from "@daydreamlive/browser"
import { useAccount, useWriteContract } from 'wagmi'
import { createLiveSession, deleteLiveStream } from '../utils/daydream.server'
import { endSessionRecord, recordSessionPayment } from '../utils/live-session.server'
import { getPaymentConfig } from '../lib/payment-config'
import { getOrCreateMediaLibrary, addTimelineToLibrary } from '../utils/media-library.server'
import { useRef, useState, useReducer, useCallback, useEffect } from 'react'
import type { TimelineSegment, MusicTrack } from '../types/timeline'
import { timelineReducer, initialTimelineState } from '../types/timeline'
import Timeline from '../components/timeline/Timeline'
import { uploadFileToGrove, uploadJsonToGrove, resolveGroveUri } from '../utils/grove.client'
import {
  timelineStateToManifest,
  manifestToTimelineState,
  type TimelineManifest,
} from '../types/timeline'

export const Route = createFileRoute('/workstation')({
  component: Workstation,
})

type SessionRefs = {
  broadcast: ReturnType<typeof createBroadcast>
  player: ReturnType<typeof createPlayer>
  mediaStream: MediaStream
  streamId: string
  startedAt: number
}

const getBlobDurationMs = (blob: Blob): Promise<number> => {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve((video.duration ?? 0) * 1000)
    }
    video.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load blob for duration'))
    }
    video.src = url
  })
}

const getAudioBlobDurationMs = (blob: Blob): Promise<number> => {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const audio = new Audio()
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve((audio.duration ?? 0) * 1000)
    }
    audio.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load audio for duration'))
    }
    audio.src = url
  })
}

const ACCEPTED_AUDIO_TYPES = 'audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/x-m4a,.mp3,.wav,.ogg,.m4a'

const ERC20_TRANSFER_ABI = [
  {
    name: 'transfer',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address', internalType: 'address' },
      { name: 'amount', type: 'uint256', internalType: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool', internalType: 'bool' }],
  },
] as const

const captureThumbnail = (videoEl: HTMLVideoElement): string | undefined => {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = videoEl.videoWidth
    canvas.height = videoEl.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    ctx.drawImage(videoEl, 0, 0)
    return canvas.toDataURL('image/jpeg', 0.6)
  } catch {
    return undefined
  }
}

function Workstation() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const sessionRef = useRef<SessionRefs | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordedChunksRef = useRef<Blob[]>([])
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle')
  const [isRecording, setIsRecording] = useState(false)
  const [recordingDurationMs, setRecordingDurationMs] = useState(0)
  const recordingStartRef = useRef<number>(0)
  const recordingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [timelineState, dispatchTimeline] = useReducer(timelineReducer, initialTimelineState)
  const [loadUriInput, setLoadUriInput] = useState('')
  const [savedTimelineUri, setSavedTimelineUri] = useState<string | null>(null)
  const [exportedVideoUri, setExportedVideoUri] = useState<string | null>(null)
  const [isMusicUploading, setIsMusicUploading] = useState(false)
  const [musicUploadProgress, setMusicUploadProgress] = useState<number | null>(null)
  const [isMounted, setIsMounted] = useState(false)
  const musicInputRef = useRef<HTMLInputElement>(null)
  const musicAudioRef = useRef<HTMLAudioElement | null>(null)
  const [unpaidSession, setUnpaidSession] = useState<{
    streamId: string
    amountUsdc6: string
    durationMinutes: number
  } | null>(null)

  const { address } = useAccount()
  const paymentConfig = getPaymentConfig()
  const queryClient = useQueryClient()
  const {
    writeContract,
    data: paymentTxHash,
    isPending: isPaymentPending,
    isSuccess: isPaymentSuccess,
    reset: resetPayment,
  } = useWriteContract()
  const { data: mediaLibrary, isLoading: isLibraryLoading } = useQuery({
    queryKey: ['media-library', address ?? ''],
    queryFn: () => getOrCreateMediaLibrary({ data: address! }),
    enabled: Boolean(address),
  })

  useEffect(() => {
    setIsMounted(true)
  }, [])

  useEffect(() => {
    if (!paymentTxHash || !unpaidSession) return
    recordSessionPayment({
      data: { streamId: unpaidSession.streamId, paymentTxHash },
    }).then(() => {
      setUnpaidSession(null)
      resetPayment()
    })
  }, [paymentTxHash, unpaidSession, resetPayment])

  useEffect(() => {
    if (!timelineState.musicTrack) {
      if (musicAudioRef.current) {
        musicAudioRef.current.pause()
        musicAudioRef.current.src = ''
      }
      musicAudioRef.current = null
      return
    }
    const audio = new Audio(timelineState.musicTrack.gatewayUrl)
    musicAudioRef.current = audio
    return () => {
      audio.pause()
      audio.src = ''
      musicAudioRef.current = null
    }
  }, [timelineState.musicTrack?.id])

  const startLive = useMutation({
    mutationFn: async () => {
      if (!address) return
      setStatus('connecting')
      const { whipUrl, streamId } = await createLiveSession({ data: address })

      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true })

      const proxiedWhipUrl = whipUrl.replace('https://ai.livepeer.com', `${window.location.origin}/livepeer-ai`)

      const broadcast = createBroadcast({ whipUrl: proxiedWhipUrl, stream: mediaStream })
      await broadcast.connect()

      const rawWhepUrl = broadcast.whepUrl ?? proxiedWhipUrl.replace('whip', 'whep')
      const proxiedWhepUrl = rawWhepUrl.replace('https://ai.livepeer.com', `${window.location.origin}/livepeer-ai`)

      const player = createPlayer(proxiedWhepUrl)
      await player.connect()

      if (videoRef.current) {
        player.attachTo(videoRef.current)
      }

      sessionRef.current = { broadcast, player, mediaStream, streamId, startedAt: Date.now() }
      setStatus('live')
    },
    onError: (err) => {
      console.error("Failed to start session:", err)
      setStatus('idle')
    }
  })

  const handleStopLive = async () => {
    const session = sessionRef.current
    if (!session) return

    const durationMs = Date.now() - session.startedAt
    const durationMinutes = Math.ceil(durationMs / 60_000) || 1

    try {
      await deleteLiveStream({ data: session.streamId })
    } catch (err) {
      console.error("Failed to delete stream:", err)
    }

    try {
      await session.broadcast.stop()
    } catch {
      // Ignore CORS failure - stream already deleted server-side
    }

    session.player.stop()
    session.mediaStream.getTracks().forEach((track) => track.stop())
    sessionRef.current = null
    setStatus('idle')

    const endResult = await endSessionRecord({
      data: { streamId: session.streamId, durationMinutes },
    })
    if (endResult.amountExpectedUsdc6 && paymentConfig) {
      setUnpaidSession({
        streamId: session.streamId,
        amountUsdc6: endResult.amountExpectedUsdc6,
        durationMinutes,
      })
    }
  }

  const handleStartRecording = useCallback(() => {
    const videoEl = videoRef.current
    if (!videoEl || status !== 'live') return
    try {
      const audio = musicAudioRef.current
      if (audio) {
        audio.currentTime = 0
        audio.play().catch(() => {})
      }
      const stream = videoEl.captureStream()
      if (!stream) return
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm'
      const recorder = new MediaRecorder(stream)
      recordedChunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data)
      }
      recorder.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: mime })
        if (blob.size === 0) {
          setIsRecording(false)
          return
        }
        let durationMs = 0
        try {
          durationMs = await getBlobDurationMs(blob)
        } catch {
          durationMs = Date.now() - recordingStartRef.current
        }
        const thumbnailDataUrl = captureThumbnail(videoEl)

        try {
          const videoFile = new File([blob], `segment-${Date.now()}.webm`, { type: mime })
          const { uri, gatewayUrl } = await uploadFileToGrove(videoFile)

          let thumbnail: string | undefined
          let thumbnailUri: string | undefined
          if (thumbnailDataUrl) {
            const thumbRes = await fetch(thumbnailDataUrl)
            const thumbBlob = await thumbRes.blob()
            const thumbFile = new File([thumbBlob], 'thumb.jpg', { type: 'image/jpeg' })
            const thumbResult = await uploadFileToGrove(thumbFile)
            thumbnail = thumbResult.gatewayUrl
            thumbnailUri = thumbResult.uri
          }

          const segment: TimelineSegment = {
            id: crypto.randomUUID(),
            uri,
            gatewayUrl,
            durationMs,
            thumbnail,
            thumbnailUri,
          }
          dispatchTimeline({ type: 'ADD_SEGMENT', payload: segment })
        } catch (err) {
          console.error('Failed to upload segment to Grove:', err)
        } finally {
          setIsRecording(false)
          setRecordingDurationMs(0)
          if (recordingIntervalRef.current) {
            clearInterval(recordingIntervalRef.current)
            recordingIntervalRef.current = null
          }
        }
      }
      mediaRecorderRef.current = recorder
      recorder.start(200)
      recordingStartRef.current = Date.now()
      setRecordingDurationMs(0)
      recordingIntervalRef.current = setInterval(() => {
        setRecordingDurationMs(Date.now() - recordingStartRef.current)
      }, 100)
      setIsRecording(true)
    } catch (err) {
      console.error('Failed to start recording:', err)
    }
  }, [status])

  const handleStopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current
    if (!recorder || recorder.state === 'inactive') return
    const audio = musicAudioRef.current
    if (audio) {
      audio.pause()
      audio.currentTime = 0
    }
    recorder.stop()
    mediaRecorderRef.current = null
  }, [])

  const exportVideo = useMutation({
    mutationFn: async () => {
      const { segments, musicTrack, targetDurationSeconds } = timelineState
      if (segments.length === 0 || targetDurationSeconds <= 0) {
        throw new Error('Add segments and set music video length first')
      }
      const formData = new FormData()
      formData.set('targetDurationSeconds', String(targetDurationSeconds))
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i]
        const res = await fetch(seg.gatewayUrl)
        if (!res.ok) throw new Error(`Failed to fetch segment ${i + 1} from Grove`)
        const blob = await res.blob()
        formData.set(`segment-${i}`, blob, `segment-${i}.webm`)
        if (seg.trimStartMs != null && seg.trimStartMs > 0) {
          formData.set(`segment-${i}-trimStart`, String(seg.trimStartMs))
        }
        if (seg.trimDurationMs != null && seg.trimDurationMs < seg.durationMs) {
          formData.set(`segment-${i}-trimDuration`, String(seg.trimDurationMs))
        }
      }
      if (musicTrack) {
        const musicRes = await fetch(musicTrack.gatewayUrl)
        if (!musicRes.ok) throw new Error('Failed to fetch music from Grove')
        const musicBlob = await musicRes.blob()
        const ext = musicTrack.filename.split('.').pop() ?? 'mp3'
        formData.set('music', musicBlob, `music.${ext}`)
      }
      const res = await fetch('/api/export-video', { method: 'POST', body: formData })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? `Export failed: ${res.status}`)
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'creative-pixels-export.mp4'
      a.click()
      URL.revokeObjectURL(url)

      try {
        const mp4File = new File([blob], 'creative-pixels-export.mp4', { type: 'video/mp4' })
        const { uri, gatewayUrl } = await uploadFileToGrove(mp4File)
        setExportedVideoUri(uri)
        return { localUrl: url, groveUri: uri, groveGatewayUrl: gatewayUrl }
      } catch {
        setExportedVideoUri(null)
        return { localUrl: url }
      }
    },
  })

  const saveTimeline = useMutation({
    mutationFn: async () => {
      const { segments, targetDurationSeconds } = timelineState
      if (segments.length === 0 || targetDurationSeconds <= 0) {
        throw new Error('Add segments and set target duration first')
      }
      const manifest = timelineStateToManifest(timelineState)
      const { uri } = await uploadJsonToGrove(manifest)
      setSavedTimelineUri(uri)
      if (address) {
        await addTimelineToLibrary({
          data: {
            address,
            entry: {
              uri,
              name: `Timeline ${new Date().toLocaleDateString()}`,
              createdAt: new Date().toISOString(),
            },
          },
        })
        queryClient.invalidateQueries({ queryKey: ['media-library', address] })
      }
      return uri
    },
  })

  const loadTimeline = useMutation({
    mutationFn: async (uriOverride?: string) => {
      const uri = (uriOverride ?? loadUriInput).trim()
      if (!uri) throw new Error('Enter a timeline URI')
      const gatewayUrl = resolveGroveUri(uri)
      const res = await fetch(gatewayUrl)
      if (!res.ok) throw new Error('Failed to fetch timeline from Grove')
      const manifest = (await res.json()) as TimelineManifest
      const state = manifestToTimelineState(manifest, resolveGroveUri)
      dispatchTimeline({ type: 'LOAD_TIMELINE', payload: state })
      if (!uriOverride) setLoadUriInput('')
    },
  })

  const handleLoadFromLibrary = useCallback(
    (uri: string) => {
      loadTimeline.mutate(uri)
    },
    [loadTimeline]
  )

  const handleMusicUploadClick = useCallback(() => {
    musicInputRef.current?.click()
  }, [])

  const handleMusicFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      if (!file.type.startsWith('audio/')) {
        console.error('Invalid file type:', file.type)
        return
      }
      setIsMusicUploading(true)
      setMusicUploadProgress(0)
      const progressInterval = setInterval(() => {
        setMusicUploadProgress((p) => {
          if (p == null) return 0
          if (p >= 90) return p
          return p + Math.random() * 8 + 4
        })
      }, 200)
      try {
        const { uri, gatewayUrl } = await uploadFileToGrove(file)
        clearInterval(progressInterval)
        setMusicUploadProgress(100)
        const durationMs = await getAudioBlobDurationMs(file)
        const musicTrack: MusicTrack = {
          id: crypto.randomUUID(),
          uri,
          gatewayUrl,
          durationMs,
          filename: file.name,
        }
        dispatchTimeline({ type: 'SET_MUSIC_TRACK', payload: musicTrack })
      } catch (err) {
        console.error('Failed to upload music to Grove:', err)
      } finally {
        clearInterval(progressInterval)
        setIsMusicUploading(false)
        setMusicUploadProgress(null)
      }
    },
    []
  )

  const handlePayWithUsdc = (): void => {
    if (!paymentConfig || !unpaidSession) return
    writeContract({
      address: paymentConfig.usdcAddress,
      abi: ERC20_TRANSFER_ABI,
      functionName: 'transfer',
      args: [
        paymentConfig.treasuryAddress,
        BigInt(unpaidSession.amountUsdc6),
      ],
      chainId: paymentConfig.chainId,
    })
  }

  const canExport =
    timelineState.segments.length > 0 &&
    timelineState.targetDurationSeconds > 0

  const canSave =
    timelineState.segments.length > 0 &&
    timelineState.targetDurationSeconds > 0

  return (
    <div className="flex flex-col gap-4 p-4 items-center bg-gray-900 min-h-screen text-white">
      <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-500 to-purple-500 text-transparent bg-clip-text">
        Creative Pixels Workstation
      </h1>

      <div className="relative w-full max-w-4xl aspect-video bg-black rounded-lg overflow-hidden border border-gray-800 shadow-2xl">
        <video
          ref={videoRef}
          id="ai-output"
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
        />
        {status === 'idle' && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-gray-500">Ready to Stream</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-4 items-center">
        <div className="flex flex-col gap-1">
          <button
            onClick={() => address && startLive.mutate()}
            disabled={status !== 'idle' || !address}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed p-4 rounded-xl text-white font-bold transition-all shadow-lg hover:shadow-blue-500/20"
            aria-label={address ? 'Go live with AI Pixels' : 'Connect your wallet to go live'}
          >
            {status === 'idle' ? 'Go Live with AI Pixels' : status === 'connecting' ? 'Connecting...' : 'Live Streaming'}
          </button>
          {status === 'idle' && !address && (
            <p className="text-sm text-gray-500">Connect your wallet to go live.</p>
          )}
        </div>
        {status === 'live' && (
          <>
            <button
              onClick={isRecording ? handleStopRecording : handleStartRecording}
              className={`p-4 rounded-xl text-white font-bold transition-all shadow-lg ${isRecording ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
              aria-label={isRecording ? 'Stop recording segment' : 'Record segment'}
            >
              {isRecording ? `Recording… ${(recordingDurationMs / 1000).toFixed(1)}s` : 'Record segment'}
            </button>
            <button
              onClick={handleStopLive}
              className="bg-red-600 hover:bg-red-700 p-4 rounded-xl text-white font-bold transition-all shadow-lg hover:shadow-red-500/20"
            >
              Stop Livestream
            </button>
          </>
        )}
      </div>

      {startLive.error && (
        <p className="text-red-500 mt-2">{startLive.error.message}</p>
      )}

      {unpaidSession && paymentConfig && (
        <div className="w-full max-w-4xl rounded-lg border border-amber-700/50 bg-amber-950/30 p-4 space-y-2">
          <p className="text-sm text-amber-200">
            Session: {unpaidSession.durationMinutes} min. Pay{' '}
            {(Number(unpaidSession.amountUsdc6) / 1e6).toFixed(2)} USDC on{' '}
            {paymentConfig.chainLabel}.
          </p>
          <button
            type="button"
            onClick={handlePayWithUsdc}
            disabled={isPaymentPending}
            className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed p-3 rounded-xl text-white font-bold transition-all shadow-lg"
            aria-label="Pay with USDC"
          >
            {isPaymentPending ? 'Confirm in wallet…' : 'Pay with USDC'}
          </button>
          {isPaymentSuccess && (
            <p className="text-sm text-emerald-400">Payment recorded. Thank you.</p>
          )}
        </div>
      )}

      <div className="w-full max-w-4xl mt-4 space-y-3">
        {isMounted && (
          <input
            ref={musicInputRef}
            type="file"
            accept={ACCEPTED_AUDIO_TYPES}
            onChange={handleMusicFileChange}
            className="hidden"
            aria-hidden
          />
        )}
        <Timeline
          state={timelineState}
          onReorder={(fromIndex, toIndex) =>
            dispatchTimeline({ type: 'REORDER_SEGMENTS', payload: { fromIndex, toIndex } })
          }
          onRemoveSegment={(id) => dispatchTimeline({ type: 'REMOVE_SEGMENT', payload: { id } })}
          onTargetDurationChange={(seconds) =>
            dispatchTimeline({ type: 'SET_TARGET_DURATION', payload: seconds })
          }
          onMusicUploadClick={handleMusicUploadClick}
          onMusicRemove={() => dispatchTimeline({ type: 'REMOVE_MUSIC_TRACK' })}
          onSegmentTrim={(id, trimStartMs, trimDurationMs) =>
            dispatchTimeline({ type: 'UPDATE_SEGMENT_TRIM', payload: { id, trimStartMs, trimDurationMs } })
          }
          onClearSegmentTrim={(id) =>
            dispatchTimeline({ type: 'UPDATE_SEGMENT_TRIM', payload: { id } })
          }
          isMusicUploading={isMusicUploading}
          musicUploadProgress={musicUploadProgress}
          musicInputRef={musicInputRef}
        />
        <div className="flex flex-wrap items-center gap-3">
          {canExport && (
            <button
              type="button"
              onClick={() => exportVideo.mutate()}
              disabled={exportVideo.isPending}
              className="bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed p-3 rounded-xl text-white font-bold transition-all shadow-lg"
              aria-label="Export video"
            >
              {exportVideo.isPending ? 'Exporting…' : 'Export video'}
            </button>
          )}
          {canSave && (
            <button
              type="button"
              onClick={() => saveTimeline.mutate()}
              disabled={saveTimeline.isPending}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed p-3 rounded-xl text-white font-bold transition-all shadow-lg"
              aria-label="Save timeline to Grove"
            >
              {saveTimeline.isPending ? 'Saving…' : 'Save timeline'}
            </button>
          )}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={loadUriInput}
              onChange={(e) => setLoadUriInput(e.target.value)}
              placeholder="lens://... (paste timeline URI)"
              className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-500 min-w-[240px]"
              aria-label="Timeline URI to load"
            />
            <button
              type="button"
              onClick={() => loadTimeline.mutate(undefined)}
              disabled={loadTimeline.isPending || !loadUriInput.trim()}
              className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed p-3 rounded-xl text-white font-bold transition-all shadow-lg"
              aria-label="Load timeline from Grove"
            >
              {loadTimeline.isPending ? 'Loading…' : 'Load'}
            </button>
          </div>

          {address ? (
            <div className="rounded-lg border border-gray-700 bg-gray-800/50 p-3 space-y-2">
              <h3 className="text-sm font-semibold text-gray-200">Media library</h3>
              {isLibraryLoading ? (
                <p className="text-sm text-gray-500">Loading…</p>
              ) : mediaLibrary && mediaLibrary.timelines.length > 0 ? (
                <ul className="space-y-1.5" role="list">
                  {mediaLibrary.timelines.map((entry) => (
                    <li key={entry.uri} className="flex items-center justify-between gap-2">
                      <span className="text-sm text-gray-300 truncate min-w-0" title={entry.uri}>
                        {entry.name ?? entry.uri.slice(0, 24) + '…'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleLoadFromLibrary(entry.uri)}
                        disabled={loadTimeline.isPending}
                        className="shrink-0 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1.5 text-sm font-medium text-white transition-colors"
                        aria-label={`Load ${entry.name ?? 'timeline'}`}
                      >
                        Load
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">No saved timelines yet. Save a timeline to add it here.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-500">Connect your wallet to see your media library.</p>
          )}
        </div>
        {exportVideo.error && (
          <p className="text-red-500 text-sm" role="alert">
            {exportVideo.error.message}
          </p>
        )}
        {saveTimeline.error && (
          <p className="text-red-500 text-sm" role="alert">
            {saveTimeline.error.message}
          </p>
        )}
        {loadTimeline.error && (
          <p className="text-red-500 text-sm" role="alert">
            {loadTimeline.error.message}
          </p>
        )}
        {savedTimelineUri && (
          <p className="text-sm text-emerald-400">
            Timeline saved: <code className="rounded bg-gray-800 px-2 py-0.5">{savedTimelineUri}</code>
          </p>
        )}
        {exportedVideoUri && (
          <p className="text-sm text-cyan-400">
            Exported video uploaded to Grove: <code className="rounded bg-gray-800 px-2 py-0.5">{exportedVideoUri}</code>
          </p>
        )}
      </div>
    </div>
  )
}
