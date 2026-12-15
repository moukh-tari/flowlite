package com.flowlite.workflow;

/**
 * The kinds of step a workflow can contain. Each type has exactly one
 * {@link com.flowlite.engine.NodeHandler} that knows how to validate and run it.
 */
public enum NodeType {
    START,
    CONDITION,
    LOG,
    END
}
