import { rmSync } from "node:fs";

rmSync(new URL("e2e.db", import.meta.url), { force: true });
