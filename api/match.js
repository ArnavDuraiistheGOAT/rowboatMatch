import { generateText } from "ai";

const MAX_TASK_LENGTH = 1600;
const MAX_AGENTS = 50;
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 8;
const requests = new Map();

function send(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

function rateLimited(ip) {
  const now = Date.now();
  const prior = requests.get(ip) || { start: now, count: 0 };
  if (now - prior.start > WINDOW_MS) {
    prior.start = now;
    prior.count = 0;
  }
  prior.count += 1;
  requests.set(ip, prior);
  for (const [key, value] of requests) {
    if (now - value.start > WINDOW_MS * 2) requests.delete(key);
  }
  return prior.count > MAX_REQUESTS_PER_WINDOW;
}

function parseModelJson(raw) {
  const cleaned = String(raw || "").trim().replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The AI returned an unreadable result.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Use POST for matching." });
  }

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  if (rateLimited(ip)) return send(res, 429, { error: "Too many requests. Wait a minute and try again." });

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { return send(res, 400, { error: "Invalid JSON request." }); }
  }

  const task = typeof body?.task === "string" ? body.task.trim() : "";
  const inputAgents = Array.isArray(body?.agents) ? body.agents : [];
  if (!task || task.length > MAX_TASK_LENGTH) return send(res, 400, { error: "Enter a task between 1 and 1,600 characters." });
  if (!inputAgents.length || inputAgents.length > MAX_AGENTS) return send(res, 400, { error: "Provide between 1 and 50 agents." });

  const agents = inputAgents.map((agent, index) => ({
    id: String(agent?.id ?? index).slice(0, 100),
    name: String(agent?.name ?? "").slice(0, 100),
    description: String(agent?.description ?? "").slice(0, 700),
    skills: Array.isArray(agent?.skills) ? agent.skills.filter(x => typeof x === "string").slice(0, 30).map(x => x.slice(0, 80)) : [],
    tools: Array.isArray(agent?.tools) ? agent.tools.filter(x => typeof x === "string").slice(0, 30).map(x => x.slice(0, 80)) : []
  }));

  if (agents.some(agent => !agent.name.trim())) return send(res, 400, { error: "Every agent needs a name." });
  if (new Set(agents.map(agent => agent.id)).size !== agents.length) return send(res, 400, { error: "Every agent needs a unique ID." });

  const system = `You are AgentMatch, an expert AI agent-selection analyst. Understand the user's task by its meaning and intended outcome, not just literal keyword overlap. Infer the core job, split it into required and preferred capabilities, and compare every supplied agent.

Use ONLY the supplied agent metadata. Do not invent tools, experience, benchmarks, success rates, reliability, speed, or past results. A description mentioning a skill is weaker evidence than an explicit skill or tool. Distinguish essential requirements from optional nice-to-haves.

Score each agent from 0 to 100 based on task relevance, coverage of required capabilities, relevant tools, and strength of evidence in its profile. Set qualified=true only when the profile demonstrates a credible match for the essential requirements. If no agent qualifies, say so plainly. Do not force a winner. It is valid for every agent to be unqualified. If profiles are vague or incomplete, lower confidence.

Return ONLY valid JSON in this exact shape:
{
  "taskUnderstanding": "One concise sentence describing the actual job",
  "requirements": [{"name":"capability","importance":"required"}],
  "qualifiedCount": 0,
  "recommendation": "Short explanation, including whether there is a qualified match",
  "rankings": [{
    "id": "exact supplied ID",
    "score": 0,
    "qualified": false,
    "confidence": "low",
    "matchSummary": "Why this agent does or does not fit",
    "strengths": ["supported strength"],
    "gaps": ["missing or unverified requirement"]
  }]
}
Include exactly one ranking for every supplied agent. Preserve each ID exactly. Sort rankings from highest to lowest score. Keep arrays concise.`;

  const prompt = JSON.stringify({ task, agents });
  try {
    const result = await generateText({
      model: "vercel/auto",
      system,
      prompt,
      maxOutputTokens: 3000,
      temperature: 0.1
    });
    const parsed = parseModelJson(result.text);
    if (!Array.isArray(parsed.rankings)) throw new Error("The AI did not return agent rankings.");
    const supplied = new Set(agents.map(agent => agent.id));
    const normalized = parsed.rankings
      .filter(item => item && supplied.has(String(item.id)))
      .map(item => ({
        id: String(item.id),
        score: Math.max(0, Math.min(100, Math.round(Number(item.score) || 0))),
        qualified: item.qualified === true,
        confidence: ["high", "medium", "low"].includes(item.confidence) ? item.confidence : "low",
        matchSummary: String(item.matchSummary || "").slice(0, 500),
        strengths: Array.isArray(item.strengths) ? item.strengths.filter(x => typeof x === "string").slice(0, 5) : [],
        gaps: Array.isArray(item.gaps) ? item.gaps.filter(x => typeof x === "string").slice(0, 5) : []
      }));
    const seen = new Set(normalized.map(item => item.id));
    for (const agent of agents) {
      if (!seen.has(agent.id)) normalized.push({
        id: agent.id, score: 0, qualified: false, confidence: "low",
        matchSummary: "The AI did not return a valid assessment for this profile.",
        strengths: [], gaps: ["Not evaluated"]
      });
    }
    normalized.sort((a, b) => b.score - a.score);
    return send(res, 200, {
      taskUnderstanding: String(parsed.taskUnderstanding || task).slice(0, 500),
      requirements: Array.isArray(parsed.requirements) ? parsed.requirements.slice(0, 10).map(item => ({
        name: String(item?.name || "").slice(0, 100),
        importance: item?.importance === "preferred" ? "preferred" : "required"
      })) : [],
      qualifiedCount: normalized.filter(item => item.qualified).length,
      recommendation: String(parsed.recommendation || "").slice(0, 700),
      rankings: normalized
    });
  } catch (error) {
    console.error("AgentMatch AI error:", error?.message || error);
    return send(res, 502, { error: "The AI service could not complete this match. Check the Vercel deployment logs and AI Gateway setup." });
  }
}
