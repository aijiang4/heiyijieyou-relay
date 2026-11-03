export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

/** 任务记录 */
export interface TTask {
  id?: number;
  userId?: number | null;
  keyId?: number | null;
  supplierId?: number | null;
  taskICode?: string | null;
  realTaskId?: string | null;
  modelName?: string | null;
  type?: string | null;
  state?: number | null;
  price?: number | null;
  timeConsuming?: number | null;
  prompt?: string | null;
  requestParameters?: string | null;
  resultData?: string | null;
  remark?: string | null;
  extractUrl?: string | null;
  errorReason?: string | null;
  creationTime?: number | null;
  completionTime?: number | null;
}

export interface TaskListParams {
  id?: number;
  taskICode?: string;
  modelName?: string;
  userId?: number;
  keyId?: number;
  supplierId?: number;
  state?: number;
  type?: string;
  limit: number;
  page: number;
}

export interface TaskListData {
  data: TTask[];
  total: number;
}
