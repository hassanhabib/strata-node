import type { LoggingBroker } from "./LoggingBroker.js";

// The default: a library says nothing unless its host asks it to.
export class SilentLoggingBroker implements LoggingBroker {
  public async logInformation(_message: string): Promise<void> {}

  public async logWarning(_message: string): Promise<void> {}

  public async logError(_error: Error): Promise<void> {}

  public async logCritical(_error: Error): Promise<void> {}
}
