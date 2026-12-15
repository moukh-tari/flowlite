package com.flowlite.engine;

import com.flowlite.validation.ValidationIssue;
import com.flowlite.workflow.NodeType;
import com.flowlite.workflow.WorkflowNode;
import java.util.List;

/**
 * Everything the platform needs to know about one node type.
 *
 * <p>To add a node type: add a value to {@link NodeType} and register a Spring
 * bean implementing this interface. The validator and the engine pick it up
 * from {@link NodeHandlerRegistry}; neither needs to change.
 */
public interface NodeHandler {

    NodeType type();

    /**
     * Names of the exits this node offers. Single-exit nodes return
     * {@link NodeOutcome#DEFAULT_EXIT}; a condition returns {@code "true"} and
     * {@code "false"}; an end node returns none.
     */
    List<String> exits();

    /** Human-readable name of an exit, used in validation messages. */
    default String exitLabel(String exit) {
        return switch (exit) {
            case "true" -> "Yes";
            case "false" -> "No";
            default -> "next";
        };
    }

    /** Checks the node's own settings. Graph-level rules live in the validator. */
    List<ValidationIssue> validateConfig(WorkflowNode node);

    /**
     * Runs the node.
     *
     * @throws NodeExecutionException when the node cannot complete with the given data
     */
    NodeOutcome execute(WorkflowNode node, ExecutionContext context);
}
