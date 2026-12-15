package com.flowlite.sample;

import static org.assertj.core.api.Assertions.assertThat;

import com.flowlite.engine.ExecutionResult;
import com.flowlite.engine.RunStatus;
import com.flowlite.support.Flows;
import com.flowlite.workflow.WorkflowRequest;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import tools.jackson.databind.json.JsonMapper;

/** The bundled samples are the first thing people open, so each must be valid and run cleanly. */
class SampleWorkflowsTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    static Stream<Resource> samples() throws IOException {
        return Stream.of(new PathMatchingResourcePatternResolver().getResources("classpath:samples/*.json"));
    }

    private static WorkflowRequest read(Resource sample) throws IOException {
        try (InputStream in = sample.getInputStream()) {
            return JSON.readValue(in, WorkflowRequest.class);
        }
    }

    @Test
    void thereAreThreeSamples() throws IOException {
        assertThat(samples()).hasSize(3);
    }

    @ParameterizedTest
    @MethodSource("samples")
    void sampleIsValidAndRunsToAnEnd(Resource sample) throws IOException {
        WorkflowRequest request = read(sample);

        assertThat(Flows.validator().validate(request.definition()).issues()).as(sample.getFilename()).isEmpty();
        ExecutionResult result = Flows.engine().execute(request.definition(), null);
        assertThat(result.status()).isEqualTo(RunStatus.SUCCEEDED);
        assertThat(result.outcome()).isNotBlank();
    }

    @Test
    void supportTriageTakesEachOfItsThreeRoutes() throws IOException {
        Resource triage = samples().filter(s -> s.getFilename().contains("support")).findFirst().orElseThrow();
        var definition = read(triage).definition();

        assertThat(outcome(definition, "urgent", "starter")).isEqualTo("Escalated to on-call");
        assertThat(outcome(definition, "normal", "enterprise")).isEqualTo("Routed to account team");
        assertThat(outcome(definition, "normal", "starter")).isEqualTo("Queued");
    }

    private static String outcome(com.flowlite.workflow.WorkflowDefinition definition, String priority, String plan) {
        Map<String, Object> input = Map.of("ticket", Map.of("id", "T-1", "subject", "Help", "priority", priority,
                "customer", Map.of("plan", plan, "region", "EU")));
        return Flows.engine().execute(definition, input).outcome();
    }
}
