import { pool } from "../config/database.js";
import type { CrearComanda, EstadoComanda } from "../types/models.js";

export async function listComandas() {
  const [rows] = await pool.query("SELECT Id_comanda id, Num_mesa mesa, Fecha fecha, Hora hora, Origen origen, Estado_comanda estado FROM Comanda ORDER BY Id_comanda DESC");
  return rows;
}

export async function listServiceComandas() {
  const [rows] = await pool.query(`
    SELECT c.Id_comanda id, c.Id_usuario waiterId, c.Num_mesa mesa,
      c.Fecha fecha, c.Hora hora, c.Estado_comanda estado,
      p.Estado_pedido estado_pedido, p.Excepciones nota,
      pr.Id_producto productoId, pr.Nombre producto, pr.Categoria categoria,
      pr.Precio precio, pr.Imagen imagen, ip.Cantidad cantidad
    FROM Comanda c
    LEFT JOIN Pedido p ON p.Id_comanda = c.Id_comanda
    LEFT JOIN Item_pedido ip ON ip.Id_pedido = p.Id_pedido
    LEFT JOIN Producto pr ON pr.Id_producto = ip.Id_producto
    ORDER BY c.Id_comanda DESC, ip.Id_item
  `);
  return rows;
}

export async function createComanda(data: CrearComanda) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [comandaResult] = await connection.execute(
      "INSERT INTO Comanda (Id_usuario, Id_cliente, Num_mesa, Fecha, Hora, Origen) VALUES (?, ?, ?, CURDATE(), CURTIME(), ?)",
      [data.id_usuario ?? null, data.id_cliente ?? null, data.num_mesa, data.origen],
    );
    const idComanda = Number((comandaResult as { insertId: number }).insertId);
    const [pedidoResult] = await connection.execute("INSERT INTO Pedido (Id_comanda, Estado_pedido) VALUES (?, 'en_cocina')", [idComanda]);
    const idPedido = Number((pedidoResult as { insertId: number }).insertId);

    for (const item of data.items) {
      const [productRows] = await connection.execute(
        "SELECT p.Precio precio, p.Disponible disponible, i.Stock stock FROM Producto p INNER JOIN Inventario i ON i.Id_producto = p.Id_producto WHERE p.Id_producto = ? FOR UPDATE",
        [item.id_producto],
      );
      const products = productRows as Array<{ precio: number; disponible: number; stock: number }>;
      if (products.length === 0) throw Object.assign(new Error("Producto inexistente"), { status: 404 });
      const product = products[0];
      if (!product.disponible || product.stock < item.cantidad) {
        throw Object.assign(new Error("Producto no disponible o sin existencias suficientes"), { status: 409 });
      }
      const subtotal = Number(product.precio) * item.cantidad;
      await connection.execute("INSERT INTO Item_pedido (Id_pedido, Id_producto, Cantidad, Precio_unitario, Subtotal) VALUES (?, ?, ?, ?, ?)", [idPedido, item.id_producto, item.cantidad, product.precio, subtotal]);
      await connection.execute("UPDATE Inventario SET Stock = Stock - ? WHERE Id_producto = ?", [item.cantidad, item.id_producto]);
    }
    await connection.commit();
    return { id: idComanda, id_pedido: idPedido };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function changeStatus(id: number, estado: EstadoComanda) {
  return pool.execute("UPDATE Comanda SET Estado_comanda = ? WHERE Id_comanda = ?", [estado, id]);
}

export async function registerPayment(id: number, method: "efectivo" | "tarjeta" | "app") {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [comandaRows] = await connection.execute(
      "SELECT Estado_comanda estado, Origen origen FROM Comanda WHERE Id_comanda = ? FOR UPDATE",
      [id],
    );
    const comandas = comandaRows as Array<{ estado: string; origen: string }>;
    if (comandas.length === 0) throw Object.assign(new Error("Comanda no encontrada."), { status: 404 });
    if (comandas[0].estado === "pagada") throw Object.assign(new Error("Esta comanda ya fue pagada."), { status: 409 });
    // Caja puede cobrar un pedido cuando cocina ya lo marcó como listo. La
    // interfaz permite cobrar en "Listo" o "Por cobrar", así que el servidor
    // debe aceptar los estados equivalentes de la base de datos.
    if (!["lista", "entregada", "por_cobrar"].includes(comandas[0].estado)) {
      throw Object.assign(new Error("La comanda todavía no está lista para cobrar."), { status: 409 });
    }

    const [totals] = await connection.execute(
      "SELECT COALESCE(SUM(ip.Subtotal), 0) total FROM Pedido p INNER JOIN Item_pedido ip ON ip.Id_pedido = p.Id_pedido WHERE p.Id_comanda = ?",
      [id],
    );
    const total = Number((totals as Array<{ total: number | string }>)[0]?.total ?? 0);
    if (total <= 0) throw Object.assign(new Error("La comanda no tiene productos para cobrar."), { status: 409 });

    const [receiptResult] = await connection.execute(
      "INSERT INTO Recibo (Id_comanda, Monto_total) VALUES (?, ?)", [id, total],
    );
    const receiptId = Number((receiptResult as { insertId: number }).insertId);
    await connection.execute(
      "INSERT INTO Pago (Id_recibo, Metodo_pago, Origen, Monto_total) VALUES (?, ?, ?, ?)",
      [receiptId, method, comandas[0].origen === "app" ? "app" : "caja", total],
    );
    await connection.execute("UPDATE Comanda SET Estado_comanda = 'pagada' WHERE Id_comanda = ?", [id]);
    await connection.commit();
    return { paidAt: new Date().toISOString(), total };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
