export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface t_oem {
  id?: number;
  name?: string | null;
}

export type TOem = t_oem;

export interface OemListParams {
  id?: number;
  limit: number;
  name?: string;
  page: number;
}

export interface OemListData {
  data: TOem[];
  total: number;
}

export interface OemFormPayload {
  id?: number;
  name: string;
}

export type OemFormMode = "create" | "edit";