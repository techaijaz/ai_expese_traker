// Talks to the same backend as the web app. `fetch` and `store` are passed in so it can be tested without a phone.
const KEY = 'capistat_session'

export function createApi({ baseUrl, fetch, store }) {
  let session = null
  let onSignedOut = () => {}

  const save = async (next) => {
    session = next
    if (next) await store.setItemAsync(KEY, JSON.stringify(next))
    else await store.deleteItemAsync(KEY)
  }

  const send = async (method, path, body) => {
    let res
    try {
      res = await fetch(baseUrl + path, {
        method,
        // tokens travel in the header and body; stale cookies must not override them
        credentials: 'omit',
        headers: {
          'Content-Type': 'application/json',
          ...(session && { Authorization: `Bearer ${session.accessToken}` })
        },
        body: body && JSON.stringify(body)
      })
    } catch {
      throw Object.assign(new Error('No connection. Check your internet and try again.'), { status: 0 })
    }
    const json = await res.json().catch(() => ({}))
    if (!res.ok) throw Object.assign(new Error(json.message || `Request failed (${res.status})`), { status: res.status })
    return json.data
  }

  // Access tokens last an hour: on a 401, get a new one once and repeat the call.
  const request = async (method, path, body) => {
    try {
      return await send(method, path, body)
    } catch (error) {
      if (error.status !== 401 || !session) throw error
      let data
      try {
        data = await send('POST', '/users/refresh-token', { refreshToken: session.refreshToken })
      } catch (refreshError) {
        if (refreshError.status !== 401) throw refreshError
      }
      if (!data?.accessToken) {
        await save(null)
        onSignedOut()
        throw error
      }
      await save({ ...session, accessToken: data.accessToken })
      return send(method, path, body)
    }
  }

  const signIn = async (path, body) => {
    const data = await send('POST', path, body)
    await save({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user })
    return data.user
  }

  return {
    request,
    restore: async () => {
      const raw = await store.getItemAsync(KEY).catch(() => null)
      session = raw ? JSON.parse(raw) : null
      return session?.user || null
    },
    login: (email, password) => signIn('/users/login', { email, password }),
    googleLogin: (credential) => signIn('/users/google-login', { credential }),
    register: (form) => send('POST', '/users/register', form),
    forgotPassword: (email) => send('POST', '/users/forgot-password', { email }),
    resendVerification: (email) => send('POST', '/users/resend-verification', { email }),
    logout: async () => {
      // sign out on the phone even if the server cannot be reached
      await request('PUT', '/users/logout', { refreshToken: session?.refreshToken }).catch(() => {})
      await save(null)
    },
    onSignedOut: (fn) => { onSignedOut = fn }
  }
}
