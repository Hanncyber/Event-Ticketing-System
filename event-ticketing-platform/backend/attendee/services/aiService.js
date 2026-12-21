const AppError = require("../../shared/utils/AppError");

const BASE_URL = (
    process.env.GEMINI_BASE_URL ||
    "https://generativelanguage.googleapis.com/v1beta"
).replace(/\/+$/, "");

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 30000;
const MAX_OUTPUT_TOKENS = Number(process.env.AI_MAX_OUTPUT_TOKENS) || 700;

function convertMessagesToGemini(messages) {
    const systemText = messages
        .filter((item) => item.role === "system")
        .map((item) => item.content)
        .join("\n\n")
        .trim();

    const contents = messages
        .filter((item) => item.role !== "system")
        .map((item) => ({
            role: item.role === "assistant" ? "model" : "user",
            parts: [{ text: String(item.content ?? "") }],
        }))
        .filter((item) => item.parts[0].text.trim());

    return {
        ...(systemText
            ? { systemInstruction: { parts: [{ text: systemText }] } }
            : {}),
        contents,
        generationConfig: {
            temperature: 0.2,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
        },
    };
}

exports.generateChatCompletion = async (messages) => {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new AppError(
            "Gemini is not configured. Add GEMINI_API_KEY to backend/.env.",
            503,
            "AI_NOT_CONFIGURED"
        );
    }

    if (!Array.isArray(messages) || messages.length === 0) {
        throw new AppError(
            "Valid AI messages are required.",
            400,
            "AI_INVALID_MESSAGES"
        );
    }

    const requestBody = convertMessagesToGemini(messages);
    if (requestBody.contents.length === 0) {
        throw new AppError(
            "At least one user message is required.",
            400,
            "AI_INVALID_MESSAGES"
        );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        const response = await fetch(
            `${BASE_URL}/models/${encodeURIComponent(MODEL)}:generateContent`,
            {
                method: "POST",
                signal: controller.signal,
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey,
                },
                body: JSON.stringify(requestBody),
            }
        );

        const responseText = await response.text();
        let payload;

        try {
            payload = responseText ? JSON.parse(responseText) : {};
        } catch {
            throw new AppError(
                "Gemini returned an unreadable response.",
                502,
                "AI_INVALID_RESPONSE"
            );
        }

        if (!response.ok) {
            const providerMessage =
                payload?.error?.message || `HTTP ${response.status}`;

            console.error(
                `[AI] Gemini request failed (${response.status}):`,
                providerMessage
            );

            if (response.status === 400) {
                throw new AppError(
                    `Gemini rejected the request: ${providerMessage}`,
                    502,
                    "AI_BAD_REQUEST"
                );
            }

            if (response.status === 401 || response.status === 403) {
                throw new AppError(
                    "Gemini rejected the API key or this project does not have access to the selected model. Check the key and AI Studio project.",
                    503,
                    "AI_AUTH_OR_ACCESS_ERROR"
                );
            }

            if (response.status === 429) {
                throw new AppError(
                    "Gemini free-tier quota or rate limit reached. Check the project's AI Studio Rate Limits page and try again after it resets.",
                    429,
                    "AI_RATE_LIMITED"
                );
            }

            if (response.status === 503 || response.status === 504) {
                throw new AppError(
                    "Gemini is temporarily overloaded. Please retry in a moment.",
                    503,
                    "AI_PROVIDER_BUSY"
                );
            }

            throw new AppError(
                "Gemini is temporarily unavailable. Please try again.",
                502,
                "AI_PROVIDER_ERROR"
            );
        }

        const candidate = payload?.candidates?.[0];
        const result = (candidate?.content?.parts || [])
            .map((part) => part.text || "")
            .join("")
            .trim();

        if (!result) {
            const blockReason = payload?.promptFeedback?.blockReason;
            throw new AppError(
                blockReason
                    ? `Gemini could not process this request (${blockReason}).`
                    : "Gemini returned an empty response. Please try again.",
                502,
                "AI_EMPTY_RESPONSE"
            );
        }

        return result;
    } catch (error) {
        if (error instanceof AppError) throw error;

        if (error.name === "AbortError") {
            throw new AppError(
                `Gemini did not respond within ${Math.round(TIMEOUT_MS / 1000)} seconds. Try again, or check the provider status and network connection.`,
                504,
                "AI_TIMEOUT"
            );
        }

        console.error("[AI] Gemini network error:", error.message);
        throw new AppError(
            "Could not connect to Gemini. Check the backend network connection and try again.",
            503,
            "AI_UNAVAILABLE"
        );
    } finally {
        clearTimeout(timeout);
    }
};
