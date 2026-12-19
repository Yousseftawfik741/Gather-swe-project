
import OccasionDiscovery from '../components/OccasionDiscovery';
import { entertainmentDiscovery } from '../data/occasionDiscovery';

export default function LiveEntertainment() {
  return (
    <OccasionDiscovery config={entertainmentDiscovery} />
  );
}
