import type { Request, Response } from "express";
import { changeStatus, createComanda, listComandas, listServiceComandas, registerPayment } from "../repositories/comandaRepository.js";
import type { CrearComanda, EstadoComanda } from "../types/models.js";

const estados: EstadoComanda[] = ["por_confirmar", "en_cocina", "lista", "entregada", "por_cobrar", "pagada"];
export async function getComandas(_req: Request, res: Response) { res.json(await listComandas()); }

export async function getServiceComandas(_req: Request, res: Response) {
  const rows = await listServiceComandas() as Array<{
    id: number; waiterId: number | null; mesa: number; fecha: string; hora: string;
    estado: string; estado_pedido: string | null; nota: string | null;
    productoId: number | null; producto: string | null; categoria: string | null;
    precio: number | string | null; imagen: string | null; cantidad: number | null;
  }>;
  const orders = new Map<number, { id: number; waiterId: string; mesa: number; fecha: string; hora: string; estado: string; estado_pedido: string | null; nota: string; items: Array<{ id: number; nombre: string; categoria: string; precio: number; imagen: string | null; cantidad: number }> }>();
  for (const row of rows) {
    let order = orders.get(row.id);
    if (!order) {
      order = { id: row.id, waiterId: String(row.waiterId ?? ""), mesa: row.mesa, fecha: row.fecha,
        hora: row.hora, estado: row.estado, estado_pedido: row.estado_pedido, nota: row.nota ?? "", items: [] };
      orders.set(row.id, order);
    }
    if (row.productoId !== null && row.producto !== null) order.items.push({
      id: row.productoId, nombre: row.producto, categoria: row.categoria ?? "",
      precio: Number(row.precio ?? 0), imagen: row.imagen, cantidad: Number(row.cantidad ?? 0),
    });
  }
  const statusLabels: Record<string, string> = { por_confirmar: "Por confirmar", en_cocina: "En cocina", lista: "Listo", entregada: "Entregado", por_cobrar: "Por cobrar", pagada: "Pagado" };
  res.json([...orders.values()].map((order) => ({
    table: { number: String(order.mesa).padStart(2, "0"), state: "Libre", detail: "", seats: 4 },
    status: statusLabels[order.estado] ?? "Por confirmar", waiterId: order.waiterId,
    backendId: order.id,
    details: { id: String(order.id).padStart(3, "0"), time: String(order.hora).slice(0, 5), elapsed: 0,
      items: order.items.map((item) => ({ product: { id: item.id, name: item.nombre, category: item.categoria, price: item.precio, description: "", available: true, image: item.imagen ?? undefined }, quantity: item.cantidad })),
      note: order.nota, state: order.estado_pedido === "listo" ? "Listo" : "En cocina" },
  })));
}

export async function postComanda(req: Request, res: Response) {
  const data = req.body as CrearComanda;
  if (!Number.isInteger(data.num_mesa) || data.num_mesa < 1 || data.num_mesa > 99) return res.status(400).json({ error: "La mesa debe ser un número válido." });
  if (!["mesero", "app"].includes(data.origen) || !Array.isArray(data.items) || data.items.length === 0) return res.status(400).json({ error: "La comanda necesita origen e items." });
  if (data.items.some((item) => !Number.isInteger(item.id_producto) || !Number.isInteger(item.cantidad) || item.cantidad < 1)) return res.status(400).json({ error: "Cada producto debe tener una cantidad positiva." });
  try {
    return res.status(201).json(await createComanda(data));
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500;
    const message = error instanceof Error ? error.message : "No se pudo guardar la comanda.";
    return res.status(status).json({ error: message });
  }
}

export async function patchComandaStatus(req: Request, res: Response) {
  const id = Number(req.params.id); const estado = req.body.estado as EstadoComanda;
  if (!Number.isInteger(id) || !estados.includes(estado)) return res.status(400).json({ error: "ID o estado no válido." });
  const [result] = await changeStatus(id, estado);
  if ((result as { affectedRows: number }).affectedRows === 0) return res.status(404).json({ error: "Comanda no encontrada." });
  return res.json({ message: "Estado actualizado." });
}

export async function postComandaPayment(req: Request, res: Response) {
  const id = Number(req.params.id);
  const method = req.body?.metodo_pago as string;
  if (!Number.isInteger(id) || id < 1 || !["efectivo", "tarjeta", "transferencia"].includes(method)) {
    return res.status(400).json({ error: "ID o método de pago no válido." });
  }
  try {
    const paymentMethod = method === "transferencia" ? "app" : method;
    return res.json(await registerPayment(id, paymentMethod as "efectivo" | "tarjeta" | "app"));
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500;
    const message = error instanceof Error ? error.message : "No se pudo registrar el pago.";
    return res.status(status).json({ error: message });
  }
}
