import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { WorkspaceNotifications } from '../components/ProviderOperations';
import { useAuth } from '../context/AuthContext';
import './ProviderDashboard.css';
import './CustomerBookings.css';

export default function CustomerNotifications() {
  const { user, runProtectedRequest } = useAuth();

  return (
    <div className="gather-bookings-page">
      <Navbar />

      <main className="gather-bookings-main">
        <header className="gather-bookings-heading">
          <Link to="/account" className="gather-bookings-back">
            ← Back to my account
          </Link>

          <h1>My notifications</h1>

          <p>Updates about your booking and cancellation requests.</p>
        </header>

        <WorkspaceNotifications
          userId={user.id}
          runProtectedRequest={runProtectedRequest}
        />
      </main>

      <Footer />
    </div>
  );
}
