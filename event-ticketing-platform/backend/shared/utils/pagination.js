const AppError = require("./AppError");

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 100;
const POSITIVE_INT_REGEX = /^\d+$/;

const parsePositiveInt = (rawValue, fieldName) => {
    const strValue = String(rawValue).trim();

    if (!POSITIVE_INT_REGEX.test(strValue)) {
        throw new AppError(
            `${fieldName} must be a positive integer`,
            400,
            "VALIDATION_ERROR"
        );
    }

    const parsed = Number(strValue);

    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        throw new AppError(
            `${fieldName} must be a positive integer`,
            400,
            "VALIDATION_ERROR"
        );
    }

    return parsed;
};

// Parse ?page=&limit= from req.query and return { page, limit, skip }
const parsePagination = (query = {}, options = {}) => {
    const defaultLimit = options.defaultLimit ?? DEFAULT_LIMIT;
    const maxLimit = options.maxLimit ?? MAX_LIMIT;

    const page =
        query.page === undefined || query.page === ""
            ? DEFAULT_PAGE
            : parsePositiveInt(query.page, "page");

    const limit =
        query.limit === undefined || query.limit === ""
            ? defaultLimit
            : parsePositiveInt(query.limit, "limit");

    if (limit > maxLimit) {
        throw new AppError(
            `limit must be at most ${maxLimit}`,
            400,
            "VALIDATION_ERROR"
        );
    }

    const skip = (page - 1) * limit;

    return { page, limit, skip };
};

// Build consistent pagination metadata for list responses
const buildPaginationMeta = (page, limit, total) => {
    return {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
    };
};

module.exports = {
    parsePagination,
    buildPaginationMeta
};
