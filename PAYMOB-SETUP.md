# FOMO + Paymob (TEST mode)

This patch adds Paymob Hosted Unified Checkout to the attendee flow. It is intentionally locked to `PAYMOB_MODE=test`.

## Required Paymob credentials

Keep all credentials in `event-ticketing-platform/backend/.env` only. Never put them in Vite variables or commit the `.env` file.

- `PAYMOB_SECRET_KEY`: Test Secret Key (server only)
- `PAYMOB_PUBLIC_KEY`: Test Public Key (safe to send to the hosted checkout URL)
- `PAYMOB_INTEGRATION_ID`: numeric **test Card integration ID** from Paymob Dashboard → Payment Integrations
- `PAYMOB_HMAC_SECRET`: HMAC Secret from Paymob Dashboard → API Keys / credentials
- `PAYMOB_NOTIFICATION_URL`: public HTTPS URL to the backend webhook
- `PAYMOB_REDIRECTION_URL`: browser return URL, locally `http://localhost:5174/payment/result`

Paymob requires the integration ID to match the mode of the Secret Key. This initial patch supports one card integration ID; wallets need their own test integration ID(s) and an extension to `payment_methods`.

## Backend `.env`

Add these entries without removing your existing MongoDB, JWT, or Gemini settings:

```env
PAYMOB_MODE=test
PAYMOB_BASE_URL=https://accept.paymob.com
PAYMOB_CHECKOUT_URL=https://eg.checkout.paymob.com/
PAYMOB_SECRET_KEY=
PAYMOB_PUBLIC_KEY=
PAYMOB_HMAC_SECRET=
PAYMOB_INTEGRATION_ID=
PAYMOB_NOTIFICATION_URL=https://YOUR-NGROK-HOST.ngrok-free.app/api/payments/paymob/webhook
PAYMOB_REDIRECTION_URL=http://localhost:5174/payment/result
PAYMOB_RESERVATION_MINUTES=30
```

The patch adds placeholders to `backend/.env.example`; it does not overwrite `backend/.env`.

## Local callback tunnel

Paymob must reach your webhook over the public internet. Run this in a third terminal:

```bash
ngrok http 5050
```

Copy the HTTPS forwarding URL and append:

`/api/payments/paymob/webhook`

Set that full URL as `PAYMOB_NOTIFICATION_URL`, then restart the backend. If the ngrok URL changes, update the variable and restart again.

## Start the app

Terminal 1:

```bash
cd event-ticketing-platform/backend
npm run dev
```

Terminal 2:

```bash
cd event-ticketing-platform/frontend/attendee
npm run dev
```

Open `http://localhost:5174`, log in as an attendee, select a paid ticket, enter a phone number with country code, and click the Paymob button. The browser redirects to Paymob's hosted checkout.

## What happens

1. Backend recomputes the ticket price from MongoDB; it never trusts prices sent by the browser.
2. Backend reserves ticket capacity and creates a `pending` booking and `pending` payment record.
3. Backend creates a Paymob Intention using `Authorization: Token <PAYMOB_SECRET_KEY>` and returns only the hosted checkout URL.
4. Paymob posts a transaction-processed callback to the public webhook. The backend verifies HMAC, Paymob order ID, integration ID, EGP amount, and test mode.
5. Only after a verified successful callback does the backend confirm the booking and issue QR tickets.
6. Failed or expired payments cancel the pending booking and release reserved inventory.
7. A successful callback arriving after expiry is recorded as `paid_late` for manual refund/reconciliation; tickets are not issued automatically.

The browser redirect is only for user experience. It is not accepted as proof of payment. Payment status is read from FOMO's backend.

## Test safely

- Use only Paymob sandbox/test keys, test integration ID, and test cards from Paymob's official test credentials page.
- Do not use a real card for this test integration.
- Verify that before the processed callback, the booking is `pending` and there are no tickets.
- After successful test callback, verify booking becomes `confirmed`, payment becomes `paid`, and QR tickets exist.
- After a failed payment, verify booking becomes `cancelled`, payment becomes `failed`, and event `ticketTypes[].sold` returns to its previous value.

## API endpoints

- `POST /api/payments/paymob/intention` — authenticated attendee; creates a pending booking and intention.
- `POST /api/payments/paymob/webhook` — public Paymob processed callback; HMAC verified.
- `GET /api/payments/:bookingId/status` — authenticated booking owner; reads payment status.

`POST /api/bookings` is restricted to free bookings so paid tickets cannot bypass Paymob and get QR codes without payment.
