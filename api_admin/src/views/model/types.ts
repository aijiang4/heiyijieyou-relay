export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface TModel {
  id?: number;
  name?: string | null;
  codeName?: string | null;
  supplierId?: number | null;
  type?: string | null;
  groupId?: number | null;
  icon?: string | null;
  ability?: string | null;
  quality?: string | null;
  integralConsume?: number | null;
  token?: number | null;
  returnOfViolations?: number | null;
  returnOnFailure?: number | null;
  moneyConsumeMin?: number;
  moneyConsumeMax?: number;
  state?: number | null;
  billingType?: number | null;
  billingData?: string | null;
  cacheRead?: number | null;
  cacheWrite?: number | null;
  illustrate?: string | null;
  fuse: number | null;
  visible?: number | null;
  visibleUsers?: string | null;
  incrRate: number;
}

export type TGroup = TModel;

export interface GroupListParams {
  id?: number;
  name?: string;
  codeName?: string;
  type?: string;
  groupId?: number;
  state?: number;
  limit: number;
  page: number;
}

export interface GroupListData {
  data: TModel[];
  total: number;
}

export interface GroupFormPayload {
  id?: number;
  name: string;
  codeName?: string;
  supplierId?: number;
  type?: string;
  groupId?: number;
  icon?: string;
  ability?: string;
  quality?: string;
  integralConsume?: number;
  token?: number;
  returnOfViolations?: number;
  returnOnFailure?: number;
  moneyConsumeMin?: number;
  moneyConsumeMax?: number;
  incrRate: number;
  state?: number;
  billingType?: number;
  billingData?: string;
  cacheRead?: number;
  cacheWrite?: number;
  illustrate?: string;
  fuse?: number;
  visible?: number;
  visibleUsers?: string;
}

export type GroupFormMode = "create" | "edit";
