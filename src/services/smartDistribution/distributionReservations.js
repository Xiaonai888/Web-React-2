// One reservation set per page selection pass; never persist across navigation.
export function createDistributionReservations(initial = []) {
  const ids = new Set(Array.from(initial, String));
  return {
    ids,
    reserve(rows, limit = 48) {
      const result = [];
      const max = Math.max(0, Math.min(48, Math.floor(Number(limit) || 0)));
      for (const row of rows || []) {
        if (result.length >= max) break;
        const id = String(row?.id ?? row?.story_id ?? '');
        if (!id || ids.has(id)) continue;
        ids.add(id); result.push(row);
      }
      return result;
    },
  };
}
