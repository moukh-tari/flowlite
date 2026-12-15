package com.flowlite.engine.handler;

import com.flowlite.engine.ExecutionContext;
import com.flowlite.engine.LogLevel;
import com.flowlite.engine.NodeHandler;
import com.flowlite.engine.NodeOutcome;
import com.flowlite.validation.ValidationIssue;
import com.flowlite.workflow.NodeType;
import com.flowlite.workflow.WorkflowNode;
import java.util.List;
import org.springframework.stereotype.Component;

/** Finishes the run and records its outcome, such as "Approved" or "Escalated". */
@Component
public class EndNodeHandler implements NodeHandler {

    public static final String OUTCOME = "outcome";
    static final int MAX_OUTCOME_LENGTH = 80;

    @Override
    public NodeType type() {
        return NodeType.END;
    }

    @Override
    public List<String> exits() {
        return List.of();
    }

    @Override
    public List<ValidationIssue> validateConfig(WorkflowNode node) {
        if (node.text(OUTCOME).length() > MAX_OUTCOME_LENGTH) {
            return List.of(ValidationIssue.nodeError(node.id(), "END_OUTCOME_TOO_LONG",
                    "Outcomes can be up to %d characters.".formatted(MAX_OUTCOME_LENGTH)));
        }
        return List.of();
    }

    @Override
    public NodeOutcome execute(WorkflowNode node, ExecutionContext context) {
        String outcome = node.text(OUTCOME).isEmpty() ? node.displayName() : node.text(OUTCOME);
        context.recordOutcome(outcome);
        context.log(LogLevel.INFO, "Finished with outcome \"" + outcome + "\".");
        return NodeOutcome.stop("Outcome: " + outcome);
    }
}
