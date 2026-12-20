import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock3, Ticket, XCircle } from "lucide-react";
import { getPaymobPaymentStatus } from "../services/bookingService";
import { getErrorMessage } from "../services/api";

export default function PaymentResult() {
  const [searchParams] = useSearchParams();
  const bookingId = searchParams.get("bookingId");
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState("");
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    let active = true;
    let timer;
    let attempts = 0;

    const poll = async () => {
      if (!bookingId) {
        setError("The payment return URL is missing its booking reference.");
        return;
      }
      try {
        const result = await getPaymobPaymentStatus(bookingId);
        if (!active) return;
        setPayment(result);
        setError("");

        const terminal = ["paid", "failed", "expired", "paid_late"].includes(result.paymentStatus);
        if (terminal) return;
      } catch (requestError) {
        if (active) setError(getErrorMessage(requestError, "Could not check payment status."));
      }

      attempts += 1;
      if (active && attempts < 40) {
        timer = setTimeout(poll, 2500);
      } else if (active) {
        setTimedOut(true);
      }
    };

    poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [bookingId]);

  const status = payment?.paymentStatus;
  const paid = status === "paid";
  const failed = status === "failed" || status === "expired";
  const late = status === "paid_late";

  return (
    <div className="container page" style={{ maxWidth: 760 }}>
      <div className="card card-shadow">
        {paid ? (
          <>
            <CheckCircle2 size={42} color="var(--success, #16a34a)" />
            <div className="page-eyebrow">Payment confirmed</div>
            <h1 className="page-title">You&apos;re going!</h1>
            <div className="alert-success">Paymob confirmed your payment. Your booking is confirmed and your tickets are ready.</div>
            <p><strong>Booking ID:</strong> <span className="font-mono">{payment.bookingId}</span></p>
            <p><strong>Amount:</strong> {Number(payment.amount).toLocaleString()} {payment.currency}</p>
            <div style={{ marginTop: "1rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <Link to="/tickets" className="btn btn-primary"><Ticket size={15} />View My Tickets</Link>
              <Link to="/bookings" className="btn btn-secondary">My Bookings</Link>
            </div>
          </>
        ) : late ? (
          <>
            <XCircle size={42} color="#dc2626" />
            <div className="page-eyebrow">Payment needs review</div>
            <h1 className="page-title">We received a late payment notification</h1>
            <div className="alert-error">Your ticket reservation expired before Paymob confirmed payment. Do not retry the payment. Contact support for a refund or manual reconciliation.</div>
            <Link to="/bookings" className="btn btn-secondary">My Bookings</Link>
          </>
        ) : failed ? (
          <>
            <XCircle size={42} color="#dc2626" />
            <div className="page-eyebrow">Payment not completed</div>
            <h1 className="page-title">Your payment was not confirmed</h1>
            <div className="alert-error">{payment.failureReason || "The payment failed or the reservation expired. No tickets were issued."}</div>
            <Link to="/events" className="btn btn-primary">Browse Events</Link>
          </>
        ) : (
          <>
            <Clock3 size={42} color="var(--accent)" />
            <div className="page-eyebrow">Checking with Paymob</div>
            <h1 className="page-title">Waiting for payment confirmation</h1>
            <p className="text-muted">We are waiting for Paymob&apos;s secure server callback. Do not refresh or pay again while this check is running.</p>
            {payment?.bookingId && <p><strong>Booking ID:</strong> <span className="font-mono">{payment.bookingId}</span></p>}
            {error && <div className="alert-error">{error}</div>}
            {timedOut && <div className="alert-error">We have not received confirmation yet. Check My Bookings in a moment. Do not make a second payment until you check the payment status.</div>}
            <Link to="/bookings" className="btn btn-secondary">Check My Bookings</Link>
          </>
        )}
      </div>
    </div>
  );
}
