package com.flowlite.validation;

/** Thrown when a workflow is asked to run but still has validation errors. */
public class InvalidWorkflowException extends RuntimeException {

    private final ValidationReport report;

    public InvalidWorkflowException(ValidationReport report) {
        super("The workflow has %d problem(s) to fix before it can run.".formatted(report.errorCount()));
        this.report = report;
    }

    public ValidationReport report() {
        return report;
    }
}
