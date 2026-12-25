# QR Payment Platform

## 1. Project Overview

The QR Payment Platform is a web-based payment management system designed to help businesses manage products, create customer orders, generate receipts, and receive payments through QR-code-based mobile money checkout.

Customers can scan a QR code displayed on a receipt to access a secure checkout page. The platform retrieves the actual order amount from the backend, allowing customers to proceed without manually entering the payment amount.

## 2. Main Objectives

- Support multiple merchants on one platform.
- Allow merchants to manage their own products and orders.
- Generate receipts containing secure QR checkout codes.
- Support mobile money payment integrations.
- Provide payment tracking and transaction records.
- Protect merchant and customer information.
- Maintain strict separation of data between merchants.

## 3. Technology Stack

### Frontend
- React
- Vite
- JavaScript (JSX)
- CSS

### Backend
- Node.js
- Express.js
- Prisma ORM
- PostgreSQL

### Database
- Neon PostgreSQL

### Development and Testing
- Visual Studio Code
- Git and GitHub
- Postman
- Automated testing tools

## 4. Planned Payment Providers

- Airtel Money
- TNM Mpamba
- Mo626
- Mock payment provider for development and testing

Live provider integrations will depend on obtaining the required API documentation, credentials, sandbox access, and commercial approvals.

## 5. Project Structure

```text
QR-Payment-Platform/
├── frontend/
├── backend/
│   ├── prisma/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   ├── integrations/
│   │   ├── scripts/
│   │   ├── utils/
│   │   └── server.js
│   ├── .env
│   ├── package.json
│   └── prisma7.config.ts
├── docs/
│   ├── requirements/
│   └── architecture/
├── .env.example
├── .gitignore
└── README.md