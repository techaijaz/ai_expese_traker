import { useCallback, useEffect, useState } from 'react';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';

/**
 * The server's look ahead for this person: goal against real pace, what changed, guesses, a debt plan.
 * `extra` is the money a month they could add to paying off debts. `saving` is what they put aside each month and `ret` the yearly
 * growth of investments and gold, both for the target plan (`ret` empty means the server's starting rate).
 * Null while loading or when it cannot be loaded.
 */
export default function useOutlook(extra = 0, saving = 0, ret = null) {
  const [outlook, setOutlook] = useState(null);

  const load = useCallback(
    () =>
      api
        .get(`/net-worth/outlook?extra=${extra}&saving=${saving}${ret == null ? '' : `&ret=${ret}`}`)
        .then((res) => setOutlook(res?.data || res))
        .catch(() => {}), // keeps what is shown; the page does not break for a missing look ahead
    [extra, saving, ret],
  );
  useDataChanged(load);
  useEffect(() => {
    load();
  }, [load]);

  return { outlook, reload: load };
}
