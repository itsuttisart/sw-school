import { createContext, useContext } from 'react';

export type MenuAction = 'view' | 'create' | 'update' | 'delete';
export type MenuPermission = {
  can_view: boolean;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
};

type PermissionState = {
  ready: boolean;
  permissions: Map<string, MenuPermission>;
};

const defaultPermission: MenuPermission = {
  can_view: true,
  can_create: true,
  can_update: true,
  can_delete: true,
};

const MenuPermissionContext = createContext<PermissionState>({
  ready: false,
  permissions: new Map(),
});

export const MenuPermissionProvider = MenuPermissionContext.Provider;

export function useMenuPermission(menuKey: string) {
  const state = useContext(MenuPermissionContext);
  const permission = state.permissions.get(menuKey);
  const value = state.ready ? permission || {
    can_view: false,
    can_create: false,
    can_update: false,
    can_delete: false,
  } : defaultPermission;

  return {
    canView: value.can_view,
    canCreate: value.can_create,
    canUpdate: value.can_update,
    canDelete: value.can_delete,
    can: (action: MenuAction) => value[`can_${action}`],
  };
}
