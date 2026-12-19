import { performance } from "node:perf_hooks";

import type { TimeBroker } from "./TimeBroker.js";

export class NodeTimeBroker implements TimeBroker {
  public nowMilliseconds(): number {
    return performance.now();
  }
}
