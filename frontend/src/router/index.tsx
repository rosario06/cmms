import { RouteObject } from 'react-router';

import Authenticated from 'src/components/Authenticated';
import ExtendedSidebarLayout from 'src/layouts/ExtendedSidebarLayout';
import appRoutes from './app';
import accountRoutes from './account';
import oauthRoutes from './oauth';
import { lazy, Suspense } from 'react';
import SuspenseLoader from '../components/SuspenseLoader';
import Status404 from '../content/pages/Status/Status404';
import { Navigate } from 'react-router-dom';

const Loader = (Component) => (props) =>
  (
    <Suspense fallback={<SuspenseLoader />}>
      <Component {...props} />
    </Suspense>
  );

const PaymentSuccess = Loader(
  lazy(() => import('../content/pages/Payment/Success'))
);

const RequestPortalPublicPage = Loader(
  lazy(
    () =>
      import(
        '../content/own/Settings/Features/RequestPortal/PublicPage/RequestPortalPublicPage'
      )
  )
);

const CustomerPortal = Loader(
  lazy(() => import('../content/own/Portal'))
);

const PublicQrRequest = Loader(
  lazy(() => import('../content/pages/PublicQrRequest'))
);

const PublicTracking = Loader(
  lazy(() => import('../content/pages/PublicTracking'))
);

const MarketplacePage = Loader(
  lazy(() => import('../content/own/Marketplace'))
);

const router: RouteObject[] = [
  {
    path: 'account',
    children: accountRoutes
  },
  { path: 'oauth2', children: oauthRoutes },
  {
    path: 'payment/success',
    element: <PaymentSuccess />
  },
  {
    path: 'request-portal/:uuid',
    element: <RequestPortalPublicPage />
  },
  {
    path: 'request-qr/:qrCode',
    element: <PublicQrRequest />
  },
  {
    path: 'track/:trackingToken',
    element: <PublicTracking />
  },
  {
    path: 'portal',
    children: [
      {
        path: '',
        element: (
          <Authenticated>
            <CustomerPortal />
          </Authenticated>
        )
      },
      {
        path: 'marketplace',
        element: (
          <Authenticated>
            <MarketplacePage portalMode />
          </Authenticated>
        )
      }
    ]
  },
  {
    path: 'app',
    element: (
      <Authenticated>
        <ExtendedSidebarLayout />
      </Authenticated>
    ),
    children: appRoutes
  },
  {
    path: '',
    element: <Navigate to={'/app/work-orders'} />
  },
  {
    path: '*',
    element: <Status404 />
  }
];

export default router;
