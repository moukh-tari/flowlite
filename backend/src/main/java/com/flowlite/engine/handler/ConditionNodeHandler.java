package com.flowlite.engine.handler;

import com.flowlite.engine.ExecutionContext;
import com.flowlite.engine.LogLevel;
import com.flowlite.engine.NodeHandler;
import com.flowlite.engine.NodeOutcome;
import com.flowlite.engine.expression.ConditionOperator;
import com.flowlite.engine.expression.ValuePaths;
import com.flowlite.validation.ValidationIssue;
import com.flowlite.workflow.NodeType;
import com.flowlite.workflow.WorkflowNode;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Component;

/** Tests one field of the input and continues through its Yes or No exit. */
@Component
public class ConditionNodeHandler implements NodeHandler {

    public static final String FIELD = "field";
    public static final String OPERATOR = "operator";
    public static final String VALUE = "value";

    @Override
    public NodeType type() {
        return NodeType.CONDITION;
    }

    @Override
    public List<String> exits() {
        return List.of("true", "false");
    }

    @Override
    public List<ValidationIssue> validateConfig(WorkflowNode node) {
        List<ValidationIssue> issues = new ArrayList<>();
        String name = node.displayName();
        String field = node.text(FIELD);
        if (field.isEmpty()) {
            issues.add(ValidationIssue.nodeError(node.id(), "CONDITION_FIELD_MISSING",
                    "\"%s\" needs a field to check.".formatted(name)));
        } else if (!ValuePaths.isValid(field)) {
            issues.add(ValidationIssue.nodeError(node.id(), "CONDITION_FIELD_INVALID",
                    "\"%s\" is not a valid field path. Use dots between names, like order.total.".formatted(field)));
        }

        Optional<ConditionOperator> operator = ConditionOperator.parse(node.text(OPERATOR));
        if (operator.isEmpty()) {
            issues.add(ValidationIssue.nodeError(node.id(), "CONDITION_OPERATOR_MISSING",
                    "\"%s\" needs a comparison.".formatted(name)));
            return issues;
        }
        String value = node.text(VALUE);
        if (operator.get().needsValue() && value.isEmpty()) {
            issues.add(ValidationIssue.nodeError(node.id(), "CONDITION_VALUE_MISSING",
                    "\"%s\" needs a value to compare against.".formatted(name)));
        } else if (operator.get().numeric() && ConditionOperator.toNumber(value).isEmpty()) {
            issues.add(ValidationIssue.nodeError(node.id(), "CONDITION_VALUE_NOT_NUMBER",
                    "\"%s\" compares numbers, so its value must be a number.".formatted(name)));
        }
        return issues;
    }

    @Override
    public NodeOutcome execute(WorkflowNode node, ExecutionContext context) {
        String field = node.text(FIELD);
        ConditionOperator operator = ConditionOperator.parse(node.text(OPERATOR)).orElseThrow();
        String expected = node.text(VALUE);
        Optional<Object> actual = ValuePaths.resolve(context.input(), field);

        boolean result = operator.evaluate(field, actual, expected);

        String test = operator.needsValue()
                ? "%s %s %s".formatted(field, operator.phrase(), expected)
                : "%s %s".formatted(field, operator.phrase());
        String found = actual.map(value -> " (found " + value + ")").orElse(" (no value)");
        String summary = (result ? "Yes: " : "No: ") + test + found;
        context.log(LogLevel.INFO, summary + ".");
        return NodeOutcome.branch(result, summary);
    }
}
