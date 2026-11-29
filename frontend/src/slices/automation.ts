import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';
import type { AppThunk } from 'src/store';
import api from '../utils/api';
import { Page, getInitialPage } from '../models/owns/page';
import { revertAll } from 'src/utils/redux';
import {
  AutomationExecutionLog,
  AutomationWorkflow,
  AutomationWorkflowInput
} from '../models/owns/automation';

const basePath = 'automations';

interface AutomationState {
  workflows: AutomationWorkflow[];
  logs: Page<AutomationExecutionLog>;
  loadingWorkflows: boolean;
  loadingLogs: boolean;
}

const initialState: AutomationState = {
  workflows: [],
  logs: getInitialPage<AutomationExecutionLog>(),
  loadingWorkflows: false,
  loadingLogs: false
};

const slice = createSlice({
  name: 'automations',
  initialState,
  extraReducers: (builder) => builder.addCase(revertAll, () => initialState),
  reducers: {
    setWorkflows(
      state,
      action: PayloadAction<{ workflows: AutomationWorkflow[] }>
    ) {
      state.workflows = action.payload.workflows;
    },
    addWorkflow(state, action: PayloadAction<{ workflow: AutomationWorkflow }>) {
      state.workflows = [action.payload.workflow, ...state.workflows];
    },
    editWorkflow(
      state,
      action: PayloadAction<{ workflow: AutomationWorkflow }>
    ) {
      state.workflows = state.workflows.map((w) =>
        w.id === action.payload.workflow.id ? action.payload.workflow : w
      );
    },
    deleteWorkflow(state, action: PayloadAction<{ id: number }>) {
      state.workflows = state.workflows.filter(
        (w) => w.id !== action.payload.id
      );
    },
    setLogs(
      state,
      action: PayloadAction<{ logs: Page<AutomationExecutionLog> }>
    ) {
      state.logs = action.payload.logs;
    },
    setLoadingWorkflows(state, action: PayloadAction<{ loading: boolean }>) {
      state.loadingWorkflows = action.payload.loading;
    },
    setLoadingLogs(state, action: PayloadAction<{ loading: boolean }>) {
      state.loadingLogs = action.payload.loading;
    }
  }
});

export const reducer = slice.reducer;

export const getAutomationWorkflows = (): AppThunk => async (dispatch) => {
  try {
    dispatch(slice.actions.setLoadingWorkflows({ loading: true }));
    const workflows = await api.get<AutomationWorkflow[]>(basePath);
    dispatch(slice.actions.setWorkflows({ workflows }));
  } finally {
    dispatch(slice.actions.setLoadingWorkflows({ loading: false }));
  }
};

export const createAutomationWorkflow =
  (data: AutomationWorkflowInput): AppThunk =>
  async (dispatch) => {
    const workflow = await api.post<AutomationWorkflow>(basePath, data);
    dispatch(slice.actions.addWorkflow({ workflow }));
    return workflow;
  };

export const updateAutomationWorkflow =
  (id: number, data: AutomationWorkflowInput): AppThunk =>
  async (dispatch) => {
    const workflow = await api.patch<AutomationWorkflow>(
      `${basePath}/${id}`,
      data
    );
    dispatch(slice.actions.editWorkflow({ workflow }));
    return workflow;
  };

export const toggleAutomationWorkflow =
  (id: number, active: boolean): AppThunk =>
  async (dispatch) => {
    const workflow = await api.patch<AutomationWorkflow>(
      `${basePath}/${id}/toggle?active=${active}`,
      {}
    );
    dispatch(slice.actions.editWorkflow({ workflow }));
    return workflow;
  };

export const deleteAutomationWorkflow =
  (id: number): AppThunk =>
  async (dispatch) => {
    await api.deletes(`${basePath}/${id}`);
    dispatch(slice.actions.deleteWorkflow({ id }));
  };

export const getAutomationLogs =
  (page = 0, size = 20, workflowId?: number | null): AppThunk =>
  async (dispatch) => {
    try {
      dispatch(slice.actions.setLoadingLogs({ loading: true }));
      const q = new URLSearchParams({
        page: String(page),
        size: String(size)
      });
      if (workflowId) q.set('workflowId', String(workflowId));
      const logs = await api.get<Page<AutomationExecutionLog>>(
        `${basePath}/logs?${q.toString()}`
      );
      dispatch(slice.actions.setLogs({ logs }));
    } finally {
      dispatch(slice.actions.setLoadingLogs({ loading: false }));
    }
  };

export default slice;
