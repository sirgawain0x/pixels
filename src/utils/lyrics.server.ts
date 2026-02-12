import { createServerFn } from '@tanstack/react-start'
import { Livepeer } from "@livepeer/ai"


export const transcribeAndTranslate = createServerFn({ method: "POST" })
    .inputValidator((data: FormData) => data)
    .handler(async ({ data }: { data: FormData }) => {
        const audioFile = data.get('audio') as File
        if (!audioFile) throw new Error('No audio file provided')

        const livepeer = new Livepeer({ httpBearer: process.env.LIVEPEER_API_KEY })

        const result = await livepeer.generate.audioToText({
            audio: audioFile,
            modelId: "openai/whisper-large-v3",
            returnTimestamps: "word", // Crucial for lyric video syncing
        })

        if (!result.textResponse) throw new Error('Failed to transcribe audio')
        return result.textResponse
    })
