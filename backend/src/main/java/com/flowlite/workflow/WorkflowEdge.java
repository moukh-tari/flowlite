package com.flowlite.workflow;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * A connection from one node to the next. {@code sourceHandle} names the exit
 * the edge leaves from: {@code "true"} or {@code "false"} for a condition, and
 * empty for nodes with a single exit.
 */
public record WorkflowEdge(
        @NotBlank @Size(max = 64) String id,
        @NotBlank @Size(max = 64) String source,
        @NotBlank @Size(max = 64) String target,
        @Size(max = 32) String sourceHandle) {

    public WorkflowEdge {
        sourceHandle = sourceHandle == null ? "" : sourceHandle.strip();
    }
}
