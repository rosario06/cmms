import { PaymentsProvider } from './integration';
import { Priority } from './workOrder';

export type TechnicianAvailability = 'ONLINE' | 'BUSY' | 'OFFLINE';

export type WorkOrderTrackingStatus =
  | 'ASSIGNED'
  | 'EN_ROUTE'
  | 'ARRIVED'
  | 'WORKING'
  | 'COMPLETED';

export type MarketplacePaymentStatus =
  | 'PENDING'
  | 'AUTHORIZED'
  | 'CAPTURED'
  | 'REFUNDED'
  | 'FAILED';

export type MarketplacePayoutStatus = 'HELD' | 'READY_FOR_PAYOUT' | 'PAID_OUT';

export type TechnicianPayoutStatus = 'PENDING' | 'PROCESSED';

export interface TechnicianProfile {
  id: number;
  userId: number;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  imageUrl?: string | null;
  marketplaceVerified: boolean;
  availabilityStatus: TechnicianAvailability;
  currentLat?: number | null;
  currentLng?: number | null;
  lastLocationUpdatedAt?: string | null;
  serviceRadiusKm: number;
  hourlyRate: number;
  specialties: string[];
  averageRating: number;
  completedJobsCount: number;
  bio?: string | null;
  distanceKm?: number | null;
  estimatedArrivalMinutes?: number | null;
}

export interface TechnicianProfileUpdate {
  marketplaceVerified?: boolean;
  availabilityStatus?: TechnicianAvailability;
  currentLat?: number | null;
  currentLng?: number | null;
  serviceRadiusKm?: number;
  hourlyRate?: number;
  specialties?: string[];
  bio?: string;
}

export interface MarketplaceServiceOrderCreate {
  title: string;
  description?: string;
  priority: Priority;
  technicianProfileId?: number;
  assetId?: number | null;
  locationId?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  address?: string;
  estimatedAmount?: number | null;
}

export interface TrackingPoint {
  latitude: number;
  longitude: number;
  speedKmh?: number | null;
  heading?: number | null;
  estimatedArrivalMinutes?: number | null;
  recordedAt: string;
}

export interface PublicTrackingData {
  workOrderId: number;
  workOrderCustomId: string;
  trackingToken: string;
  title: string;
  description?: string | null;
  address?: string | null;
  destinationLat?: number | null;
  destinationLng?: number | null;
  status: string;
  trackingStatus: WorkOrderTrackingStatus;
  progressStep: number;
  technicianName?: string | null;
  technicianPhone?: string | null;
  technicianImageUrl?: string | null;
  technicianRating?: number | null;
  technicianSpecialties: string[];
  currentLat?: number | null;
  currentLng?: number | null;
  speedKmh?: number | null;
  heading?: number | null;
  estimatedArrivalMinutes?: number | null;
  distanceRemainingKm?: number | null;
  lastPingAt?: string | null;
  trail: TrackingPoint[];
}

export interface MarketplaceTransaction {
  id: number;
  transactionCode: string;
  workOrderId?: number | null;
  workOrderCustomId?: string | null;
  workOrderTitle?: string | null;
  customerInvoiceId?: number | null;
  customerInvoiceNumber?: string | null;
  clientUserId?: number | null;
  clientName?: string | null;
  technicianProfileId?: number | null;
  technicianName?: string | null;
  payoutId?: number | null;
  grossAmount: number;
  platformCommissionPercent: number;
  platformCommissionAmount: number;
  technicianNetAmount: number;
  currency: string;
  paymentProvider?: PaymentsProvider | null;
  providerPaymentIntentId?: string | null;
  paymentStatus: MarketplacePaymentStatus;
  payoutStatus: MarketplacePayoutStatus;
  createdAt: string;
  paidAt?: string | null;
}

export interface TechnicianPendingPayout {
  technicianProfileId: number;
  technicianName: string;
  technicianEmail?: string | null;
  readyCount: number;
  pendingAmount: number;
  currency: string;
}

export interface TechnicianPayout {
  id: number;
  payoutNumber: string;
  technicianProfileId: number;
  technicianName: string;
  technicianEmail?: string | null;
  totalAmount: number;
  currency: string;
  status: TechnicianPayoutStatus;
  referenceNumber?: string | null;
  processedAt?: string | null;
  createdAt: string;
}

export interface MarketplaceFinanceSummary {
  grossVolume: number;
  platformCommissionTotal: number;
  pendingPayoutsTotal: number;
  paidOutTotal: number;
  transactionCount: number;
  currency: string;
  transactions: MarketplaceTransaction[];
  pendingTechnicians: TechnicianPendingPayout[];
  payouts: TechnicianPayout[];
}
