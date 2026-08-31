package com.frauddetection.dto;

import jakarta.validation.constraints.*;
import lombok.Data;
import java.math.BigDecimal;
import java.util.Map;

@Data
public class TransactionRequest {
    @NotNull @DecimalMin("0.0") @Digits(integer = 10, fraction = 2)
    private BigDecimal amount;

    @NotNull @PositiveOrZero
    private Double time;

    @NotNull
    private Map<String, Double> features;
}
