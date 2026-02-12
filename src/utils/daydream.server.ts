import { createServerFn } from '@tanstack/react-start'
import { Daydream } from "@daydreamlive/sdk"
import { insertSessionRecord } from './live-session.server'

export const createLiveSession = createServerFn({ method: "POST" })
    .inputValidator((userAddress: string) => userAddress)
    .handler(async ({ data: userAddress }: { data: string }) => {
        const daydream = new Daydream({ bearer: process.env.DAYDREAM_API_KEY })

        const stream = await daydream.streams.create({
            pipeline: "streamdiffusion",
            params: {
                modelId: "stabilityai/sd-turbo", // Lowest latency for live interaction
                prompt: "cinematic music video style, 8k, highly detailed",
            }
        })

        await insertSessionRecord(userAddress, stream.id)

        return { whipUrl: stream.whipUrl, streamId: stream.id }
    })

export const deleteLiveStream = createServerFn({ method: "POST" })
    .inputValidator((streamId: string) => streamId)
    .handler(async ({ data: streamId }: { data: string }) => {
        const daydream = new Daydream({ bearer: process.env.DAYDREAM_API_KEY })
        await daydream.streams.delete({ id: streamId })
    })
