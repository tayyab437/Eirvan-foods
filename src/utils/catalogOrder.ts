/**
 * Sorts Firestore-synced catalog documents to preserve initial editorial order
 * (preventing lexicographical doc-ID shuffling like prod-1, prod-10, prod-2
 * that causes visible card reordering and layout shift after hydration).
 */
export function sortByInitialOrder<T extends { id?: string | null }>(
  items: T[],
  initialItems: readonly T[]
): T[] {
  if (items.length <= 1) return items;

  const orderMap = new Map<string, number>();
  initialItems.forEach((item, index) => {
    const safeId = typeof item?.id === 'string' ? item.id : '';
    if (safeId) {
      orderMap.set(safeId, index);
    }
  });

  return [...items].sort((a, b) => {
    const idA = typeof a?.id === 'string' ? a.id : '';
    const idB = typeof b?.id === 'string' ? b.id : '';
    const idxA = idA ? orderMap.get(idA) : undefined;
    const idxB = idB ? orderMap.get(idB) : undefined;
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    return idA.localeCompare(idB);
  });
}

