package com.grash.dto.payment;

import com.grash.model.enums.PaymentProvider;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MarketplaceCheckoutRequestDTO {
    private Double amount;
    private String currency;
    private PaymentProvider provider;
    private String paymentMethodToken;
    private String cardLast4;
}
