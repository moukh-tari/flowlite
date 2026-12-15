package com.flowlite.validation;

import java.util.List;

public record ValidationReport(boolean valid, int errorCount, int warningCount, List<ValidationIssue> issues) {

    public static ValidationReport of(List<ValidationIssue> issues) {
        int errors = (int) issues.stream().filter(issue -> issue.severity() == Severity.ERROR).count();
        return new ValidationReport(errors == 0, errors, issues.size() - errors, List.copyOf(issues));
    }

    public boolean hasCode(String code) {
        return issues.stream().anyMatch(issue -> issue.code().equals(code));
    }
}
