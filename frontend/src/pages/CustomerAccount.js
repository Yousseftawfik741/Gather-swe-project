import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import './CustomerAccount.css';

function CustomerAccount() {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated || !user) {
    return null;
  }

  const firstName = user.firstName.trim();
  const lastName = user.lastName.trim();

  const displayName =
    [firstName, lastName].filter(Boolean).join(' ') ||
    'Customer';

  const initials = [firstName, lastName]
    .filter(Boolean)
    .map((name) => Array.from(name)[0].toUpperCase())
    .join('') || 'C';

  return (
    <div className="gather-account-page">
      <Navbar />

      <main className="gather-account-main">
        <header className="gather-account-heading">
          <Link
            to="/"
            className="gather-account-back"
          >
            ← Back to home
          </Link>

          <h1>My account</h1>

          <p>
            View your personal information and manage
            your Gather experience.
          </p>
        </header>

        <section
          className="gather-account-overview"
          aria-label="Account overview"
        >
          <div
            className="gather-account-avatar"
            aria-hidden="true"
          >
            {initials}
          </div>

          <div className="gather-account-identity">
            <h2>{displayName}</h2>
            <p>{user.email}</p>

            <span className="gather-account-role">
              Customer
            </span>
          </div>
        </section>

        <div className="gather-account-grid">
          <section
            className="gather-account-card"
            aria-labelledby="account-information-heading"
          >
            <h2 id="account-information-heading">
              Personal information
            </h2>

            <dl className="gather-account-details">
              <div>
                <dt>First name</dt>
                <dd>{firstName || 'Not provided'}</dd>
              </div>

              <div>
                <dt>Last name</dt>
                <dd>{lastName || 'Not provided'}</dd>
              </div>

              <div>
                <dt>Email address</dt>
                <dd>{user.email}</dd>
              </div>

              <div>
                <dt>Account type</dt>
                <dd>Customer</dd>
              </div>
            </dl>
          </section>

          <section
            className="gather-account-card"
            aria-labelledby="account-activities-heading"
          >
            <h2 id="account-activities-heading">
              Your activities
            </h2>

            <div className="gather-account-activities">
              <div className="gather-account-activity">
                <div>
                  <h3>My events</h3>

                  <p>
                    View and organize your existing events.
                  </p>
                </div>

                <Link to="/my-events">
                  View events →
                </Link>
              </div>

              <div className="gather-account-activity">
                <div>
                  <h3>My bookings</h3>

                  <p>
                    Manage reservations, payments and
                    cancellation requests.
                  </p>
                </div>

                <Link to="/bookings">
                  View bookings →
                </Link>
              </div>

              <div className="gather-account-activity">
                <div>
                  <h3>My notifications</h3>

                  <p>
                    Read updates about your booking requests.
                  </p>
                </div>

                <Link to="/notifications">
                  View notifications →
                </Link>
              </div>

              <div className="gather-account-activity">
                <div>
                  <h3>Plan an event</h3>

                  <p>
                    Create a new event and start planning.
                  </p>
                </div>

                <Link to="/event-builder">
                  Create event →
                </Link>
              </div>

              <div className="gather-account-activity">
                <div>
                  <h3>Discover venues</h3>

                  <p>
                    Find the right setting for your occasion.
                  </p>
                </div>

                <Link to="/venues">
                  Explore venues →
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default CustomerAccount;