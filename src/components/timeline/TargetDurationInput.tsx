import type { ClassValue } from 'clsx'
import { cn } from '../../lib/utils'
import { formatTimeMs } from '../../utils/time-format'

type TargetDurationInputProps = {
  valueSeconds: number
  onChange: (seconds: number) => void
  totalDurationMs: number
  className?: ClassValue
  disabled?: boolean
}

export default function TargetDurationInput({
  valueSeconds,
  onChange,
  totalDurationMs,
  className,
  disabled = false,
}: TargetDurationInputProps) {
  const totalSeconds = Math.round(totalDurationMs / 1000)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.valueAsNumber
    if (!Number.isNaN(v) && v >= 0) onChange(v)
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      <label htmlFor="target-duration" className="text-sm font-medium text-gray-300">
        Music video length (seconds)
      </label>
      <input
        id="target-duration"
        type="number"
        min={0}
        step={1}
        value={valueSeconds || ''}
        onChange={handleInputChange}
        disabled={disabled}
        className="w-24 rounded-lg border border-gray-600 bg-gray-800 px-3 py-2 text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
        placeholder="0"
        aria-label="Target duration in seconds"
      />
      {valueSeconds > 0 && <span className="text-gray-400 text-sm">{formatTimeMs(valueSeconds * 1000)}</span>}
      {totalSeconds > 0 && (
        <span className="text-gray-500 text-sm">Total recorded: {formatTimeMs(totalSeconds * 1000)}</span>
      )}
    </div>
  )
}
