import { useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';
import type { MyUnionBinding } from '../types/api';

const STORAGE_KEY = 'bqyx_my_union_v1';

export function useMyUnion() {
  const [myUnion, setMyUnion] = useLocalStorage<MyUnionBinding | null>(STORAGE_KEY, null);

  const bindMyUnion = useCallback(
    (unionId: number, name?: string) => {
      if (!Number.isFinite(unionId) || unionId <= 0) return;
      setMyUnion({
        unionId,
        name: name?.trim() || undefined,
        boundAt: new Date().toISOString(),
      });
    },
    [setMyUnion]
  );

  const syncMyUnionName = useCallback(
    (unionId: number, name: string) => {
      setMyUnion(prev => {
        if (!prev || prev.unionId !== unionId || prev.name === name) return prev;
        return { ...prev, name };
      });
    },
    [setMyUnion]
  );

  const unbindMyUnion = useCallback(() => {
    setMyUnion(null);
  }, [setMyUnion]);

  return {
    myUnion,
    bindMyUnion,
    syncMyUnionName,
    unbindMyUnion,
  };
}
