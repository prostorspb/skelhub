/**
 * Project Store - Constraints Slice
 *
 * Constraint CRUD operations.
 */

import type {
  SliceCreator,
  ConstraintActions,
  Constraint,
  ConstraintType,
  DimensionalConstraintType,
} from '../types';

interface GeometricConstraint {
  id: string;
  type: ConstraintType;
  entityIds: string[];
  createdAt: number;
  auto: boolean;
}

interface DimensionalConstraint {
  id: string;
  type: DimensionalConstraintType;
  entityIds: string[];
  value: number;
  driven: boolean;
  createdAt: number;
  auto: boolean;
}

export const createConstraintsSlice: SliceCreator<ConstraintActions> = (set, get) => ({
  addConstraint: (type: ConstraintType, entityIds: string[], auto = false) => {
    const id = crypto.randomUUID();
    const newConstraint: GeometricConstraint = {
      id,
      type,
      entityIds,
      createdAt: Date.now(),
      auto,
    };
    set((state) => ({
      constraints: {
        ...state.constraints,
        [id]: newConstraint as unknown as Constraint,
      },
    }));
    return id;
  },

  addDimensionalConstraint: (
    type: DimensionalConstraintType,
    entityIds: string[],
    value: number,
    driven = false
  ) => {
    const id = crypto.randomUUID();
    const newConstraint: DimensionalConstraint = {
      id,
      type,
      entityIds,
      value,
      driven,
      createdAt: Date.now(),
      auto: false,
    };
    set((state) => ({
      constraints: {
        ...state.constraints,
        [id]: newConstraint as unknown as Constraint,
      },
    }));
    return id;
  },

  deleteConstraint: (id: string) => {
    set((state) => {
      const newConstraints = { ...state.constraints };
      delete newConstraints[id];
      return { constraints: newConstraints };
    });
  },

  getConstraintsForEntity: (entityId: string) => {
    const { constraints } = get();
    return Object.values(constraints).filter((c) =>
      c.entityIds.includes(entityId)
    );
  },

  clearAutoConstraints: () => {
    set((state) => {
      const newConstraints: Record<string, Constraint> = {};
      for (const [id, constraint] of Object.entries(state.constraints)) {
        if (!constraint.auto) {
          newConstraints[id] = constraint;
        }
      }
      return { constraints: newConstraints };
    });
  },
});
