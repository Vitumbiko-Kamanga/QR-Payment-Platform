import { useEffect, useState } from "react";

import { orderService } from "../../services/order.service.js";
import "./Orders.css";

const ORDER_STATUSES = [
  "DRAFT",
  "PENDING_PAYMENT",
  "PAID",
  "CANCELLED",
  "EXPIRED",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
];

const FULFILMENT_STATUSES = [
  "NOT_STARTED",
  "PREPARING",
  "READY",
  "COMPLETED",
];

const NEXT_FULFILMENT_STATUS = {
  NOT_STARTED: "PREPARING",
  PREPARING: "READY",
  READY: "COMPLETED",
};

const TERMINAL_ORDER_STATUSES = [
  "CANCELLED",
  "EXPIRED",
  "REFUNDED",
];

const EMPTY_PAGINATION = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

function formatLabel(value) {
  if (!value) return "Not available";

  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return new Intl.DateTimeFormat("en-MW", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatMoney(amount, currency = "MWK") {
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount)) return "Not available";

  try {
    return new Intl.NumberFormat("en-MW", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${currency} ${numericAmount.toFixed(2)}`;
  }
}

function StatusBadge({ value, type = "order" }) {
  const statusClass = String(value || "unknown")
    .toLowerCase()
    .replaceAll("_", "-");

  return (
    <span className={`orders-status orders-status-${type}-${statusClass}`}>
      {formatLabel(value)}
    </span>
  );
}

function OrderManagement({ memberships = [] }) {
  const activeMemberships = memberships.filter(
    (membership) =>
      membership.status === "ACTIVE" &&
      membership.merchant?.status === "ACTIVE"
  );

  const [selectedMerchantId, setSelectedMerchantId] = useState("");

  const effectiveMerchantId = activeMemberships.some(
    (membership) => membership.merchant?.id === selectedMerchantId
  )
    ? selectedMerchantId
    : activeMemberships[0]?.merchant?.id || "";

  const selectedMembership = activeMemberships.find(
    (membership) => membership.merchant?.id === effectiveMerchantId
  );

  const selectedMerchant = selectedMembership?.merchant;

  const canManageOrders = ["OWNER", "CASHIER", "SUPERVISOR"].includes(
    selectedMembership?.role
  );

  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [fulfilmentFilter, setFulfilmentFilter] = useState("");
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  useEffect(() => {
    if (!effectiveMerchantId) return undefined;

    let isActive = true;

    async function fetchOrders() {
      try {
        const response = await orderService.getMerchantOrders(
          effectiveMerchantId,
          {
            status: statusFilter,
            fulfilmentStatus: fulfilmentFilter,
            search: appliedSearch,
            page,
            limit: 20,
          }
        );

        if (!isActive) return;

        setOrders(response.data?.orders || []);
        setPagination(response.data?.pagination || {
          ...EMPTY_PAGINATION,
          page,
        });
        setLoadError("");
      } catch (error) {
        if (!isActive) return;

        setLoadError(
          error.message || "Unable to load orders. Please try again."
        );
        setOrders([]);
        setPagination({
          ...EMPTY_PAGINATION,
          page,
        });
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    fetchOrders();

    return () => {
      isActive = false;
    };
  }, [
    effectiveMerchantId,
    statusFilter,
    fulfilmentFilter,
    appliedSearch,
    page,
    refreshKey,
  ]);

  function handleRefresh() {
    setIsLoading(true);
    setLoadError("");
    setActionError("");
    setRefreshKey((current) => current + 1);
  }

  function handleMerchantChange(value) {
    setSelectedMerchantId(value);
    setPage(1);
    setSelectedOrder(null);
    setActionError("");
    setSuccessMessage("");
    setLoadError("");
    setIsLoading(true);
  }

  function handleSearch(event) {
    event.preventDefault();

    setPage(1);
    setSelectedOrder(null);
    setActionError("");
    setSuccessMessage("");
    setLoadError("");
    setIsLoading(true);
    setAppliedSearch(searchInput.trim());
  }

  function handleStatusChange(value) {
    setStatusFilter(value);
    setPage(1);
    setSelectedOrder(null);
    setActionError("");
    setSuccessMessage("");
    setLoadError("");
    setIsLoading(true);
  }

  function handleFulfilmentChange(value) {
    setFulfilmentFilter(value);
    setPage(1);
    setSelectedOrder(null);
    setActionError("");
    setSuccessMessage("");
    setLoadError("");
    setIsLoading(true);
  }

  function handlePageChange(nextPage) {
    setPage(nextPage);
    setSelectedOrder(null);
    setActionError("");
    setSuccessMessage("");
    setLoadError("");
    setIsLoading(true);
  }

  async function handleViewOrder(orderId) {
    if (!effectiveMerchantId || !orderId) return;

    setIsLoadingDetails(true);
    setActionError("");
    setSuccessMessage("");
    setSelectedOrder(null);

    try {
      const response = await orderService.getMerchantOrder(
        effectiveMerchantId,
        orderId
      );

      setSelectedOrder(response.data?.order || null);
    } catch (error) {
      setActionError(
        error.message || "Unable to retrieve the order details."
      );
    } finally {
      setIsLoadingDetails(false);
    }
  }

  async function handleAdvanceFulfilment(order) {
    const nextStatus = NEXT_FULFILMENT_STATUS[order.fulfilmentStatus];

    if (!nextStatus || !canManageOrders || isUpdating) return;

    const orderIsTerminal = TERMINAL_ORDER_STATUSES.includes(order.status);

    if (orderIsTerminal) {
      setActionError(
        "Fulfilment cannot be updated for a cancelled, expired or refunded order."
      );
      return;
    }

    setIsUpdating(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const response = await orderService.updateOrderFulfilment(
        effectiveMerchantId,
        order.id,
        nextStatus
      );

      const updatedOrder = response.data?.order;

      if (updatedOrder) {
        setSelectedOrder(updatedOrder);
      }

      setSuccessMessage("Order fulfilment status updated successfully.");
      setIsLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setActionError(
        error.message || "Unable to update the order fulfilment status."
      );
    } finally {
      setIsUpdating(false);
    }
  }

  function clearFilters() {
    setSearchInput("");
    setAppliedSearch("");
    setStatusFilter("");
    setFulfilmentFilter("");
    setPage(1);
    setSelectedOrder(null);
    setActionError("");
    setSuccessMessage("");
    setLoadError("");
    setIsLoading(true);
  }

  if (activeMemberships.length === 0) {
    return (
      <section className="orders-workspace">
        <div className="orders-empty-state">
          <div className="orders-empty-icon" aria-hidden="true">
            ORDERS
          </div>
          <h2>No active merchant account</h2>
          <p>
            An active merchant account is required before you can manage
            customer orders.
          </p>
        </div>
      </section>
    );
  }

  const selectedOrderNextStatus = selectedOrder
    ? NEXT_FULFILMENT_STATUS[selectedOrder.fulfilmentStatus]
    : null;

  const selectedOrderCanAdvance =
    selectedOrder &&
    selectedOrderNextStatus &&
    canManageOrders &&
    !TERMINAL_ORDER_STATUSES.includes(selectedOrder.status);

  return (
    <section className="orders-workspace">
      <div className="orders-heading">
        <div>
          <span className="eyebrow">MERCHANT OPERATIONS</span>
          <h1>Order management</h1>
          <p>
            Review customer orders, monitor payments and manage fulfilment.
          </p>
        </div>

        <button
          type="button"
          className="orders-refresh-button"
          onClick={handleRefresh}
          disabled={isLoading}
        >
          Refresh orders
        </button>
      </div>

      {activeMemberships.length > 1 && (
        <div className="orders-merchant-selector">
          <label htmlFor="orders-merchant">Merchant account</label>
          <select
            id="orders-merchant"
            value={effectiveMerchantId}
            onChange={(event) => handleMerchantChange(event.target.value)}
          >
            {activeMemberships.map((membership) => (
              <option
                key={membership.merchant.id}
                value={membership.merchant.id}
              >
                {membership.merchant.businessName ||
                  membership.merchant.name ||
                  membership.merchant.id}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="orders-merchant-summary">
        <div>
          <span className="orders-summary-label">CURRENT MERCHANT</span>
          <strong>
            {selectedMerchant?.businessName ||
              selectedMerchant?.name ||
              "Merchant account"}
          </strong>
          <span className="orders-role-label">
            {formatLabel(selectedMembership?.role)}
          </span>
        </div>
        <div className="orders-summary-symbol" aria-hidden="true">
          ORD
        </div>
      </div>

      <div className="orders-stat-grid">
        <article className="orders-stat-card">
          <span>Orders on this page</span>
          <strong>{orders.length}</strong>
        </article>
        <article className="orders-stat-card">
          <span>Total matching orders</span>
          <strong>{pagination.total || 0}</strong>
        </article>
        <article className="orders-stat-card">
          <span>Current page</span>
          <strong>
            {pagination.page || page} / {pagination.totalPages || 1}
          </strong>
        </article>
      </div>

      {loadError && (
        <div className="orders-alert orders-alert-error" role="alert">
          {loadError}
        </div>
      )}

      {actionError && (
        <div className="orders-alert orders-alert-error" role="alert">
          {actionError}
        </div>
      )}

      {successMessage && (
        <div className="orders-alert orders-alert-success" role="status">
          {successMessage}
        </div>
      )}

      <section className="orders-list-panel">
        <div className="orders-list-heading">
          <div>
            <h2>Customer orders</h2>
            <p>Search and filter orders for this merchant account.</p>
          </div>
        </div>

        <form className="orders-filter-form" onSubmit={handleSearch}>
          <div className="orders-filter-search">
            <label htmlFor="orders-search">Search orders</label>
            <input
              id="orders-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Order number, customer, product or SKU"
              maxLength={100}
            />
          </div>

          <div className="orders-filter-field">
            <label htmlFor="orders-status-filter">Order status</label>
            <select
              id="orders-status-filter"
              value={statusFilter}
              onChange={(event) => handleStatusChange(event.target.value)}
            >
              <option value="">All order statuses</option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatLabel(status)}
                </option>
              ))}
            </select>
          </div>

          <div className="orders-filter-field">
            <label htmlFor="orders-fulfilment-filter">Fulfilment</label>
            <select
              id="orders-fulfilment-filter"
              value={fulfilmentFilter}
              onChange={(event) =>
                handleFulfilmentChange(event.target.value)
              }
            >
              <option value="">All fulfilment statuses</option>
              {FULFILMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatLabel(status)}
                </option>
              ))}
            </select>
          </div>

          <div className="orders-filter-actions">
            <button type="submit" className="orders-primary-button">
              Search
            </button>
            <button
              type="button"
              className="orders-secondary-button"
              onClick={clearFilters}
            >
              Clear
            </button>
          </div>
        </form>

        {isLoading ? (
          <div className="orders-loading-state">
            <span className="orders-spinner" />
            <span>Loading orders...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="orders-empty-state">
            <div className="orders-empty-icon" aria-hidden="true">
              ORDERS
            </div>
            <h3>No orders found</h3>
            <p>
              There are no orders matching the selected filters. Try changing
              your search or clearing the filters.
            </p>
          </div>
        ) : (
          <div className="orders-table-wrapper">
            <table className="orders-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Fulfilment</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const paymentStatuses = [
                    ...new Set(
                      (order.payments || []).map((payment) => payment.status)
                    ),
                  ];

                  return (
                    <tr key={order.id}>
                      <td>
                        <div className="orders-table-name">
                          <strong>{order.orderNumber}</strong>
                          <span>{formatLabel(order.status)}</span>
                        </div>
                      </td>
                      <td>
                        <div className="orders-table-name">
                          <strong>
                            {order.customer?.fullName || "Walk-in customer"}
                          </strong>
                          <span>
                            {order.customer?.phoneNumber ||
                              order.customer?.email ||
                              "No contact details"}
                          </span>
                        </div>
                      </td>
                      <td className="orders-price">
                        {formatMoney(order.total, order.currency)}
                      </td>
                      <td>
                        {paymentStatuses.length > 0 ? (
                          <div className="orders-status-list">
                            {paymentStatuses.map((status) => (
                              <StatusBadge
                                key={status}
                                value={status}
                                type="payment"
                              />
                            ))}
                          </div>
                        ) : (
                          <span className="orders-muted">No payment</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge
                          value={order.fulfilmentStatus}
                          type="fulfilment"
                        />
                      </td>
                      <td>{formatDate(order.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className="orders-view-button"
                          onClick={() => handleViewOrder(order.id)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="orders-pagination">
          <span>
            Showing page {pagination.page || page} of{" "}
            {pagination.totalPages || 1}
          </span>
          <div>
            <button
              type="button"
              className="orders-secondary-button"
              disabled={!pagination.hasPreviousPage || isLoading}
              onClick={() => handlePageChange(Math.max(1, page - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              className="orders-secondary-button"
              disabled={!pagination.hasNextPage || isLoading}
              onClick={() => handlePageChange(page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {selectedOrder && (
        <section className="orders-details-panel">
          <div className="orders-list-heading">
            <div>
              <h2>Order details</h2>
              <p>{selectedOrder.orderNumber}</p>
            </div>
            <button
              type="button"
              className="orders-close-button"
              onClick={() => setSelectedOrder(null)}
              aria-label="Close order details"
            >
              Close
            </button>
          </div>

          <div className="orders-details-grid">
            <div>
              <span className="orders-detail-label">Order status</span>
              <StatusBadge value={selectedOrder.status} />
            </div>
            <div>
              <span className="orders-detail-label">Fulfilment status</span>
              <StatusBadge
                value={selectedOrder.fulfilmentStatus}
                type="fulfilment"
              />
            </div>
            <div>
              <span className="orders-detail-label">Order date</span>
              <strong>{formatDate(selectedOrder.createdAt)}</strong>
            </div>
            <div>
              <span className="orders-detail-label">Customer</span>
              <strong>
                {selectedOrder.customer?.fullName || "Walk-in customer"}
              </strong>
            </div>
            <div>
              <span className="orders-detail-label">Email</span>
              <strong>{selectedOrder.customer?.email || "Not provided"}</strong>
            </div>
            <div>
              <span className="orders-detail-label">Phone</span>
              <strong>
                {selectedOrder.customer?.phoneNumber || "Not provided"}
              </strong>
            </div>
          </div>

          <h3 className="orders-subheading">Items</h3>
          <div className="orders-items-list">
            {(selectedOrder.items || []).map((item) => (
              <div className="orders-item-row" key={item.id}>
                <div>
                  <strong>{item.productName}</strong>
                  <span>
                    Quantity: {item.quantity}
                    {item.sku ? ` - SKU: ${item.sku}` : ""}
                  </span>
                </div>
                <strong>
                  {formatMoney(item.lineTotal, selectedOrder.currency)}
                </strong>
              </div>
            ))}
          </div>

          <div className="orders-total-row">
            <span>Subtotal</span>
            <strong>
              {formatMoney(selectedOrder.subtotal, selectedOrder.currency)}
            </strong>
          </div>
          <div className="orders-total-row">
            <span>Discount</span>
            <strong>
              {formatMoney(selectedOrder.discount, selectedOrder.currency)}
            </strong>
          </div>
          <div className="orders-total-row orders-grand-total">
            <span>Order total</span>
            <strong>
              {formatMoney(selectedOrder.total, selectedOrder.currency)}
            </strong>
          </div>

          <h3 className="orders-subheading">Payments</h3>
          {(selectedOrder.payments || []).length === 0 ? (
            <p className="orders-muted">No payment records are available.</p>
          ) : (
            <div className="orders-payments-list">
              {selectedOrder.payments.map((payment) => (
                <div className="orders-payment-row" key={payment.id}>
                  <div>
                    <strong>{formatLabel(payment.provider)}</strong>
                    <span>
                      {formatLabel(payment.status)}
                      {payment.paidAt
                        ? ` - Paid ${formatDate(payment.paidAt)}`
                        : ""}
                    </span>
                  </div>
                  <strong>
                    {formatMoney(payment.amount, payment.currency)}
                  </strong>
                </div>
              ))}
            </div>
          )}

          {selectedOrder.receipt && (
            <div className="orders-receipt-summary">
              <span>Receipt</span>
              <strong>{selectedOrder.receipt.receiptNumber}</strong>
              <span>Issued: {formatDate(selectedOrder.receipt.issuedAt)}</span>
            </div>
          )}

          {canManageOrders && (
            <div className="orders-fulfilment-actions">
              <div>
                <h3>Fulfilment management</h3>
                <p>
                  Move the order forward one stage at a time. Completed orders
                  cannot be advanced further.
                </p>
              </div>

              {selectedOrderCanAdvance ? (
                <button
                  type="button"
                  className="orders-primary-button"
                  onClick={() => handleAdvanceFulfilment(selectedOrder)}
                  disabled={isUpdating || isLoadingDetails}
                >
                  {isUpdating
                    ? "Updating..."
                    : `Mark as ${formatLabel(selectedOrderNextStatus)}`}
                </button>
              ) : (
                <span className="orders-muted">
                  {TERMINAL_ORDER_STATUSES.includes(selectedOrder.status)
                    ? "Fulfilment updates are unavailable for this order."
                    : "This order has completed its fulfilment stages."}
                </span>
              )}
            </div>
          )}
        </section>
      )}

      {isLoadingDetails && (
        <div className="orders-loading-state">
          <span className="orders-spinner" />
          <span>Loading order details...</span>
        </div>
      )}

      {!canManageOrders && (
        <p className="orders-readonly-note">
          Your merchant role allows you to view orders, but not update their
          fulfilment status.
        </p>
      )}
    </section>
  );
}

export default OrderManagement;