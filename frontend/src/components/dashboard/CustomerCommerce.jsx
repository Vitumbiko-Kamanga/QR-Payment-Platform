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

function toMinorUnits(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return 0;
  }

  return Math.round(amount * 100);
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
  const [cartItems, setCartItems] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const [productsError, setProductsError] = useState("");
  const [ordersError, setOrdersError] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutSuccess, setCheckoutSuccess] = useState("");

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

  const cartLines = useMemo(() => {
    return cartItems.map((cartItem) => {
      const product = products.find(
        (entry) => entry.id === cartItem.productId
      );

      return {
        ...cartItem,
        product: product || null,
      };
    });
  }, [cartItems, products]);

  const cartItemCount = useMemo(() => {
    return cartItems.reduce(
      (total, item) => total + item.quantity,
      0
    );
  }, [cartItems]);

  const cartGroups = useMemo(() => {
    const groups = new Map();

    cartLines.forEach((line) => {
      if (!line.product) return;

      const merchantId =
        line.product.merchantId ||
        line.product.merchant?.id ||
        "unknown-merchant";

      if (!groups.has(merchantId)) {
        groups.set(merchantId, {
          merchantId,
          merchantName:
            line.product.merchant?.businessName || "QR Pay merchant",
          items: [],
          subtotalMinor: 0,
        });
      }

      const group = groups.get(merchantId);
      const lineTotalMinor =
        toMinorUnits(line.product.price) * line.quantity;

      group.items.push({
        ...line,
        lineTotalMinor,
      });

      group.subtotalMinor += lineTotalMinor;
    });

    return Array.from(groups.values());
  }, [cartLines]);

  const cartSubtotalMinor = useMemo(() => {
    return cartGroups.reduce(
      (total, group) => total + group.subtotalMinor,
      0
    );
  }, [cartGroups]);

  function handleAddToCart(product) {
    if (isCheckingOut) return;

    setCheckoutError("");

    setCartItems((currentItems) => {
      const existingItem = currentItems.find(
        (item) => item.productId === product.id
      );

      const availableStock =
        product.stock === null ? null : Number(product.stock);

      if (
        availableStock !== null &&
        (!Number.isFinite(availableStock) || availableStock <= 0)
      ) {
        return currentItems;
      }

      if (existingItem) {
        if (
          availableStock !== null &&
          existingItem.quantity >= availableStock
        ) {
          return currentItems;
        }

        return currentItems.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...currentItems,
        {
          productId: product.id,
          quantity: 1,
        },
      ];
    });

    setActiveSection("shop");
  }

  function handleIncreaseQuantity(productId) {
    if (isCheckingOut) return;

    const product = products.find((entry) => entry.id === productId);

    if (!product) return;

    setCheckoutError("");

    setCartItems((currentItems) =>
      currentItems.map((item) => {
        if (item.productId !== productId) return item;

        if (
          product.stock !== null &&
          item.quantity >= Number(product.stock)
        ) {
          return item;
        }

        return {
          ...item,
          quantity: item.quantity + 1,
        };
      })
    );
  }

  function handleDecreaseQuantity(productId) {
    if (isCheckingOut) return;

    setCheckoutError("");

    setCartItems((currentItems) =>
      currentItems
        .map((item) => {
          if (item.productId !== productId) return item;

          return {
            ...item,
            quantity: item.quantity - 1,
          };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function handleRemoveFromCart(productId) {
    if (isCheckingOut) return;

    setCheckoutError("");

    setCartItems((currentItems) =>
      currentItems.filter((item) => item.productId !== productId)
    );
  }

  function handleClearCart() {
    if (isCheckingOut) return;

    setCartItems([]);
    setCheckoutError("");
  }

  async function handleCheckout() {
    if (isCheckingOut) return;

    setCheckoutError("");
    setCheckoutSuccess("");

    if (cartItems.length === 0) {
      setCheckoutError("Your cart is empty.");
      return;
    }

    const unavailableItems = cartLines.filter(
      (line) => !line.product
    );

    if (unavailableItems.length > 0) {
      setCheckoutError(
        "Remove unavailable products from your cart before checkout."
      );
      return;
    }

    if (cartGroups.length === 0) {
      setCheckoutError(
        "Your cart does not contain any valid products."
      );
      return;
    }

    const invalidQuantities = cartItems.some(
      (item) =>
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 99
    );

    if (invalidQuantities) {
      setCheckoutError(
        "One or more product quantities are invalid."
      );
      return;
    }

    const checkoutItems = cartItems.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
    }));

    setIsCheckingOut(true);

    try {
      const response =
        await orderService.createCustomerCheckout(checkoutItems);

      const createdOrders = response.data?.orders;

      if (!Array.isArray(createdOrders) || createdOrders.length === 0) {
        throw new Error(
          "The server response did not contain the created orders. Refresh your order history before trying checkout again."
        );
      }

      setOrders((currentOrders) => [
        ...createdOrders,
        ...currentOrders.filter(
          (existingOrder) =>
            !createdOrders.some(
              (createdOrder) => createdOrder.id === existingOrder.id
            )
        ),
      ]);

      setCartItems([]);
      setSelectedOrder(null);
      setOrderDetailsError("");
      setOrdersError("");
      setIsLoadingOrders(false);

      setCheckoutSuccess(
        `${createdOrders.length} order${
          createdOrders.length === 1 ? "" : "s"
        } created successfully. Your order${
          createdOrders.length === 1 ? " is" : "s are"
        } awaiting payment.`
      );

      setActiveSection("orders");
    } catch (error) {
      setCheckoutError(
        error.message ||
          "Checkout could not be completed. Please review your cart and try again."
      );
    } finally {
      setIsCheckingOut(false);
    }
  }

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
            <div className="commerce-empty-icon">SHOP</div>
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
            {filteredProducts.map((product) => {
              const cartItem = cartItems.find(
                (item) => item.productId === product.id
              );

              const quantityInCart = cartItem?.quantity || 0;

              const isOutOfStock =
                product.stock !== null && Number(product.stock) <= 0;

              const hasReachedStockLimit =
                product.stock !== null &&
                quantityInCart >= Number(product.stock);

              return (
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
                      {product.description ||
                        "No product description provided."}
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

                      {quantityInCart > 0 && (
                        <span className="product-cart-indicator">
                          <strong>{quantityInCart} in your cart</strong>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="primary-button customer-add-to-cart"
                      onClick={() => handleAddToCart(product)}
                      disabled={
                        isCheckingOut ||
                        isOutOfStock ||
                        hasReachedStockLimit
                      }
                    >
                      {isOutOfStock
                        ? "Out of stock"
                        : hasReachedStockLimit
                          ? "Maximum quantity added"
                          : quantityInCart > 0
                            ? "Add another"
                            : "Add to cart"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="commerce-information-note">
          Product prices and availability are checked again by QR Pay when you
          proceed to checkout.
        </p>
      </section>
    );
  }

  function renderCart() {
    return (
      <section className="commerce-panel" aria-labelledby="customer-cart-title">
        <div className="commerce-heading">
          <div>
            <span className="eyebrow">YOUR SHOPPING CART</span>
            <h2 id="customer-cart-title">Review your selected products</h2>
            <p>
              Products from different merchants are grouped separately.
              Each merchant will receive a separate order.
            </p>
          </div>

          {cartItems.length > 0 && (
            <button
              type="button"
              className="secondary-button"
              onClick={handleClearCart}
              disabled={isCheckingOut}
            >
              Clear cart
            </button>
          )}
        </div>

        {checkoutError && (
          <div className="alert alert-error" role="alert">
            {checkoutError}
          </div>
        )}

        {cartLines.length === 0 ? (
          <div className="commerce-empty-state">
            <div className="commerce-empty-icon">CART</div>
            <h3>Your cart is empty</h3>
            <p>
              Browse the shop and add products before proceeding to checkout.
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
          <>
            {cartLines.some((line) => !line.product) && (
              <div className="alert alert-error" role="alert">
                Some products are no longer available in the catalogue.
                Remove those items before proceeding.
              </div>
            )}

            <div className="customer-cart-groups">
              {cartGroups.map((group) => (
                <section
                  className="customer-cart-merchant"
                  key={group.merchantId}
                >
                  <div className="customer-cart-merchant-heading">
                    <div>
                      <span className="eyebrow">MERCHANT ORDER</span>
                      <h3>{group.merchantName}</h3>
                    </div>

                    <strong>
                      {formatMoney(group.subtotalMinor / 100)}
                    </strong>
                  </div>

                  <div className="customer-cart-items">
                    {group.items.map((item) => (
                      <article
                        className="customer-cart-item"
                        key={item.productId}
                      >
                        <div className="customer-cart-item-information">
                          <h4>{item.product.name}</h4>
                          <span>
                            {formatMoney(item.product.price)} each
                          </span>
                          {item.product.stock !== null && (
                            <span>
                              {item.product.stock} currently available
                            </span>
                          )}
                        </div>

                        <div className="customer-cart-item-actions">
                          <div
                            className="customer-cart-quantity"
                            aria-label={`Quantity for ${item.product.name}`}
                          >
                            <button
                              type="button"
                              aria-label={`Decrease ${item.product.name} quantity`}
                              onClick={() =>
                                handleDecreaseQuantity(item.productId)
                              }
                              disabled={isCheckingOut}
                            >
                              -
                            </button>

                            <span aria-live="polite">{item.quantity}</span>

                            <button
                              type="button"
                              aria-label={`Increase ${item.product.name} quantity`}
                              onClick={() =>
                                handleIncreaseQuantity(item.productId)
                              }
                              disabled={
                                isCheckingOut ||
                                (item.product.stock !== null &&
                                  item.quantity >= Number(item.product.stock))
                              }
                            >
                              +
                            </button>
                          </div>

                          <strong className="customer-cart-line-total">
                            {formatMoney(item.lineTotalMinor / 100)}
                          </strong>

                          <button
                            type="button"
                            className="customer-cart-remove"
                            onClick={() =>
                              handleRemoveFromCart(item.productId)
                            }
                            disabled={isCheckingOut}
                          >
                            Remove
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>

                  <div className="customer-cart-merchant-total">
                    <span>Merchant subtotal</span>
                    <strong>
                      {formatMoney(group.subtotalMinor / 100)}
                    </strong>
                  </div>
                </section>
              ))}

              {cartLines.some((line) => !line.product) && (
                <section className="customer-cart-merchant">
                  <div className="customer-cart-merchant-heading">
                    <div>
                      <span className="eyebrow">UNAVAILABLE ITEMS</span>
                      <h3>Products needing attention</h3>
                    </div>
                  </div>

                  {cartLines
                    .filter((line) => !line.product)
                    .map((item) => (
                      <div
                        className="customer-cart-unavailable-item"
                        key={item.productId}
                      >
                        <span>
                          This product is no longer available.
                        </span>
                        <button
                          type="button"
                          className="customer-cart-remove"
                          onClick={() =>
                            handleRemoveFromCart(item.productId)
                          }
                          disabled={isCheckingOut}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                </section>
              )}
            </div>

            <div className="customer-cart-summary">
              <div>
                <span>Total items</span>
                <strong>{cartItemCount}</strong>
              </div>

              <div>
                <span>Number of merchant orders</span>
                <strong>{cartGroups.length}</strong>
              </div>

              <div className="customer-cart-grand-total">
                <span>Cart total</span>
                <strong>
                  {formatMoney(cartSubtotalMinor / 100)}
                </strong>
              </div>

              <p>
                Delivery charges, if applicable, are not included. Final
                product prices and stock will be verified by the server.
              </p>

              <button
                type="button"
                className="primary-button"
                onClick={handleCheckout}
                disabled={
                  isCheckingOut ||
                  cartGroups.length === 0 ||
                  cartLines.some((line) => !line.product)
                }
              >
                {isCheckingOut
                  ? "Creating your orders..."
                  : "Proceed to checkout"}
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={() => setActiveSection("shop")}
                disabled={isCheckingOut}
              >
                Continue shopping
              </button>
            </div>
          </>
        )}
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
                    Quantity: {item.quantity} x{" "}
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

            {checkoutSuccess && (
              <div className="alert alert-success" role="status">
                {checkoutSuccess}
              </div>
            )}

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
                <div className="commerce-empty-icon">ORDERS</div>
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
          id="customer-cart-tab"
          aria-selected={activeSection === "cart"}
          aria-controls="customer-cart-panel"
          className={
            activeSection === "cart" ? "primary-button" : "secondary-button"
          }
          onClick={() => {
            setActiveSection("cart");
            setSelectedOrder(null);
          }}
        >
          Cart ({cartItemCount})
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

      {activeSection === "cart" && (
        <div
          id="customer-cart-panel"
          role="tabpanel"
          aria-labelledby="customer-cart-tab"
        >
          {renderCart()}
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