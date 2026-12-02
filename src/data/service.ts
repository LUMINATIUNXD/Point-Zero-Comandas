import { orderForTable, tables, type RestaurantTable, type OrderItem, type DemoOrder } from "./demo";

export type OrderStatus = "Borrador" | "Por confirmar" | "En cocina" | "Listo" | "Entregado" | "Por cobrar" | "Pagado";
export const paymentMethods = ["Efectivo", "Tarjeta", "Transferencia"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];
export type ServiceOrder = {
  table: RestaurantTable;
  status: Exclude<OrderStatus, "Borrador">;
  waiterId: string;
  backendId?: number;
  payment?: PaymentMethod;
  paidAt?: string;
  details: DemoOrder;
};
export type OrderDraft = { items: OrderItem[]; note: string };

export const businessDate = (date = new Date()) =>
  date.toLocaleDateString("en-CA", { timeZone: "America/Cancun" });

export const serviceClock = () => new Date().toLocaleTimeString("es-MX", {
  hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Cancun",
});

export function ordersPaidToday(orders: ServiceOrder[]) {
  const today = businessDate();
  return orders.filter((order) => order.status === "Pagado" && order.paidAt &&
    businessDate(new Date(order.paidAt)) === today);
}

export const initialServiceOrders: ServiceOrder[] = [
  { table: tables[0], status: "Listo", waiterId: "07", details: orderForTable(tables[0]) },
  { table: tables[1], status: "Por confirmar", waiterId: "07", details: orderForTable(tables[1]) },
  { table: tables[4], status: "Por cobrar", waiterId: "07", details: orderForTable(tables[4]) },
];

export const tableForService = (table: RestaurantTable, orders: ServiceOrder[]): RestaurantTable => {
  const order = orders.find((item) => item.table.number === table.number && item.status !== "Pagado");
  const wasPaid = orders.some((item) => item.table.number === table.number && item.status === "Pagado");
  if (!order && wasPaid) return { ...table, state: "Libre", detail: `${table.seats} lugares` };
  if (!order) return table;
  if (order.status === "Pagado")
    return { ...table, state: "Libre", detail: `${table.seats} lugares` };
  return {
    ...table,
    state: order.status === "Por cobrar" ? "Por cerrar" : "Ocupada",
    detail: "Comanda #" + order.details.id,
  };
};

