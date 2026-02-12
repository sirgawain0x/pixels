import { createFileRoute } from '@tanstack/react-router'
import { writeFile, readFile, unlink, mkdtemp } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { spawn } from 'child_process'
import ffmpegPath from 'ffmpeg-static'

const MAX_TARGET_DURATION_SEC = 600
const MAX_SEGMENTS = 50

export const Route = createFileRoute('/api/export-video')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!ffmpegPath) {
          return new Response(JSON.stringify({ error: 'FFmpeg not available' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        const cleanup: string[] = []

        try {
          const formData = await request.formData()
          const targetDurationSec = Math.min(
            MAX_TARGET_DURATION_SEC,
            Math.max(0, Number(formData.get('targetDurationSeconds')) || 0)
          )
          const segmentFiles: File[] = []
          let i = 0
          while (true) {
            const file = formData.get(`segment-${i}`)
            if (file == null || !(file instanceof File)) break
            if (segmentFiles.length >= MAX_SEGMENTS) break
            segmentFiles.push(file)
            i++
          }

          const musicFile = formData.get('music') instanceof File ? (formData.get('music') as File) : null

          if (segmentFiles.length === 0) {
            return new Response(JSON.stringify({ error: 'No segments provided' }), {
              status: 400,
              headers: { 'Content-Type': 'application/json' },
            })
          }

          const tmpDir = await mkdtemp(join(tmpdir(), 'export-video-'))
          const inputPaths: string[] = []

          for (let j = 0; j < segmentFiles.length; j++) {
            const ext = segmentFiles[j].type?.includes('webm') ? '.webm' : '.mp4'
            const rawPath = join(tmpDir, `seg-${j}-raw${ext}`)
            const buf = Buffer.from(await segmentFiles[j].arrayBuffer())
            await writeFile(rawPath, buf)
            cleanup.push(rawPath)

            const trimStartMs = Number(formData.get(`segment-${j}-trimStart`)) || 0
            const trimDurationMs = Number(formData.get(`segment-${j}-trimDuration`))

            let segmentPath: string
            if (trimStartMs > 0 || (trimDurationMs > 0 && !Number.isNaN(trimDurationMs))) {
              const trimStartSec = trimStartMs / 1000
              const trimDurationSec = trimDurationMs > 0 && !Number.isNaN(trimDurationMs)
                ? trimDurationMs / 1000
                : undefined
              segmentPath = join(tmpDir, `seg-${j}${ext}`)
              const trimArgs = [
                '-y', '-i', rawPath,
                '-ss', String(trimStartSec),
                ...(trimDurationSec ? ['-t', String(trimDurationSec)] : []),
                '-c', 'copy',
                segmentPath,
              ]
              await new Promise<void>((resolve, reject) => {
                const proc = spawn(ffmpegPath!, trimArgs, { stdio: 'pipe' })
                let stderr = ''
                proc.stderr?.on('data', (d) => { stderr += d.toString() })
                proc.on('close', (code) => {
                  if (code === 0) resolve()
                  else reject(new Error(`FFmpeg trim exited ${code}: ${stderr.slice(-300)}`))
                })
                proc.on('error', reject)
              })
              cleanup.push(segmentPath)
            } else {
              segmentPath = rawPath
            }
            inputPaths.push(segmentPath)
          }

          const listPath = join(tmpDir, 'list.txt')
          const listContent = inputPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n')
          await writeFile(listPath, listContent)
          cleanup.push(listPath)

          const concatPath = join(tmpDir, 'concat.mp4')
          const concatArgs = [
            '-y',
            '-f', 'concat',
            '-safe', '0',
            '-i', listPath,
            ...(targetDurationSec > 0 ? ['-t', String(targetDurationSec)] : []),
            '-c', 'copy',
            concatPath,
          ]

          await new Promise<void>((resolve, reject) => {
            const proc = spawn(ffmpegPath!, concatArgs, { stdio: 'pipe' })
            let stderr = ''
            proc.stderr?.on('data', (d) => { stderr += d.toString() })
            proc.on('close', (code) => {
              if (code === 0) resolve()
              else reject(new Error(`FFmpeg concat exited ${code}: ${stderr.slice(-500)}`))
            })
            proc.on('error', reject)
          })
          cleanup.push(concatPath)

          let outPath = concatPath
          if (musicFile && musicFile.size > 0) {
            const musicExt = musicFile.name?.endsWith('.m4a') || musicFile.type?.includes('mp4') ? '.m4a' : '.mp3'
            const musicPath = join(tmpDir, `music${musicExt}`)
            await writeFile(musicPath, Buffer.from(await musicFile.arrayBuffer()))
            cleanup.push(musicPath)

            outPath = join(tmpDir, 'out.mp4')
            // Map video from concat + looped music as audio; -t trims output to target duration
            const mixArgs = [
              '-y',
              '-i', concatPath,
              '-stream_loop', '-1',
              '-i', musicPath,
              '-t', String(targetDurationSec),
              '-map', '0:v',
              '-map', '1:a',
              '-c:v', 'copy',
              '-c:a', 'aac',
              outPath,
            ]

            await new Promise<void>((resolve, reject) => {
              const proc = spawn(ffmpegPath!, mixArgs, { stdio: 'pipe' })
              let stderr = ''
              proc.stderr?.on('data', (d) => { stderr += d.toString() })
              proc.on('close', (code) => {
                if (code === 0) resolve()
                else reject(new Error(`FFmpeg mix exited ${code}: ${stderr.slice(-500)}`))
              })
              proc.on('error', reject)
            })
            cleanup.push(outPath)
          }

          const outBuffer = await readFile(outPath)
          cleanup.push(outPath)

          return new Response(outBuffer, {
            status: 200,
            headers: {
              'Content-Type': 'video/mp4',
              'Content-Disposition': 'attachment; filename="creative-pixels-export.mp4"',
            },
          })
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Export failed'
          return new Response(JSON.stringify({ error: message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          })
        } finally {
          for (const p of cleanup) {
            try { await unlink(p) } catch { /* ignore */ }
          }
        }
      },
    },
  },
})
