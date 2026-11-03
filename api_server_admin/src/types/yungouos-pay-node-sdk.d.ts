declare module "yungouos-pay-node-sdk" {
  interface YunGouOSResponse<T = any> {
    code: number;
    msg?: string;
    message?: string;
    data?: T;
    [key: string]: any;
  }

  export const WxPay: {
    nativePayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    nativePay(...args: any[]): Promise<YunGouOSResponse<any>>;
  };

  export const AliPay: {
    nativePayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    nativePay(...args: any[]): Promise<YunGouOSResponse<any>>;
  };

  export const PaySignUtil: {
    paySign(params: Record<string, any>, key: string): string;
    checkNotifySign(params: Record<string, any>, sign: string, key: string): boolean;
  };

  export const Order: any;
  export const Finance: any;
  export const WxLogin: any;
  export const PayBlack: any;
  export const Merge: any;
}