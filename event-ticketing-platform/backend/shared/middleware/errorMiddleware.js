// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    let status = err.statusCode || err.status || 500;
    let code = err.code || "INTERNAL_ERROR";
    let message = err.message;

    if (err.name === "ValidationError") {            
        status = 400;
        code = "VALIDATION_ERROR";
        message = Object.values(err.errors).map((e) => e.message).join(", ");
    } else if (err.code === 11000) {                
        status = 409;
        code = "DUPLICATE";
        message = `${Object.keys(err.keyValue || {}).join(", ")} already exists`;
    } else if (err.name === "CastError") {           
        status = 400;
        code = "INVALID_ID";
        message = `Invalid ${err.path}`;
    } else if (err.name === "TokenExpiredError") {
        status = 401;
        code = "TOKEN_EXPIRED";
        message = "Token expired";
    } else if (err.name === "NotBeforeError") {
        status = 401;
        code = "TOKEN_NOT_ACTIVE";
        message = "Token not active yet";
    } else if (err.name === "JsonWebTokenError") {
        status = 401;
        code = "TOKEN_INVALID";
        message = "Invalid token";
    } else if (err.type === "entity.parse.failed") {
        status = 400;
        code = "INVALID_JSON";
        message = "Malformed JSON body";
    } else if (err.type === "entity.too.large") {
        status = 413;
        code = "PAYLOAD_TOO_LARGE";
        message = "Request body too large";
    }

    if (status === 500) {
        console.error(err);
        if (process.env.NODE_ENV === "production") message = "Something went wrong";
    }

    const response = { success: false, message, code };
    if (code === "VALIDATION_ERROR" && Array.isArray(err.errors)) {
        response.errors = err.errors;
    }

    res.status(status).json(response);
};
