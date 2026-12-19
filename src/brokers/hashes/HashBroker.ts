// File digests: the SHA-256 of a file's bytes, in lowercase hexadecimal.
export interface HashBroker {
  calculateFileSha256(filePath: string): Promise<string>;
}
