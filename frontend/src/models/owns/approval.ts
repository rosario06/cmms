import { RoleCode } from './role';
import { Priority } from './workOrder';

export type ApprovalEntityType = 'REQUEST' | 'WORK_ORDER' | 'INVOICE';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ApprovalStep {
  id?: number;
  levelOrder: number;
  approverRole?: RoleCode | null;
  approverUserId?: number | null;
  approverUserName?: string | null;
  slaHours: number;
}

export interface ApprovalRule {
  id: number;
  name: string;
  entityType: ApprovalEntityType;
  minAmountThreshold: number;
  priorityFilter?: Priority | null;
  requiredLevels: number;
  active: boolean;
  steps: ApprovalStep[];
  createdAt: string;
}

export interface ApprovalRuleInput {
  name: string;
  entityType: ApprovalEntityType;
  minAmountThreshold: number;
  priorityFilter?: Priority | null;
  requiredLevels: number;
  active: boolean;
  steps: ApprovalStep[];
}

export interface ApprovalDecision {
  id: number;
  levelOrder: number;
  decision: ApprovalStatus;
  decidedById?: number | null;
  decidedByName?: string | null;
  comment?: string | null;
  decidedAt: string;
}

export interface ApprovalRequest {
  id: number;
  approvalRuleId?: number | null;
  approvalRuleName?: string | null;
  entityType: ApprovalEntityType;
  entityId: number;
  entityTitle: string;
  entityCustomId?: string | null;
  currentLevel: number;
  totalLevels: number;
  status: ApprovalStatus;
  requestedById?: number | null;
  requestedByName?: string | null;
  customerId?: number | null;
  customerName?: string | null;
  amount?: number | null;
  notes?: string | null;
  rejectionReason?: string | null;
  decisions: ApprovalDecision[];
  canCurrentUserAct: boolean;
  createdAt: string;
  updatedAt: string;
}
