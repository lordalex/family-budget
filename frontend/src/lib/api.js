// Thin REST client for the backend. All persisted slices go through /api/state.

export async function loadState() {
  const res = await fetch('/api/state');
  if (!res.ok) throw new Error('failed to load state');
  return res.json();
}

// value === null clears the key (reset-to-default). Fire-and-forget; the UI has
// already updated optimistically.
export function saveSlice(key, value) {
  fetch(`/api/state/${key}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value }),
  }).catch(() => {});
}

export async function askHelper({ system, messages, lang }) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ system, messages, lang }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Backend returns a localized `reply` for offline/error cases.
    return data.reply || (lang === 'fr' ? 'Une erreur est survenue — réessayez.' : 'Something went wrong — try again.');
  }
  return data.reply || '…';
}
