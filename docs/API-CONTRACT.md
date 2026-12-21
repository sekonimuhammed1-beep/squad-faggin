SQUAD FAGGIN – API CONTRACT

Project: Intelligent Inventory & Business Assistant
Version: 1.0
Status: Initial Development

1. Architecture

- Frontend: React + Vite + Tailwind CSS
- Backend: Node.js + Express
- Database: Supabase PostgreSQL
- AI Service: Python + FastAPI
- Frontend Deployment: Vercel
- Backend Deployment: Render

2. API Base URLs

- Backend: "/api"
- AI Service: Internal backend-to-AI communication only.

3. Authentication

All protected endpoints require:

"Authorization: Bearer <access_token>"

Endpoints:

- POST "/api/auth/register"
- POST "/api/auth/login"
- POST "/api/auth/logout"
- GET "/api/auth/me"

4. Business Profile

- GET "/api/business"
- POST "/api/business"
- PUT "/api/business"

5. Products & Inventory

- GET "/api/products"
- POST "/api/products"
- GET "/api/products/:id"
- PUT "/api/products/:id"
- DELETE "/api/products/:id"
- GET "/api/inventory"
- POST "/api/inventory/adjustments"

6. Sales

- GET "/api/sales"
- POST "/api/sales"
- GET "/api/sales/:id"

A successful sale must automatically deduct the sold quantity from inventory using an atomic database operation.

7. Purchases

- GET "/api/purchases"
- POST "/api/purchases"

A successful purchase must update inventory quantities and record the stock movement.

8. Analytics

- GET "/api/analytics/overview"
- GET "/api/analytics/sales-trends"
- GET "/api/analytics/top-products"
- GET "/api/analytics/stock-alerts"

9. AI Assistant

- POST "/api/ai/ask"
- GET "/api/ai/insights"
- GET "/api/ai/restock-recommendations"

The AI must use verified business data. It must never invent revenue, profit, sales or stock figures.

10. Standard Response Format

Success:

{
"success": true,
"data": {},
"message": "Request completed successfully"
}

Error:

{
"success": false,
"message": "Description of the error"
}

11. Development Rules

1. All protected endpoints must verify the user's access token.
2. Users must only access their own business data.
3. Validate all incoming data.
4. Keep sensitive keys on the server.
5. Document API changes.
6. Coordinate endpoint changes with the integration lead.
7. Use consistent error handling.

12. Important Integration Rule

The frontend, backend and AI developers must follow this contract.

Any changes to endpoints or response structures must be communicated and documented before integration.