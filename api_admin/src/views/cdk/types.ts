export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface t_cdk {
  amount: number;
  createTime?: number | null;
  expireTime?: number | null;
  id: number;
  key?: string | null;
  number?: number | null;
  state?: number | null;
  targetNumber?: number | null;
}

export type TCDK = t_cdk;

export interface CdkListParams {
  amount?: number;
  createTimeEnd?: number;
  createTimeStart?: number;
  id?: number;
  key?: string;
  limit: number;
  number?: number;
  page: number;
  expireTimeEnd?: number;
  expireTimeStart?: number;
  state?: number;
  targetNumber?: number;
}

export interface CdkListData {
  data: TCDK[];
  total: number;
}

export interface CdkFormPayload {
  amount: number;
  expireTime?: number;
  id?: number;
  key: string | undefined;
  number: number;
  state: number;
  targetNumber: number;
}

export type CdkFormMode = "create" | "edit";
