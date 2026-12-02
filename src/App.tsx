import { useEffect, useRef, useState, type ReactNode } from "react";
import AppLayout from "./components/AppLayout";
import Acceso from "./pages/Acceso";
import Dashboard from "./pages/Dashboard";
import DashboardMesero from "./pages/DashboardMesero";
import PedidosMesero from "./pages/PedidosMesero";
import Caja from "./pages/Caja";
import Inventario from "./pages/Inventario";
import Mesas from "./pages/Mesas";
import NuevaComanda from "./pages/NuevaComanda";
import Detalle from "./pages/Detalle";
import Cocina from "./pages/Cocina";
import Cierre from "./pages/Cierre";
import Productos from "./pages/Productos";
import MenuCliente from "./pages/MenuCliente";
import { tables, type RestaurantTable, type Product, type DemoOrder } from "./data/demo";
import { canVisit, type DemoAccount } from "./data/access";
import { serviceClock, tableForService, type ServiceOrder, type PaymentMethod, type OrderDraft } from "./data/service";
import { deleteProductInApi, getInventoryFromApi, getProductsFromApi, getSalesSummary, getServiceOrders, saveComanda, savePayment, saveProductInApi, updateComandaStatus, updateProductStockInApi, usesApi } from "./data/api";
import { validQuantity, type SaveProduct } from "./data/inventory";
import {
  emptyRestaurant, localRestaurantKey, localSalesSummary, nextOrderNumber,
  readLocalRestaurant, removeProduct, saveLocalProduct, sendLocalOrder, syncProductStock, updateLocalRestaurant,
  type RestaurantData, type SalesSummary,
} from "./data/localRestaurant";
import type { Page } from "./types/navigation";
const pageTitles: Record<Page, string> = {
  acceso: "Acceso",
  "inicio-mesero": "Mi turno", pedidos: "Mis pedidos", caja: "Caja", inventario: "Inventario",
  resumen: "Dashboard",
  mesas: "Mesas",
  nueva: "Nueva comanda",
  detalle: "Comanda",
  cocina: "Cocina",
  cierre: "Cobrar cuenta",
  productos: "Productos",
  menu: "Menú",
};

const baseTables: RestaurantTable[] = tables.map((table) => ({
  ...table, state: "Libre", detail: `${table.seats} lugares`,
}));
const messageFrom = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;

export default function App() {
  const [page, setPage] = useState<Page>("acceso");
  const [account, setAccount] = useState<DemoAccount | null>(null);
  const [selectedTable, setSelectedTable] = useState<RestaurantTable>(
    tables[2],
  );
  const [restaurant, setRestaurant] = useState<RestaurantData>(() => usesApi ? emptyRestaurant : readLocalRestaurant());
  const { orders, catalog, stock } = restaurant;
  const [drafts, setDrafts] = useState<Record<string, OrderDraft>>({});
  const [reviews, setReviews] = useState([{ id: 1, rating: 5, comment: "Buena comida y atención." }]);
  const [apiMessage, setApiMessage] = useState("");
  const [sourceErrors, setSourceErrors] = useState<string[]>([]);
  const [serviceError, setServiceError] = useState("");
  const [remoteSales, setRemoteSales] = useState<SalesSummary | null>(null);
  const [salesError, setSalesError] = useState("");
  const [sending, setSending] = useState(false);
  const orderWrite = useRef(false);
  const revisions = useRef({ catalog: 0, stock: 0, orders: 0 });
  const menuOrigin = useRef<Page>("acceso");
  const liveTables = baseTables.map((table) => tableForService(table, orders));
  const currentTable = liveTables.find((table) => table.number === selectedTable.number)!;
  const activeOrder = orders.find((order) => order.table.number === currentTable.number && order.status !== "Pagado");
  const status = activeOrder?.status ?? "Borrador";
  const draft = drafts[currentTable.number] ?? { items: [], note: "" };
  const nextId = nextOrderNumber(orders);
  const currentOrder: DemoOrder = activeOrder?.details ?? {
    id: nextId, time: "", elapsed: 0, items: draft.items, note: draft.note, state: "En cocina",
  };
  const myOrders = orders.filter((order) => order.waiterId === account?.staffId && order.status !== "Pagado");
  const publicMenuOpen = page === "menu";
  const soldOut = new Set(stock.filter((item) => item.quantity === 0).map((item) => item.id));
  const orderableCatalog = catalog.map((product) =>
    product.available && soldOut.has(product.id) ? { ...product, available: false } : product);

  useEffect(() => {
    if (usesApi) return;
    function onStorage(event: StorageEvent) {
      if (event.key === localRestaurantKey || event.key === null) setRestaurant(readLocalRestaurant());
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!usesApi || (!account && !publicMenuOpen)) return;
    let active = true;
    const revision = { ...revisions.current };
    void Promise.allSettled([
      getProductsFromApi(),
      account ? getInventoryFromApi() : Promise.resolve(null),
    ]).then(([products, inventory]) => {
      if (!active) return;
      setRestaurant((data) => ({
        ...data,
        catalog: products.status === "fulfilled" && revision.catalog === revisions.current.catalog ? products.value : data.catalog,
        stock: inventory.status === "fulfilled" && inventory.value && revision.stock === revisions.current.stock ? inventory.value : data.stock,
      }));
      setSourceErrors([
        ...(products.status === "rejected" ? ["No se pudo consultar el catálogo."] : []),
        ...(inventory.status === "rejected" ? ["No se pudo consultar el inventario."] : []),
      ]);
    });
    return () => { active = false; };
  }, [account, publicMenuOpen]);

  useEffect(() => {
    if (!usesApi || !account || account.role === "administrador") return;
    let active = true;
    let loading = false;
    async function refresh() {
      if (loading || orderWrite.current) return;
      loading = true;
      const revision = revisions.current.orders;
      try {
        const serviceOrders = await getServiceOrders();
        if (active && !orderWrite.current && revision === revisions.current.orders) {
          setRestaurant((data) => ({ ...data, orders: serviceOrders }));
          setServiceError("");
        }
      } catch (error) {
        if (active) setServiceError(messageFrom(error, "No se pudieron consultar las comandas."));
      } finally {
        loading = false;
      }
    }
    void refresh();
    const task = window.setInterval(refresh, 10_000);
    return () => { active = false; window.clearInterval(task); };
  }, [account]);

  useEffect(() => {
    if (!usesApi || account?.role !== "administrador" || page !== "resumen") return;
    let active = true;
    let loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const summary = await getSalesSummary();
        if (active) {
          setRemoteSales(summary);
          setSalesError("");
        }
      } catch (error) {
        if (active) setSalesError(messageFrom(error, "No se pudieron actualizar las ventas."));
      } finally {
        loading = false;
      }
    }
    void refresh();
    const task = window.setInterval(refresh, 15_000);
    return () => { active = false; window.clearInterval(task); };
  }, [account, page]);

  function login(next: DemoAccount) {
    setApiMessage("");
    setSourceErrors([]);
    setServiceError("");
    setAccount(next);
    setPage(next.home);
  }
  function logout() {
    setAccount(null);
    menuOrigin.current = "acceso";
    setPage("acceso");
  }
  function go(next: Page) {
    setApiMessage("");
    if (next === "acceso") { logout(); return; }
    if (next === "menu" && (!account || canVisit(account, next))) {
      menuOrigin.current = page;
      setPage(next);
      return;
    }
    if (account && canVisit(account, next)) {
      if (next === "nueva" && currentTable.state !== "Libre") {
        const free = liveTables.find((table) => table.state === "Libre");
        if (!free) { setPage("mesas"); return; }
        setSelectedTable(free);
      }
      setPage(next);
    }
  }
  function openOrder(table: RestaurantTable) {
    if (!account || !canVisit(account, "detalle")) return;
    setApiMessage("");
    setSelectedTable(table);
    setPage("detalle");
  }
  async function sendOrder() {
    if (orderWrite.current || account?.role !== "mesero" || currentTable.state !== "Libre" || !draft.items.length) return;
    orderWrite.current = true;
    setSending(true);
    try {
      if (usesApi) {
        const saved = await saveComanda(Number(currentTable.number), draft.items, draft.note);
        const order: ServiceOrder = {
          table: currentTable, status: "Por confirmar", waiterId: account.staffId, backendId: saved.id,
          details: { ...currentOrder, id: String(saved.id).padStart(3, "0"), time: serviceClock() },
        };
        revisions.current.orders++;
        setRestaurant((data) => ({ ...data, orders: [...data.orders, order] }));
      } else {
        setRestaurant(await updateLocalRestaurant((data) => sendLocalOrder(data, currentTable, draft, account.staffId)));
      }
      setApiMessage("Comanda enviada a caja.");
      setDrafts((previous) => { const next = { ...previous }; delete next[currentTable.number]; return next; });
      setPage("detalle");
    } catch (error) {
      setApiMessage(messageFrom(error, "No se pudo enviar la comanda."));
    } finally {
      orderWrite.current = false;
      setSending(false);
    }
  }
  async function updateOrder(next: "En cocina" | "Listo" | "Entregado" | "Por cobrar", table = currentTable) {
    const order = orders.find((row) => row.table.number === table.number && row.status !== "Pagado");
    if (!order || orderWrite.current) return;
    const before = order.status;
    const allowed =
      (account?.role === "cajero" && before === "Por confirmar" && next === "En cocina") ||
      (account?.role === "mesero" && before === "Listo" && next === "Entregado") ||
      (account?.role === "mesero" && before === "Entregado" && next === "Por cobrar") ||
      (account?.role === "cocina" && before === "En cocina" && next === "Listo");
    if (!allowed) return;
    orderWrite.current = true;
    const change = (data: RestaurantData): RestaurantData => {
      const current = data.orders.find((row) => row.details.id === order.details.id && row.status === before);
      if (!current) {
        if (usesApi) return data;
        throw new Error("La comanda cambió. Revisa su estado e inténtalo de nuevo.");
      }
      return { ...data, orders: data.orders.map((row) => row === current ? { ...row, status: next } : row) };
    };
    try {
      if (usesApi) {
        if (!order.backendId) throw new Error("La API no proporcionó el identificador de la comanda.");
        await updateComandaStatus(order.backendId, next);
        revisions.current.orders++;
        setRestaurant(change);
      } else {
        setRestaurant(await updateLocalRestaurant(change));
      }
      setApiMessage("");
    } catch (error) {
      setApiMessage(messageFrom(error, "No se pudo actualizar la comanda."));
    } finally {
      orderWrite.current = false;
    }
  }
  async function payOrder(payment: PaymentMethod) {
    if (!activeOrder || account?.role !== "cajero" || !["Listo", "Entregado", "Por cobrar"].includes(status) || orderWrite.current) {
      throw new Error("Esta comanda no está disponible para cobrar.");
    }
    orderWrite.current = true;
    try {
      if (usesApi && !activeOrder.backendId) throw new Error("La API no proporcionó el identificador de la comanda.");
      const paidAt = usesApi
        ? (await savePayment(activeOrder.backendId!, payment)).paidAt
        : new Date().toISOString();
      if (!paidAt || !Number.isFinite(Date.parse(paidAt))) throw new Error("La API no confirmó la fecha del cobro.");
      const change = (data: RestaurantData): RestaurantData => {
        const current = data.orders.find((row) => row.details.id === activeOrder.details.id &&
          ["Listo", "Entregado", "Por cobrar"].includes(row.status));
        if (!current) {
          if (usesApi) return data;
          throw new Error("Esta comanda ya cambió de estado. Regresa a Caja para revisarla.");
        }
        return { ...data, orders: data.orders.map((row) => row === current ? { ...row, status: "Pagado", payment, paidAt } : row) };
      };
      if (usesApi) {
        revisions.current.orders++;
        setRestaurant(change);
      } else setRestaurant(await updateLocalRestaurant(change));
      setApiMessage(usesApi ? "Cobro registrado." : "Cobro guardado en este navegador.");
      setPage("caja");
    } finally {
      orderWrite.current = false;
    }
  }
  function applyProductUpdate(product: Product, quantity?: number) {
    revisions.current.catalog++;
    revisions.current.stock++;
    setRestaurant((data) => ({
      ...data,
      catalog: data.catalog.some((item) => item.id === product.id)
        ? data.catalog.map((item) => item.id === product.id ? product : item)
        : [...data.catalog, product],
      stock: syncProductStock(data.stock, product, quantity),
    }));
  }

  const saveProduct: SaveProduct = async (product, existing, quantity) => {
    if (account?.role !== "administrador") throw new Error("No tienes permiso para guardar productos.");
    const unit = existing ? stock.find((item) => item.id === product.id)?.unit ?? "pzas" : "pzas";
    if (quantity !== undefined && !validQuantity(quantity, unit)) {
      throw new Error("Escribe una cantidad válida para el producto.");
    }
    if (!usesApi) {
      const saved = await updateLocalRestaurant((data) => saveLocalProduct(data, product, existing, quantity));
      setRestaurant(saved);
      const savedProduct = existing ? saved.catalog.find((item) => item.id === product.id) : saved.catalog.at(-1);
      return { product: savedProduct ?? product };
    }

    // Mantén pausadas las altas y las reactivaciones hasta que se confirme la cantidad.
    const previous = catalog.find((item) => item.id === product.id);
    const activateAfterStock = product.available && (!existing || (quantity !== undefined && previous?.available === false));
    const details = activateAfterStock ? { ...product, available: false } : product;
    const result = await saveProductInApi(details, existing);
    const id = existing ? product.id : Number(result.id);
    if (!Number.isSafeInteger(id) || id < 1) throw new Error("La API no devolvió el identificador del producto.");
    const savedProduct = { ...details, id };
    applyProductUpdate(savedProduct, existing ? undefined : 0);

    if (quantity !== undefined) {
      try {
        await updateProductStockInApi(id, quantity);
      } catch (error) {
        return { product: savedProduct, error: "La ficha se guardó. No se pudo confirmar la cantidad. " +
          messageFrom(error, "Intenta guardar de nuevo.") };
      }
      applyProductUpdate(savedProduct, quantity);
    }

    if (activateAfterStock) {
      const enabled = { ...savedProduct, available: true };
      try {
        await saveProductInApi(enabled, true);
      } catch (error) {
        return { product: savedProduct, error: "El producto y su cantidad se guardaron. Falta activar el producto. " +
          messageFrom(error, "Intenta guardar de nuevo.") };
      }
      applyProductUpdate(enabled);
      return { product: enabled };
    }
    return { product: savedProduct };
  };

  async function deleteProduct(id: number) {
    if (account?.role !== "administrador") throw new Error("No tienes permiso para eliminar productos.");
    if (!usesApi) {
      setRestaurant(await updateLocalRestaurant((data) => removeProduct(data, id)));
      return;
    }
    await deleteProductInApi(id);
    revisions.current.catalog++;
    revisions.current.stock++;
    setRestaurant((data) => removeProduct(data, id));
  }

  useEffect(() => {
    document.title =
      (page === "detalle"
        ? "Comanda #" + currentOrder.id
        : pageTitles[page]) + " · Point Zero";
  }, [page, currentOrder.id]);
  if (page === "menu") return <MenuCliente back={() => go(menuOrigin.current)} products={orderableCatalog} reviews={reviews} addReview={(rating, comment) => setReviews((previous) => [...previous, { id: Math.max(...previous.map((review) => review.id)) + 1, rating, comment }])} />;
  if (!account || page === "acceso") return <Acceso go={go} login={login} />;
  // La regla que filtra el menú también limita la navegación de la maqueta.
  const activePage = canVisit(account, page) ? page : account.home;
  const screens: Partial<Record<Page, ReactNode>> = {
    "inicio-mesero": <DashboardMesero go={go} orders={myOrders} openOrder={openOrder} />,
    pedidos: <PedidosMesero orders={myOrders} openOrder={openOrder} markDelivered={(table) => updateOrder("Entregado", table)} />,
    caja: <Caja orders={orders} openOrder={openOrder} />,
    inventario: <Inventario inventory={stock} />,
    resumen: <Dashboard go={go} summary={usesApi ? remoteSales : localSalesSummary(orders)} error={salesError}
      lowStock={stock.filter((item) => item.quantity < item.minimum)} />,
    mesas: (
      <Mesas
        go={go}
        tables={liveTables}
        orders={myOrders}
        markDelivered={(table) => updateOrder("Entregado", table)}
        selectedTable={currentTable}
        selectTable={setSelectedTable}
      />
    ),
    nueva: <NuevaComanda go={go} table={currentTable} sendOrder={sendOrder} sending={sending} products={orderableCatalog} draft={draft} orderId={nextId} changeDraft={(next) => setDrafts((previous) => ({ ...previous, [currentTable.number]: next }))} />,
    detalle: <Detalle go={go} table={currentTable} order={currentOrder} role={account.role} status={status} updateStatus={updateOrder} />,
    cocina: (
      <Cocina
        orders={orders}
        viewTable={openOrder}
        markReady={(table) => updateOrder("Listo", table)}
      />
    ),
    cierre: <Cierre key={currentOrder.id} go={go} table={currentTable} order={currentOrder} payOrder={payOrder} />,
    productos: <Productos products={catalog} stock={stock} saveProduct={saveProduct} deleteProduct={deleteProduct} />,
  };
  return (
    <AppLayout page={activePage} go={go} account={account} logout={logout}>
      {sourceErrors.length > 0 && <p className="form-feedback" role="status">{sourceErrors.join(" ")}</p>}
      {serviceError && <p className="form-feedback" role="status">{serviceError}</p>}
      {apiMessage && <p className="form-feedback" role="status">{apiMessage}</p>}
      {screens[activePage]}
    </AppLayout>
  );
}

