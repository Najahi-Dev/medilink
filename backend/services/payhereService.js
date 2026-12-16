const crypto = require("crypto");
const AppError = require("../utils/AppError");
const settings = require("./settingsService");

// PayHere Checkout API (https://support.payhere.lk/api-&-mobile-sdk/checkout-api).
//
// 1. Checkout: the frontend POSTs an HTML form to PayHere with fields from `checkoutFields`,
//    including `hash` = UPPER(MD5(merchant_id + order_id + amount + currency + UPPER(MD5(secret)))).
// 2. Notify: PayHere POSTs application/x-www-form-urlencoded to notify_url, signed with
//    md5sig = UPPER(MD5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + UPPER(MD5(secret)))).
//    Only this server-to-server call may mark a payment as paid — never the browser return_url.

const md5Upper = (value) => crypto.createHash("md5").update(value).digest("hex").toUpperCase();

const config = () => {
  // System settings (S8 Payments), falling back to .env.
  const merchantId = settings.get("payments.payhereMerchantId");
  const merchantSecret = settings.get("payments.payhereMerchantSecret");
  if (!merchantId || !merchantSecret) {
    throw new AppError("Online payments are not configured", 503, "PAYMENTS_NOT_CONFIGURED");
  }
  const live = settings.get("payments.payhereMode") === "live";
  const frontendUrl = ((process.env.FRONTEND_URL || "").split(",").map((s) => s.trim()).find(Boolean) || "http://localhost:3000").replace(/\/+$/, "");
  const backendPort = process.env.PORT || 5000;
  const fallbackNotify = !live && process.env.NODE_ENV !== "production"
    ? `http://localhost:${backendPort}/api/v1/payments/payhere/notify`
    : "";
  return {
    merchantId,
    merchantSecret,
    checkoutUrl: live ? "https://www.payhere.lk/pay/checkout" : "https://sandbox.payhere.lk/pay/checkout",
    returnUrl: settings.get("payments.payhereReturnUrl") || `${frontendUrl}/patient/payments/return`,
    cancelUrl: settings.get("payments.payhereCancelUrl") || `${frontendUrl}/patient/payments/cancelled`,
    notifyUrl: settings.get("payments.payhereNotifyUrl") || fallbackNotify,
    defaultCity: settings.get("payments.payhereDefaultCity") || "Colombo",
  };
};

/** PayHere expects the amount with exactly two decimals and no thousands separator. */
const formatAmount = (amount) => Number(amount).toFixed(2);

const checkoutHash = ({ merchantId, merchantSecret }, orderId, amount, currency) =>
  md5Upper(`${merchantId}${orderId}${formatAmount(amount)}${currency}${md5Upper(merchantSecret)}`);

const splitName = (name = "") => {
  const parts = name.trim().split(/\s+/);
  return { first: parts[0] || "Patient", last: parts.slice(1).join(" ") || "-" };
};

/** Fields for the PayHere checkout form. */
const checkoutFields = ({ orderId, amount, currency, items, patient, clinic }) => {
  const cfg = config();
  if (!cfg.returnUrl || !cfg.cancelUrl || !cfg.notifyUrl) {
    throw new AppError("PayHere return, cancel and notify URLs are not configured", 503, "PAYMENTS_NOT_CONFIGURED");
  }
  const { first, last } = splitName(patient.name);
  return {
    checkoutUrl: cfg.checkoutUrl,
    fields: {
      merchant_id: cfg.merchantId,
      return_url: cfg.returnUrl,
      cancel_url: cfg.cancelUrl,
      notify_url: cfg.notifyUrl,
      order_id: orderId,
      items,
      currency,
      amount: formatAmount(amount),
      first_name: first,
      last_name: last,
      email: patient.email || "",
      phone: patient.mobile || "",
      address: clinic?.address || "Sri Lanka",
      city: cfg.defaultCity,
      country: "Sri Lanka",
      hash: checkoutHash(cfg, orderId, amount, currency),
    },
  };
};

/** Verify a notify_url callback. Returns the parsed notification or throws. */
const verifyNotification = (body) => {
  const cfg = config();
  const required = ["merchant_id", "order_id", "payhere_amount", "payhere_currency", "status_code", "md5sig"];
  for (const key of required) {
    if (typeof body?.[key] !== "string" || !body[key]) throw new AppError(`Missing ${key}`, 400, "PAYHERE_INVALID");
  }
  if (body.merchant_id !== cfg.merchantId) throw new AppError("Unknown merchant", 400, "PAYHERE_INVALID");
  const expected = md5Upper(
    `${body.merchant_id}${body.order_id}${body.payhere_amount}${body.payhere_currency}${body.status_code}${md5Upper(cfg.merchantSecret)}`,
  );
  const received = Buffer.from(body.md5sig.toUpperCase());
  const wanted = Buffer.from(expected);
  if (received.length !== wanted.length || !crypto.timingSafeEqual(received, wanted)) {
    throw new AppError("Invalid PayHere signature", 401, "PAYHERE_INVALID_SIGNATURE");
  }
  return {
    orderId: body.order_id,
    paymentId: body.payment_id,
    amount: body.payhere_amount,
    currency: body.payhere_currency,
    statusCode: Number(body.status_code),
    method: body.method,
  };
};

/** PayHere status_code → our Payment.status. */
const paymentStatusFor = (statusCode) => {
  if (statusCode === 2) return "paid";
  if (statusCode === 0) return "pending";
  if (statusCode === -3) return "refunded"; // chargeback
  return "failed"; // -1 cancelled, -2 failed
};

module.exports = { checkoutFields, verifyNotification, paymentStatusFor, formatAmount, checkoutHash, md5Upper };
