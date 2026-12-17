import { Injectable } from '@angular/core';
import { Observable, timeout } from 'rxjs';
import { HttpClient } from '@angular/common/http';

export const isEan = (code: string) => /^(?:\d{8}|\d{12,14})$/.test(code);

export type UserRole = 'Administrator' | 'Manager' | 'Operator';

export interface Branch {
  id: number;
  code: string;
  name: string;
  address?: string;
  isLegacy?: boolean;
  isActive: boolean;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  ean: string;
  requiresSerialNumber: boolean;
  isActive: boolean;
}

export interface BranchStock extends Product { branchId: number; stock: number }

export type UnitStatus = 'Available' | 'Sold' | 'Transferred' | 'Returned' | 'InTransit' | 'Removed';

export interface SerializedUnit {
  id: number;
  productId: number;
  serialNumber: string;
  currentBranchId?: number;
  status: UnitStatus;
}

export type MovementType = 'Ingreso' | 'Transferencia' | 'Venta' | 'Devolución' | 'Ajuste';

export interface InventoryMovement {
  id: number;
  type: MovementType;
  sourceBranchId?: number;
  destinationBranchId?: number;
  registeredByUserId?: number;
  createdAtUtc: string;
  notes?: string;
  items: InventoryMovementItem[];
}

export interface InventoryMovementItem {
  id: number;
  productId: number;
  serializedUnitId?: number;
  quantity: number;
}

export interface User {
  id: number;
  fullName: string;
  username: string;
  role: UserRole;
  branchId?: number;
  isActive: boolean;
}

export function rolLabel(role: string): string {
  const r = (role || '').toLowerCase();
  if (r.startsWith('admin')) return 'Administrador';
  if (r.startsWith('manage')) return 'Gerente';
  return 'Operador';
}

export interface ProductLookup {
  product: Product;
  matchedBy: 'ean' | 'sku' | 'serial';
  unit: SerializedUnit | null;
  alreadyInInventory: boolean;
}

@Injectable({ providedIn: 'root' })
export class GamexidService {
  constructor(private http: HttpClient) {}

  login(username: string, password: string) {
    return this.http.post<User | {challenge: string}>('/api/access/login', { username, password });
  }
  session(): Observable<User> { return this.http.get<User>('/api/access/me'); }
  logout(): Observable<void> { return this.http.post<void>('/api/access/logout', {}); }

  getProductos(): Observable<Product[]> {
    return this.http.get<Product[]>('/api/products').pipe(timeout(15000));
  }
  getStock(branchId: number, search = '', page = 1): Observable<BranchStock[]> {
    return this.http.get<BranchStock[]>('/api/inventory/stock', { params: { branchId, search, page } }).pipe(timeout(15000));
  }
  buscarProductoPorCodigo(code: string): Observable<ProductLookup> {
    return this.http.get<ProductLookup>('/api/products/lookup', { params: { code: code.trim() } }).pipe(timeout(15000));
  }
  crearProducto(dto: { sku: string; name: string; ean: string; requiresSerialNumber: boolean }): Observable<Product> {
    return this.http.post<Product>('/api/products', { ...dto, sku: dto.sku.trim(), name: dto.name.trim(), ean: dto.ean.trim() });
  }
  getSucursales(): Observable<Branch[]> {
    return this.http.get<Branch[]>('/api/branches').pipe(timeout(15000));
  }
  crearSucursal(dto: { code: string; name: string; address?: string }): Observable<Branch> {
    return this.http.post<Branch>('/api/branches', dto);
  }
  getUnidadesDeProducto(productId: number, branchId?: number): Observable<SerializedUnit[]> {
    return this.http.get<SerializedUnit[]>('/api/products/' + productId + '/units', { params: branchId ? { branchId } : {} });
  }
  getMovimientos(page = 1): Observable<InventoryMovement[]> {
    return this.http.get<InventoryMovement[]>('/api/inventory/movements', page === 1 ? {} : { params: { page } }).pipe(timeout(15000));
  }
  registrarIngreso(dto: {
    destinationBranchId: number; notes?: string;
    items: { productId: number; quantity: number; serials: string[]; requiresSerialNumber: boolean }[];
  }): Observable<InventoryMovement> {
    return this.http.post<InventoryMovement>('/api/inventory/receipts', dto).pipe(timeout(30000));
  }
}
