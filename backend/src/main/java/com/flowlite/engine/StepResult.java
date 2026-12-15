package com.flowlite.engine;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.flowlite.workflow.NodeType;

/**
 * One executed node. {@code order} starts at 1; {@code exit} is the exit the
 * node left through, if any.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record StepResult(
        int order,
        String nodeId,
        NodeType type,
        String label,
        StepStatus status,
        String exit,
        String summary,
        double durationMs) {
}
