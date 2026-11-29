import { Box, Chip, IconButton, Paper, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import { useState } from 'react';

export interface GeoMapMarker {
  id: string | number;
  lat: number;
  lng: number;
  label: string;
  subLabel?: string;
  color?: string;
  pulse?: boolean;
  kind?: 'technician' | 'destination' | 'origin';
}

interface InteractiveGeoMapProps {
  markers: GeoMapMarker[];
  centerLat?: number;
  centerLng?: number;
  selectedId?: string | number | null;
  onSelectMarker?: (marker: GeoMapMarker) => void;
  routePoints?: { lat: number; lng: number }[];
  height?: number | string;
}

export default function InteractiveGeoMap({
  markers,
  centerLat = 18.4861,
  centerLng = -69.9312,
  selectedId,
  onSelectMarker,
  routePoints,
  height = 380
}: InteractiveGeoMapProps) {
  const [zoom, setZoom] = useState<number>(1);

  const allPoints = [
    ...markers.map((m) => ({ lat: m.lat, lng: m.lng })),
    ...(routePoints || [])
  ].filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));

  const lats = allPoints.map((p) => p.lat);
  const lngs = allPoints.map((p) => p.lng);

  const midLat = lats.length
    ? (Math.min(...lats) + Math.max(...lats)) / 2
    : centerLat;
  const midLng = lngs.length
    ? (Math.min(...lngs) + Math.max(...lngs)) / 2
    : centerLng;

  const rawLatSpan = lats.length ? Math.max(...lats) - Math.min(...lats) : 0.04;
  const rawLngSpan = lngs.length ? Math.max(...lngs) - Math.min(...lngs) : 0.04;
  const span = Math.max(rawLatSpan, rawLngSpan, 0.025) * 1.45 / zoom;

  const toPercent = (lat: number, lng: number) => {
    const x = 50 + ((lng - midLng) / span) * 76;
    const y = 50 - ((lat - midLat) / span) * 76;
    return {
      x: Math.max(8, Math.min(92, x)),
      y: Math.max(10, Math.min(88, y))
    };
  };

  const polylinePoints = (routePoints || [])
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
    .map((p) => {
      const pos = toPercent(p.lat, p.lng);
      return `${pos.x},${pos.y}`;
    })
    .join(' ');

  return (
    <Paper
      variant="outlined"
      sx={{
        position: 'relative',
        height,
        width: '100%',
        overflow: 'hidden',
        borderRadius: 2,
        bgcolor: '#e9f0f7',
        backgroundImage:
          'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)',
        backgroundSize: '42px 42px'
      }}
    >
      {/* Subtle stylized avenues & blocks */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none'
        }}
      >
        <path
          d="M 0 28 Q 48 34 100 24 M 0 68 Q 52 60 100 72 M 26 0 Q 32 50 22 100 M 72 0 Q 66 48 76 100"
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="1.6"
          fill="none"
        />
        <circle
          cx="50"
          cy="50"
          r="28"
          stroke="rgba(25,118,210,0.18)"
          strokeWidth="0.6"
          strokeDasharray="2 2"
          fill="rgba(25,118,210,0.04)"
        />
        {polylinePoints && (
          <polyline
            points={polylinePoints}
            fill="none"
            stroke="#1976d2"
            strokeWidth="1.5"
            strokeDasharray="2.5 2"
            strokeLinecap="round"
          />
        )}
      </svg>

      {/* Markers */}
      {markers.map((marker) => {
        const { x, y } = toPercent(marker.lat, marker.lng);
        const isSelected = selectedId != null && selectedId === marker.id;
        const bg =
          marker.color ||
          (marker.kind === 'destination'
            ? '#d32f2f'
            : marker.kind === 'origin'
            ? '#0288d1'
            : '#2e7d32');

        return (
          <Box
            key={marker.id}
            onClick={() => onSelectMarker && onSelectMarker(marker)}
            sx={{
              position: 'absolute',
              left: `${x}%`,
              top: `${y}%`,
              transform: 'translate(-50%, -100%)',
              cursor: onSelectMarker ? 'pointer' : 'default',
              zIndex: isSelected ? 20 : marker.pulse ? 15 : 10,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              transition: 'left 0.6s ease, top 0.6s ease'
            }}
          >
            <Paper
              elevation={isSelected ? 6 : 2}
              sx={{
                px: 1,
                py: 0.4,
                mb: 0.5,
                borderRadius: 1.5,
                bgcolor: isSelected ? bg : '#ffffff',
                color: isSelected ? '#ffffff' : '#111827',
                border: '2px solid',
                borderColor: bg,
                whiteSpace: 'nowrap'
              }}
            >
              <Typography variant="caption" fontWeight={700} display="block">
                {marker.label}
              </Typography>
              {marker.subLabel && (
                <Typography
                  variant="caption"
                  sx={{
                    fontSize: 10,
                    opacity: 0.85,
                    display: 'block'
                  }}
                >
                  {marker.subLabel}
                </Typography>
              )}
            </Paper>
            <Box
              sx={{
                width: marker.pulse ? 18 : 14,
                height: marker.pulse ? 18 : 14,
                borderRadius: '50%',
                bgcolor: bg,
                border: '2.5px solid #ffffff',
                boxShadow: marker.pulse
                  ? `0 0 0 6px ${bg}44`
                  : '0 2px 5px rgba(0,0,0,0.35)'
              }}
            />
          </Box>
        );
      })}

      {/* Coordinates Badge & Zoom Controls */}
      <Stack
        direction="row"
        spacing={0.5}
        sx={{ position: 'absolute', top: 10, right: 10, zIndex: 30 }}
      >
        <IconButton
          size="small"
          onClick={() => setZoom((z) => Math.min(3, +(z + 0.35).toFixed(2)))}
          sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
        >
          <AddIcon fontSize="small" />
        </IconButton>
        <IconButton
          size="small"
          onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.35).toFixed(2)))}
          sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
        >
          <RemoveIcon fontSize="small" />
        </IconButton>
        <IconButton
          size="small"
          onClick={() => setZoom(1)}
          sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
        >
          <MyLocationIcon fontSize="small" />
        </IconButton>
      </Stack>

      <Chip
        size="small"
        label={`${midLat.toFixed(4)}, ${midLng.toFixed(4)}`}
        sx={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          bgcolor: 'rgba(255,255,255,0.9)',
          fontFamily: 'monospace',
          fontSize: 11
        }}
      />
    </Paper>
  );
}
