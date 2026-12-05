# SmartRoom (MERN)

## Run
Terminal 1:
  cd backend
  npm install
  npm run dev        -> "MongoDB connected" + "Server running on port 5000"

Terminal 2:
  cd frontend
  npm install
  npm run dev        -> http://localhost:5173

## Payment modes
- Demo (default): PAYMENT_MODE=demo in backend/.env. No account needed. No real money moves.
- Razorpay test: put RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (test keys) in backend/.env,
  set PAYMENT_MODE=razorpay, restart the backend.
  The backend verifies the Razorpay signature; the frontend alone never marks a payment PAID.
