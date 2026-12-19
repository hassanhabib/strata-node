import type { LoggingBroker } from "./LoggingBroker.js";

// Logging to the console, for hosts that want to see what the engine supervisor does.
export class ConsoleLoggingBroker implements LoggingBroker {
  public async logInformation(message: string): Promise<void> {
    console.info(message);
  }

  public async logWarning(message: string): Promise<void> {
    console.warn(message);
  }

  public async logError(error: Error): Promise<void> {
    console.error(error);
  }

  public async logCritical(error: Error): Promise<void> {
    console.error(error);
  }
}
