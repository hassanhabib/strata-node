import { readFile, stat } from "node:fs/promises";

import type { FileBroker } from "./FileBroker.js";

export class NodeFileBroker implements FileBroker {
  public async readFile(path: string): Promise<string> {
    return await readFile(path, "utf8");
  }

  public async fileExists(path: string): Promise<boolean> {
    try {
      return (await stat(path)).isFile();
    } catch {
      return false;
    }
  }
}
