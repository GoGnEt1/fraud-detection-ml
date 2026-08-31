package com.frauddetection.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@FeignClient(name = "ml-service", url = "${ml-service.url}")
public interface MlServiceClient {
    @PostMapping("/predict")
    Map<String, Object> predict(@RequestBody Map<String, Object> payload);

    @PostMapping("/explain")
    Map<String, Object> explain(@RequestBody Map<String, Object> payload);

    @GetMapping("/health")
    Map<String, Object> health();
}
