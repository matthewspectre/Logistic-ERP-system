import { apiRequest } from '../../services/api'

export interface Warehouse {
  id: number
  code: string
  name: string
  location: string
  is_active: number
  created_at: string
  updated_at: string | null
}

export interface WarehouseInput {
  code: string
  name: string
  location: string
  is_active?: number
}

interface WarehouseListResponse {
  data: Warehouse[]
  total_data: number
}

export async function fetchWarehouses(): Promise<Warehouse[]> {
  const response = await apiRequest<WarehouseListResponse>('/warehouses/')
  return response.data
}

export function createWarehouse(data: WarehouseInput): Promise<Warehouse> {
  return apiRequest<Warehouse>('/warehouses/', {
    method: 'POST',
    body: JSON.stringify({ ...data, is_active: 1 }),
  })
}

export function updateWarehouse(id: number, data: Partial<WarehouseInput>): Promise<Warehouse> {
  return apiRequest<Warehouse>(`/warehouses/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export function deactivateWarehouse(id: number): Promise<{ message: string; id: number }> {
  return apiRequest<{ message: string; id: number }>(`/warehouses/${id}/deactivate`, {
    method: 'PATCH',
  })
}
