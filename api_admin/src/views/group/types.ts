export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface t_group {
  discount?: number | null;
  id?: number;
  name?: string | null;
}

export type TGroup = t_group;

export interface GroupListParams {
  discount?: number;
  id?: number;
  limit: number;
  name?: string;
  page: number;
}

export interface GroupListData {
  data: TGroup[];
  total: number;
}

export interface GroupFormPayload {
  discount: number;
  id?: number;
  name: string;
}

export type GroupFormMode = "create" | "edit";