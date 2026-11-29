package com.grash.service;

import com.grash.dto.tracking.PublicTrackingDTO;
import com.grash.dto.tracking.TrackingPingRequestDTO;
import com.grash.dto.tracking.TrackingPointDTO;
import com.grash.exception.CustomException;
import com.grash.mapper.FileMapper;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
import com.grash.utils.GeoUtils;
import com.grash.utils.SecretCipher;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TrackingService {

    private final WorkOrderRepository workOrderRepository;
    private final TechnicianLocationPingRepository pingRepository;
    private final TechnicianProfileRepository technicianProfileRepository;
    private final IntegrationConfigRepository integrationConfigRepository;
    private final MarketplaceService marketplaceService;
    private final NotificationService notificationService;
    private final SecretCipher secretCipher;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private FileMapper fileMapper;

    private final RestTemplate restTemplate = new RestTemplate();

    @Transactional
    public PublicTrackingDTO recordPing(TrackingPingRequestDTO dto, User technicianUser) {
        Long companyId = technicianUser.getCompany().getId();
        WorkOrder workOrder = workOrderRepository.findByIdAndCompany_Id(dto.getWorkOrderId(), companyId)
                .orElseThrow(() -> new CustomException("Work order not found", HttpStatus.NOT_FOUND));

        ensureTrackingToken(workOrder);

        if (dto.getTrackingStatus() != null) {
            applyTrackingStatusSync(workOrder, dto.getTrackingStatus(), technicianUser);
        } else if (workOrder.getTrackingStatus() == null || workOrder.getTrackingStatus() == WorkOrderTrackingStatus.ASSIGNED) {
            applyTrackingStatusSync(workOrder, WorkOrderTrackingStatus.EN_ROUTE, technicianUser);
        }

        Double destLat = resolveDestinationLat(workOrder);
        Double destLng = resolveDestinationLng(workOrder);
        Integer etaMinutes = null;
        if (destLat != null && destLng != null) {
            etaMinutes = computeEtaMinutes(companyId, dto.getLatitude(), dto.getLongitude(), destLat, destLng, dto.getSpeedKmh());
        }

        TechnicianLocationPing ping = new TechnicianLocationPing();
        ping.setCompany(workOrder.getCompany());
        ping.setWorkOrder(workOrder);
        ping.setTechnician(technicianUser);
        ping.setLatitude(dto.getLatitude());
        ping.setLongitude(dto.getLongitude());
        ping.setSpeedKmh(dto.getSpeedKmh());
        ping.setHeading(dto.getHeading());
        ping.setEstimatedArrivalMinutes(etaMinutes);
        ping.setRecordedAt(new Date());
        pingRepository.save(ping);

        technicianProfileRepository.findByUser_Id(technicianUser.getId()).ifPresent(profile -> {
            profile.setCurrentLat(dto.getLatitude());
            profile.setCurrentLng(dto.getLongitude());
            profile.setLastLocationUpdatedAt(new Date());
            technicianProfileRepository.save(profile);
        });

        workOrderRepository.save(workOrder);
        return buildPublicTrackingDto(workOrder);
    }

    @Transactional
    public PublicTrackingDTO startRoute(Long workOrderId, Double lat, Double lng, User user) {
        Long companyId = user.getCompany().getId();
        WorkOrder workOrder = workOrderRepository.findByIdAndCompany_Id(workOrderId, companyId)
                .orElseThrow(() -> new CustomException("Work order not found", HttpStatus.NOT_FOUND));

        ensureTrackingToken(workOrder);
        if (workOrder.getPrimaryUser() == null) {
            workOrder.setPrimaryUser(user);
        }
        applyTrackingStatusSync(workOrder, WorkOrderTrackingStatus.EN_ROUTE, user);
        workOrderRepository.save(workOrder);

        if (lat != null && lng != null) {
            TrackingPingRequestDTO pingDto = TrackingPingRequestDTO.builder()
                    .workOrderId(workOrderId)
                    .latitude(lat)
                    .longitude(lng)
                    .speedKmh(30.0)
                    .trackingStatus(WorkOrderTrackingStatus.EN_ROUTE)
                    .build();
            return recordPing(pingDto, user);
        }

        return buildPublicTrackingDto(workOrder);
    }

    @Transactional
    public PublicTrackingDTO updateStatus(Long workOrderId, WorkOrderTrackingStatus status, User user) {
        Long companyId = user.getCompany().getId();
        WorkOrder workOrder = workOrderRepository.findByIdAndCompany_Id(workOrderId, companyId)
                .orElseThrow(() -> new CustomException("Work order not found", HttpStatus.NOT_FOUND));
        ensureTrackingToken(workOrder);
        applyTrackingStatusSync(workOrder, status, user);
        workOrderRepository.save(workOrder);
        return buildPublicTrackingDto(workOrder);
    }

    @Transactional(readOnly = true)
    public PublicTrackingDTO getPublicTracking(String trackingToken) {
        if (trackingToken == null || trackingToken.isBlank()) {
            throw new CustomException("Tracking token is required", HttpStatus.BAD_REQUEST);
        }
        WorkOrder workOrder = workOrderRepository.findByTrackingToken(trackingToken.trim())
                .orElseThrow(() -> new CustomException("Tracking session not found", HttpStatus.NOT_FOUND));
        return buildPublicTrackingDto(workOrder);
    }

    private PublicTrackingDTO buildPublicTrackingDto(WorkOrder workOrder) {
        List<TechnicianLocationPing> recentPings = pingRepository.findTop30ByWorkOrder_IdOrderByRecordedAtDesc(workOrder.getId());
        TechnicianLocationPing latest = recentPings.isEmpty() ? null : recentPings.get(0);

        User tech = workOrder.getPrimaryUser();
        TechnicianProfile profile = tech != null
                ? technicianProfileRepository.findByUser_Id(tech.getId()).orElse(null)
                : null;

        Double destLat = resolveDestinationLat(workOrder);
        Double destLng = resolveDestinationLng(workOrder);
        Double currentLat = latest != null ? latest.getLatitude() : (profile != null ? profile.getCurrentLat() : null);
        Double currentLng = latest != null ? latest.getLongitude() : (profile != null ? profile.getCurrentLng() : null);

        Double distRemaining = null;
        if (destLat != null && destLng != null && currentLat != null && currentLng != null) {
            distRemaining = GeoUtils.haversineKm(currentLat, currentLng, destLat, destLng);
        }

        WorkOrderTrackingStatus resolvedStatus = resolveTrackingStatus(workOrder);
        Integer eta = latest != null ? latest.getEstimatedArrivalMinutes()
                : (distRemaining != null ? GeoUtils.estimateArrivalMinutes(distRemaining, null) : null);

        List<TrackingPointDTO> trail = new ArrayList<>();
        for (int i = recentPings.size() - 1; i >= 0; i--) {
            TechnicianLocationPing p = recentPings.get(i);
            trail.add(TrackingPointDTO.builder()
                    .latitude(p.getLatitude())
                    .longitude(p.getLongitude())
                    .speedKmh(p.getSpeedKmh())
                    .heading(p.getHeading())
                    .estimatedArrivalMinutes(p.getEstimatedArrivalMinutes())
                    .recordedAt(p.getRecordedAt())
                    .build());
        }

        return PublicTrackingDTO.builder()
                .workOrderId(workOrder.getId())
                .workOrderCustomId(workOrder.getCustomId())
                .trackingToken(workOrder.getTrackingToken())
                .title(workOrder.getTitle())
                .description(workOrder.getDescription())
                .address(workOrder.getAddress() != null ? workOrder.getAddress()
                        : (workOrder.getLocation() != null ? workOrder.getLocation().getAddress() : null))
                .destinationLat(destLat)
                .destinationLng(destLng)
                .status(workOrder.getStatus())
                .trackingStatus(resolvedStatus)
                .progressStep(progressStepFor(resolvedStatus))
                .technicianName(tech != null ? tech.getFullName() : null)
                .technicianPhone(tech != null ? tech.getPhone() : null)
                .technicianImageUrl(tech != null && tech.getImage() != null
                        ? (fileMapper != null ? fileMapper.toShowDto(tech.getImage()).getUrl() : tech.getImage().getPath())
                        : null)
                .technicianRating(profile != null ? profile.getAverageRating() : null)
                .technicianSpecialties(profile != null ? marketplaceService.parseSpecialties(profile.getSpecialtiesJson()) : Collections.emptyList())
                .currentLat(currentLat)
                .currentLng(currentLng)
                .speedKmh(latest != null ? latest.getSpeedKmh() : null)
                .heading(latest != null ? latest.getHeading() : null)
                .estimatedArrivalMinutes(eta)
                .distanceRemainingKm(distRemaining)
                .lastPingAt(latest != null ? latest.getRecordedAt() : null)
                .trail(trail)
                .build();
    }

    private void applyTrackingStatusSync(WorkOrder workOrder, WorkOrderTrackingStatus target, User actor) {
        workOrder.setTrackingStatus(target);
        switch (target) {
            case EN_ROUTE -> {
                if (workOrder.getStatus() == Status.OPEN || workOrder.getStatus() == Status.ON_HOLD) {
                    workOrder.setStatus(Status.EN_ROUTE);
                }
            }
            case ARRIVED -> {
                workOrder.setStatus(Status.EN_ROUTE);
                if (workOrder.getFirstRespondedAt() == null) {
                    workOrder.setFirstRespondedAt(new Date());
                }
                if (workOrder.getCreatedBy() != null) {
                    // Notify creator/requester upon site arrival
                    notificationService.createMultiple(
                            Collections.emptyList(), false, workOrder.getTitle());
                }
            }
            case WORKING -> {
                workOrder.setStatus(Status.IN_PROGRESS);
                if (workOrder.getFirstRespondedAt() == null) {
                    workOrder.setFirstRespondedAt(new Date());
                }
            }
            case COMPLETED -> {
                workOrder.setStatus(Status.COMPLETE);
                if (workOrder.getCompletedOn() == null) {
                    workOrder.setCompletedOn(new Date());
                }
                if (workOrder.getCompletedBy() == null) {
                    workOrder.setCompletedBy(actor);
                }
            }
            case ASSIGNED -> {
                // Keep OPEN/ON_HOLD
            }
        }
    }

    private WorkOrderTrackingStatus resolveTrackingStatus(WorkOrder wo) {
        if (wo.getStatus() == Status.COMPLETE) return WorkOrderTrackingStatus.COMPLETED;
        if (wo.getTrackingStatus() != null) return wo.getTrackingStatus();
        if (wo.getStatus() == Status.IN_PROGRESS) return WorkOrderTrackingStatus.WORKING;
        if (wo.getStatus() == Status.EN_ROUTE) return WorkOrderTrackingStatus.EN_ROUTE;
        return WorkOrderTrackingStatus.ASSIGNED;
    }

    private int progressStepFor(WorkOrderTrackingStatus status) {
        return switch (status) {
            case ASSIGNED -> 0;
            case EN_ROUTE -> 1;
            case ARRIVED -> 2;
            case WORKING -> 3;
            case COMPLETED -> 4;
        };
    }

    private Integer computeEtaMinutes(Long companyId, double originLat, double originLng,
                                      double destLat, double destLng, Double speedKmh) {
        double haversineKm = GeoUtils.haversineKm(originLat, originLng, destLat, destLng);
        Optional<IntegrationConfig> opt = integrationConfigRepository.findByCompanyId(companyId);
        if (opt.isPresent()) {
            IntegrationConfig cfg = opt.get();
            if (cfg.isMapsEnabled() && cfg.getMapsProvider() == MapsProvider.OPENSTREETMAP) {
                try {
                    String url = String.format(Locale.US,
                            "https://router.project-osrm.org/route/v1/driving/%f,%f;%f,%f?overview=false",
                            originLng, originLat, destLng, destLat);
                    Map<?, ?> resp = restTemplate.getForObject(url, Map.class);
                    if (resp != null && resp.get("routes") instanceof List<?> routes && !routes.isEmpty()) {
                        Object firstRoute = routes.get(0);
                        if (firstRoute instanceof Map<?, ?> routeMap && routeMap.get("duration") instanceof Number secs) {
                            return Math.max(1, (int) Math.ceil(secs.doubleValue() / 60.0));
                        }
                    }
                } catch (Exception ignored) {
                    // Graceful Haversine fallback when OSRM is unreachable
                }
            } else if (cfg.isMapsEnabled() && cfg.getMapsProvider() == MapsProvider.GOOGLE_MAPS
                    && cfg.getMapsApiKeyEnc() != null && !cfg.getMapsApiKeyEnc().isBlank()) {
                try {
                    String apiKey = secretCipher.decrypt(cfg.getMapsApiKeyEnc());
                    if (apiKey != null && !apiKey.isBlank()) {
                        String url = String.format(Locale.US,
                                "https://maps.googleapis.com/maps/api/distancematrix/json?origins=%f,%f&destinations=%f,%f&key=%s",
                                originLat, originLng, destLat, destLng, apiKey);
                        Map<?, ?> resp = restTemplate.getForObject(url, Map.class);
                        if (resp != null && resp.get("rows") instanceof List<?> rows && !rows.isEmpty()) {
                            Object firstRow = rows.get(0);
                            if (firstRow instanceof Map<?, ?> rowMap && rowMap.get("elements") instanceof List<?> elems && !elems.isEmpty()) {
                                Object el = elems.get(0);
                                if (el instanceof Map<?, ?> elMap && elMap.get("duration") instanceof Map<?, ?> durMap
                                        && durMap.get("value") instanceof Number secs) {
                                    return Math.max(1, (int) Math.ceil(secs.doubleValue() / 60.0));
                                }
                            }
                        }
                    }
                } catch (Exception ignored) {
                    // Graceful Haversine fallback when API key or network is unavailable
                }
            }
        }
        return GeoUtils.estimateArrivalMinutes(haversineKm, speedKmh);
    }

    private void ensureTrackingToken(WorkOrder wo) {
        if (wo.getTrackingToken() == null || wo.getTrackingToken().isBlank()) {
            wo.setTrackingToken("TRK-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(Locale.ROOT));
        }
    }

    private Double resolveDestinationLat(WorkOrder wo) {
        if (wo.getLatitude() != null) return wo.getLatitude();
        return wo.getLocation() != null ? wo.getLocation().getLatitude() : null;
    }

    private Double resolveDestinationLng(WorkOrder wo) {
        if (wo.getLongitude() != null) return wo.getLongitude();
        return wo.getLocation() != null ? wo.getLocation().getLongitude() : null;
    }
}
