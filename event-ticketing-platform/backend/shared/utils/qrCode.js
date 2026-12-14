const crypto = require("crypto");

const QR_PREFIX = "TKT-";
const QR_CODE_REGEX = /^TKT-[A-F0-9]{16}$/;

// Generate a unique, hard-to-guess ticket QR code (e.g. "TKT-A9F3C1E2B4D87610")
const generateQrCode = () => {
    const randomPart = crypto.randomBytes(8).toString("hex").toUpperCase();
    return `${QR_PREFIX}${randomPart}`;
};

// Clean up scanner/user input before validation or database lookup
const normalizeQrCode = (qrCode) => {
    if (typeof qrCode !== "string") {
        return "";
    }

    return qrCode.trim().toUpperCase();
};

// Check if a QR code matches our expected "TKT-<16 hex chars>" format
const isValidQrCode = (qrCode) => {
    return QR_CODE_REGEX.test(normalizeQrCode(qrCode));
};

module.exports = {
    generateQrCode,
    normalizeQrCode,
    isValidQrCode
};
