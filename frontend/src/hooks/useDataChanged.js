import { useEffect, useRef } from 'react';

// Said by axiosInstance after every successful write, and on app resume. Pages reload what they show.
export const DATA_CHANGED = 'data-changed';

export default function useDataChanged(reload) {
  const latest = useRef(reload);
  latest.current = reload;

  useEffect(() => {
    const onChange = () => latest.current();
    window.addEventListener(DATA_CHANGED, onChange);
    return () => window.removeEventListener(DATA_CHANGED, onChange);
  }, []);
}
