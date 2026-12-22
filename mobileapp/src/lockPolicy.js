// Pure rules for the app lock, kept apart from React so they can be tested with node.
export const IDLE_CHOICES = [
  { label: 'Right away', seconds: 0 },
  { label: '1 min', seconds: 60 },
  { label: '5 min', seconds: 300 }
]

// Should the lock screen show when the app comes back to the front?
export function shouldLock({ on, idle, leftAt, now }) {
  if (!on) return false
  if (leftAt == null) return true // never recorded: be safe
  return now - leftAt >= idle * 1000
}

export const parseSettings = (raw) => {
  try {
    const { on, idle } = JSON.parse(raw)
    return { on: on === true, idle: IDLE_CHOICES.some((c) => c.seconds === idle) ? idle : 0 }
  } catch {
    return { on: false, idle: 0 }
  }
}
