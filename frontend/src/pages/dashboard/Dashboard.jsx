import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth.js";
import { merchantService } from "../../services/merchant.service.js";
import ProductManagement from "./ProductManagement.jsx";
import OrderManagement from "./OrderManagement.jsx";
import CustomerCommerce from "../../components/dashboard/CustomerCommerce.jsx";

function formatDate(value) {
  if (!value) return "Not available";

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function StatusBadge({ status }) {
  const normalizedStatus = (status || "UNKNOWN").toLowerCase();

  return (
    <span className={`status-badge status-${normalizedStatus}`}>
      {status || "UNKNOWN"}
    </span>
  );
}

function CustomerDashboard({ memberships, refreshMerchants }) {
  const [formData, setFormData] = useState({
    businessName: "",
    legalName: "",
    email: "",
    phoneNumber: "",
    address: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function handleChange(event) {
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

    const applicationData = {
      businessName: formData.businessName.trim(),
    };

    if (formData.legalName.trim()) {
      applicationData.legalName = formData.legalName.trim();
    }

    if (formData.email.trim()) {
      applicationData.email = formData.email.trim();
    }

    if (formData.phoneNumber.trim()) {
      applicationData.phoneNumber = formData.phoneNumber.trim();
    }

    if (formData.address.trim()) {
      applicationData.address = formData.address.trim();
    }

    setIsSubmitting(true);

    try {
      const response = await merchantService.submitApplication(
        applicationData
      );

      setFormData({
        businessName: "",
        legalName: "",
        email: "",
        phoneNumber: "",
        address: "",
      });

      setSuccess(
        response.message ||
        "Your merchant application has been submitted successfully."
      );

      await refreshMerchants();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="workspace-content">
      <section className="welcome-panel">
        <div>
          <span className="eyebrow">BUSINESS WORKSPACE</span>
          <h1>Manage your businesses and applications.</h1>
          <p>
            Manage your existing merchant accounts and apply for additional
            businesses through QR Pay.
          </p>
        </div>

        <div className="welcome-icon" aria-hidden="true">
          QR
        </div>
      </section>

      <section className="dashboard-stats">
        <article className="stat-card">
          <span className="stat-label">Your applications</span>
          <strong>{memberships.length}</strong>
          <span className="stat-description">Merchant accounts</span>
        </article>

        <article className="stat-card">
          <span className="stat-label">Active merchants</span>
          <strong>
            {memberships.filter(
              (item) => item.merchant.status === "ACTIVE"
            ).length}
          </strong>
          <span className="stat-description">Approved businesses</span>
        </article>

        <article className="stat-card">
          <span className="stat-label">Pending applications</span>
          <strong>
            {memberships.filter(
              (item) => item.merchant.status === "PENDING"
            ).length}
          </strong>
          <span className="stat-description">Awaiting review</span>
        </article>
      </section>

      <section className="workspace-grid">
        <div className="workspace-card application-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">GET STARTED</span>
              <h2>Apply for a merchant account</h2>
              <p>
                Provide your business information for administrator review.
              </p>
            </div>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {success && (
            <div className="alert alert-success" role="status">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="workspace-form">
            <div className="form-group">
              <label htmlFor="businessName">Business name *</label>
              <input
                id="businessName"
                name="businessName"
                value={formData.businessName}
                onChange={handleChange}
                minLength={2}
                maxLength={120}
                placeholder="e.g. Kamanga General Dealers"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="legalName">
                Legal business name <span className="optional">Optional</span>
              </label>
              <input
                id="legalName"
                name="legalName"
                value={formData.legalName}
                onChange={handleChange}
                minLength={2}
                maxLength={150}
                placeholder="Registered legal name"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="businessEmail">
                  Business email <span className="optional">Optional</span>
                </label>
                <input
                  id="businessEmail"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  maxLength={254}
                  placeholder="business@example.com"
                />
              </div>

              <div className="form-group">
                <label htmlFor="businessPhone">
                  Business phone <span className="optional">Optional</span>
                </label>
                <input
                  id="businessPhone"
                  name="phoneNumber"
                  type="tel"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  placeholder="+265991234567"
                />
                <small>Use international format.</small>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="businessAddress">
                Business address <span className="optional">Optional</span>
              </label>
              <textarea
                id="businessAddress"
                name="address"
                value={formData.address}
                onChange={handleChange}
                minLength={5}
                maxLength={250}
                rows={3}
                placeholder="Your business location"
              />
            </div>

            <button
              className="primary-button"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Submitting application..." : "Submit application"}
            </button>

            <p className="form-note">
              Your application must be approved by a platform administrator
              before you can use merchant services.
            </p>
          </form>
        </div>

        <div className="workspace-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">YOUR BUSINESSES</span>
              <h2>Your merchant accounts and applications</h2>
              <p>Track the progress of your submitted applications.</p>
            </div>
          </div>

          {memberships.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">＋</div>
              <h3>No merchant applications yet</h3>
              <p>
                Your submitted applications will appear here.
              </p>
            </div>
          ) : (
            <div className="merchant-list">
              {memberships.map((membership) => (
                <article
                  className="merchant-item"
                  key={membership.id}
                >
                  <div className="merchant-item-heading">
                    <div className="merchant-avatar">
                      {membership.merchant.businessName
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div className="merchant-item-title">
                      <h3>{membership.merchant.businessName}</h3>
                      <span>{membership.role}</span>
                    </div>

                    <StatusBadge status={membership.merchant.status} />
                  </div>

                  <div className="merchant-item-details">
                    <span>
                      Applied: {formatDate(membership.merchant.createdAt)}
                    </span>
                    <span>
                      Membership: {membership.status}
                    </span>
                  </div>

                  <p className="merchant-status-message">
                    {membership.merchant.status === "PENDING" &&
                      "Your application is awaiting administrator review."}

                    {membership.merchant.status === "ACTIVE" &&
                      "Your merchant account is approved. Merchant management features will be available in your workspace."}

                    {membership.merchant.status === "REJECTED" &&
                      "Your application was rejected. Please contact platform support for further information."}

                    {membership.merchant.status === "SUSPENDED" &&
                      "Your merchant account is currently suspended. Please contact platform support."}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function AdminDashboard({
  applications,
  refreshApplications,
  isLoading,
}) {
  const [reasons, setReasons] = useState({});
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [actionFilter, setActionFilter] = useState("ALL");

  async function handleApprove(merchantId, businessName) {
    setError("");
    setSuccess("");
    setProcessingId(merchantId);

    try {
      const response = await merchantService.approveApplication(merchantId);

      setSuccess(
        response.message || `${businessName} has been approved.`
      );

      await refreshApplications();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setProcessingId(null);
    }
  }

  async function handleReject(merchantId, businessName) {
    const reason = (reasons[merchantId] || "").trim();

    if (reason.length < 10) {
      setError(
        "Please provide a rejection reason containing at least 10 characters."
      );
      return;
    }

    setError("");
    setSuccess("");
    setProcessingId(merchantId);

    try {
      const response = await merchantService.rejectApplication(
        merchantId,
        reason
      );

      setSuccess(
        response.message || `${businessName} has been rejected.`
      );

      setReasons((current) => ({
        ...current,
        [merchantId]: "",
      }));

      await refreshApplications();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setProcessingId(null);
    }
  }

  const visibleApplications = applications.filter((application) => {
    if (actionFilter === "ALL") return true;

    return application.status === actionFilter;
  });

  return (
    <div className="workspace-content">
      <section className="welcome-panel admin-welcome">
        <div>
          <span className="eyebrow">PLATFORM ADMINISTRATION</span>
          <h1>Merchant applications</h1>
          <p>
            Review applications and manage access to the QR Pay merchant
            platform.
          </p>
        </div>

        <div className="welcome-icon" aria-hidden="true">
          ADM
        </div>
      </section>

      <section className="dashboard-stats">
        <article className="stat-card">
          <span className="stat-label">Pending applications</span>
          <strong>{applications.length}</strong>
          <span className="stat-description">Awaiting your decision</span>
        </article>

        <article className="stat-card">
          <span className="stat-label">Applications displayed</span>
          <strong>{visibleApplications.length}</strong>
          <span className="stat-description">Current filter results</span>
        </article>

        <article className="stat-card">
          <span className="stat-label">Administrator role</span>
          <strong className="admin-stat-value">ACTIVE</strong>
          <span className="stat-description">Platform administration</span>
        </article>
      </section>

      <section className="workspace-card admin-applications-card">
        <div className="section-heading admin-section-heading">
          <div>
            <span className="eyebrow">REVIEW QUEUE</span>
            <h2>Applications awaiting review</h2>
            <p>
              Verify business information before approving an application.
            </p>
          </div>

          <button
            type="button"
            className="secondary-button refresh-button"
            onClick={refreshApplications}
            disabled={isLoading}
          >
            {isLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="alert alert-success" role="status">
            {success}
          </div>
        )}

        <div className="application-toolbar">
          <label htmlFor="applicationFilter">Application status</label>
          <select
            id="applicationFilter"
            value={actionFilter}
            onChange={(event) => setActionFilter(event.target.value)}
          >
            <option value="ALL">All pending applications</option>
            <option value="PENDING">Pending</option>
          </select>
        </div>

        {isLoading ? (
          <div className="empty-state">
            <div className="loading-spinner" />
            <p>Loading merchant applications...</p>
          </div>
        ) : visibleApplications.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">✓</div>
            <h3>No pending applications</h3>
            <p>
              New merchant applications will appear here when customers
              submit them.
            </p>
          </div>
        ) : (
          <div className="admin-application-list">
            {visibleApplications.map((application) => {
              const owner = application.memberships?.[0]?.user;
              const isProcessing = processingId === application.id;

              return (
                <article
                  className="admin-application"
                  key={application.id}
                >
                  <div className="admin-application-header">
                    <div>
                      <span className="eyebrow">MERCHANT APPLICATION</span>
                      <h3>{application.businessName}</h3>
                    </div>

                    <StatusBadge status={application.status} />
                  </div>

                  <div className="application-details-grid">
                    <div>
                      <span>Applicant</span>
                      <strong>{owner?.fullName || "Not provided"}</strong>
                    </div>

                    <div>
                      <span>Applicant email</span>
                      <strong>{owner?.email || "Not provided"}</strong>
                    </div>

                    <div>
                      <span>Business email</span>
                      <strong>{application.email || "Not provided"}</strong>
                    </div>

                    <div>
                      <span>Business phone</span>
                      <strong>
                        {application.phoneNumber || "Not provided"}
                      </strong>
                    </div>

                    <div>
                      <span>Legal name</span>
                      <strong>{application.legalName || "Not provided"}</strong>
                    </div>

                    <div>
                      <span>Submitted</span>
                      <strong>{formatDate(application.createdAt)}</strong>
                    </div>

                    <div className="application-address">
                      <span>Business address</span>
                      <strong>{application.address || "Not provided"}</strong>
                    </div>
                  </div>

                  <div className="application-actions">
                    <div className="form-group rejection-reason">
                      <label htmlFor={`reason-${application.id}`}>
                        Rejection reason
                      </label>

                      <textarea
                        id={`reason-${application.id}`}
                        value={reasons[application.id] || ""}
                        onChange={(event) => {
                          setReasons((current) => ({
                            ...current,
                            [application.id]: event.target.value,
                          }));
                        }}
                        minLength={10}
                        maxLength={500}
                        rows={2}
                        placeholder="Explain why this application is being rejected..."
                        disabled={isProcessing}
                      />
                    </div>

                    <div className="application-action-buttons">
                      <button
                        type="button"
                        className="approve-button"
                        onClick={() =>
                          handleApprove(
                            application.id,
                            application.businessName
                          )
                        }
                        disabled={isProcessing}
                      >
                        {isProcessing ? "Processing..." : "Approve"}
                      </button>

                      <button
                        type="button"
                        className="reject-button"
                        onClick={() =>
                          handleReject(
                            application.id,
                            application.businessName
                          )
                        }
                        disabled={isProcessing}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function MerchantDashboard({ memberships, refreshMerchants }) {
  const [activeSection, setActiveSection] = useState("products");

  return (
    <div className="workspace-content">
      <section className="welcome-panel">
        <div>
          <span className="eyebrow">MERCHANT WORKSPACE</span>
          <h1>Manage your business.</h1>
          <p>
            Manage your products, orders and merchant accounts from one workspace.
          </p>
        </div>

        <div className="welcome-icon" aria-hidden="true">
          QR
        </div>
      </section>

      <div
        className="merchant-workspace-tabs"
        role="tablist"
        aria-label="Merchant workspace sections"
      >
        <button
          type="button"
          role="tab"
          id="merchant-products-tab"
          aria-selected={activeSection === "products"}
          aria-controls="merchant-products-panel"
          className={
            activeSection === "products"
              ? "primary-button"
              : "secondary-button"
          }
          onClick={() => setActiveSection("products")}
        >
          Products
        </button>

        <button
          type="button"
          role="tab"
          id="merchant-orders-tab"
          aria-selected={activeSection === "orders"}
          aria-controls="merchant-orders-panel"
          className={
            activeSection === "orders"
              ? "primary-button"
              : "secondary-button"
          }
          onClick={() => setActiveSection("orders")}
        >
          Orders
        </button>

        <button
          type="button"
          role="tab"
          id="merchant-accounts-tab"
          aria-selected={activeSection === "accounts"}
          aria-controls="merchant-accounts-panel"
          className={
            activeSection === "accounts"
              ? "primary-button"
              : "secondary-button"
          }
          onClick={() => setActiveSection("accounts")}
        >
          Merchant accounts
        </button>
      </div>

      {activeSection === "products" && (
        <section
          id="merchant-products-panel"
          role="tabpanel"
          aria-labelledby="merchant-products-tab"
        >
          <ProductManagement memberships={memberships} />
        </section>
      )}

      {activeSection === "orders" && (
        <section
          id="merchant-orders-panel"
          role="tabpanel"
          aria-labelledby="merchant-orders-tab"
        >
          <OrderManagement memberships={memberships} />
        </section>
      )}

      {activeSection === "accounts" && (
        <section
          id="merchant-accounts-panel"
          role="tabpanel"
          aria-labelledby="merchant-accounts-tab"
        >
          <CustomerDashboard
            memberships={memberships}
            refreshMerchants={refreshMerchants}
          />
        </section>
      )}
    </div>
  );
}
function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [memberships, setMemberships] = useState([]);
  const [applications, setApplications] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState("customer");

  const isAdmin = user?.platformRole === "PLATFORM_ADMIN";

  const hasActiveMerchant = memberships.some(
    (membership) =>
      membership.merchant?.status === "ACTIVE" &&
      membership.status === "ACTIVE"
  );

  const refreshMerchants = useCallback(async () => {
    const response = await merchantService.getMyMerchants();
    setMemberships(response.data.memberships || []);
  }, []);

  const refreshApplications = useCallback(async () => {
    const response = await merchantService.getPendingApplications();
    setApplications(response.data.applications || []);
  }, []);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");

    try {
      if (isAdmin) {
        await refreshApplications();
      } else {
        await refreshMerchants();
      }
    } catch (requestError) {
      setLoadError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, refreshApplications, refreshMerchants]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      loadDashboard();
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [loadDashboard]);

  async function handleLogout() {
    setLogoutError("");
    setIsLoggingOut(true);

    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setLogoutError(requestError.message);
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <a href="/dashboard" className="brand">
          <span className="brand-icon">Q</span>
          <span>QR Pay</span>
        </a>

        <div className="dashboard-header-right">
          <div className="account-summary">
            <span className="account-avatar">
              {(user?.fullName || "U").charAt(0).toUpperCase()}
            </span>

            <div>
              <strong>{user?.fullName || "User"}</strong>
              <span>
                {isAdmin
                  ? "Platform Administrator"
                  : hasActiveMerchant
                    ? "Merchant Account"
                    : "Customer Account"}
              </span>
            </div>
          </div>

          <button
            className="secondary-button signout-button"
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </header>

      <div className="dashboard-layout">
        <aside className="dashboard-sidebar">
          <span className="sidebar-label">WORKSPACE</span>

          {!isAdmin && (
            <>
              <button
                className={`sidebar-link ${activeWorkspace === "customer" ? "active" : ""}`}
                type="button"
                onClick={() => setActiveWorkspace("customer")}
              >
                <span aria-hidden="true">▦</span>
                Shop &amp; My Orders
              </button>

              {hasActiveMerchant ? (
                <button
                  className={`sidebar-link ${activeWorkspace === "merchant" ? "active" : ""}`}
                  type="button"
                  onClick={() => setActiveWorkspace("merchant")}
                >
                  <span aria-hidden="true">▣</span>
                  Merchant workspace
                </button>
              ) : (
                <button
                  className={`sidebar-link ${activeWorkspace === "accounts" ? "active" : ""}`}
                  type="button"
                  onClick={() => setActiveWorkspace("accounts")}
                >
                  <span aria-hidden="true">▤</span>
                  Merchant accounts
                </button>
              )}
            </>
          )}

          {isAdmin && (
            <div className="sidebar-link active">
              <span aria-hidden="true">▦</span>
              Overview
            </div>
          )}
          <div className="sidebar-note">
            {isAdmin
              ? "Platform administration"
              : hasActiveMerchant
                ? "Merchant services"
                : "Customer services"}
          </div>

          <div className="sidebar-account">
            <span className="sidebar-label">SIGNED IN AS</span>
            <strong>{user?.email}</strong>
            <span>{user?.platformRole}</span>
          </div>
        </aside>

        <section className="dashboard-main">
          {logoutError && (
            <div className="alert alert-error" role="alert">
              {logoutError}
            </div>
          )}

          {loadError && (
            <div className="alert alert-error" role="alert">
              {loadError}
              <button
                className="inline-retry"
                type="button"
                onClick={loadDashboard}
              >
                Try again
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="dashboard-loading">
              <div className="loading-spinner" />
              <p>Loading your workspace...</p>
            </div>
          ) : !loadError && isAdmin ? (
            <AdminDashboard
              applications={applications}
              refreshApplications={refreshApplications}
              isLoading={isLoading}
            />
          ) : !loadError && activeWorkspace === "customer" ? (
            <CustomerCommerce />
          ) : !loadError && activeWorkspace === "merchant" && hasActiveMerchant ? (
            <MerchantDashboard
              memberships={memberships}
              refreshMerchants={refreshMerchants}
            />
          ) : !loadError && activeWorkspace === "accounts" && !hasActiveMerchant ? (
            <CustomerDashboard
              memberships={memberships}
              refreshMerchants={refreshMerchants}
            />
          ) : null}
        </section>
      </div>

      <footer className="dashboard-footer">
        <span>QR Pay</span>
        <span>Secure digital payments for businesses.</span>
      </footer>
    </main>
  );
}

export default Dashboard;