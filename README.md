# Expense Tracker v2.0

A modern, full-stack Expense Tracker application designed to help users manage their personal finances effectively. It features a robust Node.js/Express backend paired with a dynamic React/Vite frontend. The application utilizes a MySQL database for reliable data storage and offers comprehensive financial tracking capabilities, including accounts, assets, transactions, budgets, and net worth analysis.

---

## 🚀 Key Features

*   **Account Management:** Track multiple bank accounts, wallets, and credit cards with real-time balance updates.
*   **Asset Tracking:** Manage physical and financial assets (e.g., real estate, investments).
*   **Transaction Handling:** Record daily income, expenses, and inter-account transfers.
*   **Budgeting:** Set and monitor monthly budgets across different categories.
*   **Recurring Transactions:** Automate recurring bills and income.
*   **Net Worth Analysis:** Real-time calculation and visualization of total net worth over time.
*   **Secure Authentication:** JWT-based authentication, password hashing with bcrypt, and Google OAuth integration.
*   **Multi-language Support:** Built-in internationalization (i18n) for multiple languages.
*   **Responsive Premium UI:** A beautiful, responsive design built with Tailwind CSS and Shadcn UI components.
*   **Data Integrity:** Strict 0/1 integer-based status flags (for MySQL compatibility) and UUID v4 for public identifiers.

---

## 🛠️ Tech Stack

### Backend
*   **Core:** Node.js, Express (ES Modules)
*   **Database:** MySQL (using `mysql2` driver)
*   **Authentication:** JWT, bcrypt, Google OAuth (`google-auth-library`)
*   **Validation:** Joi
*   **Logging:** Winston (with daily rotation)
*   **Documentation:** Swagger (OpenAPI)
*   **Tooling & Quality:** Nodemon, Cross-env, Husky, Prettier, ESLint, Jest (Testing)

### Frontend
*   **Core:** React 18, Vite 6
*   **State Management:** Redux Toolkit, Redux Persist
*   **Routing:** React Router 7
*   **Styling:** Tailwind CSS, Shadcn UI (Radix UI primitives)
*   **Forms & Validation:** React Hook Form, Zod
*   **Data Fetching:** Axios
*   **Charts:** Recharts
*   **Internationalization:** i18next
*   **Tooling & Quality:** Vitest (Testing), ESLint, Vite PWA

---

## 🏗️ Project Structure

```text
.
├── backend/                # Express backend application
│   ├── database/           # DB connection and configuration
│   ├── migrations/         # SQL migration scripts
│   ├── public/             # Static files
│   ├── src/                # Backend source code
│   │   ├── controllers/    # API Request handlers
│   │   ├── models/         # Database models and queries
│   │   ├── routes/         # API route definitions
│   │   ├── services/       # Core business logic
│   │   └── utils/          # Helper functions and middlewares
│   └── test/               # Jest test suites for integration/unit testing
├── frontend/               # Vite/React frontend application
│   ├── src/                # Frontend source code
│   │   ├── components/     # Shared UI components (shadcn/ui)
│   │   ├── features/       # Feature-based modules (accounts, transactions, etc.)
│   │   ├── hooks/          # Custom React hooks
│   │   ├── lib/            # Utility configurations (axios, formatters)
│   │   ├── store/          # Redux store and slices
│   │   └── locales/        # i18n translation files
│   └── public/             # Static assets
```

---

## 🚦 Getting Started

### Prerequisites
*   Node.js (v18 or higher recommended)
*   MySQL Server (v8 or higher recommended)
*   Git

### 1. Clone the repository
```bash
git clone https://github.com/techaijaz/expense-tracker-v2.0.git
cd expense-tracker-v2.0
```

### 2. Backend Setup
```bash
cd backend
npm install
```
*   Create a `.env` file in the `backend/` directory (use `.env.example` as a reference if available) and configure your database credentials, JWT secret, and Google OAuth Client ID.
*   Run database migrations to set up tables:
```bash
npm run db:migrate
```

### 3. Frontend Setup
```bash
cd ../frontend
npm install
```
*   Create a `.env` file in the `frontend/` directory to configure your `VITE_API_URL` and `VITE_GOOGLE_CLIENT_ID`.

### 4. Running the Application
Start the backend development server:
```bash
cd backend
npm run dev
```

Start the frontend development server:
```bash
cd frontend
npm run dev
```

---

## ✅ Quality Assurance

This project utilizes strict linting, formatting, and testing pipelines.

*   **Husky & Lint-Staged:** Automatically formats and lints staged files before every commit.
*   **Commitlint:** Enforces standard commit messages on `commit-msg` hooks.

**Running Tests (Backend):**
```bash
cd backend
npm test
```

**Running Tests (Frontend):**
```bash
cd frontend
npm test
```

---

## 📜 Coding Standards

*   **ES Modules (`import`/`export`)** are used consistently across both the frontend and backend.
*   **Strict Boolean Mapping:** Database status fields use `0/1` integers rather than native booleans for absolute MySQL compatibility.
*   **Security:** External API payloads utilize `publicId` (UUID v4) to prevent database enumeration. Internal auto-increment IDs are never exposed.

---

*Built with ❤️ for better financial management.*