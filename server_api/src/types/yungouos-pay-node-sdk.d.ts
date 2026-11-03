declare module "yungouos-pay-node-sdk" {
  /** YunGouOS 通用响应结构 */
  interface YunGouOSResponse<T = any> {
    code: number;
    msg?: string;
    message?: string;
    data?: T;
    [key: string]: any;
  }

  const WxPay: {
    /**
     * 微信扫码支付 (Native)
     * @param r out_trade_no 商户订单号
     * @param e total_fee 支付金额 (元)
     * @param t mch_id 商户号
     * @param n body 商品名称
     * @param u type 支付类型 native/jsapi/h5/app/mini
     * @param i app_id 应用 ID
     * @param a attach 附加数据
     * @param c notify_url 回调地址
     * @param p auto 自动分账 (可选)
     * @param f auto_node 自动分账节点 (可选)
     * @param y config_no 配置编号 (可选)
     * @param d biz_params 业务参数 (可选,object)
     * @param g payKey 支付密钥
     */
    nativePayAsync(
      r: string,
      e: number | string,
      t: string,
      n: string,
      u: string,
      i?: string,
      a?: string,
      c?: string,
      p?: string,
      f?: string,
      y?: string,
      d?: Record<string, any> | null,
      g: string,
    ): Promise<YunGouOSResponse<any>>;
    nativePay(...args: any[]): Promise<YunGouOSResponse<any>>;
    jsapiPayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    wapPayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    appPayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    minAppPayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    refundAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    getRefundResultAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    closeOrderAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
  };

  const AliPay: {
    /**
     * 支付宝扫码支付
     * 参数顺序与微信一致 (见 WxPay.nativePayAsync)
     */
    nativePayAsync(
      r: string,
      e: number | string,
      t: string,
      n: string,
      u: string,
      i?: string,
      a?: string,
      c?: string,
      p?: string,
      f?: string,
      y?: string,
      d?: Record<string, any> | null,
      g: string,
    ): Promise<YunGouOSResponse<any>>;
    nativePay(...args: any[]): Promise<YunGouOSResponse<any>>;
    wapPayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    jsPayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    h5PayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    appPayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    webPayAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    refundAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    getRefundResultAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
    closeOrderAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
  };

  const Order: {
    getOrderInfoAsync(...args: any[]): Promise<YunGouOSResponse<any>>;
  };

  const Finance: any;

  const PaySignUtil: {
    /** 生成签名 */
    paySign(params: Record<string, any>, key: string): string;
    /** 验证回调签名 */
    checkNotifySign(params: Record<string, any>, sign: string, key: string): boolean;
  };

  const WxLogin: any;
  const PayBlack: any;
  const Merge: any;
}