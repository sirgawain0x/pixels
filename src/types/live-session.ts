export interface LiveSessionRecord {
  id: string
  userAddress: string
  streamId: string
  startedAt: string
  endedAt: string | null
  durationMinutes: number | null
  amountExpectedUsdc6: string | null
  paymentTxHash: string | null
  paidAt: string | null
}
