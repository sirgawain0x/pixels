import { defineNitroConfig } from 'nitro/config'

export default defineNitroConfig({
  routeRules: {
    // Proxy Livepeer AI WHIP/WHEP endpoints to bypass CORS
    // Browser sends requests to /livepeer-ai/... → forwarded to https://ai.livepeer.com/...
    '/livepeer-ai/**': { proxy: 'https://ai.livepeer.com/**' },
  },
})
