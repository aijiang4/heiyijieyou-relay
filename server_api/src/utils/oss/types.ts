export interface OSSProvider {
  getFileUrl(p: string): Promise<string>;
  getSignedUrl(p: string, expiresInSeconds?: number): Promise<string>;
  getFile(p: string): Promise<Buffer>;
  deleteFile(p: string): Promise<void>;
  deleteDirectory(p: string): Promise<void>;
  writeFile(p: string, data: Buffer | string): Promise<void>;
  fileExists(p: string): Promise<boolean>;
}
