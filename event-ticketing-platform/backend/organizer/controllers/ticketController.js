
const ticketService = require("../services/ticketService");
const asyncHandler = require("../../shared/utils/asyncHandler");

// Check in an attendee using their QR code
exports.checkIn = asyncHandler(async (req, res) => {

    // Get information from the request
    const { qrCode, eventId } = req.body;

    // Get organizer ID from authenticated user
    const organizerId = req.user._id;

    // Call the service
    const ticket = await ticketService.checkInTicket({
        qrCode,
        eventId,
        organizerId
    });

    // Return successful response
    res.status(200).json({
        success: true,
        data: {
            message: "Ticket checked in",
            ticket: {
                _id: ticket._id,
                ticketType: ticket.ticketType,
                qrCode: ticket.qrCode,
                status: ticket.status
            }
        }
    });
});
