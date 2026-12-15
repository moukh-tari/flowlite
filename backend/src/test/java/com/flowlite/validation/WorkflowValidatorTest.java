package com.flowlite.validation;

import static com.flowlite.support.Flows.flow;
import static org.assertj.core.api.Assertions.assertThat;

import com.flowlite.support.Flows;
import com.flowlite.workflow.NodeType;
import com.flowlite.workflow.WorkflowDefinition;
import java.util.Map;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class WorkflowValidatorTest {

    private final WorkflowValidator validator = Flows.validator();

    private ValidationReport validate(WorkflowDefinition definition) {
        return validator.validate(definition);
    }

    private static ValidationIssue issue(ValidationReport report, String code) {
        return report.issues().stream().filter(i -> i.code().equals(code)).findFirst()
                .orElseThrow(() -> new AssertionError("Expected " + code + " in " + report.issues()));
    }

    @Test
    void acceptsCompleteWorkflow() {
        ValidationReport report = validate(Flows.orderApproval());

        assertThat(report.valid()).isTrue();
        assertThat(report.issues()).isEmpty();
    }

    @Test
    void emptyWorkflowAsksForAStartStep() {
        ValidationReport report = validate(WorkflowDefinition.empty());

        assertThat(report.valid()).isFalse();
        assertThat(report.issues()).extracting(ValidationIssue::code).containsExactly("EMPTY_WORKFLOW");
    }

    @Nested
    class StartAndEnd {

        @Test
        void requiresStart() {
            ValidationReport report = validate(flow().log("a", "INFO", "hi").end("end", "Done").edge("a", "end").build());

            assertThat(report.hasCode("MISSING_START")).isTrue();
        }

        @Test
        void flagsEveryExtraStart() {
            ValidationReport report = validate(flow().start("s1").start("s2").end("end", "Done")
                    .edge("s1", "end").edge("s2", "end").build());

            assertThat(issue(report, "MULTIPLE_START").nodeId()).isEqualTo("s2");
        }

        @Test
        void requiresEnd() {
            ValidationReport report = validate(flow().start("s").log("a", "INFO", "hi").edge("s", "a").build());

            assertThat(report.hasCode("MISSING_END")).isTrue();
        }

        @Test
        void warnsAboutEndThatNothingReaches() {
            ValidationReport report = validate(flow().start("s").end("e1", "One").end("e2", "Two").edge("s", "e1").build());

            assertThat(report.valid()).isTrue();
            ValidationIssue warning = issue(report, "END_UNUSED");
            assertThat(warning.severity()).isEqualTo(Severity.WARNING);
            assertThat(warning.nodeId()).isEqualTo("e2");
        }
    }

    @Nested
    class Connections {

        @Test
        void startWithoutNextStep() {
            ValidationReport report = validate(flow().start("s").end("e", "Done").build());

            ValidationIssue unconnected = issue(report, "EXIT_UNCONNECTED");
            assertThat(unconnected.nodeId()).isEqualTo("s");
            assertThat(unconnected.message()).isEqualTo("\"Start\" isn't connected to a next step.");
        }

        @Test
        void conditionNeedsBothExits() {
            ValidationReport report = validate(flow().start("s").condition("c", "x", "EQUALS", "1").end("e", "Done")
                    .edge("s", "c").edge("c", "e", "true").build());

            assertThat(report.valid()).isFalse();
            assertThat(issue(report, "EXIT_UNCONNECTED").message()).isEqualTo("The No exit of \"Check c\" isn't connected.");
        }

        @Test
        void exitCanOnlyLeadToOneStep() {
            ValidationReport report = validate(flow().start("s").end("e1", "A").end("e2", "B")
                    .edge("s", "e1").edge("s", "e2").build());

            assertThat(issue(report, "EXIT_MULTIPLE").nodeId()).isEqualTo("s");
        }

        @Test
        void endCannotLeadAnywhere() {
            ValidationReport report = validate(flow().start("s").log("a", "INFO", "hi").end("e", "Done")
                    .edge("s", "e").edgeWithId("bad", "e", "a", "").edge("a", "e").build());

            ValidationIssue issue = issue(report, "EDGE_INVALID_EXIT");
            assertThat(issue.edgeId()).isEqualTo("bad");
            assertThat(issue.message()).contains("End step");
        }

        @Test
        void conditionEdgeNeedsYesOrNoHandle() {
            ValidationReport report = validate(flow().start("s").condition("c", "x", "EQUALS", "1").end("e", "Done")
                    .edge("s", "c").edgeWithId("plain", "c", "e", "").build());

            assertThat(issue(report, "EDGE_INVALID_EXIT").edgeId()).isEqualTo("plain");
        }

        @Test
        void edgesToMissingStepsAreReported() {
            ValidationReport report = validate(flow().start("s").end("e", "Done").edge("s", "e")
                    .edgeWithId("ghost", "s", "deleted", "").build());

            assertThat(issue(report, "EDGE_UNKNOWN_NODE").edgeId()).isEqualTo("ghost");
        }

        @Test
        void nothingMayLeadIntoStart() {
            ValidationReport report = validate(flow().start("s").log("a", "INFO", "hi").end("e", "Done")
                    .edge("s", "a").edge("a", "s").build());

            assertThat(report.hasCode("START_HAS_INCOMING")).isTrue();
        }

        @Test
        void selfLoopsAreRejected() {
            ValidationReport report = validate(flow().start("s").log("a", "INFO", "hi").end("e", "Done")
                    .edge("s", "a").edgeWithId("self", "a", "a", "").build());

            assertThat(issue(report, "EDGE_SELF_LOOP").edgeId()).isEqualTo("self");
        }

        @Test
        void loopsAreRejected() {
            WorkflowDefinition loop = flow().start("s")
                    .condition("c", "n", "LESS_THAN", "3")
                    .log("a", "INFO", "again")
                    .end("e", "Done")
                    .edge("s", "c").edge("c", "a", "true").edgeWithId("back", "a", "c", "").edge("c", "e", "false")
                    .build();

            ValidationReport report = validate(loop);

            assertThat(report.valid()).isFalse();
            ValidationIssue issue = issue(report, "LOOP");
            assertThat(issue.edgeId()).isEqualTo("back");
            assertThat(issue.message()).contains("Check c");
        }

        @Test
        void warnsAboutStepsStartNeverReaches() {
            WorkflowDefinition definition = flow().start("s").end("e", "Done")
                    .log("orphan", "INFO", "never").edge("s", "e").edge("orphan", "e").build();

            ValidationReport report = validate(definition);

            assertThat(report.valid()).isTrue();
            assertThat(issue(report, "UNREACHABLE").nodeId()).isEqualTo("orphan");
        }

        @Test
        void duplicateIdsAreReported() {
            WorkflowDefinition definition = flow().start("s").end("e", "Done").end("e", "Again")
                    .edgeWithId("x", "s", "e", "").edgeWithId("x", "s", "e", "").build();

            ValidationReport report = validate(definition);

            assertThat(report.hasCode("DUPLICATE_NODE_ID")).isTrue();
            assertThat(report.hasCode("DUPLICATE_EDGE_ID")).isTrue();
        }
    }

    @Nested
    class NodeSettings {

        private ValidationReport conditionWith(String field, String operator, String value) {
            return validate(flow().start("s").condition("c", field, operator, value).end("e", "Done")
                    .edge("s", "c").edge("c", "e", "true").edgeWithId("no", "c", "e", "false").build());
        }

        @ParameterizedTest
        @CsvSource(nullValues = "null", value = {
                "'',         EQUALS,       x,    CONDITION_FIELD_MISSING",
                "order..id,  EQUALS,       x,    CONDITION_FIELD_INVALID",
                "1st,        EQUALS,       x,    CONDITION_FIELD_INVALID",
                "order.id,   '',           x,    CONDITION_OPERATOR_MISSING",
                "order.id,   SOUNDS_LIKE,  x,    CONDITION_OPERATOR_MISSING",
                "order.id,   EQUALS,       null, CONDITION_VALUE_MISSING",
                "order.id,   CONTAINS,     '  ', CONDITION_VALUE_MISSING",
                "order.total,GREATER_THAN, lots, CONDITION_VALUE_NOT_NUMBER",
        })
        void reportsBadConditionSettings(String field, String operator, String value, String expectedCode) {
            ValidationReport report = conditionWith(field, operator, value);

            assertThat(report.valid()).isFalse();
            assertThat(issue(report, expectedCode).nodeId()).isEqualTo("c");
        }

        @Test
        void emptinessChecksNeedNoValue() {
            assertThat(conditionWith("order.notes", "IS_EMPTY", null).valid()).isTrue();
        }

        @Test
        void logNeedsAMessage() {
            ValidationReport report = validate(flow().start("s").log("a", "INFO", "  ").end("e", "Done")
                    .edge("s", "a").edge("a", "e").build());

            assertThat(issue(report, "LOG_MESSAGE_MISSING").nodeId()).isEqualTo("a");
        }

        @Test
        void logRejectsBadPlaceholdersAndLevels() {
            ValidationReport report = validate(flow().start("s").log("a", "LOUD", "Total {{order total}}").end("e", "Done")
                    .edge("s", "a").edge("a", "e").build());

            assertThat(report.hasCode("LOG_PLACEHOLDER_INVALID")).isTrue();
            assertThat(report.hasCode("LOG_LEVEL_INVALID")).isTrue();
        }

        @Test
        void startInputMustBeAnObject() {
            ValidationReport report = validate(flow().node("s", NodeType.START, "Start", Map.of("input", "[1,2]"))
                    .end("e", "Done").edge("s", "e").build());

            assertThat(issue(report, "START_INPUT_NOT_OBJECT").nodeId()).isEqualTo("s");
        }

        @Test
        void endOutcomeHasALengthLimit() {
            ValidationReport report = validate(flow().start("s").end("e", "x".repeat(81)).edge("s", "e").build());

            assertThat(report.hasCode("END_OUTCOME_TOO_LONG")).isTrue();
        }
    }

    @Test
    void countsErrorsAndWarningsSeparately() {
        ValidationReport report = validate(flow().start("s").end("e1", "One").end("e2", "Two")
                .log("a", "INFO", "").edge("s", "e1").build());

        assertThat(report.errorCount()).isEqualTo(2); // a: no next step, no message
        assertThat(report.warningCount()).isEqualTo(2); // e2 unused, a unreachable
    }
}
