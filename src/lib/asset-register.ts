import type { Asset } from "./commissioning";

type AssetField = "area" | "phase";

export function assetFieldOptions(assets: Asset[], field: AssetField) {
  return [
    ...new Set(
      assets
        .map((asset) => asset[field]?.trim())
        .filter((value): value is string => Boolean(value)),
    ),
  ]
    .sort((a, b) => a.localeCompare(b))
    .map((label) => ({ value: `value:${label}`, label }));
}

function matchesField(asset: Asset, field: AssetField, filter: string) {
  const value = asset[field]?.trim() || "";
  return (
    filter === "all" ||
    (filter === "missing" ? !value : filter === `value:${value}`)
  );
}

function equipmentTypePluralPattern(query: string) {
  // Saved types are at most 150 characters and a plural ending can add two.
  if (query.length > 152 || !/\b[a-z]{2,}s$/.test(query)) return;
  const singular = [query.slice(0, -1)];
  if (query.endsWith("ies")) singular.push(query.slice(0, -3) + "y");
  if (/(?:ch|sh|x|s|z|o)es$/.test(query)) singular.push(query.slice(0, -2));
  const alternatives = singular.map((value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  return new RegExp(`\\b(?:${alternatives.join("|")})\\b`, "i");
}

/** Resolve an equipment class against saved type names, including the plural forms used in register search. */
export function matchingEquipmentTypes(
  assets: readonly Asset[],
  requested: string,
) {
  const fold = (value: string) => value.trim().normalize("NFKC").toLowerCase();
  const term = fold(requested);
  const types = new Map(
    assets
      .filter((asset) => asset.equipmentType?.trim())
      .map((asset) => [fold(asset.equipmentType), asset.equipmentType.trim()]),
  );
  const exact = types.get(term);
  if (exact) return [exact];
  const plural = equipmentTypePluralPattern(term);
  return [...types]
    .filter(([key]) => key.includes(term) || plural?.test(key))
    .map(([, label]) => label)
    .sort((a, b) => a.localeCompare(b));
}

export function filterAssetRegister(
  assets: Asset[],
  filters: {
    query: string;
    supply: string;
    area: string;
    phase: string;
    programmeId?: string;
  },
) {
  const query = filters.query.trim().toLowerCase();
  // Keep the literal search for IDs and metadata. Resolve plural nouns only against equipment types.
  const typePattern = equipmentTypePluralPattern(query);
  return assets.filter(
    (asset) =>
      (`${asset.id} ${asset.clientAssetId ?? ""} ${filters.programmeId ?? ""} ${asset.programmeActivityId ?? ""} ${asset.name} ${asset.equipmentType} ${asset.location} ${asset.phase ?? ""} ${asset.floor ?? ""} ${asset.area ?? ""} ${asset.discipline ?? ""} ${asset.parentAssetId ?? ""} ${asset.serialNumber ?? ""} ${asset.owner ?? ""} ${asset.deliveryActivityId ?? ""}`
        .toLowerCase()
        .includes(query) ||
        typePattern?.test(asset.equipmentType)) &&
      (filters.supply === "all" ||
        (filters.supply === "unknown"
          ? asset.clientSupplied == null
          : String(asset.clientSupplied) === filters.supply)) &&
      matchesField(asset, "area", filters.area) &&
      matchesField(asset, "phase", filters.phase),
  );
}
