import { useCallback, useEffect, useState } from 'react';
import { fetchRankMeta, trackFeature, trackFeatureOncePerSession } from './api/client';
import { AmbientMilkTeaBg } from './components/AmbientMilkTeaBg';
import { AnalyticsPage } from './components/analytics/AnalyticsPage';
import { ChartsPage } from './components/charts/ChartsPage';
import { Footer } from './components/Footer';
import { Header, type ActiveTab } from './components/Header';
import { LeaderboardPage } from './components/leaderboard/LeaderboardPage';
import { MyUnionModal } from './components/MyUnionModal';
import { UnionDetailDrawer } from './components/union/UnionDetailDrawer';
import { useFavorites } from './hooks/useFavorites';
import { useMyUnion } from './hooks/useMyUnion';
import type {
  ChartDataType,
  ChartJumpPayload,
  LatestSnapshotMeta,
} from './types/api';

function getInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'leaderboard';
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path.startsWith('/analytics') || hash === '#analytics') return 'analytics';
  if (path.startsWith('/charts') || hash === '#charts') return 'charts';
  return 'leaderboard';
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(getInitialTab);
  const [snapshotMeta, setSnapshotMeta] = useState<LatestSnapshotMeta | null>(null);
  const [myUnionModalOpen, setMyUnionModalOpen] = useState<boolean>(false);
  const [detailUnionId, setDetailUnionId] = useState<number | null>(null);
  const [chartJumpPayload, setChartJumpPayload] = useState<ChartJumpPayload | null>(null);

  const { myUnion, bindMyUnion, syncMyUnionName, unbindMyUnion } = useMyUnion();
  const { favoriteIds, favoriteSet, isFavorite, toggleFavorite } = useFavorites();

  useEffect(() => {
    fetchRankMeta()
      .then(setSnapshotMeta)
      .catch(() => {
        // fallback gracefully in child components
      });
  }, []);

  const handleTabChange = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const nextUrl = tab === 'leaderboard' ? '/' : `/${tab}`;
      if (window.location.pathname !== nextUrl) {
        window.history.replaceState(null, '', nextUrl);
      }
    }
  }, []);

  const handleToggleFavoriteTracked = useCallback(
    (unionId: number) => {
      const wasFav = isFavorite(unionId);
      toggleFavorite(unionId);
      if (!wasFav) {
        trackFeatureOncePerSession('ui:favorite', `会话使用关注 (#${unionId})`);
      }
    },
    [isFavorite, toggleFavorite]
  );

  const handleBindMyUnionTracked = useCallback(
    (unionId: number, name?: string) => {
      bindMyUnion(unionId, name);
      trackFeature('ui:bind_my_union', name ? `${name} (#${unionId})` : `#${unionId}`);
    },
    [bindMyUnion]
  );

  const handleJumpToChart = useCallback(
    (unionIds: number[], type?: ChartDataType) => {
      if (unionIds.length === 0) return;
      if (unionIds.length > 1) {
        trackFeature('ui:compare_chart', `${unionIds.length}支军队对比`);
      }
      setChartJumpPayload({
        unionIds,
        type: type ?? 'growth',
        metric: 'contribution',
        nonce: Date.now(),
      });
      handleTabChange('charts');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [handleTabChange]
  );

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-clip">
      <AmbientMilkTeaBg />
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        meta={snapshotMeta}
        myUnion={myUnion}
        favoriteCount={favoriteIds.length}
        onOpenMyUnionModal={() => setMyUnionModalOpen(true)}
        onQuickViewMyUnionDetail={() => {
          if (myUnion) setDetailUnionId(myUnion.unionId);
        }}
      />

      <main className="relative z-10 flex-1 max-w-[1280px] 2xl:max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className={activeTab === 'leaderboard' ? 'view-enter' : 'hidden'}>
          <LeaderboardPage
            snapshotMeta={snapshotMeta}
            myUnion={myUnion}
            onSyncMyUnionName={syncMyUnionName}
            onOpenMyUnionModal={() => setMyUnionModalOpen(true)}
            favoriteIds={favoriteIds}
            favoriteSet={favoriteSet}
            onToggleFavorite={handleToggleFavoriteTracked}
            onOpenUnionDetail={setDetailUnionId}
            onJumpToChart={handleJumpToChart}
          />
        </div>
        <div className={activeTab === 'charts' ? 'view-enter' : 'hidden'}>
          <ChartsPage
            snapshotMeta={snapshotMeta}
            myUnion={myUnion}
            favoriteIds={favoriteIds}
            jumpPayload={chartJumpPayload}
            onOpenMyUnionModal={() => setMyUnionModalOpen(true)}
            onOpenUnionDetail={setDetailUnionId}
          />
        </div>
        <div className={activeTab === 'analytics' ? 'view-enter' : 'hidden'}>
          <AnalyticsPage
            active={activeTab === 'analytics'}
            onOpenUnionDetail={setDetailUnionId}
          />
        </div>
      </main>

      <Footer />

      {/* 绑定我的军队弹窗 */}
      <MyUnionModal
        open={myUnionModalOpen}
        myUnion={myUnion}
        onClose={() => setMyUnionModalOpen(false)}
        onBind={handleBindMyUnionTracked}
        onUnbind={unbindMyUnion}
      />

      {/* 全局军队详细档案抽屉 */}
      <UnionDetailDrawer
        unionId={detailUnionId}
        myUnionId={myUnion?.unionId ?? null}
        isFavorite={detailUnionId !== null && isFavorite(detailUnionId)}
        onClose={() => setDetailUnionId(null)}
        onBindAsMyUnion={handleBindMyUnionTracked}
        onToggleFavorite={handleToggleFavoriteTracked}
        onJumpToChart={id => handleJumpToChart([id])}
      />
    </div>
  );
}

export default App;
