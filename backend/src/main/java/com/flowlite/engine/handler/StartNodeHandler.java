package com.flowlite.engine.handler;

import com.flowlite.engine.ExecutionContext;
import com.flowlite.engine.LogLevel;
import com.flowlite.engine.NodeHandler;
import com.flowlite.engine.NodeOutcome;
import com.flowlite.validation.ValidationIssue;
import com.flowlite.workflow.NodeType;
import com.flowlite.workflow.WorkflowNode;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Entry point of a workflow. Its optional {@code input} setting holds the
 * test data used when a run does not supply its own.
 */
@Component
public class StartNodeHandler implements NodeHandler {

    public static final String INPUT = "input";

    @Override
    public NodeType type() {
        return NodeType.START;
    }

    @Override
    public List<String> exits() {
        return List.of(NodeOutcome.DEFAULT_EXIT);
    }

    @Override
    public List<ValidationIssue> validateConfig(WorkflowNode node) {
        Object input = node.config().get(INPUT);
        if (input != null && !(input instanceof Map<?, ?>)) {
            return List.of(ValidationIssue.nodeError(node.id(), "START_INPUT_NOT_OBJECT",
                    "Test input must be a JSON object, for example {\"order\": {\"total\": 120}}."));
        }
        return List.of();
    }

    @Override
    public NodeOutcome execute(WorkflowNode node, ExecutionContext context) {
        int fields = context.input().size();
        String summary = fields == 1 ? "Started with 1 input field" : "Started with %d input fields".formatted(fields);
        context.log(LogLevel.INFO, summary + ".");
        return NodeOutcome.next(summary);
    }

    /** The test input stored on a start node, or an empty object. */
    @SuppressWarnings("unchecked")
    public static Map<String, Object> testInput(WorkflowNode start) {
        return start.config().get(INPUT) instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
    }
}
