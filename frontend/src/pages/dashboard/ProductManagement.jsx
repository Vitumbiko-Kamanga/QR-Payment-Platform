import { useCallback, useEffect, useMemo, useState } from "react";

import { productService } from "../../services/product.service.js";
import "./Products.css";

const EMPTY_FORM = {
  name: "",
  description: "",
  sku: "",
  price: "",
  stock: "",
};

function formatPrice(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return "MK 0.00";

  return new Intl.NumberFormat("en-MW", {
    style: "currency",
    currency: "MWK",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function ProductStatus({ status }) {
  const normalizedStatus = (status || "UNKNOWN").toLowerCase();

  return (
    <span className={`product-status product-status-${normalizedStatus}`}>
      {status || "UNKNOWN"}
    </span>
  );
}

function ProductManagement({ memberships = [] }) {
  const activeMemberships = useMemo(
    () =>
      memberships.filter(
        (membership) =>
          membership.status === "ACTIVE" &&
          membership.merchant?.status === "ACTIVE"
      ),
    [memberships]
  );

  const [selectedMerchantId, setSelectedMerchantId] = useState("");

  // Select the first available merchant after memberships finish loading.
  const effectiveMerchantId = activeMemberships.some(
    (membership) => membership.merchant?.id === selectedMerchantId
  )
    ? selectedMerchantId
    : activeMemberships[0]?.merchant?.id || "";

  const selectedMembership = activeMemberships.find(
    (membership) => membership.merchant?.id === effectiveMerchantId
  );

  const selectedMerchant = selectedMembership?.merchant;

  const canManageProducts =
    selectedMembership?.role === "OWNER" ||
    selectedMembership?.role === "SUPERVISOR";

  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [processingProductId, setProcessingProductId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProducts = useCallback(async () => {
    if (!effectiveMerchantId) {
      setProducts([]);
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const response = await productService.getMerchantProducts(
        effectiveMerchantId
      );

      setProducts(response.data?.products || []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load products.");
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  }, [effectiveMerchantId]);

  useEffect(() => {
    // Fetch products whenever the selected merchant changes.
    // This effect intentionally synchronizes the component with the API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadProducts();
  }, [loadProducts]);

  function openCreateForm() {
    setEditingProduct(null);
    setFormData(EMPTY_FORM);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(product) {
    setEditingProduct(product);
    setFormData({
      name: product.name || "",
      description: product.description || "",
      sku: product.sku || "",
      price: String(product.price ?? ""),
      stock: product.stock === null ? "" : String(product.stock),
    });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    if (isSaving) return;

    setShowForm(false);
    setEditingProduct(null);
    setFormData(EMPTY_FORM);
    setError("");
  }

  function handleInputChange(event) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const trimmedName = formData.name.trim();
    const trimmedPrice = formData.price.trim();

    if (trimmedName.length < 2) {
      setError("Product name must contain at least 2 characters.");
      return;
    }

    if (
      !/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(trimmedPrice) ||
      Number(trimmedPrice) <= 0
    ) {
      setError("Enter a valid price greater than zero, with up to 2 decimal places.");
      return;
    }

    let stock = null;

    if (formData.stock.trim() !== "") {
      if (!/^\d+$/.test(formData.stock.trim())) {
        setError("Stock must be a whole number of zero or more.");
        return;
      }

      stock = Number(formData.stock);

      if (!Number.isSafeInteger(stock)) {
        setError("Enter a valid stock quantity.");
        return;
      }
    }

    const productData = {
      name: trimmedName,
      description: formData.description.trim() || null,
      sku: formData.sku.trim() || null,
      price: Number(trimmedPrice),
      stock,
    };

    setIsSaving(true);

    try {
      if (editingProduct) {
        await productService.updateProduct(
          effectiveMerchantId,
          editingProduct.id,
          productData
        );

        setSuccess("Product updated successfully.");
      } else {
        await productService.createProduct(
          effectiveMerchantId,
          productData
        );

        setSuccess("Product created successfully.");
      }

      setShowForm(false);
      setEditingProduct(null);
      setFormData(EMPTY_FORM);

      await loadProducts();
    } catch (requestError) {
      setError(requestError.message || "Unable to save this product.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchive(product) {
    const confirmed = window.confirm(
      `Archive "${product.name}"? It will no longer appear in the active product list.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setProcessingProductId(product.id);

    try {
      await productService.archiveProduct(
        effectiveMerchantId,
        product.id
      );

      setSuccess("Product archived successfully.");
      await loadProducts();
    } catch (requestError) {
      setError(requestError.message || "Unable to archive this product.");
    } finally {
      setProcessingProductId("");
    }
  }

  const activeProducts = products.filter(
    (product) => product.status !== "ARCHIVED"
  );

  const outOfStockProducts = activeProducts.filter(
    (product) => product.stock === 0
  );

  const lowStockProducts = activeProducts.filter(
    (product) =>
      product.stock !== null &&
      product.stock > 0 &&
      product.stock <= 5
  );

  if (activeMemberships.length === 0) {
    return (
      <section className="products-workspace">
        <div className="products-empty-state">
          <div className="products-empty-icon">▦</div>
          <h2>No active merchant account</h2>
          <p>
            An approved and active merchant account is required to manage
            products.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="products-workspace">
      <div className="products-heading">
        <div>
          <span className="eyebrow">MERCHANT WORKSPACE</span>
          <h1>Product management</h1>
          <p>
            Manage the products and inventory belonging to your merchant
            account.
          </p>
        </div>

        {canManageProducts && (
          <button
            type="button"
            className="products-primary-button"
            onClick={openCreateForm}
          >
            <span aria-hidden="true">＋</span>
            Add product
          </button>
        )}
      </div>

      {activeMemberships.length > 1 && (
        <div className="products-merchant-selector">
          <label htmlFor="selectedMerchant">Selected merchant account</label>
          <select
            id="selectedMerchant"
            value={effectiveMerchantId}
            onChange={(event) => {
              setSelectedMerchantId(event.target.value);
              setProducts([]);
              setError("");
              setSuccess("");
              setShowForm(false);
              setEditingProduct(null);
            }}
          >
            {activeMemberships.map((membership) => (
              <option
                key={membership.id}
                value={membership.merchant.id}
              >
                {membership.merchant.businessName}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="products-merchant-summary">
        <div>
          <span className="products-summary-label">Managing products for</span>
          <h2>{selectedMerchant?.businessName || "Merchant account"}</h2>
          <span className="products-role-label">
            Your role: {selectedMembership?.role || "MEMBER"}
          </span>
        </div>

        <div className="products-summary-symbol" aria-hidden="true">
          QR
        </div>
      </div>

      <div className="products-stat-grid">
        <article className="products-stat-card">
          <span>Total active products</span>
          <strong>{activeProducts.length}</strong>
          <small>Available product records</small>
        </article>

        <article className="products-stat-card">
          <span>Out of stock</span>
          <strong>{outOfStockProducts.length}</strong>
          <small>Products with zero stock</small>
        </article>

        <article className="products-stat-card">
          <span>Low stock</span>
          <strong>{lowStockProducts.length}</strong>
          <small>Five units or fewer</small>
        </article>
      </div>

      {error && (
        <div className="products-alert products-alert-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="products-alert products-alert-success" role="status">
          {success}
        </div>
      )}

      {showForm && canManageProducts && (
        <section className="products-form-panel">
          <div className="products-form-heading">
            <div>
              <span className="eyebrow">
                {editingProduct ? "UPDATE CATALOGUE" : "NEW CATALOGUE ITEM"}
              </span>
              <h2>{editingProduct ? "Edit product" : "Add a product"}</h2>
              <p>
                Enter the product details below. The price is recorded in
                Malawi Kwacha.
              </p>
            </div>

            <button
              type="button"
              className="products-close-button"
              onClick={closeForm}
              disabled={isSaving}
              aria-label="Close product form"
            >
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit} className="products-form">
            <div className="products-form-group">
              <label htmlFor="productName">Product name *</label>
              <input
                id="productName"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                minLength={2}
                maxLength={150}
                placeholder="e.g. Wireless headphones"
                required
              />
            </div>

            <div className="products-form-row">
              <div className="products-form-group">
                <label htmlFor="productPrice">Price (MWK) *</label>
                <input
                  id="productPrice"
                  name="price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={formData.price}
                  onChange={handleInputChange}
                  placeholder="15000.00"
                  required
                />
              </div>

              <div className="products-form-group">
                <label htmlFor="productStock">
                  Stock quantity <span className="optional">Optional</span>
                </label>
                <input
                  id="productStock"
                  name="stock"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.stock}
                  onChange={handleInputChange}
                  placeholder="e.g. 25"
                />
              </div>
            </div>

            <div className="products-form-group">
              <label htmlFor="productSku">
                SKU <span className="optional">Optional</span>
              </label>
              <input
                id="productSku"
                name="sku"
                value={formData.sku}
                onChange={handleInputChange}
                maxLength={80}
                placeholder="e.g. PROD-001"
              />
            </div>

            <div className="products-form-group">
              <label htmlFor="productDescription">
                Description <span className="optional">Optional</span>
              </label>
              <textarea
                id="productDescription"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                maxLength={2000}
                rows={4}
                placeholder="Describe the product..."
              />
            </div>

            <div className="products-form-actions">
              <button
                type="button"
                className="products-secondary-button"
                onClick={closeForm}
                disabled={isSaving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="products-primary-button"
                disabled={isSaving}
              >
                {isSaving
                  ? "Saving..."
                  : editingProduct
                    ? "Save changes"
                    : "Create product"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="products-list-panel">
        <div className="products-list-heading">
          <div>
            <h2>Products</h2>
            <p>
              {activeProducts.length} active{" "}
              {activeProducts.length === 1 ? "product" : "products"}
            </p>
          </div>

          <button
            type="button"
            className="products-refresh-button"
            onClick={loadProducts}
            disabled={isLoading}
          >
            {isLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {isLoading ? (
          <div className="products-loading-state">
            <span className="products-spinner" aria-hidden="true" />
            <p>Loading products...</p>
          </div>
        ) : activeProducts.length === 0 ? (
          <div className="products-empty-state">
            <div className="products-empty-icon">▦</div>
            <h3>No products yet</h3>
            <p>
              {canManageProducts
                ? "Add your first product to begin building your merchant catalogue."
                : "This merchant account does not have any active products yet."}
            </p>

            {canManageProducts && (
              <button
                type="button"
                className="products-primary-button"
                onClick={openCreateForm}
              >
                Add your first product
              </button>
            )}
          </div>
        ) : (
          <div className="products-table-wrapper">
            <table className="products-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  {canManageProducts && <th>Actions</th>}
                </tr>
              </thead>

              <tbody>
                {activeProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="products-table-name">
                        <strong>{product.name}</strong>
                        {product.description && (
                          <span>{product.description}</span>
                        )}
                      </div>
                    </td>

                    <td>{product.sku || "—"}</td>

                    <td className="products-price">
                      {formatPrice(product.price)}
                    </td>

                    <td>
                      {product.stock === null
                        ? "Not tracked"
                        : product.stock}
                    </td>

                    <td>
                      <ProductStatus status={product.status} />
                    </td>

                    {canManageProducts && (
                      <td>
                        <div className="products-row-actions">
                          <button
                            type="button"
                            className="products-edit-button"
                            onClick={() => openEditForm(product)}
                            disabled={Boolean(processingProductId)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="products-archive-button"
                            onClick={() => handleArchive(product)}
                            disabled={Boolean(processingProductId)}
                          >
                            {processingProductId === product.id
                              ? "Archiving..."
                              : "Archive"}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!canManageProducts && (
        <p className="products-readonly-note">
          You have read-only product access. Contact a merchant owner or
          supervisor if you need to add, edit or archive products.
        </p>
      )}
    </section>
  );
}

export default ProductManagement;