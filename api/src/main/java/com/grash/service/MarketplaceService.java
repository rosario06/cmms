package com.grash.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.grash.dto.marketplace.*;
import com.grash.exception.CustomException;
import com.grash.mapper.FileMapper;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
import com.grash.utils.GeoUtils;
import com.grash.utils.Helper;
import lombok.RequiredArgsConstructor;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MarketplaceService {

    private static final double DEFAULT_SEARCH_LAT = 18.4861;
    private static final double DEFAULT_SEARCH_LNG = -69.9312;
    private static final double DEFAULT_RADIUS_KM = 25.0;

    private final TechnicianProfileRepository technicianProfileRepository;
    private final UserRepository userRepository;
    private final WorkOrderRepository workOrderRepository;
    private final LocationRepository locationRepository;
    private final AssetRepository assetRepository;
    private final IntegrationConfigRepository integrationConfigRepository;
    private final CustomSequenceService customSequenceService;
    private final NotificationService notificationService;
    private final MessageSource messageSource;
    private final ObjectMapper objectMapper;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private FileMapper fileMapper;

    @Transactional(readOnly = true)
    public List<TechnicianProfileDTO> searchTechnicians(User user, Double lat, Double lng,
                                                        String specialty, String sortBy) {
        Long companyId = user.getCompany().getId();
        IntegrationConfig config = integrationConfigRepository.findByCompanyId(companyId).orElse(null);

        double queryLat = lat != null ? lat
                : (config != null && config.getDefaultCenterLat() != null ? config.getDefaultCenterLat() : DEFAULT_SEARCH_LAT);
        double queryLng = lng != null ? lng
                : (config != null && config.getDefaultCenterLng() != null ? config.getDefaultCenterLng() : DEFAULT_SEARCH_LNG);
        double maxRadiusKm = (config != null && config.getSearchRadiusKm() != null && config.getSearchRadiusKm() > 0)
                ? config.getSearchRadiusKm() : DEFAULT_RADIUS_KM;

        String specialtyNorm = specialty == null ? "" : specialty.trim().toLowerCase(Locale.ROOT);

        List<TechnicianProfile> profiles = technicianProfileRepository.findByCompany_Id(companyId);
        List<TechnicianProfileDTO> results = new ArrayList<>();

        for (TechnicianProfile profile : profiles) {
            User techUser = profile.getUser();
            if (techUser == null || !techUser.isEnabled()) continue;
            if (profile.getAvailabilityStatus() == TechnicianAvailability.OFFLINE) continue;

            List<String> specs = parseSpecialties(profile.getSpecialtiesJson());
            if (!specialtyNorm.isEmpty()) {
                boolean matchedSpec = specs.stream()
                        .anyMatch(s -> s.toLowerCase(Locale.ROOT).contains(specialtyNorm));
                if (!matchedSpec) continue;
            }

            Double distanceKm = null;
            Integer etaMinutes = null;
            if (profile.getCurrentLat() != null && profile.getCurrentLng() != null) {
                distanceKm = GeoUtils.haversineKm(queryLat, queryLng, profile.getCurrentLat(), profile.getCurrentLng());
                double effectiveRadius = Math.min(maxRadiusKm, profile.getServiceRadiusKm() > 0 ? profile.getServiceRadiusKm() : maxRadiusKm);
                if (lat != null && lng != null && distanceKm > effectiveRadius) {
                    continue;
                }
                etaMinutes = GeoUtils.estimateArrivalMinutes(distanceKm, null);
            }

            results.add(toDto(profile, distanceKm, etaMinutes));
        }

        String sortMode = sortBy == null ? "DISTANCE" : sortBy.trim().toUpperCase(Locale.ROOT);
        Comparator<TechnicianProfileDTO> comparator = switch (sortMode) {
            case "RATING" -> Comparator.comparingDouble(TechnicianProfileDTO::getAverageRating).reversed()
                    .thenComparing(d -> d.getDistanceKm() == null ? Double.MAX_VALUE : d.getDistanceKm());
            case "PRICE" -> Comparator.comparingDouble(TechnicianProfileDTO::getHourlyRate)
                    .thenComparing(d -> d.getDistanceKm() == null ? Double.MAX_VALUE : d.getDistanceKm());
            default -> Comparator.comparing((TechnicianProfileDTO d) -> d.getDistanceKm() == null ? Double.MAX_VALUE : d.getDistanceKm())
                    .thenComparing(Comparator.comparingDouble(TechnicianProfileDTO::getAverageRating).reversed());
        };
        results.sort(comparator);
        return results;
    }

    @Transactional
    public TechnicianProfileDTO getOrCreateMyProfile(User user) {
        TechnicianProfile profile = technicianProfileRepository.findByUser_Id(user.getId())
                .orElseGet(() -> createDefaultProfile(user));
        return toDto(profile, null, null);
    }

    @Transactional
    public TechnicianProfileDTO updateMyProfile(TechnicianProfileUpdateDTO dto, User user) {
        TechnicianProfile profile = technicianProfileRepository.findByUser_Id(user.getId())
                .orElseGet(() -> createDefaultProfile(user));
        applyProfileUpdate(profile, dto, isAdmin(user));
        return toDto(technicianProfileRepository.save(profile), null, null);
    }

    @Transactional(readOnly = true)
    public List<TechnicianProfileDTO> getAllCompanyProfiles(User admin) {
        return technicianProfileRepository.findByCompany_Id(admin.getCompany().getId())
                .stream()
                .map(p -> toDto(p, null, null))
                .collect(Collectors.toList());
    }

    @Transactional
    public TechnicianProfileDTO updateProfileByAdmin(Long userId, TechnicianProfileUpdateDTO dto, User admin) {
        if (!isAdmin(admin)) {
            throw new CustomException("Access denied", HttpStatus.FORBIDDEN);
        }
        User targetUser = userRepository.findById(userId)
                .filter(u -> u.getCompany() != null && Objects.equals(u.getCompany().getId(), admin.getCompany().getId()))
                .orElseThrow(() -> new CustomException("Technician user not found", HttpStatus.NOT_FOUND));

        TechnicianProfile profile = technicianProfileRepository.findByUser_Id(targetUser.getId())
                .orElseGet(() -> createDefaultProfile(targetUser));
        applyProfileUpdate(profile, dto, true);
        return toDto(technicianProfileRepository.save(profile), null, null);
    }

    @Transactional
    public TechnicianProfileDTO smartAssignWorkOrder(Long workOrderId, SmartAssignRequestDTO dto, User caller) {
        Long companyId = caller.getCompany().getId();
        WorkOrder workOrder = workOrderRepository.findByIdAndCompany_Id(workOrderId, companyId)
                .orElseThrow(() -> new CustomException("Work order not found", HttpStatus.NOT_FOUND));

        TechnicianProfile chosen;
        if (dto != null && dto.getTechnicianProfileId() != null) {
            chosen = technicianProfileRepository.findByIdAndCompany_Id(dto.getTechnicianProfileId(), companyId)
                    .orElseThrow(() -> new CustomException("Technician profile not found", HttpStatus.NOT_FOUND));
        } else if (dto != null && dto.getTechnicianUserId() != null) {
            chosen = technicianProfileRepository.findByUser_Id(dto.getTechnicianUserId())
                    .filter(p -> p.getCompany() != null && companyId.equals(p.getCompany().getId()))
                    .orElseThrow(() -> new CustomException("Technician profile not found", HttpStatus.NOT_FOUND));
        } else {
            chosen = pickOptimalTechnician(workOrder, dto != null ? dto.getPreferredSpecialty() : null);
        }

        User techUser = chosen.getUser();
        workOrder.setPrimaryUser(techUser);
        if (workOrder.getAssignedTo() == null) {
            workOrder.setAssignedTo(new ArrayList<>());
        }
        if (workOrder.getAssignedTo().stream().noneMatch(u -> Objects.equals(u.getId(), techUser.getId()))) {
            workOrder.getAssignedTo().add(techUser);
        }
        if (workOrder.getTrackingToken() == null || workOrder.getTrackingToken().isBlank()) {
            workOrder.setTrackingToken("TRK-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(Locale.ROOT));
        }
        workOrder.setTrackingStatus(WorkOrderTrackingStatus.ASSIGNED);
        workOrderRepository.save(workOrder);

        Locale notifyLocale = (techUser.getCompany() != null && techUser.getCompany().getCompanySettings() != null)
                ? Helper.getLocale(techUser)
                : (workOrder.getCompany() != null && workOrder.getCompany().getCompanySettings() != null
                ? Helper.getLocale(workOrder.getCompany())
                : Locale.ENGLISH);
        String message = messageSource.getMessage("notification_wo_assigned",
                new Object[]{workOrder.getTitle()}, notifyLocale);
        notificationService.createMultiple(
                Collections.singletonList(new Notification(message, techUser, NotificationType.WORK_ORDER, workOrder.getId())),
                true,
                workOrder.getTitle()
        );

        Double dist = null;
        Integer eta = null;
        Double destLat = resolveDestLat(workOrder);
        Double destLng = resolveDestLng(workOrder);
        if (destLat != null && destLng != null && chosen.getCurrentLat() != null && chosen.getCurrentLng() != null) {
            dist = GeoUtils.haversineKm(destLat, destLng, chosen.getCurrentLat(), chosen.getCurrentLng());
            eta = GeoUtils.estimateArrivalMinutes(dist, null);
        }
        return toDto(chosen, dist, eta);
    }

    @Transactional
    public WorkOrder createMarketplaceWorkOrder(MarketplaceServiceOrderDTO dto, User caller) {
        Company company = caller.getCompany();
        WorkOrder workOrder = new WorkOrder();
        workOrder.setCompany(company);
        workOrder.setTitle(dto.getTitle().trim());
        workOrder.setDescription(dto.getDescription());
        workOrder.setPriority(dto.getPriority() != null ? dto.getPriority() : Priority.MEDIUM);
        workOrder.setStatus(Status.OPEN);
        workOrder.setEstimatedAmount(dto.getEstimatedAmount());
        workOrder.setCreatedBy(caller.getId());

        if (caller.getCustomer() != null) {
            workOrder.setCustomers(new ArrayList<>(Collections.singletonList(caller.getCustomer())));
        }
        if (dto.getAssetId() != null) {
            assetRepository.findByIdAndCompany_Id(dto.getAssetId(), company.getId())
                    .ifPresent(asset -> {
                        workOrder.setAsset(asset);
                        if (workOrder.getLocation() == null && asset.getLocation() != null) {
                            workOrder.setLocation(asset.getLocation());
                        }
                    });
        }
        if (dto.getLocationId() != null) {
            locationRepository.findByIdAndCompany_Id(dto.getLocationId(), company.getId())
                    .ifPresent(workOrder::setLocation);
        }

        workOrder.setLatitude(dto.getLatitude() != null ? dto.getLatitude()
                : (workOrder.getLocation() != null ? workOrder.getLocation().getLatitude() : DEFAULT_SEARCH_LAT));
        workOrder.setLongitude(dto.getLongitude() != null ? dto.getLongitude()
                : (workOrder.getLocation() != null ? workOrder.getLocation().getLongitude() : DEFAULT_SEARCH_LNG));
        workOrder.setAddress(dto.getAddress() != null && !dto.getAddress().isBlank() ? dto.getAddress().trim()
                : (workOrder.getLocation() != null ? workOrder.getLocation().getAddress() : null));

        Long nextSeq = customSequenceService.getNextWorkOrderSequence(company);
        workOrder.setCustomId("WO" + String.format("%06d", nextSeq));
        workOrder.setTrackingToken("TRK-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(Locale.ROOT));

        TechnicianProfile techProfile;
        if (dto.getTechnicianProfileId() != null) {
            techProfile = technicianProfileRepository.findByIdAndCompany_Id(dto.getTechnicianProfileId(), company.getId())
                    .orElseThrow(() -> new CustomException("Technician profile not found", HttpStatus.NOT_FOUND));
        } else {
            techProfile = pickOptimalTechnician(workOrder, null);
        }

        workOrder.setPrimaryUser(techProfile.getUser());
        workOrder.setAssignedTo(new ArrayList<>(Collections.singletonList(techProfile.getUser())));
        workOrder.setTrackingStatus(WorkOrderTrackingStatus.ASSIGNED);
        if (workOrder.getEstimatedAmount() == null && techProfile.getHourlyRate() > 0) {
            workOrder.setEstimatedAmount(techProfile.getHourlyRate() * 2);
        }

        WorkOrder saved = workOrderRepository.saveAndFlush(workOrder);
        notificationService.createMultiple(
                Collections.singletonList(new Notification(saved.getTitle(), techProfile.getUser(),
                        NotificationType.WORK_ORDER, saved.getId())),
                true,
                saved.getTitle()
        );
        return saved;
    }

    private TechnicianProfile pickOptimalTechnician(WorkOrder workOrder, String preferredSpecialty) {
        Long companyId = workOrder.getCompany().getId();
        List<TechnicianProfile> candidates = technicianProfileRepository.findByCompany_Id(companyId).stream()
                .filter(p -> p.getUser() != null && p.getUser().isEnabled())
                .filter(p -> p.getAvailabilityStatus() != TechnicianAvailability.OFFLINE)
                .collect(Collectors.toList());

        if (candidates.isEmpty()) {
            throw new CustomException("No available technicians registered in the marketplace", HttpStatus.NOT_FOUND);
        }

        Double destLat = resolveDestLat(workOrder);
        Double destLng = resolveDestLng(workOrder);
        String specNorm = preferredSpecialty == null ? "" : preferredSpecialty.trim().toLowerCase(Locale.ROOT);

        return candidates.stream()
                .max(Comparator.comparingDouble(p -> scoreCandidate(p, destLat, destLng, specNorm)))
                .orElseThrow(() -> new CustomException("No eligible technician found", HttpStatus.NOT_FOUND));
    }

    static double scoreCandidate(TechnicianProfile p, Double destLat, Double destLng, String specNorm) {
        double score = 0.0;
        if (p.getAvailabilityStatus() == TechnicianAvailability.ONLINE) score += 40.0;
        else if (p.getAvailabilityStatus() == TechnicianAvailability.BUSY) score += 10.0;
        if (p.isMarketplaceVerified()) score += 10.0;

        score += Math.min(5.0, Math.max(0.0, p.getAverageRating())) * 6.0;

        if (destLat != null && destLng != null && p.getCurrentLat() != null && p.getCurrentLng() != null) {
            double dist = GeoUtils.haversineKm(destLat, destLng, p.getCurrentLat(), p.getCurrentLng());
            double radius = p.getServiceRadiusKm() > 0 ? p.getServiceRadiusKm() : DEFAULT_RADIUS_KM;
            score += Math.max(-25.0, 30.0 * (1.0 - (dist / Math.max(1.0, radius))));
        }

        if (specNorm != null && !specNorm.isEmpty() && p.getSpecialtiesJson() != null
                && p.getSpecialtiesJson().toLowerCase(Locale.ROOT).contains(specNorm)) {
            score += 20.0;
        }
        return score;
    }

    private Double resolveDestLat(WorkOrder wo) {
        if (wo.getLatitude() != null) return wo.getLatitude();
        return wo.getLocation() != null ? wo.getLocation().getLatitude() : null;
    }

    private Double resolveDestLng(WorkOrder wo) {
        if (wo.getLongitude() != null) return wo.getLongitude();
        return wo.getLocation() != null ? wo.getLocation().getLongitude() : null;
    }

    private TechnicianProfile createDefaultProfile(User user) {
        TechnicianProfile profile = new TechnicianProfile();
        profile.setCompany(user.getCompany());
        profile.setUser(user);
        profile.setAvailabilityStatus(TechnicianAvailability.ONLINE);
        profile.setServiceRadiusKm(DEFAULT_RADIUS_KM);
        profile.setHourlyRate(user.getRate() > 0 ? user.getRate() : 1500.0);
        profile.setAverageRating(5.0);
        profile.setCompletedJobsCount(0);
        profile.setSpecialtiesJson("[\"GENERAL\"]");
        profile.setCurrentLat(DEFAULT_SEARCH_LAT);
        profile.setCurrentLng(DEFAULT_SEARCH_LNG);
        profile.setLastLocationUpdatedAt(new Date());
        return technicianProfileRepository.save(profile);
    }

    private void applyProfileUpdate(TechnicianProfile profile, TechnicianProfileUpdateDTO dto, boolean canVerify) {
        if (canVerify && dto.getMarketplaceVerified() != null) {
            profile.setMarketplaceVerified(dto.getMarketplaceVerified());
        }
        if (dto.getAvailabilityStatus() != null) {
            profile.setAvailabilityStatus(dto.getAvailabilityStatus());
        }
        if (dto.getCurrentLat() != null && dto.getCurrentLng() != null) {
            profile.setCurrentLat(dto.getCurrentLat());
            profile.setCurrentLng(dto.getCurrentLng());
            profile.setLastLocationUpdatedAt(new Date());
        }
        if (dto.getServiceRadiusKm() != null && dto.getServiceRadiusKm() > 0) {
            profile.setServiceRadiusKm(dto.getServiceRadiusKm());
        }
        if (dto.getHourlyRate() != null && dto.getHourlyRate() >= 0) {
            profile.setHourlyRate(dto.getHourlyRate());
        }
        if (dto.getSpecialties() != null) {
            try {
                profile.setSpecialtiesJson(objectMapper.writeValueAsString(dto.getSpecialties()));
            } catch (Exception e) {
                throw new CustomException("Invalid specialties list", HttpStatus.BAD_REQUEST);
            }
        }
        if (dto.getBio() != null) {
            profile.setBio(dto.getBio().trim());
        }
    }

    public TechnicianProfileDTO toDto(TechnicianProfile profile, Double distanceKm, Integer etaMinutes) {
        User u = profile.getUser();
        return TechnicianProfileDTO.builder()
                .id(profile.getId())
                .userId(u == null ? null : u.getId())
                .fullName(u == null ? "" : u.getFullName())
                .email(u == null ? null : u.getEmail())
                .phone(u == null ? null : u.getPhone())
                .imageUrl(u != null && u.getImage() != null
                        ? (fileMapper != null ? fileMapper.toShowDto(u.getImage()).getUrl() : u.getImage().getPath())
                        : null)
                .marketplaceVerified(profile.isMarketplaceVerified())
                .availabilityStatus(profile.getAvailabilityStatus())
                .currentLat(profile.getCurrentLat())
                .currentLng(profile.getCurrentLng())
                .lastLocationUpdatedAt(profile.getLastLocationUpdatedAt())
                .serviceRadiusKm(profile.getServiceRadiusKm())
                .hourlyRate(profile.getHourlyRate())
                .specialties(parseSpecialties(profile.getSpecialtiesJson()))
                .averageRating(profile.getAverageRating())
                .completedJobsCount(profile.getCompletedJobsCount())
                .bio(profile.getBio())
                .distanceKm(distanceKm)
                .estimatedArrivalMinutes(etaMinutes)
                .build();
    }

    public List<String> parseSpecialties(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private boolean isAdmin(User user) {
        return user.getRole() != null && (user.getRole().getCode() == RoleCode.ADMIN
                || user.getRole().getViewPermissions().contains(PermissionEntity.SETTINGS));
    }
}
