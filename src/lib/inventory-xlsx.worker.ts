import { readInventoryWorkbook } from "./inventory-xlsx";

self.onmessage = async (
  event: MessageEvent<{ buffer: ArrayBuffer; projectId: string }>,
) => {
  try {
    self.postMessage({
      result: await readInventoryWorkbook(
        new Uint8Array(event.data.buffer),
        event.data.projectId,
      ),
    });
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error
          ? error.message
          : "The inventory workbook could not be read.",
    });
  }
};
