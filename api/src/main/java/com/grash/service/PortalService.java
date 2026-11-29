package com.grash.service;

import com.grash.dto.AssetMiniDTO;
import com.grash.dto.FileShowDTO;
import com.grash.dto.LocationMiniDTO;
import com.grash.dto.approval.ApprovalRequestShowDTO;
import com.grash.dto.approval.ApprovalRespondDTO;
import com.grash.dto.portal.*;
import com.grash.exception.CustomException;
import com.grash.factory.StorageServiceFactory;
import com.grash.mapper.AssetMapper;
import com.grash.mapper.FileMapper;
import com.grash.mapper.LocationMapper;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PortalService {

    private final CustomerRepository customerRepository;
    private final AssetRepository assetRepository;
    private final RequestRepository requestRepository;
    private final WorkOrderRepository workOrderRepository;
    private final CommentRepository commentRepository;
    private final FileRepository fileRepository;
    private final UserRepository userRepository;
    private final CustomSequenceService customSequenceService;
    private final ApprovalService approvalService;
    private final StorageServiceFactory storageServiceFactory;
    private final LocationMapper locationMapper;
    private final AssetMapper assetMapper;
    private final FileMapper fileMapper;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    @org.springframework.context.annotation.Lazy
    private MarketplaceTransactionRepository marketplaceTransactionRepository;

    public Customer resolvePortalCustomer(User user, Long requestedCustomerId) {
        if (user == null || user.getCompany() == null) {
            throw new CustomException("Access denied", HttpStatus.FORBIDDEN);
        }
        Long companyId = user.getCompany().getId();
        boolean isPortalRole = user.getRole() != null && user.getRole().getCode() == RoleCode.CUSTOMER_PORTAL;

        if (isPortalRole) {
            if (user.getCustomer() == null) {
                throw new CustomException("Customer profile is not linked to this portal user", HttpStatus.FORBIDDEN);
            }
            return customerRepository.findById(user.getCustomer().getId())
                    .filter(c -> c.getCompany() != null && companyId.equals(c.getCompany().getId()))
                    .orElseThrow(() -> new CustomException("Customer not found", HttpStatus.NOT_FOUND));
        }

        if (user.getCustomer() != null && requestedCustomerId == null) {
            return customerRepository.findById(user.getCustomer().getId())
                    .filter(c -> c.getCompany() != null && companyId.equals(c.getCompany().getId()))
                    .orElseThrow(() -> new CustomException("Customer not found", HttpStatus.NOT_FOUND));
        }

        if (requestedCustomerId != null) {
            return customerRepository.findById(requestedCustomerId)
                    .filter(c -> c.getCompany() != null && companyId.equals(c.getCompany().getId()))
                    .orElseThrow(() -> new CustomException("Customer not found", HttpStatus.NOT_FOUND));
        }

        throw new CustomException("No customer linked to this user", HttpStatus.BAD_REQUEST);
    }

    public PortalContextDTO getContext(User user, Long customerId) {
        Customer customer = resolvePortalCustomer(user, customerId);
        List<Location> locations = getCustomerLocations(customer);
        List<Asset> assets = getCustomerAssets(customer, locations);

        return PortalContextDTO.builder()
                .customerId(customer.getId())
                .customerName(customer.getName())
                .customerEmail(customer.getEmail())
                .customerPhone(customer.getPhone())
                .locations(locations.stream().map(locationMapper::toMiniDto).collect(Collectors.toList()))
                .assets(assets.stream().map(assetMapper::toMiniDto).collect(Collectors.toList()))
                .build();
    }

    public List<LocationMiniDTO> getLocations(User user, Long customerId) {
        Customer customer = resolvePortalCustomer(user, customerId);
        return getCustomerLocations(customer).stream()
                .map(locationMapper::toMiniDto)
                .collect(Collectors.toList());
    }

    public List<AssetMiniDTO> getAssets(User user, Long customerId) {
        Customer customer = resolvePortalCustomer(user, customerId);
        List<Location> locations = getCustomerLocations(customer);
        return getCustomerAssets(customer, locations).stream()
                .map(assetMapper::toMiniDto)
                .collect(Collectors.toList());
    }

    public List<PortalRequestDTO> getRequests(User user, Long customerId) {
        Customer customer = resolvePortalCustomer(user, customerId);
        return getCustomerRequests(customer).stream()
                .sorted(Comparator.comparing(Request::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toPortalRequestDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public PortalRequestDTO createRequest(PortalRequestCreateDTO dto, User user, Long customerId) {
        Customer customer = resolvePortalCustomer(user, customerId);
        Company company = user.getCompany();
        List<Location> allowedLocations = getCustomerLocations(customer);
        List<Asset> allowedAssets = getCustomerAssets(customer, allowedLocations);

        Set<Long> allowedLocationIds = allowedLocations.stream().map(Location::getId).collect(Collectors.toSet());
        Set<Long> allowedAssetIds = allowedAssets.stream().map(Asset::getId).collect(Collectors.toSet());

        Asset selectedAsset = null;
        if (dto.getAssetId() != null) {
            if (!allowedAssetIds.contains(dto.getAssetId())) {
                throw new CustomException("Selected asset does not belong to your customer profile", HttpStatus.FORBIDDEN);
            }
            selectedAsset = allowedAssets.stream()
                    .filter(a -> a.getId().equals(dto.getAssetId()))
                    .findFirst().orElse(null);
        }

        Location selectedLocation = null;
        if (dto.getLocationId() != null) {
            if (!allowedLocationIds.contains(dto.getLocationId())) {
                throw new CustomException("Selected location does not belong to your customer profile", HttpStatus.FORBIDDEN);
            }
            selectedLocation = allowedLocations.stream()
                    .filter(l -> l.getId().equals(dto.getLocationId()))
                    .findFirst().orElse(null);
        } else if (selectedAsset != null && selectedAsset.getLocation() != null) {
            selectedLocation = selectedAsset.getLocation();
        }

        Request request = new Request();
        request.setCompany(company);
        request.setTitle(dto.getTitle().trim());
        request.setDescription(dto.getDescription());
        request.setPriority(dto.getPriority() == null ? Priority.NONE : dto.getPriority());
        request.setDueDate(dto.getDueDate());
        request.setEstimatedAmount(dto.getEstimatedAmount());
        request.setAsset(selectedAsset);
        request.setLocation(selectedLocation);
        request.setCustomers(new ArrayList<>(Collections.singletonList(customer)));
        request.setCreatedBy(user.getId());
        request.setContact(user.getEmail());

        Long seq = customSequenceService.getNextRequestSequence(company);
        request.setCustomId("R" + String.format("%06d", seq));

        if (dto.getImageId() != null) {
            fileRepository.findById(dto.getImageId())
                    .filter(f -> f.getCompany() != null && company.getId().equals(f.getCompany().getId()))
                    .ifPresent(request::setImage);
        }
        if (dto.getFileIds() != null && !dto.getFileIds().isEmpty()) {
            List<File> files = dto.getFileIds().stream()
                    .map(fileRepository::findById)
                    .filter(Optional::isPresent)
                    .map(Optional::get)
                    .filter(f -> f.getCompany() != null && company.getId().equals(f.getCompany().getId()))
                    .collect(Collectors.toList());
            request.setFiles(files);
        }

        Request saved = requestRepository.save(request);

        double amount = dto.getEstimatedAmount() == null ? 0 : dto.getEstimatedAmount();
        Optional<ApprovalRequest> approval = approvalService.evaluateAndTrigger(
                ApprovalEntityType.REQUEST,
                saved.getId(),
                amount,
                saved.getPriority(),
                user,
                customer,
                company,
                saved.getTitle()
        );
        if (approval.isPresent()) {
            saved.setApprovalStatus(ApprovalStatus.PENDING);
            saved = requestRepository.save(saved);
        }

        return toPortalRequestDto(saved);
    }

    @Transactional
    public List<FileShowDTO> uploadFiles(MultipartFile[] filesReq, User user, Long customerId) {
        resolvePortalCustomer(user, customerId);
        List<FileShowDTO> uploaded = new ArrayList<>();
        for (MultipartFile multipartFile : filesReq) {
            String path = storageServiceFactory.getStorageService().upload(
                    multipartFile, "company " + user.getCompany().getId());
            File file = new File(multipartFile.getOriginalFilename(), path, FileType.IMAGE, null, false);
            file.setCompany(user.getCompany());
            file.setCreatedBy(user.getId());
            uploaded.add(fileMapper.toShowDto(fileRepository.save(file)));
        }
        return uploaded;
    }

    public List<PortalWorkOrderDTO> getWorkOrders(User user, Long customerId) {
        Customer customer = resolvePortalCustomer(user, customerId);
        return getCustomerWorkOrders(customer).stream()
                .sorted(Comparator.comparing(WorkOrder::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toPortalWorkOrderDto)
                .collect(Collectors.toList());
    }

    public PortalWorkOrderDTO getWorkOrderById(Long id, User user, Long customerId) {
        Customer customer = resolvePortalCustomer(user, customerId);
        WorkOrder workOrder = getCustomerWorkOrders(customer).stream()
                .filter(wo -> wo.getId().equals(id))
                .findFirst()
                .orElseThrow(() -> new CustomException("Work order not found", HttpStatus.NOT_FOUND));
        return toPortalWorkOrderDto(workOrder);
    }

    public List<ApprovalRequestShowDTO> getApprovals(User user, Long customerId) {
        Customer customer = resolvePortalCustomer(user, customerId);
        return approvalService.getRequests(scopedUserForCustomer(user, customer), null);
    }

    @Transactional
    public ApprovalRequestShowDTO respondApproval(Long approvalRequestId, ApprovalRespondDTO dto, User user, Long customerId) {
        Customer customer = resolvePortalCustomer(user, customerId);
        return approvalService.respond(approvalRequestId, dto, scopedUserForCustomer(user, customer));
    }

    // ---------------------------------------------------------------- helpers

    private User scopedUserForCustomer(User user, Customer customer) {
        if (user.getCustomer() != null && user.getCustomer().getId().equals(customer.getId())) {
            return user;
        }
        // Admin previewing portal for a specific customer
        User clone = new User();
        clone.setId(user.getId());
        clone.setCompany(user.getCompany());
        clone.setRole(user.getRole());
        clone.setFirstName(user.getFirstName());
        clone.setLastName(user.getLastName());
        clone.setEmail(user.getEmail());
        clone.setCustomer(customer);
        return clone;
    }

    private List<Location> getCustomerLocations(Customer customer) {
        return customer.getLocations() == null ? Collections.emptyList() : new ArrayList<>(customer.getLocations());
    }

    private List<Asset> getCustomerAssets(Customer customer, List<Location> locations) {
        Map<Long, Asset> map = new LinkedHashMap<>();
        if (customer.getAssets() != null) {
            for (Asset asset : customer.getAssets()) {
                if (asset.getId() != null) map.put(asset.getId(), asset);
            }
        }
        Set<Long> locIds = locations.stream().map(Location::getId).filter(Objects::nonNull).collect(Collectors.toSet());
        if (!locIds.isEmpty() && customer.getCompany() != null) {
            for (Asset asset : assetRepository.findByCompany_Id(customer.getCompany().getId())) {
                if (asset.getLocation() != null && locIds.contains(asset.getLocation().getId())) {
                    map.put(asset.getId(), asset);
                }
            }
        }
        return new ArrayList<>(map.values());
    }

    private List<Request> getCustomerRequests(Customer customer) {
        Long companyId = customer.getCompany().getId();
        List<Location> locations = getCustomerLocations(customer);
        Set<Long> locationIds = locations.stream().map(Location::getId).collect(Collectors.toSet());
        Set<Long> assetIds = getCustomerAssets(customer, locations).stream().map(Asset::getId).collect(Collectors.toSet());
        Set<Long> portalUserIds = userRepository.findByCompany_Id(companyId).stream()
                .filter(u -> u.getCustomer() != null && customer.getId().equals(u.getCustomer().getId()))
                .map(User::getId)
                .collect(Collectors.toSet());

        return requestRepository.findByCompany_Id(companyId).stream()
                .filter(r -> (r.getCustomers() != null && r.getCustomers().stream().anyMatch(c -> c.getId().equals(customer.getId())))
                        || (r.getCreatedBy() != null && portalUserIds.contains(r.getCreatedBy()))
                        || (r.getAsset() != null && assetIds.contains(r.getAsset().getId()))
                        || (r.getLocation() != null && locationIds.contains(r.getLocation().getId())))
                .collect(Collectors.toList());
    }

    private List<WorkOrder> getCustomerWorkOrders(Customer customer) {
        Long companyId = customer.getCompany().getId();
        List<Location> locations = getCustomerLocations(customer);
        Set<Long> locationIds = locations.stream().map(Location::getId).collect(Collectors.toSet());
        Set<Long> assetIds = getCustomerAssets(customer, locations).stream().map(Asset::getId).collect(Collectors.toSet());
        Set<Long> requestIds = getCustomerRequests(customer).stream().map(Request::getId).collect(Collectors.toSet());

        return workOrderRepository.findByCompany_Id(companyId).stream()
                .filter(wo -> (wo.getCustomers() != null && wo.getCustomers().stream().anyMatch(c -> c.getId().equals(customer.getId())))
                        || (wo.getServiceContract() != null && wo.getServiceContract().getCustomer() != null
                        && wo.getServiceContract().getCustomer().getId().equals(customer.getId()))
                        || (wo.getParentRequest() != null && requestIds.contains(wo.getParentRequest().getId()))
                        || (wo.getAsset() != null && assetIds.contains(wo.getAsset().getId()))
                        || (wo.getLocation() != null && locationIds.contains(wo.getLocation().getId())))
                .collect(Collectors.toList());
    }

    private PortalRequestDTO toPortalRequestDto(Request req) {
        String status = req.isCancelled() ? "CANCELLED" : (req.getWorkOrder() != null ? "APPROVED" : "PENDING");
        List<FileShowDTO> fileDtos = new ArrayList<>();
        if (req.getImage() != null) {
            fileDtos.add(fileMapper.toShowDto(req.getImage()));
        }
        if (req.getFiles() != null) {
            req.getFiles().stream()
                    .filter(f -> !f.isHidden())
                    .map(fileMapper::toShowDto)
                    .forEach(fileDtos::add);
        }
        return PortalRequestDTO.builder()
                .id(req.getId())
                .customId(req.getCustomId())
                .title(req.getTitle())
                .description(req.getDescription())
                .priority(req.getPriority())
                .status(status)
                .approvalStatus(req.getApprovalStatus())
                .estimatedAmount(req.getEstimatedAmount())
                .assetId(req.getAsset() == null ? null : req.getAsset().getId())
                .assetName(req.getAsset() == null ? null : req.getAsset().getName())
                .locationId(req.getLocation() == null ? null : req.getLocation().getId())
                .locationName(req.getLocation() == null ? null : req.getLocation().getName())
                .workOrderId(req.getWorkOrder() == null ? null : req.getWorkOrder().getId())
                .workOrderCustomId(req.getWorkOrder() == null ? null : req.getWorkOrder().getCustomId())
                .files(fileDtos)
                .createdAt(req.getCreatedAt())
                .build();
    }

    private PortalWorkOrderDTO toPortalWorkOrderDto(WorkOrder wo) {
        List<String> techNames = new ArrayList<>();
        if (wo.getPrimaryUser() != null) {
            techNames.add(wo.getPrimaryUser().getFullName());
        }
        if (wo.getAssignedTo() != null) {
            for (User u : wo.getAssignedTo()) {
                String name = u.getFullName();
                if (!techNames.contains(name)) techNames.add(name);
            }
        }

        List<PortalWorkOrderCommentDTO> publicComments = commentRepository.findByWorkOrder_IdOrderByCreatedAtAsc(wo.getId())
                .stream()
                .map(c -> PortalWorkOrderCommentDTO.builder()
                        .id(c.getId())
                        .authorName(c.getUser() == null ? "" : c.getUser().getFullName())
                        .content(c.getFormattedContent())
                        .createdAt(c.getCreatedAt())
                        .files(c.getFiles() == null ? Collections.emptyList()
                                : c.getFiles().stream().filter(f -> !f.isHidden()).map(fileMapper::toShowDto).collect(Collectors.toList()))
                        .build())
                .collect(Collectors.toList());

        List<FileShowDTO> completionFiles = new ArrayList<>();
        if (wo.getImage() != null && !wo.getImage().isHidden()) {
            completionFiles.add(fileMapper.toShowDto(wo.getImage()));
        }
        if (wo.getFiles() != null) {
            wo.getFiles().stream()
                    .filter(f -> !f.isHidden())
                    .map(fileMapper::toShowDto)
                    .forEach(completionFiles::add);
        }

        Double billable = null;
        if (wo.getTotalBillableAmount() > 0) {
            billable = wo.getTotalBillableAmount();
        } else if (wo.getEstimatedAmount() != null && wo.getEstimatedAmount() > 0) {
            billable = wo.getEstimatedAmount();
        }
        boolean isPaid = marketplaceTransactionRepository != null && marketplaceTransactionRepository
                .findFirstByWorkOrder_IdAndPaymentStatusOrderByPaidAtDesc(wo.getId(), MarketplacePaymentStatus.CAPTURED)
                .isPresent();

        return PortalWorkOrderDTO.builder()
                .id(wo.getId())
                .customId(wo.getCustomId())
                .title(wo.getTitle())
                .description(wo.getDescription())
                .status(wo.getStatus())
                .priority(wo.getPriority())
                .assetName(wo.getAsset() == null ? null : wo.getAsset().getName())
                .locationName(wo.getLocation() == null ? null : wo.getLocation().getName())
                .assignedTechnicians(techNames)
                .teamName(wo.getTeam() == null ? null : wo.getTeam().getName())
                .estimatedStartDate(wo.getEstimatedStartDate())
                .dueDate(wo.getDueDate())
                .completedOn(wo.getCompletedOn())
                .feedback(wo.getFeedback())
                .slaStatus(wo.getSlaStatus())
                .slaResolutionDueAt(wo.getSlaResolutionDueAt())
                .comments(publicComments)
                .completionFiles(completionFiles)
                .trackingToken(wo.getTrackingToken())
                .trackingStatus(wo.getTrackingStatus())
                .latitude(wo.getLatitude() != null ? wo.getLatitude() : (wo.getLocation() != null ? wo.getLocation().getLatitude() : null))
                .longitude(wo.getLongitude() != null ? wo.getLongitude() : (wo.getLocation() != null ? wo.getLocation().getLongitude() : null))
                .address(wo.getAddress() != null ? wo.getAddress() : (wo.getLocation() != null ? wo.getLocation().getAddress() : null))
                .billableAmount(billable)
                .currency("DOP")
                .paid(isPaid)
                .createdAt(wo.getCreatedAt())
                .build();
    }
}
