package com.flowlite.engine;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Everything a run produced. {@code nodeStatuses} has an entry for every node
 * in the workflow, so clients can colour the whole graph without working out
 * which nodes were skipped.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ExecutionResult(
        RunStatus status,
        Instant startedAt,
        double durationMs,
        String outcome,
        String error,
        List<StepResult> steps,
        Map<String, StepStatus> nodeStatuses,
        List<String> traversedEdgeIds,
        List<LogEntry> logs) {
}
