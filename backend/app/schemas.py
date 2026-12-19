"""API 响应数据模型（严格对齐前端 TypeScript 契约）。"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

RankPeriod = Literal[
    "total",
    "last_1h",
    "today",
    "daily",
    "this_week",
    "weekly",
    "monthly",
    "custom",
]

ChartScale = Literal["hourly", "daily", "weekly", "monthly"]
ChartDataType = Literal["total", "growth"]
ChartQueryType = Literal["id", "name", "rank", "value_range"]


class LatestSnapshotMeta(BaseModel):
    minDate: str
    maxDate: str
    latestHour: int


class RankBoardItem(BaseModel):
    unionId: int
    name: str
    global_rank: int | None = None
    growth_rank: int | None = None
    today_rank: int
    prev_rank: int | None = None
    rank_change: int | None = None
    is_new: bool = False
    total_contribution: int
    prev_contribution: int | None = None
    growth: int | None = None
    daily_avg: int | None = None
    growth_rate: float | None = None
    per_member_growth: int | None = None
    per_member_total: int = 0
    level: int = 0
    level_change: int | None = None
    members_num: int = 0
    members_change: int | None = None
    dps: int = 0
    dps_change: int | None = None
    life: int = 0
    money: int = 0
    bs: int = 0
    gap_to_prev_total: int = 0
    gap_to_prev_growth: int | None = None
    overtake_days: int | None = None


class TopGrowthUnion(BaseModel):
    unionId: int
    name: str
    growth: int


class BiggestRiser(BaseModel):
    unionId: int
    name: str
    rank_change: int
    today_rank: int


class BiggestMemberGain(BaseModel):
    unionId: int
    name: str
    members_change: int
    members_num: int


class RankBoardSummary(BaseModel):
    totalUnions: int = 0
    activeUnions: int = 0
    totalGrowth: int = 0
    avgGrowth: int = 0
    newEntrantsCount: int = 0
    topGrowthUnion: TopGrowthUnion | None = None
    biggestRiser: BiggestRiser | None = None
    biggestMemberGain: BiggestMemberGain | None = None


class RankBoardMeta(BaseModel):
    period: RankPeriod
    dateRange: str
    startPoint: str
    endPoint: str
    dayCount: float
    minDate: str
    maxDate: str
    latestHour: int
    cached: bool
    cachedAt: str


class PaginationInfo(BaseModel):
    page: int
    pageSize: int
    totalFilteredCount: int
    totalPages: int


class RankBoardResponse(BaseModel):
    meta: RankBoardMeta
    summary: RankBoardSummary
    topThree: list[RankBoardItem]
    primaryMax: int
    myUnionItem: RankBoardItem | None = None
    myUnionFilteredIndex: int | None = None
    pagination: PaginationInfo
    items: list[RankBoardItem]


class UnionSearchItem(BaseModel):
    unionId: int
    name: str
    today_rank: int | None = None
    total_contribution: int
    level: int
    members_num: int


class UnionDailyPoint(BaseModel):
    date: str
    contribution: int
    growth: int | None = None
    level: int = 0
    members_num: int = 0
    dps: int = 0
    life: int = 0
    money: int = 0
    bs: int = 0


class UnionHourlyPoint(BaseModel):
    label: str
    date: str
    hour: int
    contribution: int
    growth: int | None = None
    total_rank: int | None = None
    rank_change: int | None = None


class UnionNeighborInfo(BaseModel):
    unionId: int
    name: str
    rank: int
    total_contribution: int
    gap: int
    avg7dGrowth: int
    predictedDays: int | None = None


class UnionProfile(BaseModel):
    unionId: int
    name: str
    current_rank: int | None = None
    total_contribution: int
    level: int
    members_num: int
    dps: int = 0
    life: int = 0
    money: int = 0
    bs: int = 0
    per_member_total: int = 0
    updatedAt: str


class UnionDetailStats(BaseModel):
    todayGrowth: int | None = None
    yesterdayGrowth: int | None = None
    avg7dGrowth: int = 0
    avg14dGrowth: int = 0
    avg30dGrowth: int = 0
    maxDailyGrowth: int | None = None
    maxDailyDate: str | None = None
    memberChange7d: int | None = None
    dpsChange7d: int | None = None


class UnionNeighbors(BaseModel):
    above: UnionNeighborInfo | None = None
    below: UnionNeighborInfo | None = None


class UnionDetailResponse(BaseModel):
    profile: UnionProfile
    stats: UnionDetailStats
    neighbors: UnionNeighbors
    recentDaily: list[UnionDailyPoint]
    hourlyActivity: list[UnionHourlyPoint]


class ChartDataset(BaseModel):
    unionId: int | None = None
    label: str
    data: list[int | None]


class ChartDataResponse(BaseModel):
    labels: list[str]
    datasets: list[ChartDataset]
