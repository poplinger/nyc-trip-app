// Small wrappers around localStorage. Failures keep values in memory for the session.
const mem = {};
export function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v == null ? (mem[key] ?? fallback) : JSON.parse(v); } catch { return mem[key] ?? fallback; }
}
export function save(key, value) {
  mem[key] = value;
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
