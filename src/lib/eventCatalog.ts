export type CatalogEvent = {
  sport: string
  starts_at: string
}

export function getCurrentAndUpcomingEvents<T extends CatalogEvent>(
  events: T[],
  now: Date,
) {
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime()

  return events
    .filter((event) => {
      const startsAt = Date.parse(event.starts_at)
      return Number.isFinite(startsAt) && startsAt >= startOfToday
    })
    .sort((first, second) =>
      Date.parse(first.starts_at) - Date.parse(second.starts_at)
      || first.sport.localeCompare(second.sport, undefined, { sensitivity: 'base' }),
    )
}
