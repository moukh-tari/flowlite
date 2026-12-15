package com.flowlite.sample;

import static org.assertj.core.api.Assertions.assertThat;

import com.flowlite.support.ApiTest;
import com.flowlite.workflow.WorkflowRepository;
import com.flowlite.workflow.WorkflowService;
import com.flowlite.workflow.WorkflowSummary;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.json.JsonMapper;

class SampleWorkflowLoaderTest extends ApiTest {

    @Autowired
    WorkflowRepository repository;

    @Autowired
    WorkflowService service;

    @Autowired
    JsonMapper json;

    @Test
    void seedsSamplesOnceIntoAnEmptyDatabase() throws Exception {
        SampleWorkflowLoader loader = new SampleWorkflowLoader(new SampleProperties(true), repository, service, json);

        loader.run(null);
        loader.run(null);

        assertThat(service.list()).extracting(WorkflowSummary::name)
                .containsExactly("Order approval routing", "Support ticket triage", "Cold chain temperature alert");
    }

    @Test
    void doesNothingWhenDisabled() throws Exception {
        new SampleWorkflowLoader(new SampleProperties(false), repository, service, json).run(null);

        assertThat(repository.count()).isZero();
    }
}
