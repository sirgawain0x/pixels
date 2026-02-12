import { createServerFn } from '@tanstack/react-start'
import { getDb, initLiveSessionsTable } from './db'
import { getServerPaymentConfig } from '@/lib/payment-config.server'

/** Internal: insert a session row. Used by createSessionRecord and createLiveSession. */
export const insertSessionRecord = async (
  userAddress: string,
  streamId: string
): Promise<{ ok: boolean; error?: string }> => {
  const sql = getDb()
  if (!sql) return { ok: true }
  try {
    await initLiveSessionsTable()
    await sql`
      INSERT INTO live_sessions (user_address, stream_id)
      VALUES (${userAddress.toLowerCase()}, ${streamId})
    `
    return { ok: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create session'
    return { ok: false, error: message }
  }
}

/** Create a session record when a live stream starts. */
export const createSessionRecord = createServerFn({ method: 'POST' })
  .inputValidator((payload: { userAddress: string; streamId: string }) => payload)
  .handler(
    async ({
      data,
    }: {
      data: { userAddress: string; streamId: string }
    }): Promise<{ ok: boolean; error?: string }> => {
      return insertSessionRecord(data.userAddress, data.streamId)
    }
  )

/** End a session and set duration + expected amount. */
export const endSessionRecord = createServerFn({ method: 'POST' })
  .inputValidator(
    (payload: { streamId: string; durationMinutes: number }) =>
      payload.streamId && typeof payload.durationMinutes === 'number'
  )
  .handler(
    async ({
      data,
    }: {
      data: { streamId: string; durationMinutes: number }
    }): Promise<{ ok: boolean; amountExpectedUsdc6: string | null; error?: string }> => {
      const sql = getDb()
      if (!sql) return { ok: true, amountExpectedUsdc6: null }
      const paymentConfig = getServerPaymentConfig()
      const amountExpectedUsdc6 =
        paymentConfig && data.durationMinutes > 0
          ? String(
              (Number(paymentConfig.pricePerMinuteUsdc6) * Math.ceil(data.durationMinutes)) | 0
            )
          : null
      try {
        await initLiveSessionsTable()
        await sql`
          UPDATE live_sessions
          SET ended_at = now(), duration_minutes = ${data.durationMinutes}, amount_expected_usdc6 = ${amountExpectedUsdc6}
          WHERE stream_id = ${data.streamId}
        `
        return { ok: true, amountExpectedUsdc6 }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to end session'
        return { ok: false, amountExpectedUsdc6: null, error: message }
      }
    }
  )

/** Record payment tx hash after user pays. */
export const recordSessionPayment = createServerFn({ method: 'POST' })
  .inputValidator(
    (payload: { streamId: string; paymentTxHash: string }) =>
      payload.streamId && payload.paymentTxHash
  )
  .handler(
    async ({
      data,
    }: {
      data: { streamId: string; paymentTxHash: string }
    }): Promise<{ ok: boolean; error?: string }> => {
      const sql = getDb()
      if (!sql) return { ok: true }
      try {
        await sql`
          UPDATE live_sessions
          SET payment_tx_hash = ${data.paymentTxHash}, paid_at = now()
          WHERE stream_id = ${data.streamId}
        `
        return { ok: true }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to record payment'
        return { ok: false, error: message }
      }
    }
  )
