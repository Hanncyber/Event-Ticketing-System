const paymentService = require("../services/paymobPaymentService");
const asyncHandler = require("../../shared/utils/asyncHandler");

exports.createPaymobIntent = asyncHandler(async (req, res) => {
    const result = await paymentService.createPaymentIntent(req.user, req.body || {});
    res.status(201).json({ success: true, data: result });
});

exports.paymobWebhook = asyncHandler(async (req, res) => {
    const suppliedHmac = req.query.hmac || req.body?.hmac;
    const result = await paymentService.handleProcessedCallback(req.body, suppliedHmac);
    res.status(200).json({ success: true, data: result });
});

exports.getPaymentStatus = asyncHandler(async (req, res) => {
    const result = await paymentService.getPaymentStatus(req.params.bookingId, req.user._id);
    res.status(200).json({ success: true, data: result });
});
