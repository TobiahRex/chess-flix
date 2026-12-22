const baseUrl = (process.env.REACT_APP_API_URL || 'http://127.0.0.1:5001').replace(/\/$/, '');

export async function request(path, { body, signal } = {}) {
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
  const response = await fetch(baseUrl + path, { ...options, signal });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.error || `Request failed (HTTP ${response.status}).`);
  }
  return response.json();
}

// Each line is one ordered engine event. Reads and cancellation are owned by the calling saga.
export async function openStream(path, body, signal) {
  const response = await fetch(baseUrl + path, {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: JSON.stringify(body),
  });
  if (!response.headers.get('content-type')?.includes('application/x-ndjson')) {
    throw new Error(`The analysis stream is unavailable (HTTP ${response.status}).`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  return async function nextEvent() {
    while (!buffer.includes('\n')) {
      const { done, value } = await reader.read();
      if (done) throw new Error('The engine connection closed early. Please retry.');
      buffer += decoder.decode(value, { stream: true });
    }
    const end = buffer.indexOf('\n');
    const event = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    return event;
  };
}
