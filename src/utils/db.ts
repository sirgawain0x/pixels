import { neon } from '@neondatabase/serverless'

const connectionString = process.env.DATABASE_URL

export const getDb = (): ReturnType<typeof neon> | null => {
  if (!connectionString) return null
  return neon(connectionString)
}

export const initLiveSessionsTable = async (): Promise<void> => {
  const sql = getDb()
  if (!sql) return
  await sql`
    CREATE TABLE IF NOT EXISTS live_sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_address text NOT NULL,
      stream_id text NOT NULL UNIQUE,
      started_at timestamptz NOT NULL DEFAULT now(),
      ended_at timestamptz,
      duration_minutes numeric,
      amount_expected_usdc6 numeric,
      payment_tx_hash text,
      paid_at timestamptz
    )
  `
}
