import { Router } from "express";
import { getComandas, getServiceComandas, patchComandaStatus, postComanda, postComandaPayment } from "../controllers/comandaController.js";
export const comandaRoutes = Router();
comandaRoutes.get("/", getComandas);
comandaRoutes.get("/servicio", getServiceComandas);
comandaRoutes.post("/", postComanda);
comandaRoutes.patch("/:id/estado", patchComandaStatus);
comandaRoutes.post("/:id/pago", postComandaPayment);
