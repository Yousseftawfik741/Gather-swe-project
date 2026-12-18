
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import BirthdayHero from '../components/BirthdayHero';
import BirthdaySearch from '../components/BirthdaySearch';
import BirthdayServices from './BirthdayServices';

import './Birthday.css';

function Birthday() {
  return (
    <div className="birthday-page">
      <Navbar />

      <main className="birthday-main">
        <BirthdayHero />
        <BirthdaySearch />
        <BirthdayServices />
      </main>

      <Footer />
    </div>
  );
}

export default Birthday;
