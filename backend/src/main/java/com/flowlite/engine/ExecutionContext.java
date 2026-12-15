package com.flowlite.engine;

import java.time.Clock;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/**
 * State shared by the nodes of one run: the input data, the log, and the
 * outcome recorded by the end node.
 */
public final class ExecutionContext {

    private final Map<String, Object> input;
    private final Clock clock;
    private final List<LogEntry> logs = new ArrayList<>();
    private String currentNodeId;
    private String outcome;

    public ExecutionContext(Map<String, Object> input, Clock clock) {
        this.input = Collections.unmodifiableMap(input);
        this.clock = clock;
    }

    public Map<String, Object> input() {
        return input;
    }

    public void log(LogLevel level, String message) {
        logs.add(new LogEntry(clock.instant(), level, currentNodeId, message));
    }

    public void recordOutcome(String outcome) {
        this.outcome = outcome;
    }

    String outcome() {
        return outcome;
    }

    List<LogEntry> logs() {
        return List.copyOf(logs);
    }

    void enterNode(String nodeId) {
        this.currentNodeId = nodeId;
    }
}
