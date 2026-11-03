import zlib from "zlib";

export function zipData(data: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    zlib.brotliCompress(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }, (err, buffer) => {
      if (err) return reject(err);
      resolve(buffer);
    });
  });
}

export function unZipData(data: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    zlib.brotliDecompress(data, (err, buffer) => {
      if (err) return reject(err);
      resolve(buffer.toString());
    });
  });
}