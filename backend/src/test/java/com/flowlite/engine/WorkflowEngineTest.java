package com.flowlite.engine;

import static com.flowlite.support.Flows.flow;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.flowlite.support.Flows;
import com.flowlite.validation.InvalidWorkflowException;
import com.flowlite.workflow.WorkflowDefinition;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class WorkflowEngineTest {

    private final WorkflowEngine engine = Flows.engine();

    @Test
    void followsTheYesBranchWhenTheConditionHolds() {
        ExecutionResult result = engine.execute(Flows.orderApproval(), null);

        assertThat(result.status()).isEqualTo(RunStatus.SUCCEEDED);
        assertThat(result.steps()).extracting(StepResult::nodeId).containsExactly("start", "check", "big", "review");
        assertThat(result.steps()).extracting(StepResult::order).containsExactly(1, 2, 3, 4);
        assertThat(result.traversedEdgeIds()).containsExactly("e-start-check", "e-check-big-true", "e-big-review");
        assertThat(result.outcome()).isEqualTo("Review");
        assertThat(result.error()).isNull();
    }

    @Test
    void followsTheNoBranchForOtherInput() {
        ExecutionResult result = engine.execute(Flows.orderApproval(), Map.of("order", Map.of("id", "SO-2", "total", 40)));

        assertThat(result.steps()).extracting(StepResult::nodeId).containsExactly("start", "check", "small", "approved");
        assertThat(result.steps().get(1).exit()).isEqualTo("false");
        assertThat(result.outcome()).isEqualTo("Approved");
    }

    @Test
    void usesTheStartStepTestInputWhenNoneIsGiven() {
        ExecutionResult result = engine.execute(Flows.orderApproval(), null);

        assertThat(result.logs()).extracting(LogEntry::message).contains("Order SO-1 needs review");
    }

    @Test
    void marksStepsThatDidNotRunAsSkipped() {
        ExecutionResult result = engine.execute(Flows.orderApproval(), null);

        assertThat(result.nodeStatuses()).containsExactlyInAnyOrderEntriesOf(Map.of(
                "start", StepStatus.SUCCEEDED,
                "check", StepStatus.SUCCEEDED,
                "big", StepStatus.SUCCEEDED,
                "review", StepStatus.SUCCEEDED,
                "small", StepStatus.SKIPPED,
                "approved", StepStatus.SKIPPED));
    }

    @Test
    void writesRenderedLogMessagesAtTheirLevel() {
        ExecutionResult result = engine.execute(Flows.orderApproval(), null);

        LogEntry warning = result.logs().stream().filter(log -> "big".equals(log.nodeId())).findFirst().orElseThrow();
        assertThat(warning.level()).isEqualTo(LogLevel.WARN);
        assertThat(warning.message()).isEqualTo("Order SO-1 needs review");
        assertThat(warning.at()).isEqualTo(Flows.CLOCK.instant());
    }

    @Test
    void logsEveryStepInOrder() {
        ExecutionResult result = engine.execute(Flows.orderApproval(), null);

        assertThat(result.logs()).extracting(LogEntry::nodeId).containsExactly("start", "check", "big", "review");
        assertThat(result.logs().get(1).message()).isEqualTo("Yes: order.total is greater than 100 (found 250).");
        assertThat(result.logs().getLast().message()).isEqualTo("Finished with outcome \"Review\".");
    }

    @Test
    void failsTheRunWhenAConditionCannotBeEvaluated() {
        ExecutionResult result = engine.execute(Flows.orderApproval(), Map.of("order", Map.of("id", "SO-3", "total", "n/a")));

        assertThat(result.status()).isEqualTo(RunStatus.FAILED);
        assertThat(result.steps()).extracting(StepResult::status)
                .containsExactly(StepStatus.SUCCEEDED, StepStatus.FAILED);
        assertThat(result.error()).isEqualTo(
                "\"Check check\" failed: Expected a number at \"order.total\" but found \"n/a\".");
        assertThat(result.nodeStatuses()).containsEntry("check", StepStatus.FAILED).containsEntry("big", StepStatus.SKIPPED);
        assertThat(result.logs().getLast().level()).isEqualTo(LogLevel.ERROR);
        assertThat(result.outcome()).isNull();
    }

    @Test
    void failsWhenTheTestedFieldIsMissing() {
        ExecutionResult result = engine.execute(Flows.orderApproval(), Map.of());

        assertThat(result.status()).isEqualTo(RunStatus.FAILED);
        assertThat(result.error()).contains("The input has no value at \"order.total\".");
    }

    @Test
    void warnsWhenAPlaceholderHasNoValue() {
        WorkflowDefinition definition = flow().start("s").log("a", "INFO", "Hello {{user.name}}!").end("e", "Done")
                .edge("s", "a").edge("a", "e").build();

        ExecutionResult result = engine.execute(definition, Map.of());

        assertThat(result.status()).isEqualTo(RunStatus.SUCCEEDED);
        assertThat(result.logs()).extracting(LogEntry::level, LogEntry::message).contains(
                org.assertj.core.groups.Tuple.tuple(LogLevel.INFO, "Hello !"),
                org.assertj.core.groups.Tuple.tuple(LogLevel.WARN, "No input value for user.name; left blank in the message."));
        assertThat(result.steps().get(1).summary()).isEqualTo("Logged with blanks for user.name");
    }

    @Test
    void chainsConditions() {
        WorkflowDefinition definition = flow().start("s")
                .condition("urgent", "ticket.priority", "EQUALS", "urgent")
                .condition("vip", "ticket.plan", "EQUALS", "enterprise")
                .end("paged", "Paged").end("account", "Account team").end("queue", "Queued")
                .edge("s", "urgent").edge("urgent", "paged", "true").edge("urgent", "vip", "false")
                .edge("vip", "account", "true").edge("vip", "queue", "false")
                .build();

        ExecutionResult result = engine.execute(definition, Map.of("ticket", Map.of("priority", "low", "plan", "enterprise")));

        assertThat(result.steps()).extracting(StepResult::nodeId).containsExactly("s", "urgent", "vip", "account");
        assertThat(result.outcome()).isEqualTo("Account team");
    }

    @Test
    void refusesToRunAnInvalidWorkflow() {
        WorkflowDefinition incomplete = flow().start("s").log("a", "INFO", "hi").edge("s", "a").build();

        assertThatThrownBy(() -> engine.execute(incomplete, null))
                .isInstanceOf(InvalidWorkflowException.class)
                .satisfies(error -> assertThat(((InvalidWorkflowException) error).report().hasCode("MISSING_END")).isTrue());
    }

    @Test
    void stopsAtTheStepLimit() {
        NodeHandlerRegistry registry = Flows.registry();
        WorkflowEngine limited = new WorkflowEngine(registry, new com.flowlite.validation.WorkflowValidator(registry),
                new EngineProperties(2), Flows.CLOCK);

        ExecutionResult result = limited.execute(Flows.orderApproval(), null);

        assertThat(result.status()).isEqualTo(RunStatus.FAILED);
        assertThat(result.steps()).hasSize(2);
        assertThat(result.error()).isEqualTo("Stopped after 2 steps.");
    }

    @Test
    void unreachableStepsDoNotRun() {
        WorkflowDefinition definition = flow().start("s").end("e", "Done").log("orphan", "INFO", "never")
                .edge("s", "e").edge("orphan", "e").build();

        ExecutionResult result = engine.execute(definition, Map.of());

        assertThat(result.steps()).extracting(StepResult::nodeId).isEqualTo(List.of("s", "e"));
        assertThat(result.nodeStatuses()).containsEntry("orphan", StepStatus.SKIPPED);
    }
}
