export type LoginHistoryEntry = {
  logged_at: string
}

export function getPreviousLoginTimestamp(entries: LoginHistoryEntry[]) {
  const timestamps = [...new Set(entries
    .map(({ logged_at }) => Date.parse(logged_at))
    .filter((timestamp) => Number.isFinite(timestamp)))]
    .sort((first, second) => second - first)

  return timestamps.length > 1 ? new Date(timestamps[1]).toISOString() : null
}

export function formatLoginTimestamp(timestamp: string) {
  const date = new Date(timestamp)
  if (!Number.isFinite(date.getTime())) return 'Unknown time'

  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date)
}
