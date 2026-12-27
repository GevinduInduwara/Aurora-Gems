# Aurora Jewelleries

Online shop for jewellery and loose gemstones.

- `backend/`: Node.js, Express, MongoDB
- `frontend/`: React, Vite

## Run it locally

Needs Node 20.19+ and MongoDB running on port 27017.

```bash
# Terminal 1
cd backend
npm install
cp .env.example .env     # first time only: then set JWT_SECRET and ADMIN_PASSWORD
npm run seed             # sample products and the admin account
npm run dev              # http://localhost:5050

# Terminal 2
cd frontend
npm install
npm run dev              # http://localhost:5173
```

Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`, then open `/admin`.

Run the backend tests with `npm test` in `backend/`. They use a temporary database and delete it afterwards.

## Settings

Everything is in `backend/.env`; `.env.example` explains each value. Restart the backend after a change.

- **Shop details:** name, email, phone, address, currency, delivery fee, free delivery limit.
- **Payments:** a method appears at checkout only once it is configured. Card payments use PayHere, bank transfer needs `BANK_DETAILS`, and cash on delivery can be turned off.
- **Email:** without SMTP settings, emails are printed in the backend terminal.

The shop name is also in `frontend/index.html`, for search engines.

## How it works

- Money is stored as whole cents. LKR 1,500.00 is `150000`.
- The backend recalculates prices at checkout and reserves stock in one step, so a one-off gem cannot be sold twice.
- Unpaid card orders are cancelled after one hour and their stock is released.
- A card order is marked paid only by a signed message from PayHere to `API_URL/api/payments/payhere/notify`. PayHere cannot reach `localhost`, so testing this needs a public address.
- "Record refund" in the admin only keeps a record. Send the money through PayHere or the bank.
- Products without photos show a 3D picture based on their type, metal, cut and stone colour, and can be turned around on the product page. Uploading a photo replaces it.
- Ready-made 3D pictures are in `frontend/public/stills/`, listed in `frontend/src/lib/stills.json`. Any other combination is rendered in the visitor's browser.
- The 3D code is in `frontend/src/three/`. It loads separately, pauses when off screen and lowers its resolution on slow devices. Visitors who ask their device for less motion get still pictures.

## Going live

1. Run `npm run build` in `frontend/`. The backend then serves the website too, on one address.
2. In `backend/.env`, set `NODE_ENV=production`, a new `JWT_SECRET`, the live `MONGODB_URI`, and both `CLIENT_URL` and `API_URL` to the public https address. Behind a proxy, set `TRUST_PROXY=1`.
3. Start it with `npm start` in `backend/`.
4. Keep `backend/uploads/` on permanent storage and back it up with the database. It holds the product photos.
5. Replace the sample products (SKUs starting with `SAMPLE-`).
