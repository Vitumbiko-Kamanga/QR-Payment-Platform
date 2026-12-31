import { useCallback, useEffect, useMemo, useState } from "react";

import { productService } from "../../services/product.service.js";
import { orderService } from "../../services/order.service.js";
import "./CustomerCommerce.css";

function formatMoney(value, currency = "MWK") {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "Price unavailable";
  }

  return new Intl.NumberFormat("en-MW", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatStatus(value) {
  if (!value) return "Not available";

  return String(value)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function StatusBadge({ status }) {
  const normalizedStatus = String(status || "UNKNOWN").toLowerCase();

  return (
    <span className={`commerce-status commerce-status-${normalizedStatus}`}>
      {formatStatus(status || "UNKNOWN")}
    </span>
  );
}

function CustomerCommerce() {
  const [activeSection, setActiveSection] = useState("shop");

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  const [productsError, setProductsError] = useState("");
  const [ordersError, setOrdersError] = useState("");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isLoadingOrderDetails, setIsLoadingOrderDetails] = useState(false);
  const [orderDetailsError, setOrderDetailsError] = useState("");

  const loadProducts = useCallback(async () => {
    try {
      const response = await productService.getCustomerCatalogue();
      setProductsError("");
      setProducts(response.data?.products || []);
    } catch (error) {
      setProductsError(
        error.message || "Unable to load the product catalogue."
      );
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const response = await orderService.getCustomerOrders();
      setOrdersError("");
      setOrders(response.data?.orders || []);
    } catch (error) {
      setOrdersError(
        error.message || "Unable to load your order history."
      );
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchProducts() {
      try {
        const response = await productService.getCustomerCatalogue();

        if (!cancelled) {
          setProducts(response.data?.products || []);
          setProductsError("");
        }
      } catch (error) {
        if (!cancelled) {
          setProductsError(
            error.message || "Unable to load the product catalogue."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingProducts(false);
        }
      }
    }

    fetchProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (activeSection !== "orders") return undefined;

    let cancelled = false;

    async function fetchOrders() {
      try {
        const response = await orderService.getCustomerOrders();

        if (!cancelled) {
          setOrders(response.data?.orders || []);
          setOrdersError("");
        }
      } catch (error) {
        if (!cancelled) {
          setOrdersError(
            error.message || "Unable to load your order history."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingOrders(false);
        }
      }
    }

    fetchOrders();

    return () => {
      cancelled = true;
    };
  }, [activeSection]);

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    if (!query) return products;

    return products.filter((product) => {
      const searchableValues = [
        product.name,
        product.description,
        product.sku,
        product.merchant?.businessName,
      ];

      return searchableValues.some((value) =>
        String(value || "").toLowerCase().includes(query)
      );
    });
  }, [products, searchTerm]);

  async function handleOpenOrder(orderId) {
    setSelectedOrder(null);
    setOrderDetailsError("");
    setIsLoadingOrderDetails(true);

    try {
      const response = await orderService.getCustomerOrder(orderId);
      setSelectedOrder(response.data?.order || null);
    } catch (error) {
      setOrderDetailsError(
        error.message || "Unable to load the order details."
      );
    } finally {
      setIsLoadingOrderDetails(false);
    }
  }

  function renderShop() {
    return (
      <section className="commerce-panel" aria-labelledby="customer-shop-title">
        <div className="commerce-heading">
          <div>
            <span className="eyebrow">CUSTOMER SHOP</span>
            <h2 id="customer-shop-title">Explore available products</h2>
            <p>
              Browse products offered by approved and active QR Pay merchants.
            </p>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setIsLoadingProducts(true);
              loadProducts();
            }}
            disabled={isLoadingProducts}
          >
            {isLoadingProducts ? "Refreshing..." : "Refresh catalogue"}
          </button>
        </div>

        <div className="commerce-search">
          <label htmlFor="customer-product-search">Search products</label>
          <input
            id="customer-product-search"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search by product, description or merchant..."
          />
        </div>

        {productsError && (
          <div className="alert alert-error" role="alert">
            {productsError}
          </div>
        )}

        {isLoadingProducts ? (
          <div className="commerce-empty-state">
            <div className="loading-spinner" />
            <p>Loading available products...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="commerce-empty-state">
            <div className="commerce-empty-icon">⌕</div>
            <h3>
              {products.length === 0
                ? "No products available yet"
                : "No matching products"}
            </h3>
            <p>
              {products.length === 0
                ? "Products from active QR Pay merchants will appear here."
                : "Try another product name or merchant name."}
            </p>
          </div>
        ) : (
          <div className="customer-product-grid">
            {filteredProducts.map((product) => (
              <article className="customer-product-card" key={product.id}>
                <div className="customer-product-card-top">
                  <span className="product-category-label">
                    QR PAY PRODUCT
                  </span>
                  <StatusBadge status={product.status} />
                </div>

                <div className="customer-product-information">
                  <h3>{product.name}</h3>

                  <p className="customer-product-description">
                    {product.description || "No product description provided."}
                  </p>

                  <div className="customer-product-price">
                    {formatMoney(product.price)}
                  </div>

                  <div className="customer-product-meta">
                    <span>
                      Merchant:{" "}
                      <strong>
                        {product.merchant?.businessName || "QR Pay merchant"}
                      </strong>
                    </span>

                    <span>
                      Stock:{" "}
                      <strong>
                        {product.stock === null
                          ? "Not limited"
                          : `${product.stock} available`}
                      </strong>
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className="commerce-information-note">
          Product browsing is available. Customer checkout and payment will be
          connected after the secure order-creation workflow is implemented.
        </p>
      </section>
    );
  }

  function renderOrderDetails() {
    if (isLoadingOrderDetails) {
      return (
        <div className="commerce-empty-state">
          <div className="loading-spinner" />
          <p>Loading order details...</p>
        </div>
      );
    }

    if (orderDetailsError) {
      return (
        <div className="alert alert-error" role="alert">
          {orderDetailsError}
        </div>
      );
    }

    if (!selectedOrder) return null;

    return (
      <section className="customer-order-detail">
        <div className="commerce-heading">
          <div>
            <span className="eyebrow">ORDER DETAILS</span>
            <h2>{selectedOrder.orderNumber}</h2>
            <p>
              Ordered on {formatDate(selectedOrder.createdAt)}
            </p>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={() => setSelectedOrder(null)}
          >
            Back to orders
          </button>
        </div>

        <div className="customer-order-summary">
          <div>
            <span>Merchant</span>
            <strong>
              {selectedOrder.merchant?.businessName || "Not available"}
            </strong>
          </div>

          <div>
            <span>Order status</span>
            <StatusBadge status={selectedOrder.status} />
          </div>

          <div>
            <span>Fulfilment</span>
            <StatusBadge status={selectedOrder.fulfilmentStatus} />
          </div>

          <div>
            <span>Order total</span>
            <strong>
              {formatMoney(selectedOrder.total, selectedOrder.currency)}
            </strong>
          </div>
        </div>

        <div className="customer-order-items">
          <h3>Items</h3>

          {selectedOrder.items?.length ? (
            selectedOrder.items.map((item) => (
              <div className="customer-order-item" key={item.id}>
                <div>
                  <strong>{item.productName}</strong>
                  <span>
                    Quantity: {item.quantity} ×{" "}
                    {formatMoney(item.unitPrice, selectedOrder.currency)}
                  </span>
                </div>

                <strong>
                  {formatMoney(item.lineTotal, selectedOrder.currency)}
                </strong>
              </div>
            ))
          ) : (
            <p>No order items were returned.</p>
          )}
        </div>

        <div className="customer-order-total">
          <span>Subtotal</span>
          <strong>
            {formatMoney(selectedOrder.subtotal, selectedOrder.currency)}
          </strong>

          <span>Discount</span>
          <strong>
            {formatMoney(selectedOrder.discount, selectedOrder.currency)}
          </strong>

          <span>Total</span>
          <strong>
            {formatMoney(selectedOrder.total, selectedOrder.currency)}
          </strong>
        </div>

        <div className="customer-payment-history">
          <h3>Payment information</h3>

          {selectedOrder.payments?.length ? (
            selectedOrder.payments.map((payment) => (
              <article className="customer-payment-item" key={payment.id}>
                <div>
                  <strong>{formatStatus(payment.provider)}</strong>
                  <span>
                    {payment.paidAt
                      ? `Paid: ${formatDate(payment.paidAt)}`
                      : `Created: ${formatDate(payment.createdAt)}`}
                  </span>
                </div>

                <div>
                  <StatusBadge status={payment.status} />
                  <strong>
                    {formatMoney(payment.amount, payment.currency)}
                  </strong>
                </div>
              </article>
            ))
          ) : (
            <p>No payment records are available for this order.</p>
          )}
        </div>

        {selectedOrder.receipt && (
          <div className="customer-receipt-information">
            <h3>Receipt</h3>
            <p>
              Receipt number:{" "}
              <strong>{selectedOrder.receipt.receiptNumber}</strong>
            </p>
            <p>
              Issued: {formatDate(selectedOrder.receipt.issuedAt)}
            </p>
          </div>
        )}
      </section>
    );
  }

  function renderOrders() {
    return (
      <section
        className="commerce-panel"
        aria-labelledby="customer-orders-title"
      >
        {selectedOrder ? (
          renderOrderDetails()
        ) : (
          <>
            <div className="commerce-heading">
              <div>
                <span className="eyebrow">ORDER HISTORY</span>
                <h2 id="customer-orders-title">Your orders</h2>
                <p>
                  View your orders, payment information and fulfilment progress.
                </p>
              </div>

              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                setIsLoadingOrders(true);
                loadOrders();
              }}
                disabled={isLoadingOrders}
              >
                {isLoadingOrders ? "Refreshing..." : "Refresh orders"}
              </button>
            </div>

            {ordersError && (
              <div className="alert alert-error" role="alert">
                {ordersError}
              </div>
            )}

            {isLoadingOrders ? (
              <div className="commerce-empty-state">
                <div className="loading-spinner" />
                <p>Loading your orders...</p>
              </div>
            ) : orders.length === 0 ? (
              <div className="commerce-empty-state">
                <div className="commerce-empty-icon">▤</div>
                <h3>No orders yet</h3>
                <p>
                  Orders placed through QR Pay will appear here.
                </p>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setActiveSection("shop")}
                >
                  Browse products
                </button>
              </div>
            ) : (
              <div className="customer-order-list">
                {orders.map((order) => (
                  <article className="customer-order-card" key={order.id}>
                    <div className="customer-order-card-header">
                      <div>
                        <span className="eyebrow">ORDER</span>
                        <h3>{order.orderNumber}</h3>
                        <p>{formatDate(order.createdAt)}</p>
                      </div>

                      <strong>
                        {formatMoney(order.total, order.currency)}
                      </strong>
                    </div>

                    <div className="customer-order-card-meta">
                      <span>
                        Merchant:{" "}
                        <strong>
                          {order.merchant?.businessName || "Not available"}
                        </strong>
                      </span>

                      <span>
                        Order: <StatusBadge status={order.status} />
                      </span>

                      <span>
                        Fulfilment:{" "}
                        <StatusBadge status={order.fulfilmentStatus} />
                      </span>
                    </div>

                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => handleOpenOrder(order.id)}
                    >
                      View order details
                    </button>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    );
  }

  return (
    <div className="customer-commerce-workspace">
      <section className="welcome-panel">
        <div>
          <span className="eyebrow">CUSTOMER WORKSPACE</span>
          <h1>Shop and manage your orders.</h1>
          <p>
            Explore products from QR Pay merchants and keep track of your
            purchases.
          </p>
        </div>

        <div className="welcome-icon" aria-hidden="true">
          QR
        </div>
      </section>

      <div
        className="customer-commerce-tabs"
        role="tablist"
        aria-label="Customer workspace sections"
      >
        <button
          type="button"
          role="tab"
          id="customer-shop-tab"
          aria-selected={activeSection === "shop"}
          aria-controls="customer-shop-panel"
          className={
            activeSection === "shop" ? "primary-button" : "secondary-button"
          }
          onClick={() => {
            setActiveSection("shop");
            setSelectedOrder(null);
          }}
        >
          Shop
        </button>

        <button
          type="button"
          role="tab"
          id="customer-orders-tab"
          aria-selected={activeSection === "orders"}
          aria-controls="customer-orders-panel"
          className={
            activeSection === "orders" ? "primary-button" : "secondary-button"
          }
          onClick={() => {
            setIsLoadingOrders(true);
            setActiveSection("orders");
            setSelectedOrder(null);
          }}
        >
          My Orders
        </button>
      </div>

      {activeSection === "shop" && (
        <div
          id="customer-shop-panel"
          role="tabpanel"
          aria-labelledby="customer-shop-tab"
        >
          {renderShop()}
        </div>
      )}

      {activeSection === "orders" && (
        <div
          id="customer-orders-panel"
          role="tabpanel"
          aria-labelledby="customer-orders-tab"
        >
          {renderOrders()}
        </div>
      )}
    </div>
  );
}

export default CustomerCommerce;