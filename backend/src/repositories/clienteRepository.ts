import { pool } from "../config/database.js";

export interface ClienteRow {
  id: number;
  nombre: string;
  correo: string;
  contrasena: string;
  telefono: string;
  fecha_registro: string;
}

export async function createCliente(data: {
  nombre: string;
  correo: string;
  contrasena: string;
  telefono: string;
}) {
  const [result] = await pool.execute(
    "INSERT INTO Cliente (Nombre, Correo, Contrasena, Telefono) VALUES (?, ?, ?, ?)",
    [data.nombre, data.correo, data.contrasena, data.telefono],
  );
  const id = Number((result as { insertId: number }).insertId);
  return {
    id,
    nombre: data.nombre,
    correo: data.correo,
    telefono: data.telefono,
  };
}

export async function findClienteByCorreo(correo: string) {
  const [rows] = await pool.execute(
    "SELECT Id_cliente id, Nombre nombre, Correo correo, Contrasena contrasena, Telefono telefono, Fecha_registro fecha_registro FROM Cliente WHERE Correo = ? LIMIT 1",
    [correo],
  );
  const clientes = rows as ClienteRow[];
  return clientes.length > 0 ? clientes[0] : null;
}

export async function updateCliente(
  id: number,
  data: { nombre: string; correo: string; telefono: string },
) {
  const [result] = await pool.execute(
    "UPDATE Cliente SET Nombre = ?, Correo = ?, Telefono = ? WHERE Id_cliente = ?",
    [data.nombre, data.correo, data.telefono, id],
  );
  return Number((result as { affectedRows: number }).affectedRows) > 0;
}

export async function listPedidosByCliente(idCliente: number) {
  const [rows] = await pool.execute(
    `SELECT
      c.Id_comanda id,
      DATE_FORMAT(c.Fecha, '%d/%m/%Y') fecha,
      TIME_FORMAT(c.Hora, '%H:%i') hora,
      c.Estado_comanda estado,
      ip.Id_producto id_producto,
      p.Nombre nombre_producto,
      p.Categoria categoria_producto,
      p.Imagen imagen_producto,
      ip.Cantidad cantidad,
      ip.Precio_unitario precio_unitario,
      ip.Subtotal subtotal
    FROM Comanda c
    INNER JOIN Pedido ped ON ped.Id_comanda = c.Id_comanda
    INNER JOIN Item_pedido ip ON ip.Id_pedido = ped.Id_pedido
    INNER JOIN Producto p ON p.Id_producto = ip.Id_producto
    WHERE c.Id_cliente = ?
    ORDER BY c.Id_comanda DESC`,
    [idCliente],
  );

  const registros = rows as Array<{
    id: number;
    fecha: string;
    hora: string;
    estado: string;
    id_producto: number;
    nombre_producto: string;
    categoria_producto: string;
    imagen_producto: string | null;
    cantidad: number;
    precio_unitario: number;
    subtotal: number;
  }>;

  const mapa = new Map<
    number,
    {
      id: number;
      fecha: string;
      hora: string;
      estado: string;
      items: Array<{
        id_producto: number;
        nombre: string;
        categoria: string;
        imagen: string | null;
        cantidad: number;
        precio_unitario: number;
        subtotal: number;
      }>;
    }
  >();

  for (const r of registros) {
    if (!mapa.has(r.id)) {
      mapa.set(r.id, {
        id: r.id,
        fecha: r.fecha,
        hora: r.hora,
        estado: r.estado,
        items: [],
      });
    }
    mapa.get(r.id)!.items.push({
      id_producto: r.id_producto,
      nombre: r.nombre_producto,
      categoria: r.categoria_producto,
      imagen: r.imagen_producto,
      cantidad: Number(r.cantidad),
      precio_unitario: Number(r.precio_unitario),
      subtotal: Number(r.subtotal),
    });
  }

  return Array.from(mapa.values());
}

export async function listFavoritosByCliente(idCliente: number) {
  const [rows] = await pool.execute(
    "SELECT Id_producto id_producto FROM Cliente_Favorito WHERE Id_cliente = ?",
    [idCliente],
  );
  return (rows as Array<{ id_producto: number }>).map((r) =>
    Number(r.id_producto),
  );
}

export async function toggleFavoritoCliente(
  idCliente: number,
  idProducto: number,
) {
  const [rows] = await pool.execute(
    "SELECT 1 FROM Cliente_Favorito WHERE Id_cliente = ? AND Id_producto = ? LIMIT 1",
    [idCliente, idProducto],
  );
  const existe = (rows as unknown[]).length > 0;
  if (existe) {
    await pool.execute(
      "DELETE FROM Cliente_Favorito WHERE Id_cliente = ? AND Id_producto = ?",
      [idCliente, idProducto],
    );
    return { favorito: false };
  } else {
    await pool.execute(
      "INSERT INTO Cliente_Favorito (Id_cliente, Id_producto) VALUES (?, ?)",
      [idCliente, idProducto],
    );
    return { favorito: true };
  }
}