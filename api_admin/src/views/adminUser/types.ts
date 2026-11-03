export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface TAdminUser {
  id?: number;
  username?: string | null;
  phone?: string | null;
  state?: number | null;
  password?: string | null;
}

export interface AdminUserListParams {
  limit: number;
  page: number;
  username?: string;
  phone?: string;
  state?: number;
}

export interface AdminUserListData {
  data: TAdminUser[];
  total: number;
}

export interface AdminUserCreatePayload {
  username: string;
  phone: string;
  password: string;
  state: number;
}

export interface AdminUserUpdatePayload {
  id: number;
  username: string;
  phone: string;
  password: string;
  state: number;
}

export interface AdminUserDisabledPayload {
  id: number;
  state: number;
}

export interface AdminUserDeletePayload {
  id: number;
}

export type AdminUserFormMode = "create" | "edit";
