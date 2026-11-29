import { AssetMiniDTO } from './asset';
import { LocationMiniDTO } from './location';
import { Priority } from './workOrder';
import File from './file';

export interface PortalContext {
  customerId: number;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  locations: LocationMiniDTO[];
  assets: AssetMiniDTO[];
}

export interface PortalRequestCreate {
  title: string;
  description?: string;
  priority: Priority;
  assetId?: number | null;
  locationId?: number | null;
  dueDate?: string | null;
  estimatedAmount?: number | null;
  fileIds?: number[];
}

export interface PortalRequest {
  id: number;
  customId: string;
  title: string;
  description?: string;
  priority: Priority;
  status: 'PENDING' | 'APPROVED' | 'CANCELLED';
  approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  estimatedAmount?: number | null;
  assetId?: number | null;
  assetName?: string | null;
  locationId?: number | null;
  locationName?: string | null;
  workOrderId?: number | null;
  workOrderCustomId?: string | null;
  files: File[];
  createdAt: string;
}

export interface PortalWorkOrderComment {
  id: number;
  authorName: string;
  content: string;
  createdAt: string;
  files: File[];
}

export interface PortalWorkOrder {
  id: number;
  customId: string;
  title: string;
  description?: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETE' | 'EN_ROUTE';
  priority: Priority;
  assetName?: string | null;
  locationName?: string | null;
  assignedTechnicians: string[];
  teamName?: string | null;
  estimatedStartDate?: string | null;
  dueDate?: string | null;
  completedOn?: string | null;
  feedback?: string | null;
  slaStatus?: string | null;
  slaResolutionDueAt?: string | null;
  comments: PortalWorkOrderComment[];
  completionFiles: File[];
  trackingToken?: string | null;
  trackingStatus?: 'ASSIGNED' | 'EN_ROUTE' | 'ARRIVED' | 'WORKING' | 'COMPLETED' | null;
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  billableAmount?: number | null;
  currency?: string | null;
  paid?: boolean;
  createdAt: string;
}
