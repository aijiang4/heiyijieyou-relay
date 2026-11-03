export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface TUser {
  consumptionToday?: number | null;
  discount?: number | null;
  email?: string | null;
  modelDiscount?: string | null;
  id?: number;
  password?: string | null;
  phone?: string | null;
  state?: number | null;
  totalConsumption?: number | null;
  totalPoints?: number | null;
  userName?: string | null;
  apiReqMaxPerMin?: number | null;
  webReqMaxPerMin?: number | null;
}

export interface UserListParams {
  email?: string;
  id?: number;
  limit: number;
  page: number;
  phone?: string;
  state?: number;
  userName?: string;
}

export interface UserListData {
  data: TUser[];
  total: number;
}

/** 新增用户时的完整 payload */
export interface UserCreatePayload {
  discount: number;
  password: string;
  phone: string;
  state: number;
  totalPoints: number;
  userName: string;
}

/** 修改基本信息 POST /user/editUserInfo */
export interface UserEditInfoPayload {
  id: number;
  userName: string;
  password: string;
  phone: string;
}

/** 修改金额 POST /user/editUserPoints */
export interface UserEditPointsPayload {
  id: number;
  totalPoints: number;
}

/** 修改折扣 POST /user/editUserDiscount */
export interface UserEditDiscountPayload {
  id: number;
  discount: number;
  modelDiscount?: string;
}

/** 修改并发 POST /user/editConcurrency */
export interface UserEditConcurrencyPayload {
  id: number;
  apiReqMaxPerMin: number;
  webReqMaxPerMin: number;
}

/** 修改状态 POST /user/editUserState */
export interface UserEditStatePayload {
  id: number;
  state: number;
}

export interface UserRechargePayload {
  amount: number;
  id: number;
  remark: string;
  userName: string;
}

export interface UserRefundPayload {
  amount: number;
  id: number;
  remark: string;
  userName: string;
}

export type UserFormMode = "create" | "edit";
