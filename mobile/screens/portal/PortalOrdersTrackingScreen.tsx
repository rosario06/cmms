import * as React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View
} from 'react-native';
import {
  Button,
  Card,
  Chip,
  Dialog,
  Divider,
  Portal,
  Text,
  useTheme
} from 'react-native-paper';
import {
  getPortalRequests,
  getPortalWorkOrders,
  getPublicTracking,
  PortalRequestItem,
  PortalWorkOrderItem,
  PublicTrackingDTO
} from '../../utils/fieldApi';

export default function PortalOrdersTrackingScreen() {
  const theme = useTheme();
  const [requests, setRequests] = useState<PortalRequestItem[]>([]);
  const [workOrders, setWorkOrders] = useState<PortalWorkOrderItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [activeTrackingToken, setActiveTrackingToken] = useState<string | null>(
    null
  );
  const [trackingData, setTrackingData] = useState<PublicTrackingDTO | null>(
    null
  );
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reqs, wos] = await Promise.all([
        getPortalRequests(),
        getPortalWorkOrders()
      ]);
      setRequests(reqs);
      setWorkOrders(wos);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!activeTrackingToken) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }

    const fetchTracking = () => {
      getPublicTracking(activeTrackingToken)
        .then(setTrackingData)
        .catch(() => {});
    };

    fetchTracking();
    pollRef.current = setInterval(fetchTracking, 10000);
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [activeTrackingToken]);

  const openExternalMap = (lat: number, lng: number) => {
    Linking.openURL(
      `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`
    ).catch(() => {});
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadData} />
        }
      >
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Órdenes de Trabajo y Tracking en Vivo ({workOrders.length})
        </Text>
        {workOrders.length === 0 ? (
          <Text variant="bodySmall" style={styles.empty}>
            No tienes órdenes de trabajo activas.
          </Text>
        ) : (
          workOrders.map((wo) => (
            <Card key={wo.id} style={styles.card}>
              <Card.Content>
                <View style={styles.rowBetween}>
                  <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1 }}>
                    #{wo.customId} • {wo.title}
                  </Text>
                  <Chip compact>{wo.trackingStatus || wo.status}</Chip>
                </View>
                {!!wo.assetName && (
                  <Text variant="bodySmall" style={styles.meta}>
                    Equipo: {wo.assetName}
                  </Text>
                )}
                {!!wo.assignedTechnicians?.length && (
                  <Text variant="bodySmall" style={styles.meta}>
                    Técnico: {wo.assignedTechnicians.join(', ')}
                  </Text>
                )}
                {wo.trackingToken && (
                  <Button
                    mode="contained-tonal"
                    icon="map-marker-path"
                    onPress={() => setActiveTrackingToken(wo.trackingToken!)}
                    style={{ marginTop: 10 }}
                  >
                    Ver Ubicación y ETA en Vivo
                  </Button>
                )}
              </Card.Content>
            </Card>
          ))
        )}

        <Divider style={{ marginVertical: 16 }} />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Mis Solicitudes ({requests.length})
        </Text>
        {requests.length === 0 ? (
          <Text variant="bodySmall" style={styles.empty}>
            No has enviado solicitudes todavía.
          </Text>
        ) : (
          requests.map((req) => (
            <Card key={req.id} style={styles.card}>
              <Card.Content>
                <View style={styles.rowBetween}>
                  <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1 }}>
                    #{req.customId} • {req.title}
                  </Text>
                  <Chip compact>{req.status}</Chip>
                </View>
                {!!req.assetName && (
                  <Text variant="bodySmall" style={styles.meta}>
                    Equipo: {req.assetName}
                  </Text>
                )}
                {!!req.workOrderCustomId && (
                  <Text variant="bodySmall" style={styles.meta}>
                    Orden vinculada: #{req.workOrderCustomId}
                  </Text>
                )}
              </Card.Content>
            </Card>
          ))
        )}
      </ScrollView>

      <Portal>
        <Dialog
          visible={!!activeTrackingToken}
          onDismiss={() => {
            setActiveTrackingToken(null);
            setTrackingData(null);
          }}
        >
          <Dialog.Title>Seguimiento GPS en Vivo</Dialog.Title>
          <Dialog.Content>
            {!trackingData ? (
              <Text>Cargando telemetría del técnico...</Text>
            ) : (
              <View style={{ gap: 6 }}>
                <Text variant="titleSmall" style={{ fontWeight: '700' }}>
                  #{trackingData.workOrderCustomId} • {trackingData.title}
                </Text>
                <Text>Estado: {trackingData.trackingStatus}</Text>
                {!!trackingData.technicianName && (
                  <Text>Técnico: {trackingData.technicianName}</Text>
                )}
                <Text style={{ fontWeight: '700', color: theme.colors.primary }}>
                  ETA estimado:{' '}
                  {trackingData.estimatedArrivalMinutes != null
                    ? `${trackingData.estimatedArrivalMinutes} min`
                    : 'Calculando...'}
                </Text>
                {trackingData.distanceRemainingKm != null && (
                  <Text>
                    Distancia restante: {trackingData.distanceRemainingKm} km
                  </Text>
                )}
                {trackingData.currentLat != null &&
                  trackingData.currentLng != null && (
                    <Button
                      mode="outlined"
                      icon="open-in-new"
                      style={{ marginTop: 8 }}
                      onPress={() =>
                        openExternalMap(
                          trackingData.currentLat!,
                          trackingData.currentLng!
                        )
                      }
                    >
                      Abrir Posición en Mapa
                    </Button>
                  )}
              </View>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => {
                setActiveTrackingToken(null);
                setTrackingData(null);
              }}
            >
              Cerrar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 100 },
  sectionTitle: { fontWeight: '700', marginBottom: 10 },
  card: { marginBottom: 10, borderRadius: 10 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  meta: { color: '#666', marginTop: 4 },
  empty: { color: '#777', marginBottom: 12 }
});
