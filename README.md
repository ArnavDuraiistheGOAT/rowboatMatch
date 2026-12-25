# AgentMatch

AI-powered matching that interprets a task's intent, extracts its requirements, and compares them with the available agent profiles.

## How it works

1. The browser sends the task and agent metadata to the server-side `/api/match` function.
2. The AI interprets the task, identifies required and preferred capabilities, and assesses every supplied agent.
3. AgentMatch shows scores, evidence-based strengths, missing requirements, confidence, and whether any agent actually qualifies.
4. If nobody qualifies, AgentMatch says so instead of forcing a recommendation.

## Deploy

This project requires Vercel because GitHub Pages cannot run the secure server-side AI endpoint.

1. Import `ArnavDuraiistheGOAT/rowboatMatch` into Vercel.
2. Deploy with the repository root as the project root. No build command is needed.
3. Vercel deployments can authenticate to AI Gateway using their project OIDC token. If the deployment does not have OIDC access enabled, configure `AI_GATEWAY_API_KEY` as a Vercel Environment Variable. Never put that key in `app.js`, HTML, GitHub, or a public JSON file.
4. Redeploy after changing environment variables.

The backend uses Vercel AI Gateway's `vercel/auto` model routing. AI requests may incur model usage charges; check current free-credit and pricing information before using it regularly.

## Local development

Install dependencies and run `vercel dev` from the project root. Local AI requests need an `AI_GATEWAY_API_KEY` in a local `.env.local` file. Keep that file untracked.

## Agent data

The included agents are illustrative sample profiles. Import JSON with this format:

```json
{"agents":[{"id":"security-agent","name":"Application Security Agent","description":"Audits web applications and backend services.","skills":["application security","API security","authentication"],"tools":["code review","static analysis"]}]}
```

Imports remain in the browser and are sent to the matching endpoint only when the user submits a task. Do not import secrets, private user data, or credentials.

## Security and limitations

- AI matching is an informed assessment of the supplied profiles, not proof of agent performance.
- Reliability and completion speed are not fabricated; they require real, comparable execution metrics.
- The API validates input, limits task and directory sizes, and applies a best-effort per-instance rate limit.
- The AI credential is used server-side only.
- This version does not connect to Rowboat. It only compares agents supplied by the user.
- Never commit `.env.local`, API keys, Rowboat tokens, or private agent data.
