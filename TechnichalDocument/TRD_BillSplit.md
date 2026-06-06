# Bill Split Module - Technical Requirements Document (TRD)

## 1. Goal Description
The Bill Split module extends the AIEXPENSER platform to allow users to create group events (e.g., trips like "Jaipur Trip", shared household expenses), invite members, log shared expenses, and manage settlements. The module integrates seamlessly with the existing Double-Entry Transaction Ledger, ensuring that users' personal net worth and expense tracking are automatically updated when group expenses are added.

## 2. Core Features & Workflows
- **Event Creation**: Users can create distinct events with a title, description, and currency.
- **Member Invitations**: The creator (admin) can invite members via email or mobile number. **Note:** Only existing registered AIEXPENSER users can be invited.
- **Onboarding/Acceptance**: Invitees receive a notification/link. Upon accepting, they become active members of the event.
- **Event Lifecycle (Complete/Reopen)**: The admin can mark an event as "completed". Once completed, the event is locked and nobody can add new transactions. The admin can also "reopen" a completed event if adjustments are needed.
- **Shared Spending**: Any active member can add a spend using a dedicated form containing: Amount, Description, Category, Date, and Account. *(Blocked if the event is completed)*.
- **Dual Ledger Recording**: Transactions are recorded in the shared split module and simultaneously synced to the user's main personal expense ledger.
- **Live Settlement (Give & Take)**: The settlement calculation is done dynamically at any point or at the end of the event. It assumes an **equal split** among all active members.
  - *Example Logic*: For 3 members (Amit, Mukesh, Ram) and a total spend of ₹6000:
    - Per member share = 6000 / 3 = ₹2000.
    - Ram spent ₹3000. Balance = 3000 - 2000 = +₹1000 (To receive ₹1000).
    - Amit spent ₹1500. Balance = 1500 - 2000 = -₹500 (Owes ₹500).
    - Mukesh spent ₹1500. Balance = 1500 - 2000 = -₹500 (Owes ₹500).
    - *Result*: Amit and Mukesh both pay ₹500 to Ram.
- **P2P Debt Integration**: When an event is marked as "completed", the final settled balances will automatically generate corresponding P2P Debt entries in the main application's registry, officially recording who owes whom in the users' personal dashboards.

---

## 3. Proposed Architecture & Changes

### 3.1 Database Schema Additions (3 Tables)
- **`Event` Table**: `id`, `name`, `created_by`, `admin`, `status` (active/completed), `created_at`.
- **`Member` Table**: `event_id`, `user_id`, `invite_email`, `invite_mobile`, `status` (pending/accepted/rejected). *(Will map directly to an existing AIEXPENSER user)*.
- **`Transaction` Table**: Links to the main ledger. `id`, `event_id`, `transaction_id` (reference to main ledger), `paid_by` (user_id).

### 3.2 Backend Implementation (APIs)
- **Event & Member APIs**:
  - `POST /api/events` - Create a new event.
  - `PUT /api/events/:id/status` - Update event status (e.g., complete or reopen). *When completing, the system will calculate final balances and inject P2P debt records into the main ledger.*
  - `POST /api/events/:id/invite` - Send invitations. Validates that the email/mobile belongs to a registered AIEXPENSER user before sending.
  - `POST /api/events/invites/:invite_id/accept` - Accept an invitation.
- **Transaction APIs**:
  - `POST /api/events/:id/transactions` - Add a spend.
    - *Logic*: Check if event is active. Create main ledger entry for the payer. Create a `Transaction` record linking the event and the payer.
- **Live Settlement Calculation API**:
  - `GET /api/events/:id/settlement` - Calculates the balances dynamically on the fly based on the sum of all transactions for the event divided by the total number of accepted members.

### 3.3 Frontend Implementation (shadcn/ui Integration)
The UI will be built using standard `shadcn/ui` components for consistency and accessibility.
- **Bill Split Dashboard**: Uses `Card` components to list events. `Badge` for Active/Completed status.
- **Event View**:
  - **Tabs Navigation**: Uses `Tabs`, `TabsList`, `TabsTrigger`, and `TabsContent`.
  - **Expenses Tab**: Rendered via `Table` or `ScrollArea` for mobile lists. 
  - **Members Tab**: List using `Avatar` and `Button` for invite actions.
  - **Balances Tab**: Visual presentation using `Card`.
- **Add Spend Form**: Rendered in a `Dialog` (Modal) with `Form`, `Input`, `Select`, `DatePicker` (via `Popover` + `Calendar`), and primary `Button`.

### 3.4 UI/UX Design Brief & Stitch Enhancements
We will utilize optimized Stitch Prompts applying the following Design System to guarantee a responsive (Mobile/Tablet/Desktop), premium feel.

**DESIGN SYSTEM (REQUIRED):**
- **Platform**: Web, Mobile-first responsive layout (fluid scaling).
- **Theme**: Dark mode, sleek, professional.
- **Background**: Deep Dark Space (#09090b).
- **Surface**: Frosted glassmorphism panels (translucent `#18181b` with backdrop blur) for `Card` and `Dialog`.
- **Primary Accent**: Indigo (#4f46e5) for CTAs and focus states.
- **Text Primary**: Pure White (#ffffff).
- **Text Secondary**: Muted Gray (#a1a1aa).
- **Status Accents**: Neon Crimson (#f43f5e) for "You Owe" balances; Vibrant Mint (#10b981) for "You Receive".
- **Typography**: Clean sans-serif (Inter/Outfit) prioritizing clear header hierarchy.
- **Micro-Animations**:
  - Smooth slide-up transitions for `Dialog` mounts.
  - Soft drop shadow elevation on `Card` hover states.
  - Number counters that "roll" dynamically during live settlement calculations.

#### Example Stitch Prompt for "Event Detail View"
> A sleek, premium event detail dashboard for a bill split application.
> 
> **DESIGN SYSTEM (REQUIRED):**
> *(Apply the tokens listed above)*
> 
> **Page Structure:**
> 1. **Header:** Title of the event (e.g., "Jaipur Trip"), total spent counter, and a "Complete Event" outline button.
> 2. **Navigation:** A 3-tab layout (Expenses, Members, Balances).
> 3. **Content Area (Expenses active):** A feed of transaction rows. Each row shows the payer's avatar, amount, category icon, and date.
> 4. **Floating Action Button:** A primary Indigo button pinned to bottom-right to "Add Spend" (on mobile), or a top-right button on desktop.

---

## 4. Verification Plan
- **Calculation Accuracy**: Write tests specifically to verify the Live Settlement algorithm against various spending scenarios (e.g., uneven payments among 3+ members).
- **Lifecycle Restrictions**: Verify that attempting to add a transaction to a "completed" event returns a validation error from the backend.
- **P2P Debt Injection**: Complete an event and verify that the calculated balances (e.g., Mukesh owes Ram ₹500) appear accurately in both users' respective P2P Debt tracking sections.
- **Invite Validation**: Ensure attempting to invite an unregistered email/mobile returns an error preventing the action.
