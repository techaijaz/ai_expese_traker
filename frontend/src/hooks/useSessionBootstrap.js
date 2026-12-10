import useDataChanged from '@/hooks/useDataChanged';
import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setAccounts } from '@/features/accounts/state/accountSlice';
import { setCategories } from '@/features/categories/state/categorySlice';
import api from '@/utils/httpMethods';

export function useSessionBootstrap() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const { accounts = [] } = useSelector((state) => state.accounts);
  const { categories: groupedCategories } = useSelector((state) => state.category);
  const bootstrappingRef = useRef(false);

  useDataChanged(() => {
    if (!user?.id) return;
    api
      .get('/accounts')
      .then((res) => {
        const list = res?.data?.data || res?.data;
        if (Array.isArray(list)) dispatch(setAccounts(list));
      })
      .catch(() => {});
  });

  useEffect(() => {
    if (!user?.id || bootstrappingRef.current) return;

    const hasCategories =
      (groupedCategories?.INCOME?.length || 0) +
        (groupedCategories?.EXPENSE?.length || 0) +
        (groupedCategories?.TRANSFER?.length || 0) >
      0;

    if (accounts.length > 0 && hasCategories) return;

    bootstrappingRef.current = true;

    const bootstrap = async () => {
      const tasks = [];

      if (accounts.length === 0) {
        tasks.push(
          api
            .get('/accounts')
            .then((res) => {
              const list = res?.data?.data || res?.data || [];
              dispatch(setAccounts(Array.isArray(list) ? list : []));
            })
            .catch(() => {})
        );
      }

      if (!hasCategories) {
        tasks.push(
          api
            .get('/categories')
            .then((res) => {
              const grouped = res?.data?.grouped || res?.grouped || res?.data || {};
              dispatch(setCategories(grouped));
            })
            .catch(() => {})
        );
      }

      await Promise.all(tasks);
      bootstrappingRef.current = false;
    };

    bootstrap();
  }, [user?.id, accounts.length, groupedCategories, dispatch]);
}
