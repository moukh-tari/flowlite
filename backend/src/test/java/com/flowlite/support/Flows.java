package com.flowlite.support;

import com.flowlite.engine.EngineProperties;
import com.flowlite.engine.NodeHandlerRegistry;
import com.flowlite.engine.WorkflowEngine;
import com.flowlite.engine.handler.ConditionNodeHandler;
import com.flowlite.engine.handler.EndNodeHandler;
import com.flowlite.engine.handler.LogNodeHandler;
import com.flowlite.engine.handler.StartNodeHandler;
import com.flowlite.validation.WorkflowValidator;
import com.flowlite.workflow.NodeType;
import com.flowlite.workflow.Position;
import com.flowlite.workflow.WorkflowDefinition;
import com.flowlite.workflow.WorkflowEdge;
import com.flowlite.workflow.WorkflowNode;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Builders for workflows and the engine, without starting Spring. */
public final class Flows {

    public static final Clock CLOCK = Clock.fixed(Instant.parse("2026-03-02T09:30:00Z"), ZoneOffset.UTC);

    private Flows() {
    }

    public static NodeHandlerRegistry registry() {
        return new NodeHandlerRegistry(List.of(
                new StartNodeHandler(), new ConditionNodeHandler(), new LogNodeHandler(), new EndNodeHandler()));
    }

    public static WorkflowValidator validator() {
        return new WorkflowValidator(registry());
    }

    public static WorkflowEngine engine() {
        NodeHandlerRegistry registry = registry();
        return new WorkflowEngine(registry, new WorkflowValidator(registry), new EngineProperties(500), CLOCK);
    }

    public static Builder flow() {
        return new Builder();
    }

    /** start -> condition(order.total > 100) -> yes: log WARN -> end "Review" / no: log -> end "Approved". */
    public static WorkflowDefinition orderApproval() {
        return flow()
                .start("start", Map.of("order", Map.of("id", "SO-1", "total", 250)))
                .condition("check", "order.total", "GREATER_THAN", "100")
                .log("big", "WARN", "Order {{order.id}} needs review")
                .end("review", "Review")
                .log("small", "INFO", "Order {{order.id}} approved")
                .end("approved", "Approved")
                .edge("start", "check")
                .edge("check", "big", "true")
                .edge("big", "review")
                .edge("check", "small", "false")
                .edge("small", "approved")
                .build();
    }

    public static final class Builder {
        private final List<WorkflowNode> nodes = new ArrayList<>();
        private final List<WorkflowEdge> edges = new ArrayList<>();

        public Builder node(String id, NodeType type, String label, Map<String, Object> config) {
            nodes.add(new WorkflowNode(id, type, label, new Position(0, 0), config));
            return this;
        }

        public Builder start(String id) {
            return node(id, NodeType.START, "Start", Map.of());
        }

        public Builder start(String id, Map<String, Object> input) {
            return node(id, NodeType.START, "Start", Map.of("input", input));
        }

        public Builder condition(String id, String field, String operator, String value) {
            Map<String, Object> config = new LinkedHashMap<>();
            config.put("field", field);
            config.put("operator", operator);
            if (value != null) {
                config.put("value", value);
            }
            return node(id, NodeType.CONDITION, "Check " + id, config);
        }

        public Builder log(String id, String level, String message) {
            return node(id, NodeType.LOG, "Log " + id, Map.of("level", level, "message", message));
        }

        public Builder end(String id, String outcome) {
            return node(id, NodeType.END, "End " + id, Map.of("outcome", outcome));
        }

        public Builder edge(String source, String target) {
            return edge(source, target, "");
        }

        public Builder edge(String source, String target, String handle) {
            String id = "e-" + source + "-" + target + (handle.isEmpty() ? "" : "-" + handle);
            edges.add(new WorkflowEdge(id, source, target, handle));
            return this;
        }

        public Builder edgeWithId(String id, String source, String target, String handle) {
            edges.add(new WorkflowEdge(id, source, target, handle));
            return this;
        }

        public WorkflowDefinition build() {
            return new WorkflowDefinition(nodes, edges);
        }
    }
}
