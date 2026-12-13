/** Error thrown for non-2xx responses. `errors` is the server's { field: message } map. */
export class ApiError extends Error {
  constructor(status, errors = {}) {
    super(errors.general || Object.values(errors)[0] || 'Request failed');
    this.status = status;
    this.errors = errors;
  }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, { general: 'Cannot reach the server. Is it running?' });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.errors || { general: 'Something went wrong.' });
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body ?? {}),
  put: (path, body) => request('PUT', path, body),
  del: (path) => request('DELETE', path),
};
