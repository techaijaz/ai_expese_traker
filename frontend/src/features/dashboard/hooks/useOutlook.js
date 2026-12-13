import { useCallback, useEffect, useState } from 'react';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';

/**
 * The server's look ahead for this person: goal against real pace, what changed, guesses, a debt plan.
 * `extra` is the money a month they could add to paying off debts. Null while loading or when it cannot be loaded.
 */
export default function useOutlook(extra = 0) {
  const [outlook, setOutlook] = useState(null);

  const load = useCallback(
    () =>
      api
        .get(`/net-worth/outlook?extra=${extra}`)
        .then((res) => setOutlook(res?.data || res))
        .catch(() => {}), // keeps what is shown; the page does not break for a missing look ahead
    [extra],
  );
  useDataChanged(load);
  useEffect(() => {
    load();
  }, [load]);

  return { outlook, reload: load };
}
