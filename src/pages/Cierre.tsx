import Icon from "../components/Icon";
import { useState } from "react";
import { paymentMethods, type PaymentMethod } from "../data/service";
import { Action, Card, Summary, Title } from "../components/UI";
import {
  money,
  type DemoOrder,
  orderTotal,
  type RestaurantTable,
} from "../data/demo";
import type { Navigate } from "../types/navigation";
export default function Cierre({
  go,
  table,
  payOrder,
  order,
}: {
  go: Navigate;
  table: RestaurantTable;
  payOrder: (method: PaymentMethod) => Promise<void>;
  order: DemoOrder;
}) {
  const total = orderTotal(order.items);
  const [method, setMethod] = useState<PaymentMethod>("Efectivo");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function registerPayment() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await payOrder(method);
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo registrar el cobro.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="page-heading flex items-center justify-between gap-5">
        <Title title="Cobrar cuenta">
          Comanda #{order.id} · Mesa {table.number}
        </Title>
      </div>
      <div className="detail-layout">
        <Card>
          <div className="order-summary-heading">
            <span>Mesa {table.number}</span>
            <span className="ticket-id">#{order.id}</span>
          </div>
          <Summary orderItems={order.items} />
        </Card>
        <section className="close-panel">
          <span className="muted">Total de la cuenta</span>
          <p className="close-amount num">
            {money(total)} <small>MXN</small>
          </p>
          <div className="close-rule" />
          <fieldset className="payment-choice" disabled={saving}>
            <legend>Forma de pago</legend>
            {paymentMethods.map((item) => <label key={item}>
              <input type="radio" name="pago" value={item} checked={method === item} onChange={() => setMethod(item)} />
              {item}
            </label>)}
          </fieldset>
          <div className="stack-actions grid gap-2.5">
            <Action onClick={registerPayment} disabled={saving}>
              {saving ? "Registrando cobro…" : "Registrar cobro"} <Icon name="check" size={19} />
            </Action>
            <Action secondary disabled={saving} onClick={() => go("detalle")}>
              Volver a la comanda
            </Action>
          </div>
          {error && <p className="form-feedback" role="alert">{error}</p>}
          <p className="demo-caption">Registra el pago después de recibirlo.</p>
        </section>
      </div>
    </>
  );
}

