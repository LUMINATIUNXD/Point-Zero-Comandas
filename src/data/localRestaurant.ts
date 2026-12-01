import { orderTotal, products, type Product, type RestaurantTable } from "./demo";
import { inventory, type StockItem } from "./inventory";
import {
  businessDate, initialServiceOrders, ordersPaidToday, paymentMethods, serviceClock,
  type OrderDraft, type ServiceOrder,
} from "./service";

export type RestaurantData = { catalog: Product[]; stock: StockItem[]; orders: ServiceOrder[] };
export type SalesSummary = {
  date: string;
  ticketCount: number;
  payments: { name: string; amount: number }[];
  topProducts: { id: number; name: string; quantity: number }[];
};

export const localRestaurantKey = "point-zero:restaurant:v1";
export const emptyRestaurant: RestaurantData = { catalog: [], stock: [], orders: [] };

const seedStock = [
  ...inventory.map((item, index) => ({
    ...item,
    id: products.find((product) => product.name === item.name)?.id ?? products.length + index + 1,
    updated: "Sin entradas registradas",
  })),
  ...products.filter((product) => !inventory.some((item) => item.name === product.name))
    .map((product) => ({
      id: product.id, name: product.name, category: product.category,
      quantity: 20, minimum: 5, unit: "pzas", updated: "Sin entradas registradas",
    })),
];
const seedRestaurant = { catalog: products, stock: seedStock, orders: initialServiceOrders };

export const nameKey = (name: string) => name.trim().normalize("NFC").toLocaleLowerCase("es-MX");
const nextId = (rows: { id: number }[]) => rows.reduce((highest, row) => Math.max(highest, row.id), 0) + 1;
const entryTime = () => new Date().toLocaleString("es-MX", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  hour12: false, timeZone: "America/Cancun",
});

export function readLocalRestaurant(): RestaurantData {
  try {
    const raw = localStorage.getItem(localRestaurantKey);
    if (raw) {
      const data = JSON.parse(raw) as RestaurantData;
      if (Array.isArray(data.catalog) && Array.isArray(data.stock) && Array.isArray(data.orders)) return data;
    }
  } catch {
    // El estado de ejemplo permite abrir la web aunque el navegador bloquee el almacenamiento.
  }
  return seedRestaurant;
}

export function updateLocalRestaurant(change: (data: RestaurantData) => RestaurantData) {
  function save() {
    const next = change(readLocalRestaurant());
    try {
      localStorage.setItem(localRestaurantKey, JSON.stringify(next));
    } catch {
      throw new Error("No se pudo guardar en este navegador. Revisa el espacio y los permisos de almacenamiento.");
    }
    return next;
  }
  return navigator.locks
    ? navigator.locks.request(localRestaurantKey, save)
    : Promise.resolve().then(save);
}

export function recordLocalEntry(data: RestaurantData, name: string, quantity: number): RestaurantData {
  const existing = data.stock.find((item) => nameKey(item.name) === nameKey(name));
  const product = data.catalog.find((item) => nameKey(item.name) === nameKey(name));
  const item = existing ?? {
    id: product?.id ?? nextId([...data.stock, ...data.catalog]),
    name: product?.name ?? name.trim(),
    category: product?.category ?? "Ingredientes",
    quantity: 0, minimum: 5, unit: "pzas", updated: "",
  };
  if (["pzas", "porciones"].includes(item.unit) && !Number.isInteger(quantity)) {
    throw new Error("Este insumo se registra en unidades enteras.");
  }
  const saved = { ...item, quantity: Number((item.quantity + quantity).toFixed(2)), updated: entryTime() };
  return { ...data, stock: existing ? data.stock.map((row) => row.id === saved.id ? saved : row) : [...data.stock, saved] };
}

export function saveLocalProduct(data: RestaurantData, product: Product, existing: boolean): RestaurantData {
  const saved = { ...product, id: existing ? product.id : nextId([...data.stock, ...data.catalog]) };
  const item = data.stock.find((row) => row.id === saved.id);
  const stock = item
    ? data.stock.map((row) => row.id === saved.id ? { ...row, name: saved.name, category: saved.category } : row)
    : [...data.stock, { id: saved.id, name: saved.name, category: saved.category, quantity: 0,
      minimum: 5, unit: "pzas", updated: "Sin entradas registradas" }];
  return {
    ...data, stock,
    catalog: existing ? data.catalog.map((row) => row.id === saved.id ? saved : row) : [...data.catalog, saved],
  };
}

export const nextOrderNumber = (orders: ServiceOrder[]) =>
  String(orders.reduce((max, order) => Math.max(max, Number(order.details.id) || 0), 25) + 1).padStart(3, "0");

export function sendLocalOrder(data: RestaurantData, table: RestaurantTable, draft: OrderDraft, waiterId: string): RestaurantData {
  if (data.orders.some((order) => order.table.number === table.number && order.status !== "Pagado")) {
    throw new Error("Ya hay un pedido abierto en esta mesa.");
  }
  const items = draft.items.map((item) => {
    const product = data.catalog.find((row) => row.id === item.product.id);
    const stock = data.stock.find((row) => row.id === item.product.id);
    if (!product?.available || !stock || stock.quantity < item.quantity) {
      throw new Error("No hay existencias suficientes de " + item.product.name + ".");
    }
    return { product, quantity: item.quantity };
  });
  const quantities = new Map(items.map((item) => [item.product.id, item.quantity]));
  const order: ServiceOrder = {
    table, waiterId, status: "Por confirmar",
    details: {
      id: nextOrderNumber(data.orders),
      time: serviceClock(),
      elapsed: 0, items, note: draft.note, state: "En cocina",
    },
  };
  return {
    ...data,
    orders: [...data.orders, order],
    stock: data.stock.map((item) => {
      const quantity = quantities.get(item.id);
      return quantity ? { ...item, quantity: Number((item.quantity - quantity).toFixed(2)) } : item;
    }),
  };
}

export function localSalesSummary(orders: ServiceOrder[]): SalesSummary {
  const paid = ordersPaidToday(orders);
  const productCounts = new Map<number, SalesSummary["topProducts"][number]>();
  for (const order of paid) {
    for (const { product, quantity } of order.details.items) {
      const previous = productCounts.get(product.id)?.quantity ?? 0;
      productCounts.set(product.id, { id: product.id, name: product.name, quantity: previous + quantity });
    }
  }
  return {
    date: businessDate(),
    ticketCount: paid.length,
    payments: paymentMethods.map((name) => ({
      name,
      amount: paid.filter((order) => order.payment === name)
        .reduce((sum, order) => sum + Math.round(orderTotal(order.details.items) * 100), 0) / 100,
    })),
    topProducts: [...productCounts.values()].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name, "es")).slice(0, 3),
  };
}
