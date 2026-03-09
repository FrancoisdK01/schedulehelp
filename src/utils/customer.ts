const PLACEHOLDER_NAMES = /^[\s\-_–—―\u00A0]+$/u

/** Safely get display name from customer, handling placeholders and different API shapes */
export function customerDisplayName(c: { name?: string | null; location_name?: string | null } | Record<string, unknown>): string {
  const raw = c as Record<string, unknown>
  const n = String(
    raw.name ?? raw.location_name ?? raw.Name ?? raw.LocationName ?? raw.customer_name ?? ''
  ).trim()
  if (!n || PLACEHOLDER_NAMES.test(n)) return 'Unnamed'
  return n
}
