import { useCallback, useEffect, useState } from 'react';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';

/**
 * The server's reading of where this person stands today: what changed last month, the debts in the order to clear them,
 * and what is worth watching. Null while loading or when it cannot be loaded.
 */
export default function useOutlook() {
  const [outlook, setOutlook] = useState(null);

  const load = useCallback(
    () =>
      api
        .get('/net-worth/outlook')
        .then((res) => setOutlook(res?.data || res))
        .catch(() => {}), // keeps what is shown; the page does not break for a missing reading
    [],
  );
  useDataChanged(load);
  useEffect(() => {
    load();
  }, [load]);

  return { outlook, reload: load };
}
