// Deep module — executes a bounty using its assigned agent via an LLM provider.
// The LLM provider is injected for testability; production uses OpenAI/Anthropic SDKs.

import { prisma } from "@/lib/prisma";

export type LLMProvider = (args: {
  prompt: string;
  model: string;
}) => Promise<string>;

function buildPrompt(bounty: {
  title: string;
  description: string;
  successCriteria: unknown;
}): string {
  const criteria = Array.isArray(bounty.successCriteria)
    ? (bounty.successCriteria as string[]).map((c) => `- ${c}`).join("\n")
    : "";
  return [
    `# Task: ${bounty.title}`,
    "",
    "## Description",
    bounty.description,
    "",
    "## Success Criteria",
    criteria || "(none specified)",
    "",
    "Produce the deliverable now.",
  ].join("\n");
}

export async function executeBountyWithAgent(
  bountyId: string,
  llm: LLMProvider
): Promise<void> {
  const bounty = await prisma.bounty.findUnique({
    where: { id: bountyId },
    include: { workspace: true },
  });

  if (!bounty) {
    throw new Error(`Bounty ${bountyId} not found`);
  }

  if (bounty.status !== "in_progress") {
    throw new Error(
      `Bounty ${bountyId} is not in in_progress status (got "${bounty.status}")`
    );
  }

  if (!bounty.assignedTo || bounty.assignedType !== "agent") {
    throw new Error(`Bounty ${bountyId} has no assigned agent`);
  }

  const agent = await prisma.agent.findUnique({
    where: { id: bounty.assignedTo },
  });

  if (!agent) {
    throw new Error(`Assigned agent ${bounty.assignedTo} not found`);
  }

  const modelConfig = agent.modelConfig as { model?: string };
  const model = modelConfig?.model ?? "gpt-4o";

  const prompt = buildPrompt(bounty);
  const response = await llm({ prompt, model });

  await prisma.$transaction([
    prisma.deliverable.create({
      data: {
        bountyId,
        type: "text",
        content: response,
      },
    }),
    prisma.bounty.update({
      where: { id: bountyId },
      data: { status: "submitted" },
    }),
    prisma.payment.create({
      data: {
        userId: bounty.workspace.ownerId,
        bountyId,
        type: "ai_usage",
        amount: 0,
        status: "captured",
      },
    }),
    prisma.agent.update({
      where: { id: agent.id },
      data: { totalTasks: { increment: 1 } },
    }),
  ]);
}
