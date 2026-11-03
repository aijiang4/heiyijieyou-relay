export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface t_pointsPackage {
  describe?: string | null;
  giveAway?: number | null;
  id?: number;
  integral?: number | null;
  money?: number | null;
}

export type TPointsPackage = t_pointsPackage;

export interface PointPackageListParams {
  describe?: string;
  id?: number;
  integral?: number;
  limit: number;
  money?: number;
  page: number;
}

export interface PointPackageListData {
  data: TPointsPackage[];
  total: number;
}

export interface PointPackageFormPayload {
  describe: string;
  giveAway: number;
  id?: number;
  integral: number;
  money: number;
}

export type PointPackageFormMode = "create" | "edit";