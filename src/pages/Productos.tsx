import { useState } from "react";
import Icon from "../components/Icon";
import Dialogo from "../components/Dialogo";
import { Action, Badge, Title } from "../components/UI";
import { money, type Product } from "../data/demo";
import { formatQuantity, stockStatus, type SaveProduct, type StockItem } from "../data/inventory";
import ProductoFormulario from "../components/ProductoFormulario";

const stockFilters = [
  { key: "all", label: "Todos" },
  { key: "low", label: "Por reponer" },
  { key: "out", label: "Agotados" },
] as const;

export default function Productos({ products, stock, saveProduct, deleteProduct }: {
  products: Product[]; stock: StockItem[]; saveProduct: SaveProduct; deleteProduct: (id: number) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [filter, setFilter] = useState<(typeof stockFilters)[number]["key"]>("all");
  const [editing, setEditing] = useState<Product | null | undefined>();
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [removing, setRemoving] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [message, setMessage] = useState("");
  const stockById = new Map(stock.map((item) => [item.id, item]));
  const categories = [...new Set(products.map((product) => product.category))]
    .sort((first, second) => first.localeCompare(second, "es-MX"));
  const activeCategory = categories.includes(category) ? category : "";
  const query = search.trim().toLocaleLowerCase("es-MX");
  const matching = products.filter((product) =>
    (!activeCategory || product.category === activeCategory) &&
    product.name.toLocaleLowerCase("es-MX").includes(query));
  const rows = matching.map((product) => {
    const item = stockById.get(product.id);
    const state = item ? stockStatus(item) : undefined;
    return { product, item, state };
  });
  const low = rows.filter((row) => row.state === "Bajo mínimo");
  const out = rows.filter((row) => row.state === "Agotado");
  const counts = { all: rows.length, low: low.length, out: out.length };
  const visible = filter === "low" ? low : filter === "out" ? out : rows;

  function openForm(product: Product | null) {
    setMessage("");
    setEditing(product);
  }

  function openDelete(product: Product) {
    setMessage("");
    setDeleteError("");
    setDeleting(product);
  }

  async function confirmDelete() {
    if (!deleting || removing) return;
    setRemoving(true);
    setDeleteError("");
    try {
      await deleteProduct(deleting.id);
      setMessage(`Se eliminó ${deleting.name}.`);
      setDeleting(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "No se pudo eliminar el producto.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <div className="page-heading flex items-center justify-between gap-5">
        <Title title="Productos">Catálogo del restaurante</Title>
        <Action onClick={() => openForm(null)}>
          <Icon name="pedido" size={18} />
          Agregar producto
        </Action>
      </div>
      <section className="catalog-sheet" aria-label="Lista de productos">
        <div className="panel-toolbar product-toolbar">
          <div className="segmented product-filters" role="group" aria-label="Filtrar por existencias">
            {stockFilters.map(({ key, label }) => (
              <button key={key} type="button" aria-pressed={key === filter} onClick={() => setFilter(key)}>
                {label}{key !== "all" && <span className="product-filter-count"> {counts[key]}</span>}
              </button>
            ))}
          </div>
          <div className="product-search-controls">
            <label className="sr-only" htmlFor="categoria-productos">Filtrar por categoría</label>
            <select id="categoria-productos" value={activeCategory} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Todas las categorías</option>
              {categories.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <div className="search-field compact">
              <Icon name="buscar" size={18} />
              <label className="sr-only" htmlFor="buscar-productos">Buscar producto</label>
              <input id="buscar-productos" type="search" value={search} placeholder="Buscar producto"
                onChange={(event) => setSearch(event.target.value)} />
            </div>
          </div>
        </div>
        <table className="product-table">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Categoría</th>
              <th className="num">Precio MXN</th>
              <th className="num">Cantidad</th>
              <th>Estado</th>
              <th><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ product, item, state }) => {
              const status = state === "Agotado" ? state : !product.available ? "No disponible" : state ?? "Sin dato";
              return (
                <tr key={product.id}>
                  <td>
                    {product.image && <img className="product-table-image" src={product.image} alt="" />}
                    <strong>{product.name}</strong>
                    {product.description && <small>{product.description}</small>}
                  </td>
                  <td data-label="Categoría">{product.category}</td>
                  <td className="num" data-label="Precio MXN"><strong>{money(product.price)}</strong></td>
                  <td className="num product-quantity" data-label="Cantidad">
                    {item ? <>{formatQuantity(item.quantity)} <span className="muted">{item.unit}</span></> : <span className="muted">Sin dato</span>}
                  </td>
                  <td data-label="Estado">
                    <Badge warm={status === "Agotado" || status === "Bajo mínimo"} neutral={status === "No disponible" || status === "Sin dato"}>
                      {status}
                    </Badge>
                  </td>
                  <td>
                    <div className="product-row-actions">
                      <button className="table-action" type="button" onClick={() => openForm(product)}
                        aria-label={"Editar " + product.name}>Editar</button>
                      <button className="table-action delete-product" type="button" onClick={() => openDelete(product)}
                        aria-label={"Eliminar " + product.name}>Eliminar</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!visible.length && <p className="empty-state">No hay productos que coincidan con los filtros.</p>}
        <div className="table-foot" aria-live="polite">{visible.length} de {products.length} productos</div>
      </section>
      <p className="form-feedback" role="status">{message}</p>
      {editing !== undefined && (
        <ProductoFormulario
          product={editing}
          stock={editing ? stockById.get(editing.id) : undefined}
          close={() => setEditing(undefined)}
          save={saveProduct}
          onSaved={(product) => setMessage(product.name + " guardado.")}
        />
      )}
      {deleting && (
        <Dialogo title="Eliminar producto" close={() => { if (!removing) setDeleting(null); }}>
          <form className="working-form" onSubmit={(event) => { event.preventDefault(); void confirmDelete(); }}>
            <p>¿Eliminar <strong>{deleting.name}</strong> del catálogo y del inventario?</p>
            {deleteError && <p className="form-feedback" role="alert">{deleteError}</p>}
            <footer>
              <button className="action secondary" type="button" autoFocus disabled={removing}
                onClick={() => setDeleting(null)}>Cancelar</button>
              <button className="action danger" type="submit" disabled={removing}>
                {removing ? "Eliminando…" : "Eliminar"}
              </button>
            </footer>
          </form>
        </Dialogo>
      )}
    </>
  );
}
