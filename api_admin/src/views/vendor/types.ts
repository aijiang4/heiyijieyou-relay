export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export type FuseValue = 1 | 0 | -1;

export interface TSupplier {
  id?: number;
  code?: string | null;
  name?: string | null;
  fuse?: FuseValue | null;
  weight?: number | null;
  creationTime?: number | null;
  state:number
}

export interface SupplierListParams {
  id?: number;
  name?: string;
  code?: string;
  weight?: number;
  page: number;
  limit: number;
}

export interface SupplierListData {
  data: TSupplier[];
  total: number;
}

export interface SupplierFormPayload {
  id?: number;
  code: string;
  name: string;
  weight: number;
}

export type SupplierFormMode = "create" | "edit";
