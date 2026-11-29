package com.grash.controller;

import com.grash.dto.FileShowDTO;
import com.grash.dto.publicqr.PublicAssetQrDTO;
import com.grash.dto.publicqr.PublicQrRequestCreateDTO;
import com.grash.dto.publicqr.PublicQrRequestResponseDTO;
import com.grash.dto.publicqr.PublicQrTicketStatusDTO;
import com.grash.model.User;
import com.grash.security.ClientIpResolver;
import com.grash.security.CustomUserDetail;
import com.grash.service.PublicQrRequestService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/public")
@Tag(name = "Public QR Service Requests", description = "Public and portal asset QR lookup and service request submission")
@RequiredArgsConstructor
public class PublicQrController {

    private final PublicQrRequestService publicQrRequestService;
    private final ClientIpResolver clientIpResolver;

    @GetMapping("/assets/qr/{qrCode}")
    public ResponseEntity<PublicAssetQrDTO> getAssetByQr(@PathVariable("qrCode") String qrCode) {
        return ResponseEntity.ok(publicQrRequestService.getAssetByQrCode(qrCode));
    }

    @PostMapping("/requests/qr/{qrCode}/files")
    public ResponseEntity<List<FileShowDTO>> uploadQrRequestFiles(
            @PathVariable("qrCode") String qrCode,
            @RequestParam("files") MultipartFile[] files,
            HttpServletRequest req) {
        String clientIp = clientIpResolver.resolve(req);
        return ResponseEntity.ok(publicQrRequestService.uploadFiles(qrCode, files, clientIp));
    }

    @PostMapping("/requests/from-qr")
    public ResponseEntity<PublicQrRequestResponseDTO> createRequestFromQr(
            @Valid @RequestBody PublicQrRequestCreateDTO dto) {
        User currentUser = resolveOptionalUser();
        return ResponseEntity.ok(publicQrRequestService.createFromQr(dto, currentUser));
    }

    @GetMapping("/requests/status/{customId}")
    public ResponseEntity<PublicQrTicketStatusDTO> getTicketStatus(@PathVariable("customId") String customId) {
        return ResponseEntity.ok(publicQrRequestService.getTicketStatus(customId));
    }

    private User resolveOptionalUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof CustomUserDetail detail) {
            return detail.getUser();
        }
        return null;
    }
}
