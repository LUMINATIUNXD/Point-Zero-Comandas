import type { Product } from "./demo";

export const inventory = [
  { id: 1, name: "Pollo", category: "Ingredientes", quantity: 2.4, minimum: 3, unit: "kg" },
  { id: 2, name: "Salsa verde", category: "Ingredientes", quantity: 5, minimum: 2, unit: "L" },
  { id: 3, name: "Tortilla de maíz", category: "Ingredientes", quantity: 40, minimum: 60, unit: "pzas" },
  { id: 4, name: "Agua de jamaica", category: "Bebidas", quantity: 8, minimum: 3, unit: "L" },
  { id: 5, name: "Flan de la casa", category: "Postres", quantity: 0, minimum: 4, unit: "porciones" },
];
export type StockItem = (typeof inventory)[number];
export type ProductSaveResult = { product: Product; error?: string };
export type SaveProduct = (product: Product, existing: boolean, quantity?: number) => Promise<ProductSaveResult>;
export const stockStatus = (item: StockItem) =>
  item.quantity === 0 ? "Agotado" : item.quantity < item.minimum ? "Bajo mínimo" : "Disponible";

export const formatQuantity = (quantity: number) =>
  quantity.toLocaleString("es-MX", { maximumFractionDigits: 2 });

export const quantityStep = (unit: string) => unit === "pzas" || unit === "porciones" ? 1 : 0.01;

export const maxQuantity = 99999;

export function validQuantity(quantity: number, unit: string) {
  return Number.isFinite(quantity) && quantity >= 0 && quantity <= maxQuantity &&
    (quantityStep(unit) === 1 ? Number.isInteger(quantity) : quantity === Number(quantity.toFixed(2)));
}

