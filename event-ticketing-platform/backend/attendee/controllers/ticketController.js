const ticketService = require("../services/ticketService");
const asyncHandler = require("../../shared/utils/asyncHandler");

// GET /api/tickets/me
exports.getMyTickets = asyncHandler(async (req, res) => {
    const tickets = await ticketService.getMyTickets(req.user._id, req.query);

    res.status(200).json({
        success: true,
        data: {
            tickets,
        },
    });
});

// GET /api/tickets/:ticketId
exports.getTicketById = asyncHandler(async (req, res) => {
    const ticket = await ticketService.getTicketById(
        req.params.ticketId,
        req.user
    );

    res.status(200).json({
        success: true,
        data: {
            ticket,
        },
    });
});
