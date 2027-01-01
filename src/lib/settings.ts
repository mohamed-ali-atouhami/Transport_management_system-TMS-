export const ITEMS_PER_PAGE = 10;

/** Notifications page size (matches `notificationFiltersSchema` default). */
export const NOTIFICATIONS_PER_PAGE = 20;

type RouteAccessMap = {
  [key: string]: string[];
};

export const routeAccessMap: RouteAccessMap = {
  "/admin(.*)": ["admin"],
  "/driver(.*)": ["driver"],
  "/client(.*)": ["client"],
  // (.*) covers detail pages such as /list/trips/[id]. Exact paths left those pages unprotected.
  "/list/users(.*)": ["admin"],
  "/list/drivers(.*)": ["admin", "driver"],
  "/list/clients(.*)": ["admin", "client"],
  "/list/vehicles(.*)": ["admin"],
  "/list/trips(.*)": ["admin", "driver", "client"],
  "/list/shipments(.*)": ["admin", "client", "driver"],
  "/list/issues(.*)": ["admin", "driver"],
  "/list/expenses(.*)": ["admin"],
  "/notifications(.*)": ["admin", "driver", "client"],
  "/list/maintenance(.*)": ["admin"],
  "/list/audit(.*)": ["admin"],
};