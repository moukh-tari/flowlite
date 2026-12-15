package com.flowlite.sample;

import com.flowlite.workflow.WorkflowRepository;
import com.flowlite.workflow.WorkflowRequest;
import com.flowlite.workflow.WorkflowService;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.Comparator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Seeds the sample workflows from {@code classpath:samples/*.json} on first
 * start, so a fresh install has something to open and run.
 */
@Component
public class SampleWorkflowLoader implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SampleWorkflowLoader.class);

    private final SampleProperties properties;
    private final WorkflowRepository repository;
    private final WorkflowService service;
    private final JsonMapper json;

    public SampleWorkflowLoader(SampleProperties properties, WorkflowRepository repository, WorkflowService service,
            JsonMapper json) {
        this.properties = properties;
        this.repository = repository;
        this.service = service;
        this.json = json;
    }

    @Override
    public void run(ApplicationArguments args) throws IOException {
        if (!properties.enabled() || repository.count() > 0) {
            return;
        }
        Resource[] samples = new PathMatchingResourcePatternResolver().getResources("classpath:samples/*.json");
        // Load in reverse name order so the first sample ends up most recently updated (top of the list).
        Arrays.sort(samples, Comparator.comparing(Resource::getFilename, Comparator.nullsLast(Comparator.reverseOrder())));
        for (Resource sample : samples) {
            try (InputStream in = sample.getInputStream()) {
                service.create(json.readValue(in, WorkflowRequest.class));
            }
        }
        log.info("Loaded {} sample workflows", samples.length);
    }
}
