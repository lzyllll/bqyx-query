import { useCallback, useMemo } from 'react';
import { useLocalStorage } from './useLocalStorage';

const STORAGE_KEY = 'bqyx_favorite_unions_v1';

export function useFavorites() {
  const [favoriteIds, setFavoriteIds] = useLocalStorage<number[]>(STORAGE_KEY, []);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const toggleFavorite = useCallback(
    (unionId: number) => {
      setFavoriteIds(prev => {
        if (prev.includes(unionId)) {
          return prev.filter(id => id !== unionId);
        }
        return [...prev, unionId];
      });
    },
    [setFavoriteIds]
  );

  const isFavorite = useCallback((unionId: number) => favoriteSet.has(unionId), [favoriteSet]);

  const clearFavorites = useCallback(() => {
    setFavoriteIds([]);
  }, [setFavoriteIds]);

  return {
    favoriteIds,
    favoriteSet,
    isFavorite,
    toggleFavorite,
    clearFavorites,
  };
}
