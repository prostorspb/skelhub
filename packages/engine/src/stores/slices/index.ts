/**
 * Store Slices
 *
 * Modular slices for composing Zustand stores.
 */

export { createNodesSlice } from './nodesSlice';
export type { NodesSlice, NodesSliceState, NodesSliceActions } from './nodesSlice';

export { createEdgesSlice } from './edgesSlice';
export type { EdgesSlice, EdgesSliceState, EdgesSliceActions } from './edgesSlice';

export { createConnectorsSlice } from './connectorsSlice';
export type {
  ConnectorsSlice,
  ConnectorsSliceState,
  ConnectorsSliceActions,
  ConnectorConfig,
  CoreConfig,
} from './connectorsSlice';

export { createProfilesSlice } from './profilesSlice';
export type {
  ProfilesSlice,
  ProfilesSliceState,
  ProfilesSliceActions,
  RodProfile,
} from './profilesSlice';

export { createReinforcementsSlice } from './reinforcementsSlice';
export type {
  ReinforcementsSlice,
  ReinforcementsSliceState,
  ReinforcementsSliceActions,
  ReinforcementGroup,
} from './reinforcementsSlice';

export { createUISlice } from './uiSlice';
export type {
  UISlice,
  UISliceState,
  UISliceActions,
  ToolType,
  DrawPlane,
  EditorModule,
  Selection,
} from './uiSlice';
