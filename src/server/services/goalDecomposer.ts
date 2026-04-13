// Deep module — decomposes a natural-language goal into a structured bounty plan
// using an LLM. The LLM provider is injected for testability.

import type { LLMProvider } from "./agentExecutor";

export type BountyTrack = "ai" | "human";
export type BountyCategory =
  | "marketing"
  | "engineering"
  | "design"
  | "ops"
  | "finance"
  | "sales";

export type ProposedBounty = {
  title: string;
  description: string;
  track: BountyTrack;
  category: BountyCategory;
  budget?: number;
  estimatedDays: number;
  successCriteria: string[];
};

const SYSTEM_PROMPT = `You are a startup operations planner. Break a high-level goal into 3-7 concrete bounties.

Assign each bounty:
- track: "ai" for routine/repeatable work, "human" for creative/strategic work
- category: one of marketing, engineering, design, ops, finance, sales
- estimatedDays: realistic estimate
- budget (human track only): fair market USD rate
- successCriteria: 2-4 measurable outcomes

Respond with ONLY valid JSON in this exact shape:
{
  "bounties": [
    {
      "title": "...",
      "description": "...",
      "track": "ai" | "human",
      "category": "marketing" | ...,
      "budget": number (human only),
      "estimatedDays": number,
      "successCriteria": ["..."]
    }
  ]
}`;

function extractJson(raw: string): string {
  // Strip markdown code fences if present
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fenced) return fenced[1];

  // Otherwise find the first { ... } JSON block
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace < firstBrace) {
    throw new Error(`LLM response contained no JSON: ${raw.slice(0, 100)}...`);
  }
  return raw.slice(firstBrace, lastBrace + 1);
}

export async function decomposeGoal(
  goalDescription: string,
  llm: LLMProvider
): Promise<ProposedBounty[]> {
  const prompt = `${SYSTEM_PROMPT}\n\n## Goal\n${goalDescription}`;

  const response = await llm({ prompt, model: "gpt-4o" });
  const json = extractJson(response);

  let parsed: { bounties?: unknown };
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new Error(`LLM response was not valid JSON: ${(e as Error).message}`);
  }

  if (!parsed.bounties || !Array.isArray(parsed.bounties)) {
    throw new Error("LLM response missing 'bounties' array");
  }

  return parsed.bounties as ProposedBounty[];
}
