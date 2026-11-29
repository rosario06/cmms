package com.grash.utils;

public final class GeoUtils {

    private static final double EARTH_RADIUS_KM = 6371.0;

    private GeoUtils() {
    }

    public static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(EARTH_RADIUS_KM * c * 100.0) / 100.0;
    }

    public static int estimateArrivalMinutes(double distanceKm, Double speedKmh) {
        if (distanceKm <= 0.15) {
            return 1;
        }
        double effectiveSpeed = (speedKmh != null && speedKmh >= 5.0) ? speedKmh : 32.0;
        int minutes = (int) Math.ceil((distanceKm / effectiveSpeed) * 60.0);
        return Math.max(2, minutes);
    }
}
