package com.grash.controller;

import com.grash.dto.payment.*;
import com.grash.model.User;
import com.grash.security.CurrentUser;
import com.grash.service.MarketplacePaymentService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/payments")
@Tag(name = "Marketplace Payments", description = "Online service checkout, platform commission ledger, and technician payouts")
@RequiredArgsConstructor
public class MarketplacePaymentController {

    private final MarketplacePaymentService paymentService;

    @PostMapping("/checkout/{workOrderId}")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public MarketplaceTransactionDTO checkoutWorkOrder(
            @PathVariable("workOrderId") Long workOrderId,
            @RequestBody(required = false) MarketplaceCheckoutRequestDTO dto,
            @Parameter(hidden = true) @CurrentUser User user) {
        return paymentService.checkoutWorkOrder(workOrderId, dto, user);
    }

    @GetMapping("/finance/summary")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public MarketplaceFinanceSummaryDTO getFinanceSummary(@Parameter(hidden = true) @CurrentUser User user) {
        return paymentService.getFinanceSummary(user);
    }

    @PostMapping("/payouts")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public TechnicianPayoutDTO createPayout(@Valid @RequestBody TechnicianPayoutCreateDTO dto,
                                            @Parameter(hidden = true) @CurrentUser User user) {
        return paymentService.createPayout(dto, user);
    }
}
