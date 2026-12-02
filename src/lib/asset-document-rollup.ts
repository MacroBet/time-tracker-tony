import type { Asset } from "./commissioning";
import {
  sumTagDocumentCounts,
  type buildTagDocumentIndex,
  type TagDocumentCounts,
} from "./tag-document-progress";

type AssetLink = Pick<Asset, "id" | "parentAssetId">;

function assetSubtreeIndex(assets: readonly AssetLink[]) {
  const known = new Set(assets.map((asset) => asset.id));
  const children = new Map<string, string[]>();
  for (const asset of assets) {
    if (!asset.parentAssetId || !known.has(asset.parentAssetId)) continue;
    const siblings = children.get(asset.parentAssetId) ?? [];
    siblings.push(asset.id);
    children.set(asset.parentAssetId, siblings);
  }
  return (assetId: string) => {
    const found = new Set<string>();
    const pending = known.has(assetId) ? [assetId] : [];
    while (pending.length) {
      const current = pending.pop()!;
      if (found.has(current)) continue;
      found.add(current);
      for (const child of children.get(current) ?? []) pending.push(child);
    }
    return found;
  };
}

export function assetSubtreeIds(assets: readonly AssetLink[], assetId: string) {
  return assetSubtreeIndex(assets)(assetId);
}

export function buildAssetDocumentRollups(
  assets: readonly AssetLink[],
  index: Pick<ReturnType<typeof buildTagDocumentIndex>, "forAsset">,
) {
  const subtree = assetSubtreeIndex(assets);
  const cache = new Map<
    string,
    { counts: TagDocumentCounts | undefined; descendants: number }
  >();
  return (assetId: string) => {
    const cached = cache.get(assetId);
    if (cached) return cached;
    const ids = subtree(assetId);
    const rows = [...ids].flatMap((id) => {
      const counts = index.forAsset(id);
      return counts ? [counts] : [];
    });
    const summary = {
      descendants: Math.max(0, ids.size - 1),
      counts: rows.length ? sumTagDocumentCounts(rows) : undefined,
    };
    cache.set(assetId, summary);
    return summary;
  };
}
