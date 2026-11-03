//该文件由脚本自动生成，请勿手动修改

export interface t_adminUser {
  'id': number;
  'password'?: string | null;
  'phone'?: string | null;
  'state'?: number | null;
  'username'?: string | null;
}
export interface t_announcement {
  'content'?: string | null;
  'createTime'?: number | null;
  'id'?: number;
}
export interface t_assetCache {
  'assetId': string;
  'assetType'?: string | null;
  'createTime'?: number | null;
  'hash'?: string | null;
}
export interface t_cdk {
  
  /* 可兑换的积分 */
  'amount': number;
  'createTime'?: number | null;
  'expireTime'?: number | null;
  'id'?: number;
  
  /* 兑换码 */
  'key'?: string | null;
  
  /* 已使用次数 */
  'number'?: number | null;
  
  /* 1 可用 0 不可用 */
  'state'?: number | null;
  
  /* 总次数 */
  'targetNumber'?: number | null;
}
export interface t_group {
  
  /* 折扣 */
  'discount'?: number | null;
  'id'?: number;
  
  /* 名称 */
  'name'?: string | null;
}
export interface t_helpCenter {
  
  /* 联系我们 */
  'contactUs'?: string | null;
  
  /* 帮助中心 */
  'helpCenter'?: string | null;
  'id'?: number;
}
export interface t_isMigrate {
  'id'?: number;
  
  /* 是否迁移 1 迁了 */
  'isMigrate'?: number | null;
  
  /* newApi的用户id */
  'newApiUserId'?: number | null;
}
export interface t_key {
  
  /* 余额 */
  'balance'?: number | null;
  
  /* 创建时间 */
  'creationTime'?: number | null;
  
  /* 到期时间 */
  'expirationTime'?: number | null;
  
  /* 到期类型，0是永久，1是自定义 */
  'expirationType'?: number | null;
  
  /* 分组ID */
  'groupId'?: number | null;
  'id'?: number;
  
  /* KEY */
  'key'?: string | null;
  
  /* 名称 */
  'name'?: string | null;
  
  /* 0是无限额度，1是限制额度 */
  'quotaType'?: number | null;
  
  /* 状态，0是禁用，1是启用 */
  'state'?: number | null;
  
  /* 归属用户 */
  'userId'?: number | null;
}
export interface t_model {
  
  /* 类型["t2i"，"i2i"] */
  'ability'?: string | null;
  
  /* 计费数据 */
  'billingData': string;
  
  /* 计费类型，0按量计费，1按次计费，2按秒计费，3阶梯计费，4规则匹配计费 */
  'billingType': number;
  
  /* 缓存读 */
  'cacheRead'?: number | null;
  
  /* 缓存写 */
  'cacheWrite'?: number | null;
  
  /* 代号 */
  'codeName': string;
  
  /* refundAll全部退款，deductSent扣除已下发 */
  'disconnectStrategy'?: string | null;
  
  /* '熔断 1 正常 0 半熔断 -1 熔断' */
  'fuse': number;
  
  /* 模型图标 */
  'icon'?: string | null;
  'id'?: number;
  
  /* 价格说明 */
  'illustrate'?: string | null;
  
  /* 前端显示的划掉的价格是当前价格的几倍 */
  'incrRate'?: number | null;
  
  /* 模型名称 */
  'name': string;
  
  /* 质量["1K","2k","4K"] */
  'quality'?: string | null;
  
  /* 是否返违规返还 0否 1是 */
  'returnOfViolations'?: number | null;
  
  /* 是否返失败返还 0否 1是 */
  'returnOnFailure'?: number | null;
  
  /* （0：已下架，1：上架，2：维护中） */
  'state'?: number | null;
  
  /* 供应商ID */
  'supplierId'?: number | null;
  
  /* 最大token */
  'token'?: number | null;
  
  /* (text语言 image图片 video视频 audio音频） */
  'type': string;
  
  /* 0 隐藏  1显示 */
  'visible'?: number | null;
  
  /* 用户可见（用户表id） */
  'visibleUsers'?: string | null;
}
export interface t_notice {
  'content'?: string | null;
  'createTime'?: number | null;
  'enable'?: number | null;
  'id'?: number;
}
export interface t_oem {
  'id'?: number;
  'name'?: string | null;
}
export interface t_order {
  
  /* 金额 */
  'amount'?: number | null;
  
  /* 创建时间 */
  'creationTime': number;
  
  /* 商品名称 */
  'goodsName'?: string | null;
  'id'?: number;
  
  /* 订单号 */
  'orderNumber': string;
  
  /* 支付时间 */
  'paymentTime'?: number | null;
  
  /* 积分 */
  'points'?: number | null;
  
  /* 发票信息路径 */
  'receiptPath'?: string | null;
  
  /* 0 未申请 1 申请中 2 成功 -1 失败 */
  'receiptStatus'?: number | null;
  
  /* 备注 */
  'remark'?: string | null;
  
  /* -1 订单创建失败
0-订单生成
1-支付中
2-支付成功
3-支付失败
4-已撤销
5-已退款
6-订单关闭 */
  'status': number;
  
  /* 1 管理员充值 2 消费充值 3兑换码兑换 4用户退款 */
  'type': number;
  
  /* 归属用户ID */
  'userId': number;
  'wayCode'?: string | null;
}

/* 支付配置 (单例) */
export interface t_payment_config {
  
  /* 应用 ID */
  'appId'?: string;
  
  /* merchant(个体/企业)/personal(个人) */
  'channelType'?: string;
  
  /* 是否启用 */
  'enabled'?: any;
  'id'?: number;
  
  /* YunGouOS 商户号 (mchId) */
  'mchId'?: string;
  
  /* 支付回调地址 */
  'notifyUrl'?: string;
  
  /* Jeepay 网关地址 */
  'payBaseUrl'?: string;
  
  /* YunGouOS 商户密钥 (payKey) */
  'payKey'?: string;
  
  /* native/jsapi/h5/app */
  'payWay'?: string;
  
  /* 备注 */
  'remark'?: string | null;
  
  /* 更新人 */
  'updateBy'?: string | null;
  'updateTime'?: number;
}
export interface t_plugin {
  
  /* 封面图地址 */
  'coverUrl'?: string | null;
  'creationTime'?: number | null;
  
  /* 演示视频地址 */
  'demoVideoUrl'?: string | null;
  
  /* 插件描述 */
  'desc'?: string | null;
  
  /* 下载次数 */
  'downloadCount'?: number;
  
  /* 插件文件名 */
  'fileName'?: string | null;
  'id'?: number;
  
  /* 插件标识 */
  'identifier': string;
  
  /* 安装次数 */
  'installCount'?: number;
  
  /* 插件文件下载地址 */
  'link'?: string | null;
  
  /* 插件名称 */
  'name': string;
  
  /* 下架或审核不通过原因 */
  'rejectReason'?: string | null;
  
  /* 来源 official官网同步 custom用户上传 */
  'source'?: string;
  
  /* 0已下架 1已上架 2审核中 */
  'state'?: number;
  
  /* 作者 */
  'supplier'?: string | null;
  
  /* 标签 JSON 数组 */
  'tags'?: string | null;
  
  /* 插件类型 node/tool/skill/agent/ext */
  'type': string;
  'updateTime'?: number | null;
  
  /* 上传者用户ID，官网同步的插件为空 */
  'userId'?: number | null;
  
  /* 版本号 */
  'version'?: string | null;
}
export interface t_pluginCollection {
  'creationTime'?: number | null;
  'id'?: number;
  
  /* 插件ID */
  'pluginId': number;
  
  /* 用户ID */
  'userId': number;
}
export interface t_pointsPackage {
  
  /* 描述 */
  'describe'?: string | null;
  
  /* 赠送 */
  'giveAway'?: number | null;
  'id'?: number;
  
  /* 积分 */
  'integral'?: number | null;
  
  /* 价格 */
  'money': number;
}
export interface t_price {
  'id'?: number;
  
  /* 归属模型ID */
  'modelId'?: number | null;
  
  /* 价目数据 */
  'priceData'?: string | null;
  
  /* 0 token 1type */
  'pricingType'?: number | null;
}
export interface t_receipt {
  'createTime'?: number | null;
  'id'?: number;
  'orderId'?: number | null;
  'path'?: string | null;
  
  /* 否决原因 */
  'reason'?: string | null;
  
  /* 0 未申请 1 申请中 2 成功 -1 失败 */
  'status'?: number | null;
  
  /* 税号 */
  'taxId'?: string | null;
  
  /* 抬头 */
  'title'?: string | null;
  'userId'?: number | null;
}
export interface t_receipt_order {
  'id'?: number;
  
  /* 订单表id */
  'orderId'?: number | null;
  
  /* 发票表id */
  'receiptId'?: number | null;
}
export interface t_supplier {
  
  /* 代码 */
  'code'?: string | null;
  
  /* 创建时间 */
  'creationTime'?: number | null;
  
  /* 熔断 1 正常 0 半熔断 -1 熔断 */
  'fuse'?: number | null;
  'id'?: number;
  
  /* 供应商名称 */
  'name'?: string | null;
  
  /* 0 禁用 1启用 */
  'state'?: number | null;
  
  /* 总成本 */
  'totalCost'?: number | null;
  
  /* 权重 */
  'weight'?: number | null;
}
export interface t_task {
  
  /* 完成时间 */
  'completionTime'?: number | null;
  
  /* 创建时间 */
  'creationTime'?: number | null;
  
  /* 提取的错误原因 */
  'errorReason'?: string | null;
  
  /* 提取的结果url */
  'extractUrl'?: string | null;
  'id'?: number;
  
  /* 积分 */
  'integral'?: number;
  
  /* keyID */
  'keyId': number;
  
  /* 模型名称 */
  'modelName': string;
  
  /* 原价 */
  'originalPrice'?: number | null;
  
  /* 金额 */
  'price'?: number | null;
  
  /* 提示词 */
  'prompt'?: string | null;
  
  /* 上游ID */
  'realTaskId'?: string | null;
  
  /* 备注 */
  'remark'?: string | null;
  
  /* 结果数据 */
  'resultData'?: string | null;
  
  /* 类型 -1失败 1进行中 2已完成 */
  'state': number;
  
  /* 供应商ID */
  'supplierId'?: number | null;
  
  /* 任务ID */
  'taskICode'?: string | null;
  
  /* 耗时 */
  'timeConsuming'?: number | null;
  
  /* 类型 */
  'type'?: string | null;
  
  /* 用户ID */
  'userId': number;
}
export interface t_user {
  
  /* api每分钟的最大请求数 */
  'apiReqMaxPerMin'?: number | null;
  'createTime'?: number | null;
  
  /* 折扣 */
  'discount'?: number | null;
  
  /* 0关闭预警 1开启预警 */
  'earlyWarning'?: number | null;
  
  /* 预警值 */
  'earlyWarningValue'?: number | null;
  
  /* 邮箱 */
  'email'?: string | null;
  'id'?: number;
  
  /* 身份证号 */
  'idCard'?: string | null;
  
  /* 0未删除 1已删除 */
  'isDel'?: number | null;
  
  /* 模型折扣 */
  'modelDiscount'?: string | null;
  
  /* 密码 */
  'password'?: string | null;
  
  /* 手机号 */
  'phone'?: string | null;
  
  /* 真实姓名 */
  'realName'?: string | null;
  'state'?: number | null;
  
  /* 总消耗积分 */
  'totalConsumption'?: number | null;
  
  /* 总积分 */
  'totalPoints'?: number | null;
  
  /* 账号 */
  'userName'?: string | null;
  
  /* web每分钟的最大请求数 */
  'webReqMaxPerMin'?: number | null;
}
export interface t_vendor {
  'content'?: string | null;
  'id': number;
  'notice'?: string | null;
  'state'?: number | null;
  'version'?: string | null;
}
export interface t_voice {
  'cloneRefUrl'?: string | null;
  'creationTime'?: number | null;
  'id'?: number;
  'name'?: string | null;
  'previewAudio'?: string | null;
  'previewText'?: string | null;
  'provider'?: string | null;
  'source'?: string | null;
  'state'?: number | null;
  'updateTime'?: number | null;
  'userId'?: number | null;
  'voiceId': string;
}

export interface DB {
  "t_adminUser": t_adminUser;
  "t_announcement": t_announcement;
  "t_assetCache": t_assetCache;
  "t_cdk": t_cdk;
  "t_group": t_group;
  "t_helpCenter": t_helpCenter;
  "t_isMigrate": t_isMigrate;
  "t_key": t_key;
  "t_model": t_model;
  "t_notice": t_notice;
  "t_oem": t_oem;
  "t_order": t_order;
  "t_payment_config": t_payment_config;
  "t_plugin": t_plugin;
  "t_pluginCollection": t_pluginCollection;
  "t_pointsPackage": t_pointsPackage;
  "t_price": t_price;
  "t_receipt": t_receipt;
  "t_receipt_order": t_receipt_order;
  "t_supplier": t_supplier;
  "t_task": t_task;
  "t_user": t_user;
  "t_vendor": t_vendor;
  "t_voice": t_voice;
}
