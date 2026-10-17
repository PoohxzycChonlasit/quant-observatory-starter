export const RESEARCH_LAB_DECISION_TRACE_SCHEMA = "qo.research-lab-decision-trace.v1";

export const RESEARCH_LAB_DECISION_REASON_EXPLANATIONS = Object.freeze({
  ENTRY_QUEUED: "The upward SMA crossover occurred while flat; a hypothetical buy was scheduled for the next observed candle open.",
  EXIT_QUEUED: "The downward SMA crossover occurred while long; a hypothetical exit was scheduled for the next observed candle open.",
  ALREADY_LONG: "The upward SMA crossover was observed while a long position was already open; no additional entry was scheduled.",
  ALREADY_FLAT: "The downward SMA crossover was observed while flat; no exit was scheduled.",
  RISK_LIMIT_HALTED: "The drawdown rule had halted new crossover actions; this candidate was recorded but not scheduled.",
  DRAWDOWN_TRIGGERED: "Close-marked portfolio drawdown reached the configured threshold; a hypothetical flatten was scheduled for the next observed candle open.",
});
