import assert from "node:assert/strict"
import test from "node:test"
import {
  fmtCost,
  fmtCtx,
  getContextUsage,
  getTask,
  isFree,
  pickBest,
  scoreModel,
  type ModelEntry,
} from "../tui.tsx"
import {
  isFree as isFreeV2,
  getContextUsage as getContextUsageV2,
  getTask as getTaskV2,
  isReasoningModel,
  modelCost,
  scoreModel as scoreModelV2,
} from "../v2/tui.tsx"

function make(overrides: Partial<ModelEntry> & Pick<ModelEntry, "id">): ModelEntry {
  const base: ModelEntry = {
    id: overrides.id,
    name: overrides.id,
    score: 0.5,
    costScore: 0.5,
    combinedScore: 0.5,
    knowledge: "2025-01",
    ctx: 128_000,
    reasoning: false,
    cost: { input: 1, output: 2 },
    provider: "opencode",
    ctxTier: 1,
  }
  return { ...base, ...overrides }
}

test("fmtCtx formats millions, thousands, and small values", () => {
  assert.equal(fmtCtx(1_000_000), "1M")
  assert.equal(fmtCtx(128_000), "128k")
  assert.equal(fmtCtx(999), "999")
})

test("fmtCost handles free, paired, and missing prices", () => {
  assert.equal(fmtCost({ input: 0, output: 0 }), "free")
  assert.equal(fmtCost({ input: 0.14, output: 0.28 }), "$0.14/$0.28/1M")
  assert.equal(fmtCost({ input: 0.005 }), "$0.005/1M in")
  assert.equal(fmtCost(null), "")
})

test("isFree requires every known cost field to be zero", () => {
  assert.equal(isFree({ cost: { input: 0, output: 0, cache_read: 0 } }), true)
  assert.equal(isFree({ cost: { input: 1, output: 0 } }), false)
  assert.equal(isFree({}), false)
})

test("scoreModel rewards context, release recency, and free pricing", () => {
  const free = scoreModel(
    { cost: { input: 0, output: 0 }, limit: { context: 1_000_000 }, knowledge: "2025-01" },
    "opencode",
  )
  const paid = scoreModel(
    { cost: { input: 1, output: 3 }, limit: { context: 128_000 }, knowledge: "2025-01" },
    "opencode",
  )
  const go = scoreModel({ limit: { context: 128_000 } }, "opencode-go")

  assert.equal(free.costScore, 1)
  assert.equal(free.ctx, 1_000_000)
  assert.equal(free.knowledge, "2025-01")
  assert.ok(free.score > paid.score)
  assert.ok(free.combinedScore > paid.combinedScore)
  assert.ok(Math.abs(go.costScore - 1 / 1.2) < 1e-9)
})

test("getTask classifies context pressure and prompt intent", () => {
  assert.equal(getTask("hello", 200_000), "long context")
  assert.equal(getTask("quick one-line typo", 0), "speed")
  assert.equal(getTask("prove this algorithm", 0), "reasoning")
  assert.equal(getTask("implement a function", 0), "code")
  assert.equal(getTask("hello", 0), "general")
})

test("context usage includes output, reasoning, and cache tokens", () => {
  const usage = {
    input: 30_000,
    output: 2_000,
    reasoning: 1_000,
    cache: { read: 120_000, write: 1_000 },
  }
  const total = 154_000

  assert.equal(getContextUsage(usage), total)
  assert.equal(getContextUsageV2(usage), total)
  assert.equal(getTask("continue", getContextUsage(usage)), "long context")
  assert.equal(getTaskV2("continue", getContextUsageV2(usage)), "long context")
})

test("pickBest applies the task filters before ranking", () => {
  const speed = pickBest("speed", [
    make({ id: "openai/gpt", combinedScore: 0.9 }),
    make({ id: "openai/flash", combinedScore: 0.4 }),
  ])
  assert.equal(speed?.id, "openai/flash")

  const reasoning = pickBest("reasoning", [
    make({ id: "openai/plain", combinedScore: 0.9 }),
    make({ id: "openai/thinker", combinedScore: 0.4, reasoning: true }),
  ])
  assert.equal(reasoning?.id, "openai/thinker")

  const code = pickBest("code", [
    make({ id: "openai/general", combinedScore: 0.9 }),
    make({ id: "openai/coder", combinedScore: 0.4 }),
  ])
  assert.equal(code?.id, "openai/coder")
})

test("pickBest prefers the highest qualifying context tier", () => {
  const list = [
    make({ id: "small", ctx: 200_000, ctxTier: 1, combinedScore: 0.9 }),
    make({ id: "big", ctx: 1_000_000, ctxTier: 0, combinedScore: 0.2 }),
  ]

  assert.equal(pickBest("long context", list)?.id, "big")
  assert.equal(pickBest("general", list)?.id, "big")
})

test("pickBest ranks by combined score within the same context tier", () => {
  const list = [
    make({ id: "cheap", ctxTier: 1, combinedScore: 0.8 }),
    make({ id: "expensive", ctxTier: 1, combinedScore: 0.3 }),
  ]
  assert.equal(pickBest("general", list)?.id, "cheap")
  assert.equal(pickBest("speed", []), null)
})

test("V2 modelCost picks the untiered price and normalizes cache", () => {
  const tiers = [
    {
      tier: { type: "context" as const, size: 200_000 },
      input: 2,
      output: 4,
      cache: { read: 0.2, write: 1 },
    },
    { input: 1, output: 2, cache: { read: 0.1, write: 0.5 } },
  ]

  assert.deepEqual(modelCost(tiers), {
    input: 1,
    output: 2,
    cache: { read: 0.1, write: 0.5 },
  })
  assert.equal(modelCost(tiers[0]).input, 2)
})

test("V2 isFree requires every cost tier to be zero", () => {
  const zero = { input: 0, output: 0, cache: { read: 0, write: 0 } }
  const paid = { ...zero, input: 1 }

  assert.equal(isFreeV2({ cost: [zero] }), true)
  assert.equal(isFreeV2({ cost: [zero, paid] }), false)
  assert.equal(isFreeV2({ cost: [] }), false)
})

test("V2 isReasoningModel uses capability/compatibility, not variants", () => {
  assert.equal(isReasoningModel({ capabilities: { reasoning: true } }), true)
  assert.equal(isReasoningModel({ capabilities: { reasoning: { supported: true } } }), true)
  assert.equal(isReasoningModel({ compatibility: { reasoningField: "reasoning_content" } }), true)
  assert.equal(isReasoningModel({ compatibility: { requireReasoning: true } }), true)
  assert.equal(isReasoningModel({ reasoning: true }), true)
  assert.equal(isReasoningModel({ variants: [{ id: "high" }] }), false)
  assert.equal(isReasoningModel({ capabilities: { reasoning: false }, variants: [{ id: "high" }] }), false)
})

test("V2 scoreModel normalizes array cost and millisecond release time", () => {
  const score = scoreModelV2(
    {
      cost: [{ input: 0, output: 0, cache: { read: 0, write: 0 } }],
      limit: { context: 1_000_000 },
      time: { released: Date.UTC(2025, 0, 15) },
    },
    "opencode",
  )

  assert.equal(score.costScore, 1)
  assert.equal(score.knowledge, "2025-01")
  assert.equal(score.ctx, 1_000_000)
})
