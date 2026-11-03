import jwt, { VerifyErrors, JwtPayload, SignOptions } from "jsonwebtoken";

export function checkToken<T>(secret: string, token: string) {
  return new Promise<JwtPayload | string | undefined | number>((resolve, reject) => {
    if (!token || !token.startsWith("Bearer ")) return reject(0);
    token = token.slice(7);
    jwt.verify(token, secret, (err: VerifyErrors | null, decoded: JwtPayload | string | undefined) => {
      if (err) return reject(1);
      resolve(decoded);
    });
  });
}

export function getToken(data: any, expiresTime: SignOptions["expiresIn"], secret: string) {
  return jwt.sign(data, secret, { expiresIn: expiresTime });
}
