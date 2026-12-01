import "server-only";
import { cache } from "react";
import { loadData } from "./repository";

// Deduplicate the layout and the implicit Overview project selection within one RSC request.
export const loadWorkspacePage = cache(loadData);
