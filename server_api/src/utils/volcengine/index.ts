import actions from "./actions";
import idcardVerification from "./idcardVerification";
// ======================== 默认实例（向后兼容） ========================

/** 默认的 ark 服务 API 实例 */

export default {
  ...actions,
  idcardVerification,
};
