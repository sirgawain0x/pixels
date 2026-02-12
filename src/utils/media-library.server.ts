import { createServerFn } from '@tanstack/react-start'
import type { MediaLibrary, MediaLibraryTimelineEntry } from '@/types/media-library'
import { createEmptyMediaLibrary } from '@/types/media-library'

const librariesByAddress = new Map<string, MediaLibrary>()

const getOrCreateLibrary = (address: string): MediaLibrary => {
  const normalized = address.toLowerCase()
  let lib = librariesByAddress.get(normalized)
  if (!lib) {
    lib = createEmptyMediaLibrary()
    librariesByAddress.set(normalized, lib)
  }
  return lib
}

/** Get or create the media library for a connected user (by wallet address). */
export const getOrCreateMediaLibrary = createServerFn({ method: 'GET' })
  .inputValidator((address: string) => address)
  .handler(async ({ data: address }: { data: string }): Promise<MediaLibrary> => {
    return getOrCreateLibrary(address)
  })

/** Add a saved timeline to the user's media library. */
export const addTimelineToLibrary = createServerFn({ method: 'POST' })
  .inputValidator((payload: { address: string; entry: MediaLibraryTimelineEntry }) => payload)
  .handler(
    async ({
      data,
    }: {
      data: { address: string; entry: MediaLibraryTimelineEntry }
    }): Promise<MediaLibrary> => {
      const lib = getOrCreateLibrary(data.address)
      const entry: MediaLibraryTimelineEntry = {
        ...data.entry,
        createdAt: data.entry.createdAt || new Date().toISOString(),
      }
      lib.timelines = [...lib.timelines, entry]
      librariesByAddress.set(data.address.toLowerCase(), lib)
      return lib
    }
  )
