import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";

import type { HashBroker } from "./HashBroker.js";

export class NodeHashBroker implements HashBroker {
  public async calculateFileSha256(filePath: string): Promise<string> {
    const hash = createHash("sha256");
    await pipeline(createReadStream(filePath), hash);

    return hash.digest("hex");
  }
}
