import { useState } from "react";
import Icon from "../components/Icon";
import { Badge, Title } from "../components/UI";
import { formatQuantity, stockStatus, type StockItem } from "../data/inventory";

export default function Inventario({ inventory }: { inventory: StockItem[] }) {
  const [search, setSearch] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const lowStock = inventory.filter((item) => item.quantity < item.minimum);
  const query = search.trim().toLocaleLowerCase("es-MX");
  const visible = (onlyLow ? lowStock : inventory).filter((item) =>
    item.name.toLocaleLowerCase("es-MX").includes(query));

  return (
    <>
      <div className="page-heading">
        <Title title="Inventario">{inventory.length} artículos · {lowStock.length} por reponer</Title>
      </div>
      <section className="catalog-sheet" aria-label="Existencias de almacén">
        <div className="panel-toolbar inventory-toolbar">
          <div className="segmented" role="group" aria-label="Filtrar inventario">
            <button type="button" aria-pressed={!onlyLow} onClick={() => setOnlyLow(false)}>Todos</button>
            <button type="button" aria-pressed={onlyLow} onClick={() => setOnlyLow(true)}>Por reponer · {lowStock.length}</button>
          </div>
          <div className="search-field compact">
            <Icon name="buscar" size={18} />
            <label className="sr-only" htmlFor="buscar-inventario">Buscar en inventario</label>
            <input id="buscar-inventario" type="search" placeholder="Buscar en inventario"
              value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
        </div>
        <table className="stock-table">
          <thead>
            <tr><th>Artículo</th><th className="num">Existencia</th><th className="num">Mínimo</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item.id}>
                <td><strong>{item.name}</strong><small>{item.category}</small></td>
                <td className="num" data-label="Existencia">{formatQuantity(item.quantity)} <span className="muted">{item.unit}</span></td>
                <td className="num" data-label="Mínimo">{formatQuantity(item.minimum)} <span className="muted">{item.unit}</span></td>
                <td><Badge warm={item.quantity < item.minimum} neutral={item.quantity >= item.minimum}>{stockStatus(item)}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p className="empty-state">No hay artículos que coincidan con los filtros.</p>}
        <div className="table-foot" aria-live="polite">{visible.length} de {inventory.length} artículos</div>
      </section>
    </>
  );
}
