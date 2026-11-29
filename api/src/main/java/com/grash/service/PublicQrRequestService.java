package com.grash.service;

import com.grash.dto.FileShowDTO;
import com.grash.dto.publicqr.PublicAssetQrDTO;
import com.grash.dto.publicqr.PublicQrRequestCreateDTO;
import com.grash.dto.publicqr.PublicQrRequestResponseDTO;
import com.grash.dto.publicqr.PublicQrTicketStatusDTO;
import com.grash.exception.CustomException;
import com.grash.factory.StorageServiceFactory;
import com.grash.mapper.FileMapper;
import com.grash.model.*;
import com.grash.model.enums.FileType;
import com.grash.model.enums.Priority;
import com.grash.repository.AssetRepository;
import com.grash.repository.FileRepository;
import com.grash.repository.RequestRepository;
import com.grash.utils.Sanitizer;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;

@Service
@RequiredArgsConstructor
public class PublicQrRequestService {

    private final AssetRepository assetRepository;
    private final RequestRepository requestRepository;
    private final RequestService requestService;
    private final FileRepository fileRepository;
    private final FileMapper fileMapper;
    private final CustomSequenceService customSequenceService;
    private final StorageServiceFactory storageServiceFactory;
    private final RateLimiterService rateLimiterService;

    @Transactional(readOnly = true)
    public PublicAssetQrDTO getAssetByQrCode(String rawQrCode) {
        Asset asset = findAssetByQrCode(rawQrCode);
        return PublicAssetQrDTO.builder()
                .id(asset.getId())
                .name(asset.getName())
                .publicQrCode(asset.getPublicQrCode())
                .model(asset.getModel())
                .serialNumber(asset.getSerialNumber())
                .categoryName(asset.getCategory() != null ? asset.getCategory().getName() : null)
                .locationName(asset.getLocation() != null ? asset.getLocation().getName() : null)
                .locationHierarchy(buildLocationHierarchy(asset.getLocation()))
                .customerName(resolveCustomerName(asset))
                .companyName(asset.getCompany() != null ? asset.getCompany().getName() : null)
                .build();
    }

    @Transactional
    public List<FileShowDTO> uploadFiles(String rawQrCode, MultipartFile[] filesReq, String clientIp) {
        if (!rateLimiterService.resolveFileUploadBucket(clientIp).tryConsume(1)) {
            throw new CustomException("Rate limit exceeded. Try again later.", HttpStatus.TOO_MANY_REQUESTS);
        }
        Asset asset = findAssetByQrCode(rawQrCode);
        Company company = asset.getCompany();
        if (filesReq == null || filesReq.length == 0) {
            return Collections.emptyList();
        }
        String folder = "company " + company.getId() + "/qr-requests/" + asset.getPublicQrCode();
        List<FileShowDTO> uploaded = new ArrayList<>();
        for (MultipartFile fileReq : filesReq) {
            if (fileReq == null || fileReq.isEmpty()) continue;
            String filePath = storageServiceFactory.getStorageService().upload(fileReq, folder);
            File file = new File(fileReq.getOriginalFilename(), filePath, FileType.OTHER, null, false);
            file.setCompany(company);
            File saved = fileRepository.save(file);
            uploaded.add(fileMapper.toShowDto(saved));
        }
        return uploaded;
    }

    @Transactional
    public PublicQrRequestResponseDTO createFromQr(PublicQrRequestCreateDTO dto, User authenticatedUser) {
        Asset asset = findAssetByQrCode(dto.getQrCode());
        Company company = asset.getCompany();

        User scopedUser = (authenticatedUser != null && authenticatedUser.getCompany() != null
                && Objects.equals(authenticatedUser.getCompany().getId(), company.getId()))
                ? authenticatedUser
                : null;

        String reporterName = firstNonBlank(dto.getReporterName(),
                scopedUser != null ? scopedUser.getFullName() : null);
        String reporterEmail = firstNonBlank(dto.getReporterEmail(),
                scopedUser != null ? scopedUser.getEmail() : null);
        String reporterPhone = firstNonBlank(dto.getReporterPhone(),
                scopedUser != null ? scopedUser.getPhone() : null);

        Request request = new Request();
        request.setCompany(company);
        request.setAsset(asset);
        request.setLocation(asset.getLocation());
        request.setTitle(dto.getTitle().trim());
        request.setDescription(trimOrNull(dto.getDescription()));
        request.setPriority(dto.getPriority() != null ? dto.getPriority() : Priority.MEDIUM);
        request.setReporterName(reporterName);
        request.setReporterEmail(reporterEmail);
        request.setReporterPhone(reporterPhone);
        request.setContact(buildContactSummary(reporterName, reporterEmail, reporterPhone));
        if (scopedUser != null) {
            request.setCreatedBy(scopedUser.getId());
        }

        if (dto.getFileIds() != null && !dto.getFileIds().isEmpty()) {
            List<File> attachedFiles = new ArrayList<>();
            for (Long fileId : dto.getFileIds()) {
                if (fileId == null) continue;
                fileRepository.findById(fileId)
                        .filter(f -> f.getCompany() != null && Objects.equals(f.getCompany().getId(), company.getId()))
                        .ifPresent(attachedFiles::add);
            }
            request.setFiles(attachedFiles);
            if (!attachedFiles.isEmpty()) {
                request.setImage(attachedFiles.get(0));
            }
        }

        Long nextSequence = customSequenceService.getNextRequestSequence(company);
        request.setCustomId("REQ-" + String.format("%06d", nextSequence));
        Sanitizer.sanitizeRequest(request);

        Request savedRequest = requestRepository.saveAndFlush(request);
        Customer customer = resolveCustomer(asset, scopedUser);
        savedRequest = requestService.notifyAndTriggerAfterQrCreate(
                savedRequest,
                company,
                reporterName,
                scopedUser,
                customer
        );

        return PublicQrRequestResponseDTO.builder()
                .id(savedRequest.getId())
                .customId(savedRequest.getCustomId())
                .title(savedRequest.getTitle())
                .priority(savedRequest.getPriority())
                .approvalStatus(savedRequest.getApprovalStatus())
                .assetName(asset.getName())
                .publicQrCode(asset.getPublicQrCode())
                .locationHierarchy(buildLocationHierarchy(asset.getLocation()))
                .reporterName(savedRequest.getReporterName())
                .reporterEmail(savedRequest.getReporterEmail())
                .reporterPhone(savedRequest.getReporterPhone())
                .createdAt(savedRequest.getCreatedAt())
                .build();
    }

    @Transactional(readOnly = true)
    public PublicQrTicketStatusDTO getTicketStatus(String customId) {
        if (customId == null || customId.isBlank()) {
            throw new CustomException("Ticket number is required", HttpStatus.BAD_REQUEST);
        }
        Request request = requestRepository.findFirstByCustomIdIgnoreCase(customId.trim())
                .orElseThrow(() -> new CustomException("Ticket not found", HttpStatus.NOT_FOUND));
        WorkOrder wo = request.getWorkOrder();
        return PublicQrTicketStatusDTO.builder()
                .id(request.getId())
                .customId(request.getCustomId())
                .title(request.getTitle())
                .priority(request.getPriority())
                .cancelled(request.isCancelled())
                .approvalStatus(request.getApprovalStatus())
                .workOrderId(wo != null ? wo.getId() : null)
                .workOrderCustomId(wo != null ? wo.getCustomId() : null)
                .workOrderStatus(wo != null && wo.getStatus() != null ? wo.getStatus().name() : null)
                .assetName(request.getAsset() != null ? request.getAsset().getName() : null)
                .locationHierarchy(buildLocationHierarchy(request.getLocation()))
                .createdAt(request.getCreatedAt())
                .build();
    }

    private Asset findAssetByQrCode(String rawQrCode) {
        String normalized = normalizeQrCode(rawQrCode);
        if (normalized == null) {
            throw new CustomException("QR code is required", HttpStatus.BAD_REQUEST);
        }
        return assetRepository.findByPublicQrCodeIgnoreCase(normalized)
                .orElseThrow(() -> new CustomException("Asset not found for QR code", HttpStatus.NOT_FOUND));
    }

    static String normalizeQrCode(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String value = raw.trim();
        int marker = value.toUpperCase(Locale.ROOT).indexOf("AST-");
        if (marker >= 0) {
            value = value.substring(marker);
            int queryIdx = value.indexOf('?');
            if (queryIdx > 0) value = value.substring(0, queryIdx);
            int slashIdx = value.indexOf('/');
            if (slashIdx > 0) value = value.substring(0, slashIdx);
        } else if (value.contains("/")) {
            value = value.substring(value.lastIndexOf('/') + 1);
        }
        return value.trim();
    }

    static String buildLocationHierarchy(Location location) {
        if (location == null) return null;
        LinkedList<String> segments = new LinkedList<>();
        Set<Long> visited = new HashSet<>();
        Location current = location;
        while (current != null) {
            if (current.getId() != null && !visited.add(current.getId())) {
                break;
            }
            if (current.getName() != null && !current.getName().isBlank()) {
                segments.addFirst(current.getName().trim());
            }
            current = current.getParentLocation();
        }
        return segments.isEmpty() ? null : String.join(" > ", segments);
    }

    private String resolveCustomerName(Asset asset) {
        Customer customer = resolveCustomer(asset, null);
        return customer != null ? customer.getName() : null;
    }

    private Customer resolveCustomer(Asset asset, User scopedUser) {
        if (scopedUser != null && scopedUser.getCustomer() != null) {
            return scopedUser.getCustomer();
        }
        if (asset.getCustomers() != null && !asset.getCustomers().isEmpty()) {
            return asset.getCustomers().get(0);
        }
        Location loc = asset.getLocation();
        if (loc != null && loc.getCustomers() != null && !loc.getCustomers().isEmpty()) {
            return loc.getCustomers().get(0);
        }
        return null;
    }

    private String firstNonBlank(String primary, String fallback) {
        if (primary != null && !primary.trim().isEmpty()) {
            return primary.trim();
        }
        if (fallback != null && !fallback.trim().isEmpty()) {
            return fallback.trim();
        }
        return null;
    }

    private String trimOrNull(String value) {
        if (value == null || value.trim().isEmpty()) return null;
        return value.trim();
    }

    private String buildContactSummary(String name, String email, String phone) {
        List<String> parts = new ArrayList<>();
        if (name != null) parts.add(name);
        if (email != null) parts.add(email);
        if (phone != null) parts.add(phone);
        return parts.isEmpty() ? null : String.join(" | ", parts);
    }
}
