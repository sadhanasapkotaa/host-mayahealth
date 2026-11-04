# Delivery addresses and tracking

Web `/delivery`, mobile More → Delivery. Authenticated API, MongoDB, tracking refreshes every 30 s. No checkout, no courier GPS, payments or auto-notifications. No pharmacist order UI; staff endpoints are for pharmacy systems.

## Customer (bearer token)

- `GET /delivery/addresses` → `{ addresses, defaultAddressId }`
- `POST /delivery/addresses`
- `PATCH /delivery/addresses/:id`
- `PATCH /delivery/addresses/:id/default`
- `DELETE /delivery/addresses/:id`
- `GET /delivery/orders` → newest 100, with status history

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

- Required: label, recipient, phone, street, city. Max 200 chars; instructions 500.
- Phone: Nepali mobile, optional 977 prefix.
- First address = default. Deleting default → first remaining, or none.

## Staff (bearer token, scoped to staff's pharmacy)

- `GET /delivery/staff/members/:memberId/addresses`
- `POST /delivery/staff/orders`
- `GET /delivery/staff/orders` → newest 100
- `PATCH /delivery/staff/orders/:id`

```json
{
  "memberId": "customer-member-id",
  "addressId": "saved-address-object-id",
  "pharmacyName": "Maya Pharmacy",
  "items": [{ "name": "Medicine as arranged with pharmacy", "quantity": 1 }]
}
```

```json
{
  "status": "confirmed",
  "note": "optional",
  "estimatedDelivery": "2026-10-07T12:00:00+05:45"
}
```

- Status: `placed` → `confirmed` → `preparing` → `out-for-delivery` → `delivered`.
- Cancel allowed in placed/confirmed/preparing. Terminal states immutable.
- Each transition adds an event. Concurrent update = 409.
- Orders snapshot the address; later edits/deletes don't touch them.

## Verify

```sh
cd apps/api
node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --watchman=false src/modules/health/delivery.spec.ts
node node_modules/typescript/bin/tsc --noEmit   # also in apps/web, apps/mobile
node scripts/i18n-catalogs.mjs                  # repo root
```
