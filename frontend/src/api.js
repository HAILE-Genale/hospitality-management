export const API_BASE = `${import.meta.env.BASE_URL}api.php`;
const API = API_BASE;

async function request(action, options = {}) {
  const { body, params, ...rest } = options;
  let url = `${API}?action=${action}`;
  if (params) {
    const qs = Object.keys(params)
      .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
      .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
      .join('&');
    if (qs) url += `&${qs}`;
  }
  const opts = {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    ...rest,
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (action, params) => request(action, { params }),
  post: (action, body) => request(action, { body }),
};
