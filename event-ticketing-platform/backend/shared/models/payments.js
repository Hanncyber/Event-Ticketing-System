const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
    {
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true,
            unique: true,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true,
            index: true,
        },
        provider: {
            type: String,
            enum: ["paymob"],
            default: "paymob",
            required: true,
        },
        status: {
            type: String,
            enum: ["pending", "paid", "failed", "expired", "paid_late", "refunded"],
            default: "pending",
            index: true,
        },
        amountCents: {
            type: Number,
            required: true,
            min: 1,
        },
        currency: {
            type: String,
            default: "EGP",
            enum: ["EGP"],
        },
        specialReference: {
            type: String,
            required: true,
            unique: true,
        },
        paymobIntentionId: {
            type: String,
            default: null,
        },
        paymobOrderId: {
            type: String,
            default: null,
        },
        paymobTransactionId: {
            type: String,
            default: null,
        },
        expiresAt: {
            type: Date,
            required: true,
            index: true,
        },
        paidAt: {
            type: Date,
            default: null,
        },
        refundedAt: {
            type: Date,
            default: null,
        },
        failureReason: {
            type: String,
            default: "",
            maxlength: 300,
        },
        needsManualRefund: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

paymentSchema.index(
    { paymobOrderId: 1 },
    { unique: true, partialFilterExpression: { paymobOrderId: { $type: "string" } } }
);
paymentSchema.index(
    { paymobTransactionId: 1 },
    { unique: true, partialFilterExpression: { paymobTransactionId: { $type: "string" } } }
);
paymentSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.model("Payment", paymentSchema);
