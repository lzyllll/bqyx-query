import type { RankBoardItem, RankingMode } from '../types/api';
import {
  formatCompactNumber,
  formatExactNumber,
} from './format';

export interface PosterOptions {
  items: RankBoardItem[];
  globalRankMap?: Map<number, number>;
  rankingMode: RankingMode;
  growthLabel: string;
  dateRange: string;
  topN: number;
  rangeMode?: 'top' | 'around_my';
  theme: 'dark' | 'light';
  compactNumbers: boolean;
  myUnionId: number | null;
}

function getMetricColumn(
  item: RankBoardItem,
  rankingMode: RankingMode,
  growthLabel: string,
  compact: boolean
): { header: string; text: string } {
  const fmt = (v: number | null | undefined) =>
    compact ? formatCompactNumber(v) : formatExactNumber(v);

  if (rankingMode === 'total') {
    return { header: '军队总贡献', text: fmt(item.total_contribution) };
  }
  return {
    header: growthLabel,
    text: item.growth !== null ? `+${fmt(item.growth)}` : '-',
  };
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) {
    s = s.slice(0, -1);
  }
  return `${s}…`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderLeaderboardPosterDataUrl(options: PosterOptions): string {
  const {
    items,
    globalRankMap,
    rankingMode,
    growthLabel,
    dateRange,
    topN,
    rangeMode = 'top',
    theme,
    compactNumbers,
    myUnionId,
  } = options;
  const rows = items.slice(0, topN);
  const dpr = 2;
  const width = 920;
  const headerHeight = 140;
  const tableHeaderHeight = 44;
  const rowHeight = 46;
  const footerHeight = 54;
  const padX = 28;
  const height = headerHeight + tableHeaderHeight + rows.length * rowHeight + footerHeight + 24;

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法初始化 Canvas 渲染上下文');

  ctx.scale(dpr, dpr);

  const isDark = theme === 'dark';
  const fontFamily = '"Inter", "PingFang SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif';

  // Fresh Naive-UI-inspired warm surfaces (zero gradients)
  ctx.fillStyle = isDark ? '#1c1b18' : '#f9f8f5';
  ctx.fillRect(0, 0, width, height);

  // Header: warm charcoal + 4-color solid top bar (§8.2) + playful geometric shapes (§8.3.3)
  ctx.fillStyle = '#262421';
  ctx.fillRect(0, 0, width, headerHeight);
  const segW = width / 4;
  ctx.fillStyle = '#2ac284';
  ctx.fillRect(0, 0, segW, 4);
  ctx.fillStyle = '#f7be2c';
  ctx.fillRect(segW, 0, segW, 4);
  ctx.fillStyle = '#ee536f';
  ctx.fillRect(segW * 2, 0, segW, 4);
  ctx.fillStyle = '#3ea9f4';
  ctx.fillRect(segW * 3, 0, segW, 4);

  // Playful low-contrast geometric dots in header right corner
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#f7be2c';
  ctx.beginPath();
  ctx.arc(width - 72, 48, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ee536f';
  ctx.beginPath();
  ctx.arc(width - 134, 88, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2ac284';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(width - 178, 42, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const modeTitle = rankingMode === 'total' ? '按总贡献排名' : `${growthLabel}排名`;
  const firstRank = rows.length > 0 ? (rows[0].global_rank ?? globalRankMap?.get(rows[0].unionId) ?? 1) : 1;
  const lastRank =
    rows.length > 0
      ? (rows[rows.length - 1].global_rank ?? globalRankMap?.get(rows[rows.length - 1].unionId) ?? rows.length)
      : rows.length;
  const posterHeadline =
    rangeMode === 'around_my'
      ? `${modeTitle} · 我军周边 #${firstRank}~#${lastRank}`
      : `${modeTitle} TOP ${rows.length}`;

  ctx.fillStyle = '#ffea8a';
  ctx.font = `600 13px ${fontFamily}`;
  ctx.fillText('爆枪英雄 · 军队数据战报', padX + 4, 38);

  ctx.fillStyle = '#ffffff';
  ctx.font = `600 28px ${fontFamily}`;
  ctx.fillText(posterHeadline, padX + 4, 78);

  ctx.fillStyle = '#d9d8d4';
  ctx.font = `400 13px ${fontFamily}`;
  ctx.fillText(`统计时间：${dateRange}`, padX + 4, 108);

  // Table Container Card
  const tableTop = headerHeight - 14;
  const tableWidth = width - padX * 2;
  const tableHeight = tableHeaderHeight + rows.length * rowHeight + 8;

  drawRoundedRect(ctx, padX, tableTop, tableWidth, tableHeight, 10);
  ctx.fillStyle = isDark ? '#21242c' : '#ffffff';
  ctx.fill();
  ctx.strokeStyle = isDark ? '#323642' : '#e2e6ec';
  ctx.lineWidth = 1;
  ctx.stroke();

  const colRank = padX + 36;
  const colName = padX + 82;
  const colTotalRank = padX + 370;
  const colChange = padX + 468;
  const colPrimary = padX + 635;
  const colSecondary = padX + 772;
  const colMembers = padX + 845;

  const sampleHeader = rows[0]
    ? getMetricColumn(rows[0], rankingMode, growthLabel, compactNumbers).header
    : modeTitle;
  const secondaryHeader = rankingMode === 'total' ? growthLabel : '军队总贡献';

  ctx.fillStyle = isDark ? '#292d38' : '#fafbfc';
  drawRoundedRect(ctx, padX + 1, tableTop + 1, tableWidth - 2, tableHeaderHeight, 9);
  ctx.fill();

  ctx.fillStyle = isDark ? '#adb5bf' : '#565d6d';
  ctx.font = `600 12px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText('排名', colRank, tableTop + 26);
  ctx.textAlign = 'left';
  ctx.fillText('军队名称', colName, tableTop + 26);
  ctx.textAlign = 'right';
  ctx.fillText('总榜', colTotalRank, tableTop + 26);
  ctx.textAlign = 'center';
  ctx.fillText('军队排名上升', colChange, tableTop + 26);
  ctx.textAlign = 'right';
  ctx.fillText(sampleHeader, colPrimary, tableTop + 26);
  ctx.fillText(secondaryHeader, colSecondary, tableTop + 26);
  ctx.fillText('人数', colMembers, tableTop + 26);

  const fmt = (v: number | null | undefined) =>
    compactNumbers ? formatCompactNumber(v) : formatExactNumber(v);

  rows.forEach((item, index) => {
    const rank = globalRankMap?.get(item.unionId) ?? index + 1;
    const y = tableTop + tableHeaderHeight + index * rowHeight;
    const isMy = myUnionId !== null && item.unionId === myUnionId;

    if (isMy) {
      ctx.fillStyle = isDark ? 'rgba(24, 160, 88, 0.22)' : '#e8fff7';
      ctx.fillRect(padX + 2, y, tableWidth - 4, rowHeight);
    } else if (index % 2 === 1) {
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.02)' : '#fcfcfb';
      ctx.fillRect(padX + 2, y, tableWidth - 4, rowHeight);
    }

    ctx.strokeStyle = isDark ? '#2c303b' : '#f4f6f8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX + 12, y + rowHeight);
    ctx.lineTo(padX + tableWidth - 12, y + rowHeight);
    ctx.stroke();

    const midY = y + rowHeight / 2 + 5;

    if (rank === 1) {
      drawRoundedRect(ctx, colRank - 13, y + rowHeight / 2 - 12, 26, 24, 6);
      ctx.fillStyle = isDark ? '#8f3c00' : '#fff8d6';
      ctx.fill();
      ctx.fillStyle = isDark ? '#ffea8a' : '#8f3c00';
      ctx.font = `600 13px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(rank), colRank, midY);
    } else if (rank === 2) {
      drawRoundedRect(ctx, colRank - 13, y + rowHeight / 2 - 12, 26, 24, 6);
      ctx.fillStyle = isDark ? '#99192f' : '#ffe8ee';
      ctx.fill();
      ctx.fillStyle = isDark ? '#fdb3c6' : '#99192f';
      ctx.font = `600 13px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(rank), colRank, midY);
    } else if (rank === 3) {
      drawRoundedRect(ctx, colRank - 13, y + rowHeight / 2 - 12, 26, 24, 6);
      ctx.fillStyle = isDark ? '#0a682b' : '#e8fff7';
      ctx.fill();
      ctx.fillStyle = isDark ? '#9cf7d6' : '#0a682b';
      ctx.font = `600 13px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(rank), colRank, midY);
    } else {
      ctx.fillStyle = isDark ? '#8a95a1' : '#565d6d';
      ctx.font = `600 13px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(rank), colRank, midY);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = isDark ? '#fafbfc' : '#21242c';
    ctx.font = `600 14px ${fontFamily}`;
    const nameLabel = isMy ? `★ ${item.name}` : item.name;
    ctx.fillText(truncateText(ctx, nameLabel, 240), colName, midY);

    ctx.textAlign = 'right';
    ctx.fillStyle = isDark ? '#adb5bf' : '#444957';
    ctx.font = `400 13px ${fontFamily}`;
    ctx.fillText(`#${item.today_rank}`, colTotalRank, midY);

    ctx.textAlign = 'center';
    if (item.is_new) {
      ctx.fillStyle = isDark ? '#70cbff' : '#063fad';
      ctx.font = `600 12px ${fontFamily}`;
      ctx.fillText('新上榜', colChange, midY);
    } else if (item.rank_change !== null && item.rank_change > 0) {
      ctx.fillStyle = isDark ? '#5ee2b1' : '#0a682b';
      ctx.font = `600 13px ${fontFamily}`;
      ctx.fillText(`↑ ${item.rank_change}`, colChange, midY);
    } else if (item.rank_change !== null && item.rank_change < 0) {
      ctx.fillStyle = isDark ? '#ef80a5' : '#99192c';
      ctx.font = `600 13px ${fontFamily}`;
      ctx.fillText(`↓ ${Math.abs(item.rank_change)}`, colChange, midY);
    } else {
      ctx.fillStyle = isDark ? '#7b776f' : '#9b9890';
      ctx.font = `400 12px ${fontFamily}`;
      ctx.fillText('持平', colChange, midY);
    }

    const metricInfo = getMetricColumn(item, rankingMode, growthLabel, compactNumbers);
    ctx.textAlign = 'right';
    ctx.fillStyle =
      rankingMode === 'total'
        ? isDark
          ? '#fcfcfb'
          : '#262421'
        : isDark
        ? '#5ee2b1'
        : '#0e7739';
    ctx.font = `600 14px ${fontFamily}`;
    ctx.fillText(metricInfo.text, colPrimary, midY);

    ctx.fillStyle = isDark ? '#d0d5dc' : '#444957';
    ctx.font = `400 13px ${fontFamily}`;
    const secondaryVal =
      rankingMode === 'total'
        ? item.growth !== null
          ? `+${fmt(item.growth)}`
          : '-'
        : fmt(item.total_contribution);
    ctx.fillText(secondaryVal, colSecondary, midY);

    ctx.fillStyle = isDark ? '#adb5bf' : '#565d6d';
    ctx.font = `400 13px ${fontFamily}`;
    ctx.fillText(`${item.members_num}人`, colMembers, midY);
  });

  const footerY = tableTop + tableHeight + 32;
  ctx.textAlign = 'left';
  ctx.fillStyle = isDark ? '#8a95a1' : '#565d6d';
  ctx.font = `400 12px ${fontFamily}`;
  const nowStr = new Date().toLocaleString('zh-CN', { hour12: false });
  ctx.fillText(`生成时间：${nowStr} · 爆枪英雄军队数据榜`, padX + 4, footerY);

  ctx.textAlign = 'right';
  ctx.fillText('数据覆盖全服总贡献前 2000 军队', width - padX - 4, footerY);

  return canvas.toDataURL('image/png');
}
