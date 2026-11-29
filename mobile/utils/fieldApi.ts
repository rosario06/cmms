import api, { authHeader } from './api';
import { getApiUrl } from '../config';

export interface AttendanceLogDTO {
  id: number;
  workOrderId: number;
  userId: number;
  userName?: string;
  checkInAt: string;
  checkOutAt?: string | null;
  checkInCode?: string;
  checkOutCode?: string;
  notes?: string;
}

export type WorkOrderTrackingStatus =
  | 'ASSIGNED'
  | 'EN_ROUTE'
  | 'ARRIVED'
  | 'WORKING'
  | 'COMPLETED';

export interface PublicTrackingDTO {
  workOrderId: number;
  workOrderCustomId: string;
  trackingToken: string;
  title: string;
  description?: string;
  address?: string;
  destinationLat?: number | null;
  destinationLng?: number | null;
  status: string;
  trackingStatus: WorkOrderTrackingStatus;
  progressStep: number;
  technicianName?: string;
  technicianPhone?: string;
  technicianRating?: number;
  technicianSpecialties?: string[];
  currentLat?: number | null;
  currentLng?: number | null;
  speedKmh?: number | null;
  heading?: number | null;
  estimatedArrivalMinutes?: number | null;
  distanceRemainingKm?: number | null;
  lastPingAt?: string | null;
}

export type TechnicianAvailability = 'ONLINE' | 'BUSY' | 'OFFLINE';

export interface TechnicianProfileDTO {
  id: number;
  userId: number;
  fullName: string;
  email: string;
  availabilityStatus: TechnicianAvailability;
  serviceRadiusKm: number;
  hourlyRate: number;
  specialties: string[];
  averageRating: number;
  completedJobsCount: number;
  bio?: string;
}

export interface PublicAssetQrDTO {
  id: number;
  name: string;
  publicQrCode: string;
  model?: string;
  serialNumber?: string;
  categoryName?: string;
  locationName?: string;
  locationHierarchy?: string;
  customerName?: string;
  companyName?: string;
}

export interface PortalRequestItem {
  id: number;
  customId: string;
  title: string;
  description?: string;
  priority: string;
  status: string;
  approvalStatus?: string;
  estimatedAmount?: number;
  assetName?: string;
  locationName?: string;
  workOrderId?: number;
  workOrderCustomId?: string;
  createdAt: string;
}

export interface PortalWorkOrderItem {
  id: number;
  customId: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  assetName?: string;
  locationName?: string;
  assignedTechnicians?: string[];
  trackingToken?: string;
  trackingStatus?: WorkOrderTrackingStatus;
  billableAmount?: number;
  currency?: string;
  paid?: boolean;
  createdAt: string;
}

export interface PortalApprovalItem {
  id: number;
  approvalRuleName?: string;
  entityType: string;
  entityId: number;
  entityTitle?: string;
  entityCustomId?: string;
  currentLevel: number;
  totalLevels: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  amount?: number;
  notes?: string;
  canCurrentUserAct: boolean;
  createdAt: string;
}

// --- Attendance (QR Check-in / Check-out) ---
export async function getActiveAttendance(
  woId: number
): Promise<AttendanceLogDTO | null> {
  const res = await api.get<Response>(`work-orders/${woId}/attendance/active`, {
    raw: true
  });
  if (res.status === 204) return null;
  return res.json();
}

export function checkInWorkOrder(
  woId: number,
  payload: {
    code: string;
    latitude?: number;
    longitude?: number;
    notes?: string;
  }
): Promise<AttendanceLogDTO> {
  return api.post<AttendanceLogDTO>(
    `work-orders/${woId}/check-in`,
    payload,
    undefined,
    true
  );
}

export function checkOutWorkOrder(
  woId: number,
  payload: {
    code?: string;
    latitude?: number;
    longitude?: number;
    notes?: string;
  }
): Promise<AttendanceLogDTO> {
  return api.post<AttendanceLogDTO>(
    `work-orders/${woId}/check-out`,
    payload,
    undefined,
    true
  );
}

// --- Live GPS Tracking ---
export function startRouteTracking(
  woId: number,
  lat?: number,
  lng?: number
): Promise<PublicTrackingDTO> {
  const params = new URLSearchParams();
  if (typeof lat === 'number') params.append('lat', String(lat));
  if (typeof lng === 'number') params.append('lng', String(lng));
  const qs = params.toString();
  return api.post<PublicTrackingDTO>(
    `tracking/work-orders/${woId}/start-route${qs ? `?${qs}` : ''}`,
    {},
    undefined,
    true
  );
}

export function sendTrackingPing(payload: {
  workOrderId: number;
  latitude: number;
  longitude: number;
  speedKmh?: number;
  heading?: number;
  trackingStatus?: WorkOrderTrackingStatus;
}): Promise<PublicTrackingDTO> {
  return api.post<PublicTrackingDTO>('tracking/ping', payload, undefined, true);
}

export function updateTrackingStatus(
  woId: number,
  status: WorkOrderTrackingStatus
): Promise<PublicTrackingDTO> {
  return api.post<PublicTrackingDTO>(
    `tracking/work-orders/${woId}/status?status=${encodeURIComponent(status)}`,
    {},
    undefined,
    true
  );
}

export function getPublicTracking(
  trackingToken: string
): Promise<PublicTrackingDTO> {
  return api.get<PublicTrackingDTO>(
    `public/tracking/${encodeURIComponent(trackingToken)}`
  );
}

// --- Marketplace Technician Availability ---
export function getMyTechnicianProfile(): Promise<TechnicianProfileDTO> {
  return api.get<TechnicianProfileDTO>('marketplace/profile/me');
}

export function updateMyTechnicianProfile(dto: {
  availabilityStatus?: TechnicianAvailability;
  currentLat?: number;
  currentLng?: number;
}): Promise<TechnicianProfileDTO> {
  return api.post<TechnicianProfileDTO>(
    'marketplace/profile/me',
    dto,
    undefined,
    true
  );
}

// --- Customer Portal & Public QR ---
export function getPortalRequests(): Promise<PortalRequestItem[]> {
  return api.get<PortalRequestItem[]>('portal/requests');
}

export function getPortalWorkOrders(): Promise<PortalWorkOrderItem[]> {
  return api.get<PortalWorkOrderItem[]>('portal/work-orders');
}

export function getPortalApprovals(): Promise<PortalApprovalItem[]> {
  return api.get<PortalApprovalItem[]>('portal/approvals');
}

export function respondPortalApproval(
  id: number,
  approved: boolean,
  comment?: string
): Promise<PortalApprovalItem> {
  return api.post<PortalApprovalItem>(
    `portal/approvals/${id}/respond`,
    { decision: approved ? 'APPROVED' : 'REJECTED', comment },
    undefined,
    true
  );
}

export function checkoutWorkOrder(
  woId: number,
  paymentMethod = 'CARD'
): Promise<any> {
  return api.post(
    `payments/checkout/${woId}`,
    { paymentMethod },
    undefined,
    true
  );
}

export function getPublicAssetByQr(qrCode: string): Promise<PublicAssetQrDTO> {
  return api.get<PublicAssetQrDTO>(
    `public/assets/qr/${encodeURIComponent(qrCode)}`
  );
}

export async function uploadPublicQrImage(
  qrCode: string,
  file: { uri: string; name: string; type: string }
): Promise<{ id: number }[]> {
  const formData = new FormData();
  // @ts-ignore React Native FormData file object
  formData.append('files', file);
  const headers = await authHeader(false);
  delete (headers as any)['Content-Type'];
  const baseUrl = await getApiUrl();
  const res = await fetch(
    `${baseUrl}public/requests/qr/${encodeURIComponent(qrCode)}/files`,
    {
      method: 'POST',
      headers,
      body: formData
    }
  );
  if (!res.ok) {
    throw new Error('Error al subir evidencia fotográfica');
  }
  return res.json();
}

export function createPublicQrRequest(payload: {
  qrCode: string;
  title: string;
  description?: string;
  priority: string;
  reporterName?: string;
  reporterEmail?: string;
  reporterPhone?: string;
  fileIds?: number[];
}): Promise<{ id: number; customId: string; status: string }> {
  return api.post('public/requests/from-qr', payload, undefined, true);
}
