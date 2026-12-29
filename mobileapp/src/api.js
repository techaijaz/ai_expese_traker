// Talks to the same backend as the web app. `fetch` and `store` are passed in so it can be tested without a phone.
const KEY = 'capistat_session'

export function createApi({ baseUrl, fetch, store }) {
  let session = null
  let onSignedOut = () => {}
  let writes = 0 // counts changes made on the phone, so a slow refresh can tell it is out of date

  const save = async (next) => {
    session = next
    if (next) await store.setItemAsync(KEY, JSON.stringify(next))
    else await store.deleteItemAsync(KEY)
  }

  const send = async (method, path, body) => {
    const isForm = body instanceof FormData
    let res
    try {
      res = await fetch(baseUrl + path, {
        method,
        // tokens travel in the header and body; stale cookies must not override them
        credentials: 'omit',
        headers: {
          // a form needs fetch to add its own boundary, so no Content-Type for it
          ...(!isForm && { 'Content-Type': 'application/json' }),
          // dates are the phone's own clock; the server needs to know how far it is from UTC (the web sends the same)
          'X-Tz-Offset': String(-new Date().getTimezoneOffset()),
          ...(session && { Authorization: `Bearer ${session.accessToken}` })
        },
        body: isForm ? body : body && JSON.stringify(body)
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
    writes: () => writes,
    // the server swaps the refresh token when the password changes: keep the new pair or the next token refresh signs the person out
    changePassword: async (payload) => {
      const data = await request('PUT', '/users/change-password', payload)
      if (session && data?.accessToken && data?.refreshToken) await save({ ...session, accessToken: data.accessToken, refreshToken: data.refreshToken })
    },
    upload: (path, formData, method = 'PUT') => request(method, path, formData),
    // keep the saved sign-in in step with what the person changed (settings merge one level deep)
    updateUser: async (patch) => {
      if (!session) return null
      writes++
      const user = { ...session.user, ...patch }
      if (patch.settings) user.settings = { ...session.user?.settings, ...patch.settings }
      await save({ ...session, user })
      return user
    },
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
