package com.flowlite.workflow;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.flowlite.engine.RunStatus;
import java.time.Instant;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record WorkflowSummary(
        Long id,
        String name,
        String description,
        int stepCount,
        Instant updatedAt,
        RunStatus lastRunStatus,
        Instant lastRunAt) {
}
