import { scanError } from "./asset-file-scan";
import type { Asset } from "./commissioning";
import { scanInventoryWorkbook } from "./inventory-xlsx";

self.onmessage = async (
  event: MessageEvent<{
    buffer: ArrayBuffer;
    projectId: string;
    existingAssets?: Pick<Asset, "id" | "name">[];
  }>,
) => {
  try {
    self.postMessage({
      result: await scanInventoryWorkbook(
        new Uint8Array(event.data.buffer),
        event.data.projectId,
        event.data.existingAssets,
      ),
    });
  } catch (error) {
    self.postMessage({
      result: { data: null, diagnostics: [scanError(error)] },
    });
  }
};
