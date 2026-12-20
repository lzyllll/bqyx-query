export interface UnionName {
  unionId: number;
  name: string | null;
}

const storageKey = 'bqyx_union_names_v1';
const limit = 5000;
const names = new Map<number, string>();

function store({ unionId, name }: UnionName) {
  if (!Number.isInteger(unionId) || unionId <= 0 || typeof name !== 'string' ||
      !name.trim() || name === `ID:${unionId}` || names.get(unionId) === name) return false;
  names.set(unionId, name);
  if (names.size > limit) names.delete(names.keys().next().value!);
  return true;
}

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) {
    for (const entry of saved) {
      if (Array.isArray(entry)) store({ unionId: entry[0], name: entry[1] });
    }
  }
} catch {
  // 隐私模式或旧数据损坏时仍可使用内存缓存。
}

export function rememberUnionNames(rows: UnionName[]) {
  let changed = false;
  for (const row of rows) {
    if (store(row)) changed = true;
  }
  if (!changed) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify([...names]));
  } catch {
    // 浏览器存储不可写时不影响正常查询。
  }
}

export function cachedUnionName(id: number) {
  return names.get(id) ?? null;
}

export function matchCachedUnions(keyword: string, mode: 'id' | 'name'): UnionName[] {
  const found: UnionName[] = [];
  const query = keyword.toLowerCase();
  for (const [unionId, name] of names) {
    if (name.toLowerCase().includes(query) || (mode === 'id' && String(unionId).includes(query))) {
      found.push({ unionId, name });
      if (found.length === 20) break;
    }
  }
  return found;
}
