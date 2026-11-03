export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface t_order {
  id?: number | null;
  amount?: number | null;
  creationTime?: number | null;
  goodsName?: string | null;
  orderNumber?: string | null;
  paymentTime?: number | null;
  points?: number | null;
  remark?: string | null;
  status?: number | null;
  type?: number | null;
  userId?: number | null;
  userName?: string | null;
  phone?: string | null;
}

export type TOrder = t_order;

export interface RechargeListParams {
  amount?: number;
  creationTimeEnd?: number;
  creationTimeStart?: number;
  goodsName?: string;
  limit: number;
  orderNumber?: string;
  page: number;
  paymentTimeEnd?: number;
  paymentTimeStart?: number;
  phone?: string;
  remark?: string;
  type?: number;
  userId?: number;
}

export interface RechargeListData {
  data: TOrder[];
  total: number;
}