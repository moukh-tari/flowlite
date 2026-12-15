package com.flowlite.engine.handler;

import com.flowlite.engine.ExecutionContext;
import com.flowlite.engine.LogLevel;
import com.flowlite.engine.NodeHandler;
import com.flowlite.engine.NodeOutcome;
import com.flowlite.engine.expression.TemplateRenderer;
import com.flowlite.engine.expression.ValuePaths;
import com.flowlite.validation.ValidationIssue;
import com.flowlite.workflow.NodeType;
import com.flowlite.workflow.WorkflowNode;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Component;

/** Writes a message to the run log. {@code {{path}}} placeholders are filled from the input. */
@Component
public class LogNodeHandler implements NodeHandler {

    public static final String MESSAGE = "message";
    public static final String LEVEL = "level";
    static final int MAX_MESSAGE_LENGTH = 500;

    @Override
    public NodeType type() {
        return NodeType.LOG;
    }

    @Override
    public List<String> exits() {
        return List.of(NodeOutcome.DEFAULT_EXIT);
    }

    @Override
    public List<ValidationIssue> validateConfig(WorkflowNode node) {
        List<ValidationIssue> issues = new ArrayList<>();
        String message = node.text(MESSAGE);
        if (message.isEmpty()) {
            issues.add(ValidationIssue.nodeError(node.id(), "LOG_MESSAGE_MISSING",
                    "\"%s\" needs a message to write.".formatted(node.displayName())));
        } else if (message.length() > MAX_MESSAGE_LENGTH) {
            issues.add(ValidationIssue.nodeError(node.id(), "LOG_MESSAGE_TOO_LONG",
                    "Messages can be up to %d characters.".formatted(MAX_MESSAGE_LENGTH)));
        }
        for (String path : TemplateRenderer.placeholders(message)) {
            if (!ValuePaths.isValid(path)) {
                issues.add(ValidationIssue.nodeError(node.id(), "LOG_PLACEHOLDER_INVALID",
                        "{{%s}} is not a valid placeholder. Use a field path like {{order.id}}.".formatted(path)));
            }
        }
        if (!node.text(LEVEL).isEmpty() && parseLevel(node.text(LEVEL)) == null) {
            issues.add(ValidationIssue.nodeError(node.id(), "LOG_LEVEL_INVALID",
                    "Level must be INFO, WARN or ERROR."));
        }
        return issues;
    }

    @Override
    public NodeOutcome execute(WorkflowNode node, ExecutionContext context) {
        LogLevel level = parseLevel(node.text(LEVEL));
        TemplateRenderer.Rendered rendered = TemplateRenderer.render(node.text(MESSAGE), context.input());
        context.log(level == null ? LogLevel.INFO : level, rendered.text());
        if (rendered.missingPaths().isEmpty()) {
            return NodeOutcome.next("Logged: " + rendered.text());
        }
        String missing = String.join(", ", rendered.missingPaths());
        context.log(LogLevel.WARN, "No input value for " + missing + "; left blank in the message.");
        return NodeOutcome.next("Logged with blanks for " + missing);
    }

    private static LogLevel parseLevel(String level) {
        if (level.isEmpty()) {
            return null;
        }
        try {
            return LogLevel.valueOf(level.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException unknown) {
            return null;
        }
    }
}
