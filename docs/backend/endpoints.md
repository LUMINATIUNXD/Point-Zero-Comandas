# Endpoints de Point Zero

| Método | Ruta | Función | Respuestas |
|---|---|---|---|
| GET | /api/health | Comprueba API y MySQL | 200, 500 |
| GET | /api/productos | Consulta catálogo | 200 |
| POST | /api/productos | Registra producto | 201, 400 |
| PUT | /api/productos/:id | Modifica producto | 200, 400, 404 |
| GET | /api/inventario | Consulta existencias | 200 |
| POST | /api/inventario | Agrega un insumo libre o registra su entrada | 200, 201, 400 |
| PATCH | /api/inventario/:id/stock | Cambia stock | 200, 400, 404 |
| GET | /api/comandas | Lista comandas | 200 |
| GET | /api/comandas/servicio | Lista comandas con detalle para meseros, caja y cocina | 200 |
| POST | /api/comandas | Registra comanda e items | 201, 400, 404, 409 |
| PATCH | /api/comandas/:id/estado | Cambia estado de cocina | 200, 400, 404 |
| POST | /api/comandas/:id/pago | Emite recibo, registra el pago y marca la comanda como pagada | 200, 400, 404, 409 |
| GET | /api/ventas/resumen | Consulta ventas, pagos y productos destacados del día | 200 |

Los endpoints `POST /api/productos` y `PUT /api/productos/:id` aceptan el campo
opcional `imagen` como una URL de datos PNG, JPG o WebP (máximo 2 MB). En bases
ya creadas, agrega la columna con `database/migrations/001_producto_imagen.sql`.
Los insumos nuevos del endpoint `POST /api/inventario` se registran como
ingredientes y usan piezas como unidad inicial.

## Pruebas

1. Crear comanda con producto disponible: 201, inserta Comanda, Pedido e Item_pedido y descuenta Inventario.
2. Enviar cantidad 0: 400 y no escribe en la base.
3. Usar un producto inexistente: 404.
4. Pedir más stock del disponible: 409.
5. Reiniciar la API y consultar /api/comandas: el registro permanece en MySQL.
