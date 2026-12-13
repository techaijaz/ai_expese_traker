import { useCallback, useEffect, useState } from 'react';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';

/** The server's zakat sum for this person. Saving anything returns the whole sum again, so `setZakat` takes it. */
export default function useZakat() {
  const [zakat, setZakat] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    () =>
      api
        .get('/zakat')
        .then((res) => {
          setZakat(res?.data || res);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useDataChanged(load);
  useEffect(() => {
    load();
  }, [load]);

  return { zakat, setZakat, failed, reload: load };
}
