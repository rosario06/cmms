import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, Text, useTheme } from 'react-native-paper';
import { NavigationProp } from '@react-navigation/native';
import { RootStackParamList } from '../../../types';
import {
  AttendanceLogDTO,
  checkInWorkOrder,
  checkOutWorkOrder,
  getActiveAttendance,
  PublicTrackingDTO,
  sendTrackingPing,
  startRouteTracking,
  updateTrackingStatus
} from '../../../utils/fieldApi';
import { getCurrentCoords } from '../../../utils/locationHelper';

interface FieldOperationsCardProps {
  workOrderId: number;
  navigation: NavigationProp<RootStackParamList>;
  onSnackBar: (msg: string, type: 'success' | 'error' | 'info') => void;
  onRefresh?: () => void;
}

export default function FieldOperationsCard({
  workOrderId,
  navigation,
  onSnackBar,
  onRefresh
}: FieldOperationsCardProps) {
  const theme = useTheme();
  const [activeAttendance, setActiveAttendance] =
    useState<AttendanceLogDTO | null>(null);
  const [attendanceBusy, setAttendanceBusy] = useState(false);

  const [enRouteActive, setEnRouteActive] = useState(false);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [lastTracking, setLastTracking] = useState<PublicTrackingDTO | null>(
    null
  );
  const [pingCount, setPingCount] = useState(0);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    getActiveAttendance(workOrderId)
      .then((log) => setActiveAttendance(log))
      .catch(() => {});

    return () => {
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
    };
  }, [workOrderId]);

  const stopPingLoop = () => {
    if (pingIntervalRef.current) {
      clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
    setEnRouteActive(false);
  };

  const sendSinglePing = async () => {
    const coords = await getCurrentCoords();
    if (!coords) return;
    try {
      const updated = await sendTrackingPing({
        workOrderId,
        latitude: coords.latitude,
        longitude: coords.longitude,
        speedKmh: coords.speedKmh,
        heading: coords.heading,
        trackingStatus: 'EN_ROUTE'
      });
      setLastTracking(updated);
      setPingCount((c) => c + 1);
    } catch {
      // Ignore transient ping failure; next 10s interval retries
    }
  };

  const handleToggleRoute = async () => {
    if (enRouteActive) {
      stopPingLoop();
      onSnackBar('Seguimiento GPS en ruta pausado', 'info');
      return;
    }

    setTrackingBusy(true);
    try {
      const coords = await getCurrentCoords();
      if (!coords) {
        onSnackBar(
          'Activa el permiso de ubicación para iniciar la ruta GPS',
          'error'
        );
        return;
      }
      const tracking = await startRouteTracking(
        workOrderId,
        coords.latitude,
        coords.longitude
      );
      setLastTracking(tracking);
      setEnRouteActive(true);
      setPingCount(1);
      onSnackBar('Ruta iniciada: enviando GPS cada 10 segundos', 'success');

      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = setInterval(() => {
        sendSinglePing();
      }, 10000);
      onRefresh?.();
    } catch {
      onSnackBar('No se pudo iniciar el seguimiento en ruta', 'error');
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleMarkArrived = async () => {
    setTrackingBusy(true);
    try {
      stopPingLoop();
      const updated = await updateTrackingStatus(workOrderId, 'ARRIVED');
      setLastTracking(updated);
      onSnackBar('Llegada al sitio registrada', 'success');
      onRefresh?.();
    } catch {
      onSnackBar('No se pudo registrar la llegada', 'error');
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleQrAttendance = (mode: 'check-in' | 'check-out') => {
    navigation.navigate('SelectBarcode', {
      onChange: async (scannedCode: string) => {
        setAttendanceBusy(true);
        try {
          const coords = await getCurrentCoords();
          const payload = {
            code: scannedCode,
            latitude: coords?.latitude,
            longitude: coords?.longitude
          };
          if (mode === 'check-in') {
            const log = await checkInWorkOrder(workOrderId, payload);
            setActiveAttendance(log);
            onSnackBar('Check-in QR registrado con GPS', 'success');
          } else {
            await checkOutWorkOrder(workOrderId, payload);
            setActiveAttendance(null);
            onSnackBar('Check-out QR registrado con GPS', 'success');
          }
          onRefresh?.();
        } catch {
          onSnackBar(
            mode === 'check-in'
              ? 'No se pudo registrar el check-in QR'
              : 'No se pudo registrar el check-out QR',
            'error'
          );
        } finally {
          setAttendanceBusy(false);
        }
      }
    });
  };

  return (
    <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
      <Card.Content>
        <View style={styles.headerRow}>
          <Text variant="titleMedium" style={{ fontWeight: '700' }}>
            Operación en Campo (QR y GPS)
          </Text>
          {activeAttendance && (
            <Chip compact icon="check-circle" textStyle={{ fontSize: 11 }}>
              En sitio
            </Chip>
          )}
        </View>

        <View style={styles.buttonRow}>
          {!activeAttendance ? (
            <Button
              mode="contained"
              icon="qrcode-scan"
              loading={attendanceBusy}
              disabled={attendanceBusy}
              onPress={() => handleQrAttendance('check-in')}
              style={styles.flexBtn}
            >
              Check-in QR
            </Button>
          ) : (
            <Button
              mode="contained-tonal"
              icon="qrcode-scan"
              loading={attendanceBusy}
              disabled={attendanceBusy}
              onPress={() => handleQrAttendance('check-out')}
              style={styles.flexBtn}
            >
              Check-out QR
            </Button>
          )}

          <Button
            mode={enRouteActive ? 'contained' : 'outlined'}
            icon={enRouteActive ? 'stop-circle-outline' : 'navigation-variant'}
            buttonColor={enRouteActive ? theme.colors.error : undefined}
            loading={trackingBusy}
            disabled={trackingBusy}
            onPress={handleToggleRoute}
            style={styles.flexBtn}
          >
            {enRouteActive ? 'Detener Ruta' : 'Iniciar Ruta (En Camino)'}
          </Button>
        </View>

        {enRouteActive && (
          <View style={styles.liveBanner}>
            <Divider style={{ marginVertical: 10 }} />
            <View style={styles.headerRow}>
              <Text variant="bodySmall" style={{ color: theme.colors.primary }}>
                GPS activo • {pingCount} pings enviados
                {lastTracking?.estimatedArrivalMinutes != null
                  ? ` • ETA ${lastTracking.estimatedArrivalMinutes} min`
                  : ''}
              </Text>
              <Button
                compact
                mode="text"
                onPress={handleMarkArrived}
                disabled={trackingBusy}
              >
                Llegué al sitio
              </Button>
            </View>
          </View>
        )}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginVertical: 10,
    borderRadius: 10,
    elevation: 2
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  flexBtn: {
    flexGrow: 1
  },
  liveBanner: {
    marginTop: 4
  }
});
