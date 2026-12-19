import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

import type { HashBroker } from "./HashBroker.js";

export class NodeHashBroker implements HashBroker {
  public sha256OfFile(path: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = createHash("sha256");
      const stream = createReadStream(path);

      stream.on("data", (chunk) => hash.update(chunk));
      stream.on("error", reject);
      stream.on("end", () => resolve(hash.digest("hex")));
    });
  }
}
