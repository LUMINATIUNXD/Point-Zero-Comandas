import { Router } from "express";
import {
  getFavoritosCliente,
  getPedidosCliente,
  postLogin,
  postRegistro,
  postToggleFavorito,
  putCliente,
} from "../controllers/clienteController.js";

export const clienteRoutes = Router();

clienteRoutes.post("/registro", postRegistro);
clienteRoutes.post("/login", postLogin);
clienteRoutes.put("/:id", putCliente);
clienteRoutes.get("/:id/pedidos", getPedidosCliente);
clienteRoutes.get("/:id/favoritos", getFavoritosCliente);
clienteRoutes.post("/:id/favoritos", postToggleFavorito);