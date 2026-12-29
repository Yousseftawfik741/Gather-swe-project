import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes
} from 'react-router-dom';

import Navbar from './components/Navbar';
import Hero from './components/Hero';
import EventCategories from './components/EventCategories';
import Footer from './components/Footer';
import Login from './pages/Login';
import Register from './pages/Register';
import Venues from './pages/Venues';
import VenueDetails from './pages/VenueDetails';
import Wedding from './pages/Wedding';
import Birthday from './pages/Birthday';
import Celebrations from './pages/Celebrations';
import CorporateEvents from './pages/CorporateEvents';
import LiveEntertainment from './pages/LiveEntertainment';
import ServiceMarketplace from './pages/ServiceMarketplace';
import ServiceProviderDetails from './pages/ServiceProviderDetails';
import { IntegratedMyEvents, IntegratedEventBuilder, IntegratedEventDashboard, PublicInvitation } from './pages/IntegratedEvents';
import CustomerAccount from './pages/CustomerAccount';
import CustomerBookings from './pages/CustomerBookings';
import CustomerNotifications from './pages/CustomerNotifications';
import { AuthProvider } from './context/AuthContext';
import { VenueFavoritesProvider } from './context/VenueFavoritesContext';
import GuestRoute from './routing/GuestRoute';
import ProtectedRoute from './routing/ProtectedRoute';
import ProviderPortal from './pages/ProviderPortal';
import ProviderDashboard from './pages/ProviderDashboard';
import AdminDashboard from './pages/AdminDashboard';

import './styles/workspacePresentation.css';

function Home() {
  return (
    <div className="home-page">
      <Navbar />
      <Hero />
      <EventCategories />
      <Footer />
    </div>
  );
}

function VenuesPage() {
  return (
    <div className="venues-layout-page">
      <Navbar />
      <VenueFavoritesProvider>
        <Venues />
      </VenueFavoritesProvider>
      <Footer />
    </div>
  );
}

function VenueDetailsPage() {
  return (
    <div className="venue-details-layout-page">
      <Navbar />
      <VenueFavoritesProvider>
        <VenueDetails />
      </VenueFavoritesProvider>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route
            path="/"
            element={<Home />}
          />

          <Route
            path="/login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />

          <Route
            path="/register"
            element={
              <GuestRoute>
                <Register />
              </GuestRoute>
            }
          />

          <Route path="/partner" element={<Navigate to="/register?accountType=provider" replace />} />
          <Route path="/partner/login" element={<GuestRoute><Login /></GuestRoute>} />
          <Route path="/partner/register" element={<GuestRoute><Register /></GuestRoute>} />
          <Route path="/admin/login" element={<GuestRoute><Login /></GuestRoute>} />
          <Route
            path="/account"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerAccount />
              </ProtectedRoute>
            }
          />

          <Route
            path="/bookings"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerBookings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/bookings/:bookingId"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerBookings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/notifications"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerNotifications />
              </ProtectedRoute>
            }
          />

          <Route
            path="/events/weddings"
            element={<Wedding />}
          />

          <Route
            path="/events/birthdays"
            element={<Birthday />}
          />

          <Route
            path="/events/celebrations"
            element={<Celebrations />}
          />

          <Route
            path="/events/corporate"
            element={<CorporateEvents />}
          />

          <Route
            path="/events/live-entertainment"
            element={<LiveEntertainment />}
          />

          <Route
            path="/event-builder"
            element={<ProtectedRoute allowedRoles={['CUSTOMER', 'PROVIDER', 'ADMIN']}><IntegratedEventBuilder /></ProtectedRoute>}
          />

          <Route
            path="/my-events"
            element={<ProtectedRoute allowedRoles={['CUSTOMER']}><IntegratedMyEvents /></ProtectedRoute>}
          />

          <Route
            path="/my-events/:eventId/dashboard"
            element={<ProtectedRoute allowedRoles={['CUSTOMER']}><IntegratedEventDashboard /></ProtectedRoute>}
          />

          <Route
            path="/my-events/:eventId/guests"
            element={<ProtectedRoute allowedRoles={['CUSTOMER']}><IntegratedEventDashboard section="guests" /></ProtectedRoute>}
          />

          <Route
            path="/my-events/:eventId/budget"
            element={<ProtectedRoute allowedRoles={['CUSTOMER']}><IntegratedEventDashboard section="budget" /></ProtectedRoute>}
          />

          <Route
            path="/my-events/:eventId/seating"
            element={<ProtectedRoute allowedRoles={['CUSTOMER']}><IntegratedEventDashboard section="seating" /></ProtectedRoute>}
          />

          <Route path="/invitation" element={<PublicInvitation />} />

          <Route
            path="/provider"
            element={
              <ProtectedRoute allowedRoles={['PROVIDER']}>
                <ProviderPortal />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/provider/dashboard"
            element={
              <ProtectedRoute allowedRoles={['PROVIDER']}>
                <ProviderDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/services/:categoryId"
            element={<ServiceMarketplace />}
          />

          <Route
            path="/services/:categoryId/providers/:providerId"
            element={<ServiceProviderDetails />}
          />

          <Route
            path="/venues"
            element={<VenuesPage />}
          />

          <Route
            path="/venues/:venueId"
            element={<VenueDetailsPage />}
          />

          <Route
            path="/venue-details"
            element={
              <Navigate
                to="/venues"
                replace
              />
            }
          />

          <Route
            path="*"
            element={<main style={{ textAlign: 'center', padding: '15vh 1rem' }}>
              <h1>404 — Page not found</h1>
              <p>The page you requested could not be found.</p>
              <Link to="/">Return to Gather</Link>
            </main>}
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
