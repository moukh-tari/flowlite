package com.flowlite.engine;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

/** A line in the run log. {@code nodeId} is null for messages from the engine itself. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record LogEntry(Instant at, LogLevel level, String nodeId, String message) {
}
