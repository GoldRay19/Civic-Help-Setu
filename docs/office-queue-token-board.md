# Local Government Office Queue and Token Information Board (#1109)

## Included
- Search office, locality and service-counter information.
- Separate static/manual guidance from authority-provided live queue feeds.
- Treat missing hours, lunch closures, holidays, appointment requirements and access attributes as unverified.
- Require an attributable source URL and verification date before displaying guidance as verified.
- Provide a browser-local visit checklist with print and copy actions.

## Data integrity
The included sample office is fictional and is clearly marked as a demonstration placeholder. No waiting time or token position is generated. A connected authority feed must be fresh (five-minute window) before it can be labelled live. The board never reserves a token or appointment.

## Navigation
The route is discovered by the LearnRoutes registry: `/learn/office-queue-token-board`. It appears in the Learn tools index automatically.

## Test
`npx vitest run src/features/nsoc26-1109-office-queue-board/officeQueueBoardService.test.js`
