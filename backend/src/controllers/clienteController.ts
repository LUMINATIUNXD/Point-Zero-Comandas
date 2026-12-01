import type { Request, Response } from "express";
import {
  createCliente,
  findClienteByCorreo,
  listFavoritosByCliente,
  listPedidosByCliente,
  toggleFavoritoCliente,
  updateCliente,
} from "../repositories/clienteRepository.js";

export async function postRegistro(req: Request, res: Response) {
  const nombre = String(req.body.nombre ?? "").trim();
  const correo = String(req.body.correo ?? "").trim().toLowerCase();
  const contrasena = String(req.body.contrasena ?? "").trim();
  const telefono = String(req.body.telefono ?? "").trim() || "9980000000";

  if (!nombre || !correo || !contrasena) {
    return res
      .status(400)
      .json({ error: "Nombre, correo y contraseña son obligatorios." });
  }

  try {
    const nuevo = await createCliente({ nombre, correo, contrasena, telefono });
    return res.status(201).json(nuevo);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ error: "Ese correo ya está registrado." });
    }
    return res.status(500).json({ error: "No se pudo registrar el cliente." });
  }
}

export async function postLogin(req: Request, res: Response) {
  const correo = String(req.body.correo ?? "").trim().toLowerCase();
  const contrasena = String(req.body.contrasena ?? "").trim();

  if (!correo || !contrasena) {
    return res
      .status(400)
      .json({ error: "Ingresa tu correo y contraseña." });
  }

  const cliente = await findClienteByCorreo(correo);
  if (!cliente || cliente.contrasena !== contrasena) {
    return res
      .status(401)
      .json({ error: "Correo o contraseña incorrectos." });
  }

  return res.json({
    id: cliente.id,
    nombre: cliente.nombre,
    correo: cliente.correo,
    telefono: cliente.telefono,
    fecha_registro: cliente.fecha_registro,
  });
}

export async function putCliente(req: Request, res: Response) {
  const id = Number(req.params.id);
  const nombre = String(req.body.nombre ?? "").trim();
  const correo = String(req.body.correo ?? "").trim().toLowerCase();
  const telefono = String(req.body.telefono ?? "").trim();

  if (!Number.isInteger(id) || !nombre) {
    return res.status(400).json({ error: "Datos no válidos." });
  }

  try {
    const ok = await updateCliente(id, { nombre, correo, telefono });
    if (!ok) {
      return res.status(404).json({ error: "Cliente no encontrado." });
    }
    return res.json({ id, nombre, correo, telefono });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ error: "Ese correo ya pertenece a otra cuenta." });
    }
    return res.status(500).json({ error: "No se pudo actualizar el perfil." });
  }
}

export async function getPedidosCliente(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: "ID de cliente no válido." });
  }
  const pedidos = await listPedidosByCliente(id);
  return res.json(pedidos);
}

export async function getFavoritosCliente(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: "ID de cliente no válido." });
  }
  const ids = await listFavoritosByCliente(id);
  return res.json(ids);
}

export async function postToggleFavorito(req: Request, res: Response) {
  const id = Number(req.params.id);
  const idProducto = Number(req.body.id_producto);
  if (!Number.isInteger(id) || !Number.isInteger(idProducto)) {
    return res.status(400).json({ error: "Cliente o producto no válido." });
  }
  try {
    const resultado = await toggleFavoritoCliente(id, idProducto);
    return res.json(resultado);
  } catch {
    return res
      .status(500)
      .json({ error: "No se pudo actualizar el favorito." });
  }
}