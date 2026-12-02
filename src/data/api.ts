import type { Product } from "./demo";
import type { StockItem } from "./inventory";
import type { SalesSummary } from "./localRestaurant";
import type { OrderStatus, PaymentMethod, ServiceOrder } from "./service";

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/+$/, "");
export const usesApi = Boolean(API_URL);

type ApiProduct = { id: number; nombre: string; categoria: string; precio: number | string; disponible: number; imagen: string | null; descripcion?: string };
type ApiInventory = {
  id_producto: number; nombre: string; categoria: string; stock: number | string;
  minimo?: number; unidad?: string;
};

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  if (!API_URL) throw new Error("La conexión a la API no está configurada.");
  let response: Response;
  try {
    response = await fetch(API_URL + path, { signal: AbortSignal.timeout(10_000), ...options });
  } catch {
    throw new Error("No se pudo conectar con la API de Point Zero.");
  }
  const deleting = options?.method === "DELETE";
  if (deleting && response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (deleting && (response.status === 405 || (response.status === 404 && body === null))) {
      throw new Error("La API todavía no admite eliminar productos.");
    }
    throw new Error(body?.error ?? body?.message ?? `La API respondió con un error (${response.status}).`);
  }
  if (body === null) throw new Error("La API no devolvió los datos esperados.");
  return body as T;
}

// Convierte el producto de MySQL al formato que ya usa la interfaz original.
export async function getProductsFromApi(): Promise<Product[]> {
  const rows = await request<ApiProduct[]>("/productos");
  return rows.map((item) => ({
    id: item.id,
    name: item.nombre,
    category: item.categoria,
    price: Number(item.precio),
    description: item.descripcion ?? "",
    available: Boolean(item.disponible),
    image: item.imagen ?? undefined,
  }));
}

// Convierte el inventario de MySQL al formato que muestra la pantalla web.
export async function getInventoryFromApi(): Promise<StockItem[]> {
  const rows = await request<ApiInventory[]>("/inventario");
  return rows.map((item) => ({
    id: item.id_producto,
    name: item.nombre,
    category: item.categoria,
    quantity: Number(item.stock),
    minimum: Number(item.minimo ?? 5),
    unit: item.unidad ?? "pzas",
  }));
}

export async function updateProductStockInApi(id: number, quantity: number) {
  return request<{ message: string }>(`/inventario/${id}/stock`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stock: quantity }),
  });
}

export async function saveComanda(numMesa: number, items: Array<{ product: Product; quantity: number }>, note: string) {
  return request<{ id: number; id_pedido: number }>("/comandas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      num_mesa: numMesa,
      origen: "mesero",
      nota: note,
      items: items.map((item) => ({ id_producto: item.product.id, cantidad: item.quantity })),
    }),
  });
}

export async function saveProductInApi(product: Product, existing: boolean) {
  const body = {
    nombre: product.name,
    categoria: product.category,
    precio: product.price,
    descripcion: product.description,
    disponible: product.available,
    imagen: product.image ?? null,
  };
  return request<{ id?: number; message?: string }>(
    existing ? "/productos/" + product.id : "/productos",
    {
      method: existing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
}

export function deleteProductInApi(id: number) {
  return request<void>(`/productos/${id}`, { method: "DELETE" });
}

const statusByLabel = { "En cocina": "en_cocina", Listo: "lista", Entregado: "entregada", "Por cobrar": "por_cobrar" } satisfies Partial<Record<OrderStatus, string>>;

export async function updateComandaStatus(id: number, next: keyof typeof statusByLabel) {
  return request<{ message: string }>("/comandas/" + id + "/estado", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ estado: statusByLabel[next] }),
  });
}

export function getServiceOrders() {
  return request<ServiceOrder[]>("/comandas/servicio");
}

export function getSalesSummary() {
  return request<SalesSummary>("/ventas/resumen");
}

export function savePayment(id: number, method: PaymentMethod) {
  const methods: Record<PaymentMethod, string> = { Efectivo: "efectivo", Tarjeta: "tarjeta", Transferencia: "transferencia" };
  return request<{ paidAt: string }>("/comandas/" + id + "/pago", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ metodo_pago: methods[method] }),
  });
}
