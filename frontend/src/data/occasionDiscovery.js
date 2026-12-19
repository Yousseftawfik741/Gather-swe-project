
import { venues } from './venues';

const imageBase = `${process.env.PUBLIC_URL}/images`;

export function buildVenueRecommendations(
  source,
  venueTypes,
  fallback
) {
  const recommendations = source
    .filter(
      (venue) =>
        venue.id != null &&
        typeof venue.name === 'string' &&
        venue.name.trim() !== '' &&
        venueTypes.includes(venue.type)
    )
    .slice(0, 3)
    .map((venue) => ({
      id: `featured-${venue.id}`,
      title: venue.name,
      description: [
        venue.type,
        venue.city,
        Number.isFinite(venue.capacity)
          ? `Capacity: ${venue.capacity}`
          : null
      ].filter(Boolean).join(' · '),
      image: venue.images?.[0],
      href: `/venues/${encodeURIComponent(String(venue.id))}`,
      action: 'View venue'
    }));

  return recommendations.length > 0
    ? recommendations
    : fallback;
}

const corporateVenueIdeas = [
  {
    id: 'conference-spaces',
    title: 'Conference Spaces',
    description:
      'Explore spaces for presentations, seminars and professional gatherings.',
    href: '/venues',
    action: 'Browse venues'
  },
  {
    id: 'business-hotels',
    title: 'Hotels and Ballrooms',
    description:
      'Discover elegant settings for formal dinners and business receptions.',
    href: '/venues',
    action: 'Browse venues'
  },
  {
    id: 'meeting-spaces',
    title: 'Meeting Spaces',
    description:
      'Find comfortable environments for smaller professional gatherings.',
    href: '/venues',
    action: 'Browse venues'
  }
];

const entertainmentVenueIdeas = [
  {
    id: 'performance-venues',
    title: 'Performance Venues',
    description:
      'Explore spaces for live performances and stage productions.',
    href: '/venues',
    action: 'Browse venues'
  },
  {
    id: 'outdoor-venues',
    title: 'Outdoor Venues',
    description:
      'Discover open-air settings for festivals and musical events.',
    href: '/venues',
    action: 'Browse venues'
  },
  {
    id: 'private-venues',
    title: 'Private Event Spaces',
    description:
      'Explore versatile settings for exclusive entertainment experiences.',
    href: '/venues',
    action: 'Browse venues'
  }
];

export const corporateDiscovery = {
  id: 'corporate',

  hero: {
    title: 'Make Business Events Extraordinary',
    description:
      'Discover inspiring venues and professional services for conferences, meetings, corporate dinners and memorable business gatherings.',
    image: `${imageBase}/corporate/corporate-hero.jpg`
  },

  selectionTitle: 'What are you planning?',
  venueHref: '/venues',

  eventTypes: [
    {
      id: 'conference',
      title: 'Conferences',
      description: 'Inspiring spaces for knowledge and connections.',
      occasion: 'conference'
    },
    {
      id: 'business-meeting',
      title: 'Business Meetings',
      description: 'Professional settings for productive conversations.',
      occasion: 'corporate'
    },
    {
      id: 'corporate-dinner',
      title: 'Corporate Dinners',
      description: 'Elegant experiences for colleagues and clients.',
      occasion: 'corporate'
    },
    {
      id: 'product-launch',
      title: 'Product Launches',
      description: 'Introduce your next big idea with confidence.',
      occasion: 'corporate'
    },
    {
      id: 'networking',
      title: 'Networking Events',
      description: 'Bring professionals together in memorable settings.',
      occasion: 'corporate'
    },
    {
      id: 'team-building',
      title: 'Team Building',
      description: 'Create meaningful experiences for your team.',
      occasion: 'corporate'
    }
  ],

  venuesTitle: 'Find the Perfect Corporate Setting',

  venues: buildVenueRecommendations(
    venues,
    ['Conference Halls', 'Hotels'],
    corporateVenueIdeas
  ),

  servicesTitle: 'Discover Professional Services',

  services: [
    {
      id: 'catering',
      title: 'Catering',
      description:
        'Browse the current catering collection and discuss business event requirements with providers.',
      href: '/services/catering'
    },
    {
      id: 'planning',
      title: 'Event Planning',
      description:
        'Explore planning services for coordination, organization and event support.',
      href: '/services/planning'
    },
    {
      id: 'photography',
      title: 'Photography',
      description:
        'Discover photographers and confirm their availability for professional events.',
      href: '/services/photography'
    }
  ],

  ctaTitle: 'Bring Your Next Business Event to Life'
};

export const entertainmentDiscovery = {
  id: 'entertainment',

  hero: {
    title: 'Experience Entertainment Like Never Before',
    description:
      'Bring people together through live music, unforgettable performances and extraordinary entertainment experiences.',
    image: `${imageBase}/entertainment/entertainment-hero.jpg`
  },

  selectionTitle: 'Choose Your Entertainment Experience',
  venueHref: '/venues',

  eventTypes: [
    {
      id: 'concert',
      title: 'Concerts',
      description: 'Experience the excitement of live music.',
      occasion: 'other'
    },
    {
      id: 'live-band',
      title: 'Live Bands',
      description: 'Create the perfect atmosphere with live performers.',
      occasion: 'other'
    },
    {
      id: 'dj-event',
      title: 'DJ Events',
      description: 'Keep the energy alive with memorable music.',
      occasion: 'other'
    },
    {
      id: 'festival',
      title: 'Festivals',
      description: 'Bring people together for extraordinary experiences.',
      occasion: 'other'
    },
    {
      id: 'stage-show',
      title: 'Stage Shows',
      description: 'Discover captivating performances and productions.',
      occasion: 'other'
    },
    {
      id: 'private-show',
      title: 'Private Shows',
      description: 'Plan an intimate entertainment experience.',
      occasion: 'private-party'
    }
  ],

  venuesTitle: 'Find Your Entertainment Venue',

  venues: buildVenueRecommendations(
    venues,
    ['Outdoor Venues', 'Gardens', 'Beach Resorts'],
    entertainmentVenueIdeas
  ),

  servicesTitle: 'Discover Entertainment Services',

  services: [
    {
      id: 'performers',
      title: 'Music and Performers',
      description:
        'Browse the current entertainment collection and discuss your performance requirements.',
      href: '/services/entertainment'
    },
    {
      id: 'planning',
      title: 'Event Coordination',
      description:
        'Explore planning services to help organize your entertainment experience.',
      href: '/services/planning'
    },
    {
      id: 'catering',
      title: 'Food and Hospitality',
      description:
        'Discover catering services and discuss suitable options for your audience.',
      href: '/services/catering'
    }
  ],

  ctaTitle: 'Create an Unforgettable Entertainment Experience'
};
