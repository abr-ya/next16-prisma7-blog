// feature-166: the lookup key shared by the alias write path and the read-time
// resolution. A source string is matched case-insensitively and with collapsed
// whitespace, so `Garmin Connect` and `garmin  connect` are one alias.
//
// The raw value stays stored separately for display; this key is only ever used
// for matching and for the unique constraint, never rendered.

export const getTrackSourceAliasKey = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
