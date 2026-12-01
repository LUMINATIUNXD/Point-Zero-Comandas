import Icon from "../components/Icon";
import { Card, Title } from "../components/UI";
import { money } from "../data/demo";
import type { StockItem } from "../data/inventory";
import type { SalesSummary } from "../data/localRestaurant";
import type { Navigate } from "../types/navigation";

export default function Dashboard({ go, summary, error, lowStock }: {
  go: Navigate; summary: SalesSummary | null; error: string; lowStock: StockItem[];
}) {
  const sales = (summary?.payments ?? []).reduce((sum, payment) => sum + payment.amount, 0);
  const date = summary && new Date(`${summary.date}T12:00:00-05:00`).toLocaleDateString("es-MX", {
    dateStyle: "long", timeZone: "America/Cancun",
  });
  return (
    <>
      <div className="page-heading flex items-center justify-between gap-5">
        <Title title="Dashboard">Administración · Ventas del día</Title>
        {date && <span className="quiet-label">{date}</span>}
      </div>
      {error && <p className="form-feedback" role="status">{error}</p>}
      {!summary && !error && <p className="form-feedback" role="status">Consultando ventas del día…</p>}
      <dl className="metrics-strip grid grid-cols-4">
        <div>
          <dt>Ventas del día</dt>
          <dd className="num">
            {summary ? money(sales) : "—"}
            {summary && <small>MXN</small>}
          </dd>
        </div>
        <div>
          <dt>Comandas cerradas</dt>
          <dd className="num">{summary?.ticketCount ?? "—"}</dd>
        </div>
        <div>
          <dt>Ticket promedio</dt>
          <dd className="num">
            {summary ? money(summary.ticketCount ? sales / summary.ticketCount : 0) : "—"}
            {summary && <small>MXN</small>}
          </dd>
        </div>
        <div>
          <dt>Artículos por reponer</dt>
          <dd className="num">{lowStock.length}</dd>
        </div>
      </dl>
      <div className="dashboard-grid">
        <Card>
          <div className="section-heading">
            <h2>Formas de pago</h2>
            <span className="muted">Importe</span>
          </div>
          <div className="payment-bars">
            {summary?.payments.map((payment) => (
              <div key={payment.name}>
                <div>
                  <span>{payment.name}</span>
                  <strong className="num">{money(payment.amount)}</strong>
                </div>
                <div className="bar-track">
                  <span
                    style={{ width: (sales ? payment.amount / sales : 0) * 100 + "%" }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="list-total">
            <span>Total vendido</span>
            <strong className="num">{summary ? money(sales) : "—"}</strong>
          </div>
        </Card>
        <Card>
          <div className="section-heading">
            <h2>Lo más pedido</h2>
            <span className="muted">Unidades</span>
          </div>
          <ol className="ranking-list">
            {summary?.topProducts.map((product, index) => (
                <li key={product.id}>
                  <span className="rank num">{index + 1}</span>
                  <span>{product.name}</span>
                  <strong className="num">{product.quantity}</strong>
                </li>
              ))}
          </ol>
          {summary?.topProducts.length === 0 && <p className="queue-empty">Todavía no hay productos vendidos hoy.</p>}
        </Card>
        <Card className="service-summary">
          <div>
            <h2>Atención en almacén</h2>
            <p className="muted">{lowStock.length ? lowStock.map((item) => item.name).join(" · ") : "Existencias al día."}</p>
          </div>
          <button
            className="text-button"
            type="button"
            onClick={() => go("inventario")}
          >
            Revisar inventario <Icon name="flecha" size={17} />
          </button>
        </Card>
      </div>
    </>
  );
}

