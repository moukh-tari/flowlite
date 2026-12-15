package com.flowlite.validation;

public enum Severity {
    /** Blocks running the workflow. */
    ERROR,
    /** Worth fixing, but the workflow can still run. */
    WARNING
}
