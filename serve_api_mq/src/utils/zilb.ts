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

// export function zipData(data: string, level: number = 9): Promise<Buffer> {
//   return new Promise((resolve, reject) => {
//     const originLength = Buffer.byteLength(data, "utf8");
//     zlib.gzip(data, { level: level }, (err, buffer) => {
//       if (err) return reject(err);
//       const zippedLength = buffer.length;
//       const compressRatio = (((originLength - zippedLength) / originLength) * 100).toFixed(2);
//       console.log("podTasksItems 压缩前:", originLength, "字节");
//       console.log("podTasksItems 压缩后:", zippedLength, "字节");
//       console.log(`压缩率: ${compressRatio}%`);
//       resolve(buffer);
//     });
//   });
// }

// export function unZipData(data: Buffer): Promise<string> {
//   return new Promise((resolve, reject) => {
//     zlib.gunzip(data, (err, buffer) => {
//       if (err) return reject(err);
//       resolve(buffer.toString());
//     });
//   });
// }
