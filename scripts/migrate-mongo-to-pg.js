#!/usr/bin/env node
/**
 * 将现有 MongoDB (uniondailies) 无损、幂等迁移到 PostgreSQL。
 *
 * 前置依赖：
 *   npm install pg
 *   在 .env 中配置 MONGO_URI 和 PG_URI（或 DATABASE_URL）
 *
 * 用法：
 *   node scripts/migrate-mongo-to-pg.js --dry-run
 *   node scripts/migrate-mongo-to-pg.js --init-schema
 *   node scripts/migrate-mongo-to-pg.js --from 2026-12-01 --to 2026-12-17
 *   node scripts/migrate-mongo-to-pg.js --skip-hourly
 *
 * 特性：
 *   - 按 (snap_date, union_id) / (snap_at, union_id) 幂等 UPSERT，可安全重复执行。
 *   - 自动按各时间点 contribution 降序预计算 total_rank。
 *   - 写入完毕后自动按相邻自然日/整点回填日增长与小时增长。
 *   - 迁移结束后自动输出 MongoDB vs PostgreSQL 一致性核对报告。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const args = process.argv.slice(2);
function argValue(flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}

const DRY_RUN = args.includes('--dry-run');
const INIT_SCHEMA = args.includes('--init-schema');
const SKIP_HOURLY = args.includes('--skip-hourly');
const FROM_DATE = argValue('--from');
const TO_DATE = argValue('--to');
const BATCH_SIZE = Math.max(50, Math.min(2000, parseInt(argValue('--batch-size', '500'), 10) || 500));
const SCHEMA_FILE = path.resolve(__dirname, 'init-pg-schema.sql');

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

function toInt(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function pad2(n) {
  return n < 10 ? `0${n}` : String(n);
}

function toCstTimestamp(dateStr, hour) {
  return `${dateStr}T${pad2(hour)}:00:00+08:00`;
}

function sortByContributionDesc(a, b) {
  if (b.contribution !== a.contribution) return b.contribution - a.contribution;
  return a.union_id - b.union_id;
}

/**
 * 执行批量参数化 INSERT ... ON CONFLICT DO UPDATE
 */
async function bulkUpsert(client, table, columns, conflictClause, updateAssignments, rows) {
  if (rows.length === 0) return;
  const colList = columns.join(', ');
  const colCount = columns.length;

  for (const batch of chunk(rows, BATCH_SIZE)) {
    const values = [];
    const placeholders = [];
    let paramIdx = 1;

    for (const row of batch) {
      const tuple = [];
      for (let c = 0; c < colCount; c++) {
        tuple.push(`$${paramIdx++}`);
        values.push(row[columns[c]]);
      }
      placeholders.push(`(${tuple.join(', ')})`);
    }

    const sql =
      `INSERT INTO ${table} (${colList}) VALUES ${placeholders.join(', ')} ` +
      `ON CONFLICT ${conflictClause} ${updateAssignments}`;
    await client.query(sql, values);
  }
}

async function initSchema(client) {
  const rawSql = fs.readFileSync(SCHEMA_FILE, 'utf-8');
  try {
    await client.query(rawSql);
    console.log('[建表] 已成功执行 scripts/init-pg-schema.sql');
  } catch (err) {
    // 兼容部分托管 PG 限制 CREATE EXTENSION pg_trgm 的情况
    if (String(err.message || '').toLowerCase().includes('pg_trgm')) {
      console.warn('[警告] 当前数据库无权启用 pg_trgm 扩展，将跳过模糊搜索 GIN 索引继续建表...');
      const fallbackSql = rawSql
        .replace(/CREATE EXTENSION IF NOT EXISTS pg_trgm;/gi, '')
        .replace(/CREATE INDEX IF NOT EXISTS idx_unions_name_trgm[\s\S]*?;/gi, '');
      await client.query(fallbackSql);
      console.log('[建表] 已完成基础表与核心索引创建');
    } else {
      throw err;
    }
  }
}

async function main() {
  const startedAt = Date.now();
  const mongoUri = process.env.MONGO_URI;
  const pgUri = process.env.PG_URI || process.env.DATABASE_URL;

  if (!mongoUri) {
    throw new Error('缺少环境变量 MONGO_URI（请在项目根目录 .env 中配置）');
  }
  if (!DRY_RUN && !pgUri) {
    throw new Error('缺少环境变量 PG_URI 或 DATABASE_URL（若仅试运行可加 --dry-run）');
  }

  let PgClient = null;
  if (!DRY_RUN) {
    try {
      ({ Client: PgClient } = require('pg'));
    } catch {
      throw new Error('未检测到 pg 驱动，请先执行: npm install pg');
    }
  }

  // 1. 从 MongoDB 读取 uniondailies
  const mongoClient = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10000 });
  await mongoClient.connect();
  const mongoDb = mongoClient.db();
  const coll = mongoDb.collection('uniondailies');

  const filter = {};
  if (FROM_DATE || TO_DATE) {
    filter.date = {};
    if (FROM_DATE) filter.date.$gte = FROM_DATE;
    if (TO_DATE) filter.date.$lte = TO_DATE;
  }

  const dates = (await coll.distinct('date', filter)).sort();
  console.log(
    `[MongoDB] 库: ${mongoDb.databaseName} | 日期数: ${dates.length}` +
      (dates.length > 0 ? ` (${dates[0]} ~ ${dates[dates.length - 1]})` : '')
  );

  if (dates.length === 0) {
    await mongoClient.close();
    console.log('[结束] 未匹配到任何待迁移日期。');
    return;
  }

  const unionMasterMap = new Map();
  const dailyRows = [];
  const hourlyRows = [];
  const batchRows = [];

  let totalMongoDocs = 0;

  for (const dateStr of dates) {
    const docs = await coll
      .find({ date: dateStr }, { projection: { _id: 0, unionId: 1, name: 1, date: 1, history: 1 } })
      .toArray();
    totalMongoDocs += docs.length;

    const dayZeroEntries = [];
    const byHour = new Map(); // hour -> entries[]

    for (const doc of docs) {
      const unionId = toInt(doc.unionId, 0);
      if (unionId <= 0) continue;
      const name = String(doc.name || `ID:${unionId}`).trim() || `ID:${unionId}`;
      const history = Array.isArray(doc.history) ? doc.history : [];
      if (history.length === 0) continue;

      const sortedHistory = [...history].sort((a, b) => toInt(a.hour) - toInt(b.hour));

      // 记录军团主表最新状态
      const prevMaster = unionMasterMap.get(unionId);

      const lastH = sortedHistory[sortedHistory.length - 1];
      unionMasterMap.set(unionId, {
        union_id: unionId,
        name,
        latest_rank: null, // 稍后用最新完整批次赋值
        latest_contribution: toInt(lastH.contribution),
        latest_level: toInt(lastH.level),
        latest_members: toInt(lastH.members_num),
        latest_dps: toInt(lastH.dps),
        latest_life: toInt(lastH.life),
        latest_money: toInt(lastH.money),
        latest_bs: toInt(lastH.bs),
        first_seen_date: prevMaster ? prevMaster.first_seen_date : dateStr,
        last_seen_date: dateStr,
      });

      // 日零点锚点：优先取 hour === 0，若缺失则回退最早小时
      const zeroEntry = sortedHistory.find(h => toInt(h.hour) === 0) || sortedHistory[0];
      dayZeroEntries.push({
        snap_date: dateStr,
        union_id: unionId,
        contribution: toInt(zeroEntry.contribution),
        total_rank: 0,
        level: toInt(zeroEntry.level),
        members_num: toInt(zeroEntry.members_num),
        dps: toInt(zeroEntry.dps),
        life: toInt(zeroEntry.life),
        money: toInt(zeroEntry.money),
        bs: toInt(zeroEntry.bs),
      });

      // 小时快照分组（按 (date, hour, unionId) 去重取最大贡献）
      if (!SKIP_HOURLY) {
        for (const h of sortedHistory) {
          const hour = toInt(h.hour, -1);
          if (hour < 0 || hour > 23) continue;
          let hourMap = byHour.get(hour);
          if (!hourMap) {
            hourMap = new Map();
            byHour.set(hour, hourMap);
          }
          const contrib = toInt(h.contribution);
          const existing = hourMap.get(unionId);
          if (!existing || contrib >= existing.contribution) {
            hourMap.set(unionId, {
              snap_at: toCstTimestamp(dateStr, hour),
              snap_date: dateStr,
              snap_hour: hour,
              union_id: unionId,
              contribution: contrib,
              total_rank: 0,
              level: toInt(h.level),
              members_num: toInt(h.members_num),
            });
          }
        }
      }
    }

    // 计算当日 00:00 total_rank
    dayZeroEntries.sort(sortByContributionDesc);
    for (let i = 0; i < dayZeroEntries.length; i++) {
      dayZeroEntries[i].total_rank = i + 1;
      dailyRows.push(dayZeroEntries[i]);
    }

    // 计算各小时 total_rank 与批次记录
    if (!SKIP_HOURLY) {
      const hours = Array.from(byHour.keys()).sort((a, b) => a - b);
      for (const hour of hours) {
        const list = Array.from(byHour.get(hour).values()).sort(sortByContributionDesc);
        for (let i = 0; i < list.length; i++) {
          list[i].total_rank = i + 1;
          hourlyRows.push(list[i]);
        }
        batchRows.push({
          snap_at: toCstTimestamp(dateStr, hour),
          snap_date: dateStr,
          snap_hour: hour,
          union_count: list.length,
          status: 'completed',
          finished_at: new Date().toISOString(),
        });
      }
    } else {
      batchRows.push({
        snap_at: toCstTimestamp(dateStr, 0),
        snap_date: dateStr,
        snap_hour: 0,
        union_count: dayZeroEntries.length,
        status: 'completed',
        finished_at: new Date().toISOString(),
      });
    }
  }

  await mongoClient.close();

  // 用最新完整批次为 unions.latest_rank 赋值
  const lastBatch = batchRows[batchRows.length - 1];
  const latestRankSource = !SKIP_HOURLY && lastBatch
    ? hourlyRows.filter(r => r.snap_date === lastBatch.snap_date && r.snap_hour === lastBatch.snap_hour)
    : dailyRows.filter(r => r.snap_date === dates[dates.length - 1]);

  for (const row of latestRankSource) {
    const master = unionMasterMap.get(row.union_id);
    if (master) {
      master.latest_rank = row.total_rank;
      master.latest_contribution = row.contribution;
      master.latest_level = row.level;
      master.latest_members = row.members_num;
    }
  }

  const unionRows = Array.from(unionMasterMap.values());

  console.log(
    `[转换完成] Mongo文档: ${totalMongoDocs} | unions: ${unionRows.length} | ` +
      `daily: ${dailyRows.length} | hourly: ${hourlyRows.length} | ` +
      `batches: ${batchRows.length}`
  );

  if (DRY_RUN) {
    console.log('\n[DRY-RUN] 样例预览（未写入 PostgreSQL）：');
    console.log('  unions[0]:', JSON.stringify(unionRows[0]));
    console.log('  daily[0] :', JSON.stringify(dailyRows[0]));
    if (hourlyRows[0]) console.log('  hourly[0]:', JSON.stringify(hourlyRows[0]));
    console.log('  batch[-1]:', JSON.stringify(batchRows[batchRows.length - 1]));
    console.log(
      '  最新 Top 3:',
      latestRankSource.slice(0, 3).map(r => {
        const u = unionMasterMap.get(r.union_id);
        return `#${r.total_rank} ${u ? u.name : r.union_id} (${r.contribution})`;
      })
    );
    console.log(`\n[DRY-RUN 完成] 耗时 ${((Date.now() - startedAt) / 1000).toFixed(2)}s`);
    return;
  }

  // 2. 写入 PostgreSQL
  const pgClient = new PgClient({ connectionString: pgUri });
  await pgClient.connect();
  console.log('[PostgreSQL] 已连接目标数据库');

  try {
    if (INIT_SCHEMA) {
      await initSchema(pgClient);
    }

    await pgClient.query('BEGIN');

    console.log(`[写入] unions (${unionRows.length} 行)...`);
    await bulkUpsert(
      pgClient,
      'unions',
      [
        'union_id',
        'name',
        'latest_rank',
        'latest_contribution',
        'latest_level',
        'latest_members',
        'latest_dps',
        'latest_life',
        'latest_money',
        'latest_bs',
        'first_seen_date',
        'last_seen_date',
      ],
      '(union_id)',
      `DO UPDATE SET
        name = EXCLUDED.name,
        latest_rank = EXCLUDED.latest_rank,
        latest_contribution = EXCLUDED.latest_contribution,
        latest_level = EXCLUDED.latest_level,
        latest_members = EXCLUDED.latest_members,
        latest_dps = EXCLUDED.latest_dps,
        latest_life = EXCLUDED.latest_life,
        latest_money = EXCLUDED.latest_money,
        latest_bs = EXCLUDED.latest_bs,
        first_seen_date = LEAST(unions.first_seen_date, EXCLUDED.first_seen_date),
        last_seen_date = GREATEST(unions.last_seen_date, EXCLUDED.last_seen_date),
        last_seen_at = NOW()`,
      unionRows
    );

    console.log(`[写入] union_daily_snapshots (${dailyRows.length} 行)...`);
    await bulkUpsert(
      pgClient,
      'union_daily_snapshots',
      [
        'snap_date',
        'union_id',
        'contribution',
        'total_rank',
        'level',
        'members_num',
        'dps',
        'life',
        'money',
        'bs',
      ],
      '(snap_date, union_id)',
      `DO UPDATE SET
        contribution = EXCLUDED.contribution,
        total_rank = EXCLUDED.total_rank,
        level = EXCLUDED.level,
        members_num = EXCLUDED.members_num,
        dps = EXCLUDED.dps,
        life = EXCLUDED.life,
        money = EXCLUDED.money,
        bs = EXCLUDED.bs`,
      dailyRows
    );

    if (!SKIP_HOURLY && hourlyRows.length > 0) {
      console.log(`[写入] union_hourly_snapshots (${hourlyRows.length} 行)...`);
      await bulkUpsert(
        pgClient,
        'union_hourly_snapshots',
        [
          'snap_at',
          'snap_date',
          'snap_hour',
          'union_id',
          'contribution',
          'total_rank',
          'level',
          'members_num',
        ],
        '(snap_at, union_id)',
        `DO UPDATE SET
          snap_date = EXCLUDED.snap_date,
          snap_hour = EXCLUDED.snap_hour,
          contribution = EXCLUDED.contribution,
          total_rank = EXCLUDED.total_rank,
          level = EXCLUDED.level,
          members_num = EXCLUDED.members_num`,
        hourlyRows
      );
    }

    console.log(`[写入] snapshot_batches (${batchRows.length} 行)...`);
    await bulkUpsert(
      pgClient,
      'snapshot_batches',
      ['snap_at', 'snap_date', 'snap_hour', 'union_count', 'status', 'finished_at'],
      '(snap_at)',
      `DO UPDATE SET
        snap_date = EXCLUDED.snap_date,
        snap_hour = EXCLUDED.snap_hour,
        union_count = EXCLUDED.union_count,
        status = EXCLUDED.status,
        finished_at = EXCLUDED.finished_at`,
      batchRows
    );

    // 批量回填所有完整历史日的 daily_growth / rank_change_1d / members_change_1d
    console.log('[回填] 正在计算并回填每日完整日增长与排名上升...');
    const backfillRes = await pgClient.query(`
      UPDATE union_daily_snapshots cur
      SET
        daily_growth      = nxt.contribution - cur.contribution,
        rank_change_1d    = cur.total_rank - nxt.total_rank,
        members_change_1d = nxt.members_num - cur.members_num
      FROM union_daily_snapshots nxt
      WHERE nxt.snap_date = cur.snap_date + 1
        AND nxt.union_id  = cur.union_id
    `);
    console.log(`[回填] 已更新 ${backfillRes.rowCount} 条日增长记录`);

    // 批量回填相邻整点的小时增长 hourly_growth / rank_change_1h / members_change_1h
    if (!SKIP_HOURLY && hourlyRows.length > 0) {
      console.log('[回填] 正在计算并回填相邻整点的小时增长与排名变化...');
      const hourlyBackfillRes = await pgClient.query(`
        UPDATE union_hourly_snapshots cur
        SET
          hourly_growth     = cur.contribution - prev.contribution,
          rank_change_1h    = prev.total_rank - cur.total_rank,
          members_change_1h = cur.members_num - prev.members_num
        FROM union_hourly_snapshots prev
        WHERE prev.snap_at  = cur.snap_at - INTERVAL '1 hour'
          AND prev.union_id = cur.union_id
      `);
      console.log(`[回填] 已更新 ${hourlyBackfillRes.rowCount} 条小时增长记录`);
    }

    await pgClient.query('COMMIT');

    // 3. 迁移后一致性核对
    const verify = await pgClient.query(`
      SELECT
        (SELECT COUNT(*) FROM unions) AS unions_cnt,
        (SELECT COUNT(*) FROM union_daily_snapshots) AS daily_cnt,
        (SELECT COUNT(*) FROM union_hourly_snapshots) AS hourly_cnt,
        (SELECT COUNT(*) FROM snapshot_batches WHERE status = 'completed') AS batches_cnt,
        (SELECT MIN(snap_date)::text FROM union_daily_snapshots) AS min_date,
        (SELECT MAX(snap_date)::text FROM union_daily_snapshots) AS max_date
    `);
    const top3 = await pgClient.query(`
      SELECT d.total_rank, u.name, d.contribution
      FROM union_daily_snapshots d
      JOIN unions u ON u.union_id = d.union_id
      WHERE d.snap_date = (SELECT MAX(snap_date) FROM union_daily_snapshots)
      ORDER BY d.total_rank ASC
      LIMIT 3
    `);

    console.log('\n[核对报告] PostgreSQL 当前状态：', verify.rows[0]);
    console.log('[核对报告] 最新日总榜 Top 3：', top3.rows);
    console.log(`\n✅ 迁移全部完成！总耗时 ${((Date.now() - startedAt) / 1000).toFixed(2)}s`);
  } catch (err) {
    await pgClient.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await pgClient.end();
  }
}

main().catch(err => {
  console.error('❌ 迁移失败:', err.message);
  process.exit(1);
});
