const TOKEN_KEY = 'paintcalc_token';
const USER_KEY = 'paintcalc_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch (error) {
    return null;
  }
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// Every request to our backend goes through here.
//   api('GET', '/projects')
//   api('POST', '/projects', { clientName: 'Mr Ade' })
export async function api(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch('/api' + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    // the server sent no JSON; keep data empty
  }

  // Logged in before, but the token expired: send the user to the login page
  if (response.status === 401 && token) {
    clearSession();
    window.location.hash = '#/login';
    throw new Error(data.message || 'Please log in again');
  }

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong');
  }
  return data;
}