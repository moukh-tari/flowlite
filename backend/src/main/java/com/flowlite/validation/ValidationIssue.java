package com.flowlite.validation;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * A problem found in a workflow. {@code nodeId} or {@code edgeId} point at the
 * element the editor should highlight; both are null for workflow-wide issues.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ValidationIssue(Severity severity, String code, String message, String nodeId, String edgeId) {

    public static ValidationIssue error(String code, String message) {
        return new ValidationIssue(Severity.ERROR, code, message, null, null);
    }

    public static ValidationIssue nodeError(String nodeId, String code, String message) {
        return new ValidationIssue(Severity.ERROR, code, message, nodeId, null);
    }

    public static ValidationIssue nodeWarning(String nodeId, String code, String message) {
        return new ValidationIssue(Severity.WARNING, code, message, nodeId, null);
    }

    public static ValidationIssue edgeError(String edgeId, String code, String message) {
        return new ValidationIssue(Severity.ERROR, code, message, null, edgeId);
    }
}
