/** Single timeline entry in a user's media library */
export type MediaLibraryTimelineEntry = {
  uri: string
  name?: string
  createdAt: string
}

/** Media library for a connected user (wallet address) */
export type MediaLibrary = {
  timelines: MediaLibraryTimelineEntry[]
}

export const createEmptyMediaLibrary = (): MediaLibrary => ({
  timelines: [],
})
