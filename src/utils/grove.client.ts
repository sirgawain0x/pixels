import { StorageClient, immutable } from '@lens-chain/storage-client'

/** Lens Chain testnet ID (see https://api.grove.storage) */
const LENS_TESTNET_CHAIN_ID = 37111
const acl = immutable(LENS_TESTNET_CHAIN_ID)

const storageClient = StorageClient.create()

export { storageClient, acl }

export const uploadFileToGrove = async (file: File) => {
  const response = await storageClient.uploadFile(file, { acl })
  return { uri: response.uri, gatewayUrl: response.gatewayUrl, storageKey: response.storageKey }
}

export const uploadJsonToGrove = async (data: unknown) => {
  const response = await storageClient.uploadAsJson(data, { acl })
  return { uri: response.uri, gatewayUrl: response.gatewayUrl, storageKey: response.storageKey }
}

export const resolveGroveUri = (uriOrStorageKey: string): string => {
  return storageClient.resolve(uriOrStorageKey)
}
