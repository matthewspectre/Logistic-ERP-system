import { apiRequest } from '../../services/api'

export interface PurchaseRequestItem {
  id: number
  product_id: number
  product_name: string
  unit: string
  quantity: number
}

export interface PurchaseRequest {
  id: number
  request_number: string
  warehouse_id: number
  warehouse_name: string
  requested_by: number
  requester_name: string
  status: string
  items: PurchaseRequestItem[]
  created_at: string
  updated_at: string | null
}

export interface PurchaseRequestItemInput {
  product_id: number
  quantity: number
}

export interface PurchaseRequestInput {
  request_number: string
  warehouse_id: number
  items: PurchaseRequestItemInput[]
}

export interface ProductOption {
  id: number
  name: string
  unit: string
}

export interface WarehouseOption {
  id: number
  name: string
}

interface ListResponse<T> {
  data: T[]
  total_data: number
}

export async function fetchPurchaseRequests(): Promise<PurchaseRequest[]> {
  const response = await apiRequest<ListResponse<PurchaseRequest>>('/purchase-requests/')
  return response.data
}

export async function fetchProducts(): Promise<ProductOption[]> {
  const response = await apiRequest<ListResponse<ProductOption>>('/products/')
  return response.data
}

export async function fetchWarehouses(): Promise<WarehouseOption[]> {
  const response = await apiRequest<ListResponse<WarehouseOption>>('/warehouses/')
  return response.data
}

export function createPurchaseRequest(data: PurchaseRequestInput): Promise<PurchaseRequest> {
  return apiRequest<PurchaseRequest>('/purchase-requests/', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function updatePurchaseRequest(id: number, data: {
  warehouse_id: number
  items: PurchaseRequestItemInput[]
}): Promise<PurchaseRequest> {
  return apiRequest<PurchaseRequest>(`/purchase-requests/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export function submitPurchaseRequest(id: number): Promise<PurchaseRequest> {
  return apiRequest<PurchaseRequest>(`/purchase-requests/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'SUBMITTED' }),
  })
}

export function approvePurchaseRequest(id: number): Promise<PurchaseRequest> {
  return apiRequest<PurchaseRequest>(`/purchase-requests/${id}/approve`, { method: 'PATCH' })
}

export function rejectPurchaseRequest(id: number): Promise<PurchaseRequest> {
  return apiRequest<PurchaseRequest>(`/purchase-requests/${id}/reject`, { method: 'PATCH' })
}
