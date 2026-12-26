// Loads data/data.json. A response that is not valid JSON data (for example a Wi-Fi login page) counts as unavailable.
import { validateData } from '../logic/validate.js';
export const DATA_FILE = new URLSearchParams(location.search).get('data') === 'sample' ? 'data/sample.json' : 'data/data.json';
export async function loadData() {
  try {
    const res = await fetch(DATA_FILE, { cache: 'no-cache' });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.includes('json')) return { data: null, status: 'error' };
    const data = await res.json();
    return validateData(data).ok ? { data, status: 'ready' } : { data: null, status: 'error' };
  } catch {
    return { data: null, status: 'error' };
  }
}
