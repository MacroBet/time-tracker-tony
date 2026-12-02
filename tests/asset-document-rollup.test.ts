import assert from "node:assert/strict";
import test from "node:test";
import {
  assetSubtreeIds,
  buildAssetDocumentRollups,
} from "../src/lib/asset-document-rollup";
import type { TagDocumentCounts } from "../src/lib/tag-document-progress";

test("asset register rolls up weighted document counts through recorded child links once", () => {
  const assets = [
    { id: "group" },
    { id: "a", parentAssetId: "group" },
    { id: "b", parentAssetId: "a" },
    { id: "unrelated" },
  ];
  const counts = (
    required: number,
    approved: number,
    inReview: number,
    percent: number,
  ): TagDocumentCounts => ({
    required,
    approved,
    submitted: approved + inReview,
    inReview,
    optional: 0,
    notApplicable: 0,
    percent,
  });
  const own = new Map([
    ["a", counts(10, 4, 3, 55)],
    ["b", counts(5, 1, 2, 40)],
    ["unrelated", counts(100, 100, 0, 100)],
  ]);
  const summary = buildAssetDocumentRollups(assets, {
    forAsset: (id) => own.get(id),
  });
  assert.deepEqual(
    assetSubtreeIds(assets, "group"),
    new Set(["group", "a", "b"]),
  );
  assert.deepEqual(summary("group"), {
    descendants: 2,
    counts: counts(15, 5, 5, 50),
  });
  assert.deepEqual(summary("b"), { descendants: 0, counts: own.get("b") });
  assert.deepEqual(summary("unknown"), { descendants: 0, counts: undefined });
  assert.deepEqual(
    assetSubtreeIds(
      [
        { id: "a", parentAssetId: "b" },
        { id: "b", parentAssetId: "a" },
      ],
      "a",
    ),
    new Set(["a", "b"]),
  );
});
