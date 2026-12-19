// Hashing, as primitives.
export interface HashBroker {
  // The SHA-256 of a file's bytes, as lowercase hex.
  sha256OfFile(path: string): Promise<string>;
}
