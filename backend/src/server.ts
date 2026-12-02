import express from "express";
import cors from "cors";
import "dotenv/config";
import { productRoutes } from "./routes/productRoutes.js";
import { comandaRoutes } from "./routes/comandaRoutes.js";
import { clienteRoutes } from "./routes/clienteRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { pool } from "./config/database.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);
app.use(cors());
app.use(express.json({ limit: "3mb" }));
app.get("/api/health", async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ ok: true, message: "API conectada a MySQL" });
});
app.use("/api", productRoutes);
app.use("/api/comandas", comandaRoutes);
app.get("/api/ventas/resumen", async (_req, res, next) => {
  try {
    const [tickets] = await pool.query(`SELECT COUNT(*) ticketCount FROM Pago pg INNER JOIN Recibo r ON r.Id_recibo = pg.Id_recibo WHERE DATE(pg.Fecha_pago) = CURRENT_DATE()`);
    const [payments] = await pool.query(`SELECT pg.Metodo_pago metodo, COALESCE(SUM(pg.Monto_total), 0) amount FROM Pago pg INNER JOIN Recibo r ON r.Id_recibo = pg.Id_recibo WHERE DATE(pg.Fecha_pago) = CURRENT_DATE() GROUP BY pg.Metodo_pago`);
    const [topProducts] = await pool.query(`SELECT pr.Id_producto id, pr.Nombre name, SUM(ip.Cantidad) quantity FROM Pago pg INNER JOIN Recibo r ON r.Id_recibo = pg.Id_recibo INNER JOIN Comanda c ON c.Id_comanda = r.Id_comanda INNER JOIN Pedido p ON p.Id_comanda = c.Id_comanda INNER JOIN Item_pedido ip ON ip.Id_pedido = p.Id_pedido INNER JOIN Producto pr ON pr.Id_producto = ip.Id_producto WHERE DATE(pg.Fecha_pago) = CURRENT_DATE() GROUP BY pr.Id_producto, pr.Nombre ORDER BY quantity DESC, pr.Nombre LIMIT 3`);
    const ticketCount = Number((tickets as Array<{ ticketCount: number }>)[0]?.ticketCount ?? 0);
    const paymentRows = payments as Array<{ metodo: string; amount: number | string }>;
    const byMethod: Record<string, string> = { efectivo: "Efectivo", tarjeta: "Tarjeta", app: "Transferencia" };
    const amounts = new Map(paymentRows.map((row) => [byMethod[row.metodo], Number(row.amount)]));
    res.json({ date: new Date().toISOString().slice(0, 10), ticketCount,
      payments: ["Efectivo", "Tarjeta", "Transferencia"].map((name) => ({ name, amount: amounts.get(name) ?? 0 })),
      topProducts: (topProducts as Array<{ id: number; name: string; quantity: number | string }>).map((row) => ({ id: row.id, name: row.name, quantity: Number(row.quantity) })) });
  } catch (error) { next(error); }
});
app.use("/api/clientes", clienteRoutes);
app.use(errorHandler);
app.listen(port, () =>
  console.log("Point Zero API disponible en http://localhost:" + port),
);
