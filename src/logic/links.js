// External links. The user's own position never goes into a URL.

export function safeUrl(url) {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

/** Google Maps directions to the destination; walking under 15 minutes, otherwise transit. */
export function goLink(dest, walkMinutes) {
  const mode = walkMinutes != null && walkMinutes < 15 ? 'walking' : 'transit';
  const d = `${dest.lat.toFixed(6)},${dest.lng.toFixed(6)}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d)}&travelmode=${mode}`;
}

/**
 * What the Go button does. Offline with the offline map ready: open the in-app map at the place.
 * Otherwise: the Google Maps link (Android hands it to Google Maps).
 */
export function goAction(kind, place, walkMinutes, { online, offlineMapReady }) {
  if (!online && offlineMapReady) return { type: 'inapp', route: `#/place/${kind}/${place.id}/map` };
  return { type: 'external', url: goLink(place, walkMinutes) };
}
