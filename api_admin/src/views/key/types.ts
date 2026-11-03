export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface t_key {
  balance?: number | null;
  creationTime?: number | null;
  expirationTime?: number | null;
  expirationType?: number | null;
  groupId?: number | null;
  id?: number;
  key?: string | null;
  name?: string | null;
  quotaType?: number | null;
  state?: number | null;
  userId?: number | null;
}

export type TKey = t_key;

export interface KeyListParams {
  expirationType?: number;
  groupId?: number;
  id?: number;
  key?: string;
  limit: number;
  name?: string;
  page: number;
  quotaType?: number;
  state?: number;
  userId?: number;
}

export interface KeyListData {
  data: TKey[];
  total: number;
}

export interface KeyFormPayload {
  balance: number;
  expirationTime: number;
  expirationType: number;
  groupId: number;
  id?: number;
  key?: string;
  name: string;
  quotaType: number;
  state: number;
  userId: number;
}

export type KeyFormMode = "create" | "edit";