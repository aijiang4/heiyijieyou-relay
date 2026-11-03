export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

export interface TReceipt {
  id: number;
  orderId?: number | null;
  path?: string | null;
  reason?: string | null;
  status?: number | null;
  taxId?: string | null;
  title?: string | null;
  userId?: number | null;
  userName?: string | null;
  phone?: string | null;
  orderNumber?: string | null;
  amount?: number | null;
}

export interface ReceiptListParams {
  page: number;
  limit: number;
  status?: number;
  userId?: number;
  title?: string;
}

export interface ReceiptListData {
  data: TReceipt[];
  total: number;
}

export interface PutUrlData {
  url: string;
  key: string;
}
