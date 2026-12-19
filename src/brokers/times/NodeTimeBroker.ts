import { performance } from "node:perf_hooks";
import { setTimeout } from "node:timers/promises";

import type { TimeBroker } from "./TimeBroker.js";

export class NodeTimeBroker implements TimeBroker {
  public retrieveCurrentMilliseconds(): number {
    return performance.now();
  }

  public async delay(milliseconds: number): Promise<void> {
    await setTimeout(milliseconds, undefined, { ref: false });
  }
}
