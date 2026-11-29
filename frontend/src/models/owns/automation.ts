export type AutomationTriggerEvent =
  | 'WORK_ORDER_CREATED'
  | 'WORK_ORDER_COMPLETED'
  | 'SLA_AT_RISK'
  | 'CHECKLIST_ITEM_FAILED'
  | 'REQUEST_APPROVED';

export type AutomationConditionOperator =
  | 'EQUALS'
  | 'NOT_EQUALS'
  | 'CONTAINS'
  | 'IN';

export type AutomationActionType =
  | 'CREATE_WORK_ORDER'
  | 'ASSIGN_USER'
  | 'ASSIGN_TEAM'
  | 'CHANGE_PRIORITY'
  | 'SEND_NOTIFICATION';

export interface AutomationCondition {
  field: string;
  operator: AutomationConditionOperator;
  value: string;
}

export interface AutomationAction {
  type: AutomationActionType;
  params: Record<string, any>;
}

export interface AutomationWorkflow {
  id: number;
  name: string;
  description?: string;
  triggerEvent: AutomationTriggerEvent;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationWorkflowInput {
  name: string;
  description?: string;
  triggerEvent: AutomationTriggerEvent;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  active: boolean;
}

export interface AutomationExecutionLog {
  id: number;
  workflowId?: number | null;
  workflowName?: string | null;
  triggerEvent?: AutomationTriggerEvent | null;
  triggerEntityId?: number | null;
  status: 'SUCCESS' | 'FAILED';
  executedActionsSummary?: string | null;
  errorMessage?: string | null;
  executedAt: string;
}
