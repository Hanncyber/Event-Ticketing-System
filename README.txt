FOMO AI — Gemini + event-review summary fix

PATCH CONTENTS
- backend/attendee/services/aiService.js: switches the current OpenRouter client to the Gemini Developer API.
- backend/attendee/services/aiAssistantService.js: adds a dedicated review-summary intent that queries the Review collection, computes exact overall rating statistics, and asks Gemini to summarise the latest written comments only.
- backend/attendee/controllers/aiController.js: forwards the optional eventId from the request.
- frontend/attendee/src/services/aiService.js: sends eventId to the backend.
- frontend/attendee/src/components/AskFomo.jsx: sends the current event ID from /events/:eventId, offers a review-summary suggestion on event detail pages, and shows a review-specific loading label.
- frontend/attendee/src/layouts/AttendeeLayout.jsx and styles/ai-assistant.css: installs the floating assistant UI.
- backend/.env.example: documents Gemini configuration. This patch does NOT contain your real .env file or any credentials.

IMPORTANT SECURITY
The Gemini key shown in the screenshot must be revoked in Google AI Studio. Create a fresh key and keep it only in event-ticketing-platform/backend/.env as GEMINI_API_KEY. Never put it in frontend/.env or commit it to Git. Remove the old OPENROUTER_* values from backend/.env after switching.

BACKEND .env
GEMINI_API_KEY=YOUR_NEW_GEMINI_API_KEY
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
GEMINI_MODEL=gemini-3.5-flash-lite
AI_TIMEOUT_MS=30000
AI_MAX_OUTPUT_TOKENS=700

HOW REVIEW SUMMARIES WORK
1. Open an event details page at /events/:eventId.
2. Open Ask FOMO and select “Summarise this event's attendee reviews”, or type “Summarise the reviews”.
3. The frontend sends the visible event's MongoDB ID with the request.
4. Backend loads that event's Review records, aggregates all ratings, and sends up to the 50 latest written comments to Gemini.
5. Exact rating statistics are calculated by MongoDB/backend, not invented by Gemini. Gemini only summarises the supplied written comments.
6. If there are no reviews or no written comments, the backend returns a specific explanation and does not ask Gemini to invent a summary.

TEST
From event-ticketing-platform/backend:
  npm run dev

From event-ticketing-platform/frontend/attendee:
  npm run dev

Open an event details page, then use Ask FOMO. Try:
  Summarise the reviews

Direct API test (replace EVENT_ID with a real event ObjectId):
  curl -i -X POST http://localhost:5050/api/ai/ask \
    -H 'Content-Type: application/json' \
    -d '{"message":"Summarise the reviews","history":[],"eventId":"EVENT_ID"}'

Expected success response:
  {"success":true,"data":{"reply":"...event title, exact average and review count, written-feedback themes...","events":[]}}

If the endpoint returns a timeout, check the backend terminal log and the Gemini AI Studio Rate Limits page. A 429 is a quota/rate-limit response, a 403/401 is key/project access, and a 503 is temporary provider capacity; these are now returned as distinct API errors rather than all being shown as a timeout.
