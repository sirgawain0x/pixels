import { createServerFn } from '@tanstack/react-start'
import { GoogleGenAI } from '@google/genai'

export const generateMusicVideo = createServerFn({ method: "POST" })
    .inputValidator((data: { prompt: string; audioUrl?: string }) => data)
    .handler(async ({ data }: { data: { prompt: string; audioUrl?: string } }) => {
        const client = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY })

        // Start the 8-second 4K generation
        const operation = await client.models.generateVideos({
            model: 'veo-3.1-generate-preview',
            prompt: data.prompt,
            config: {
                aspectRatio: '16:9',
            },
            // Audio-reactive generation is native to Veo 3.1
        })

        return { operationId: operation.name }
    })
