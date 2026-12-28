import { palette } from './palette.js'

// The look in use. The app sets it while it draws (see useLook); `theme`, `tones` and `gradient` always read the current one,
// and `lazyStyles` builds a file's styles from it, again whenever the look changes. Everything redraws when the look changes
// because the signed-in user (who holds Theme and Accent) is passed down from App.
// ponytail: a component wrapped in React.memo would keep the old colours; the way out is a context and a useTheme hook.
let current = palette()
export const setLook = (look) => { current = look }

// an object that reads from whatever `pick()` returns now, and still spreads and lists like a plain one
const live = (pick) => new Proxy({}, {
  get: (_, key) => pick()[key],
  has: (_, key) => key in pick(),
  ownKeys: () => Reflect.ownKeys(pick()),
  getOwnPropertyDescriptor: (_, key) => ({ value: pick()[key], enumerable: true, configurable: true })
})

export const theme = live(() => current)
export const tones = live(() => current.tones)
export const gradient = live(() => current.gradient)

export const lazyStyles = (make, create) => {
  let built
  let from
  return new Proxy({}, {
    get: (_, key) => {
      if (from !== current) { built = create(make(current)); from = current }
      return built[key]
    }
  })
}
