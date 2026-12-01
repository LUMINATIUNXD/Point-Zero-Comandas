import { useState, type ChangeEvent, type FormEvent } from "react";
import Dialogo from "./Dialogo";
import type { Product } from "../data/demo";
import { maxQuantity, quantityStep, validQuantity, type SaveProduct, type StockItem } from "../data/inventory";

export default function ProductoFormulario({ product, stock, save, close, onSaved }: {
  product: Product | null;
  stock?: StockItem;
  save: SaveProduct;
  close: () => void;
  onSaved: (product: Product) => void;
}) {
  const [productId, setProductId] = useState(product?.id);
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(product?.category ?? "Platillos");
  const [price, setPrice] = useState(String(product?.price ?? ""));
  const [description, setDescription] = useState(product?.description ?? "");
  const [available, setAvailable] = useState(product?.available ?? true);
  const [image, setImage] = useState(product?.image ?? "");
  const [quantityDraft, setQuantityDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const [error, setError] = useState("");
  const unit = stock?.unit ?? "pzas";
  const step = quantityStep(unit);
  const quantityValue = quantityDraft ?? (stock ? String(stock.quantity) : product ? "" : "0");
  const writeQuantity = !product || quantityDraft !== null;
  const hasLegacyQuantity = !writeQuantity && stock && !validQuantity(stock.quantity, unit);
  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Elige una imagen PNG, JPG o WebP.");
      return;
    }
    if (file.size === 0 || file.size > 2 * 1024 * 1024) {
      setError("La imagen debe pesar menos de 2 MB.");
      return;
    }
    setReadingImage(true);
    const reader = new FileReader();
    reader.onload = () => {
      setReadingImage(false);
      if (typeof reader.result !== "string") {
        setError("No se pudo leer la imagen.");
        return;
      }
      setImage(reader.result);
      setError("");
    };
    reader.onerror = () => {
      setReadingImage(false);
      setError("No se pudo leer la imagen.");
    };
    reader.readAsDataURL(file);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || readingImage || !name.trim() || !Number.isFinite(Number(price)) || Number(price) <= 0) return;
    const quantity = writeQuantity ? Number(quantityValue) : undefined;
    if (quantity !== undefined && (!quantityValue.trim() || !validQuantity(quantity, unit))) {
      setError("Escribe una cantidad válida en " + unit + ".");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await save({
        id: productId ?? 0,
        name: name.trim(),
        category,
        price: Number(price),
        description: description.trim(),
        available,
        image: image || undefined,
      }, productId !== undefined, quantity);
      if (result.error) {
        setProductId(result.product.id);
        setError(result.error);
        return;
      }
      onSaved(result.product);
      close();
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo guardar el producto.");
    } finally {
      setSaving(false);
    }
  }
  return <Dialogo title={productId !== undefined ? "Editar producto" : "Agregar producto"} close={() => { if (!saving && !readingImage) close(); }}>
    <form className="working-form" onSubmit={submit}>
      <label>Nombre<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={70} /></label>
      <div className="form-columns product-fields">
        <label>Categoría<select value={category} onChange={(event) => setCategory(event.target.value)}>{["Platillos", "Bebidas", "Postres"].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>Precio MXN<input type="number" min="0.01" max="99999" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} required /></label>
        <label>Cantidad ({unit})<input type="number" min={hasLegacyQuantity ? undefined : 0}
          max={hasLegacyQuantity ? undefined : maxQuantity} step={hasLegacyQuantity ? "any" : step}
          inputMode={step === 1 ? "numeric" : "decimal"} value={quantityValue} required={writeQuantity}
          onChange={(event) => setQuantityDraft(event.target.value)} /></label>
      </div>
      <label>Descripción<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={180} rows={3} /></label>
        <div className="image-upload">
          <label htmlFor="producto-imagen">Imagen del producto</label>
          <input
            id="producto-imagen"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={chooseImage}
            disabled={saving || readingImage}
          />
          {readingImage && <small>Procesando imagen...</small>}
          {image && (
            <div className="image-preview">
              <img src={image} alt={"Vista previa de " + (name.trim() || "producto")} />
              <button type="button" className="table-action" onClick={() => setImage("")} disabled={saving || readingImage}>
                Quitar imagen
              </button>
            </div>
          )}
          <small>PNG, JPG o WebP · máximo 2 MB</small>
        </div>
      <label className="check-field"><input type="checkbox" checked={available} onChange={(event) => setAvailable(event.target.checked)} />Disponible para pedir</label>
      {error && <p className="form-feedback" role="alert">{error}</p>}
      <footer><button type="button" className="action secondary" onClick={close} disabled={saving || readingImage}>Cancelar</button><button type="submit" className="action" disabled={saving || readingImage}>{saving ? "Guardando..." : readingImage ? "Procesando imagen..." : "Guardar producto"}</button></footer>
    </form>
  </Dialogo>;
}

