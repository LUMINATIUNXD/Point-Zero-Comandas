import { pool } from "../config/database.js";

export async function findProducts() {
  const [rows] = await pool.query(
    "SELECT Id_producto id, Nombre nombre, Categoria categoria, Precio precio, Disponible disponible, Imagen imagen FROM Producto WHERE Categoria <> 'Ingredientes' ORDER BY Id_producto",
  );
  return rows;
}

export async function findInventory() {
  const [rows] = await pool.query(
    "SELECT i.Id_inventario id_inventario, i.Id_producto id_producto, p.Nombre nombre, p.Categoria categoria, i.Stock stock, p.Disponible disponible FROM Inventario i INNER JOIN Producto p ON p.Id_producto = i.Id_producto ORDER BY p.Nombre",
  );
  return rows;
}

export async function updateStock(idProducto: number, stock: number) {
  const [result] = await pool.query(
    "UPDATE Inventario SET Stock = ? WHERE Id_producto = ?",
    [stock, idProducto],
  );
  return result;
}

export async function addInventoryEntry(name: string, quantity: number) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [existingRows] = await connection.query(
      "SELECT i.Id_producto id, i.Stock stock FROM Inventario i INNER JOIN Producto p ON p.Id_producto = i.Id_producto WHERE LOWER(p.Nombre) = LOWER(?) LIMIT 1 FOR UPDATE",
      [name],
    );
    const existing = (existingRows as Array<{ id: number; stock: number }>)[0];
    if (existing) {
      const stock = Number(existing.stock) + quantity;
      await connection.query(
        "UPDATE Inventario SET Stock = ? WHERE Id_producto = ?",
        [stock, existing.id],
      );
      await connection.commit();
      return { id: existing.id, stock, created: false };
    }

    const [productResult] = await connection.query(
      "INSERT INTO Producto (Nombre, Categoria, Precio, Disponible) VALUES (?, 'Ingredientes', 0, 0)",
      [name],
    );
    const id = (productResult as { insertId: number }).insertId;
    await connection.query(
      "INSERT INTO Inventario (Id_producto, Stock) VALUES (?, ?)",
      [id, quantity],
    );
    await connection.commit();
    return { id, stock: quantity, created: true };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function insertProduct(data: {
  nombre: string;
  categoria: string;
  precio: number;
  disponible: boolean;
  imagen: string | null;
}) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.query(
      "INSERT INTO Producto (Nombre, Categoria, Precio, Disponible, Imagen) VALUES (?, ?, ?, ?, ?)",
      [
        data.nombre,
        data.categoria,
        data.precio,
        data.disponible ? 1 : 0,
        data.imagen,
      ],
    );
    const id = (result as { insertId: number }).insertId;
    const stockInicial = data.disponible ? 20 : 0;

    await connection.query(
      "INSERT INTO Inventario (Id_producto, Stock) VALUES (?, ?)",
      [id, stockInicial],
    );

    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function editProduct(
  id: number,
  data: {
    nombre: string;
    categoria: string;
    precio: number;
    disponible: boolean;
    imagen: string | null;
  },
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.query(
      "UPDATE Producto SET Nombre = ?, Categoria = ?, Precio = ?, Disponible = ?, Imagen = ? WHERE Id_producto = ?",
      [
        data.nombre,
        data.categoria,
        data.precio,
        data.disponible ? 1 : 0,
        data.imagen,
        id,
      ],
    );

    // Garantiza que el producto tenga registro en Inventario si fue creado antes del parche
    const [invRows] = await connection.query(
      "SELECT 1 FROM Inventario WHERE Id_producto = ? LIMIT 1",
      [id],
    );
    if ((invRows as unknown[]).length === 0) {
      await connection.query(
        "INSERT INTO Inventario (Id_producto, Stock) VALUES (?, ?)",
        [id, data.disponible ? 20 : 0],
      );
    }

    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}