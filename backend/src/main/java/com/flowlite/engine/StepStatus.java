package com.flowlite.engine;

public enum StepStatus {
    SUCCEEDED,
    FAILED,
    /** The run never reached this node, for example the branch not taken. */
    SKIPPED
}
