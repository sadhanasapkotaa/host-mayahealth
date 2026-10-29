# Customer delivery addresses and tracking

The website exposes `/delivery`; the customer mobile app exposes **More → Delivery**. Both use the authenticated API, save addresses in MongoDB, and refresh tracking every 30 seconds. There is no customer checkout or delivery-request submission in this feature.

Customer bearer tokens:

- `GET /delivery/addresses` → `{ addresses, defaultAddressId }`
- `POST /delivery/addresses` → save an address
- `PATCH /delivery/addresses/:id` → edit an address
- `PATCH /delivery/addresses/:id/default` → select the default
- `DELETE /delivery/addresses/:id` → remove an address
- `GET /delivery/orders` → newest 100 delivery orders, with timestamped status history

Address input:

```json
{
  "label": "Home",
  "recipient": "Customer Name",
  "phone": "9800000000",
  "street": "House 12, Ward 3",
  "city": "Kathmandu",
  "landmark": "Near the community hall",
  "instructions": "Call on arrival"
}
```

The first address becomes the default. Deleting the default selects the first remaining address, or clears the default when none remain. Required fields are label, recipient, phone, street and city. Phone accepts a Nepali mobile number with an optional 977 country prefix. Fields are limited to 200 characters; instructions to 500.

Pharmacy integration uses staff bearer tokens. These endpoints are ready for an existing pharmacy system or a future staff UI; this change does not add a pharmacist order-management screen.

- `GET /delivery/staff/members/:memberId/addresses` → choose a customer's saved address
- `POST /delivery/staff/orders` → create a delivery order assigned to the authenticated staff member's pharmacy
- `GET /delivery/staff/orders` → newest 100 orders for that pharmacy
- `PATCH /delivery/staff/orders/:id` → advance tracking for that pharmacy's order

Create order:

```json
{
  "memberId": "customer-member-id",
  "addressId": "saved-address-object-id",
  "pharmacyName": "Maya Pharmacy",
  "items": [{ "name": "Medicine as arranged with pharmacy", "quantity": 1 }]
}
```

Update tracking:

```json
{
  "status": "confirmed",
  "note": "Your pharmacy has confirmed the order.",
  "estimatedDelivery": "2026-10-07T12:00:00+05:45"
}
```

Statuses progress through `placed` → `confirmed` → `preparing` → `out-for-delivery` → `delivered`. Cancellation is allowed while placed, confirmed or preparing. Terminal statuses cannot be changed. Every transition adds an event; concurrent updates return HTTP 409 rather than overwriting newer status. Estimate and note are optional.

Each order saves a delivery-address snapshot. Subsequent address edits or deletion do not modify existing orders. Customer reads and address mutations are scoped to the authenticated member; staff order reads and updates are scoped to the authenticated pharmacy. No courier GPS integration, payment processing, or automatic delivery notification is included.

Verification:

```sh
cd apps/api
node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --watchman=false src/modules/health/delivery.spec.ts
node node_modules/typescript/bin/tsc --noEmit
```

Run the same TypeScript command in `apps/web` and `apps/mobile`. At the repository root, run `node scripts/i18n-catalogs.mjs` to check the English and Nepali catalogs.
