const imageDirectory =
  `${process.env.PUBLIC_URL}/images/wedding-marketplace`;

const getImage = (category, filename, extension = 'jpg') =>
  `${imageDirectory}/${category}/${filename}.${extension}`;

export const weddingMarketplaceIntroduction = {
  eyebrow: 'THE WEDDING MARKETPLACE',
  title: 'Every detail, beautifully imagined.',
  description:
    'From your first inspiration to your final dance, discover everything that makes your celebration uniquely yours.',
  images: [
    getImage('introduction', 'villa-wedding-couple'),
    getImage('introduction', 'elegant-wedding-desserts'),
    getImage('introduction', 'ivory-gold-tablescape'),
    getImage('introduction', 'garden-reception')
  ]
};

export const weddingServices = [
  {
    id: 'photography',
    chapter: '01',
    eyebrow: 'CAPTURE YOUR STORY',
    name: 'Photography & Videography',
    navigationLabel: 'Photography',
    title: 'Moments that last forever.',
    description:
      'Preserve every meaningful glance, joyful embrace and unforgettable moment through beautifully crafted photography and cinematic wedding films.',
    theme: 'light',
    layout: 'image-left',
    icon: 'photography',
    image: getImage('photography', '2b'),
    imageAlt: 'Wedding photography inspiration',
    actionLabel: 'Explore photography',
    collections: [
      {
        id: 'editorial-portraits',
        title: 'Editorial portraits',
        description:
          'Timeless portraits with an elegant editorial approach.',
        image: getImage('photography', '2e')
      },
      {
        id: 'wedding-films',
        title: 'Wedding films',
        description:
          'Cinematic storytelling inspired by your unique celebration.',
        image: getImage('photography', '2f')
      },
      {
        id: 'candid-moments',
        title: 'Candid moments',
        description:
          'Natural expressions and meaningful memories.',
        image: getImage('photography', '2g')
      }
    ]
  },

  {
    id: 'decoration',
    chapter: '02',
    eyebrow: 'CREATE YOUR ATMOSPHERE',
    name: 'Decoration & Styling',
    navigationLabel: 'Decoration',
    title: 'A setting beyond imagination.',
    description:
      'Transform your wedding into an extraordinary experience with thoughtfully designed floral arrangements, sophisticated details and beautiful atmospheres.',
    theme: 'light',
    layout: 'image-right',
    icon: 'decoration',
    image: getImage('decoration', '3a'),
    imageAlt: 'Elegant wedding decoration inspiration',
    actionLabel: 'Explore decoration',
    collections: [
      {
        id: 'floral-design',
        title: 'Floral design',
        description:
          'Artfully arranged flowers that bring your vision to life.',
        image: getImage('decoration', '3b')
      },
      {
        id: 'table-styling',
        title: 'Table styling',
        description:
          'Refined tablescapes with carefully considered details.',
        image: getImage('decoration', '3c')
      },
      {
        id: 'ceremony-styling',
        title: 'Ceremony styling',
        description:
          'Beautiful settings for your most meaningful moment.',
        image: getImage('decoration', '3d')
      },
      {
        id: 'reception-design',
        title: 'Reception design',
        description:
          'Sophisticated spaces designed around your celebration.',
        image: getImage('decoration', '3e')
      },
      {
        id: 'lighting-ambience',
        title: 'Lighting & ambience',
        description:
          'Thoughtful lighting and elegant atmospheric details.',
        image: getImage('decoration', '3h')
      }
    ]
  },

  {
    id: 'catering',
    chapter: '03',
    eyebrow: 'A TASTE OF CELEBRATION',
    name: 'Catering',
    navigationLabel: 'Catering',
    title: 'An extraordinary dining experience.',
    description:
      'Delight your guests with thoughtfully curated menus, contemporary culinary experiences and beautifully presented food that complements your special day.',
    theme: 'dark',
    layout: 'panoramic',
    icon: 'catering',
    image: getImage('catering', '4d'),
    imageAlt: 'Contemporary wedding catering inspiration',
    actionLabel: 'Explore catering collections',
    collections: [
      {
        id: 'wedding-desserts',
        title: 'Wedding desserts',
        description:
          'Beautifully presented desserts and sweet creations.',
        image: getImage('catering', '4c')
      },
      {
        id: 'premium-canapes',
        title: 'Premium canapés',
        description:
          'Refined small bites for memorable receptions.',
        image: getImage('catering', '4e')
      },
      {
        id: 'beverage-stations',
        title: 'Signature beverage stations',
        description:
          'Creative refreshments and elegant beverage experiences.',
        image: getImage('catering', '4g')
      }
    ]
  },

  {
    id: 'planning',
    chapter: '04',
    eyebrow: 'BRING YOUR VISION TO LIFE',
    name: 'Wedding Planners',
    navigationLabel: 'Planning',
    title: 'Perfectly planned. Effortlessly yours.',
    description:
      'Bring every detail together with thoughtful planning, creative direction and coordinated experiences designed around your wedding vision.',
    theme: 'light',
    layout: 'image-left',
    icon: 'planning',
    image: getImage('planning', 'palace-reception'),
    imageAlt:
      'Elegant wedding reception in a historic palace courtyard with chandeliers and candlelit tables',
    actionLabel: 'Explore wedding planners',
    collections: [
      {
        id: 'concept-development',
        title: 'Concept development',
        description:
          'Build a cohesive vision through inspiration and design.',
        image: getImage('planning', 'planning-portfolio')
      },
      {
        id: 'ceremony-coordination',
        title: 'Ceremony coordination',
        description:
          'Thoughtfully organized ceremony details and arrangements.',
        image: getImage('planning', 'lake-como-ceremony')
      },
      {
        id: 'event-production',
        title: 'Full event production',
        description:
          'Coordinate the elements behind an extraordinary celebration.',
        image: getImage('planning', 'italian-palace-production')
      },
      {
        id: 'personalized-details',
        title: 'Personalized details',
        description:
          'Meaningful finishing touches that reflect your story.',
        image: getImage('planning', 'personalized-menu')
      }
    ]
  },

  {
    id: 'entertainment',
    chapter: '05',
    eyebrow: 'MAKE EVERY MOMENT MAGICAL',
    name: 'Entertainment',
    navigationLabel: 'Entertainment',
    title: 'Let the celebration begin.',
    description:
      'Create an unforgettable atmosphere with captivating performances, exciting music and extraordinary experiences that keep your guests celebrating.',
    theme: 'light',
    layout: 'image-right',
    icon: 'entertainment',
    image: getImage(
      'entertainment',
      'palace-celebration',
      'png'
    ),
    imageAlt:
      'Wedding couple dancing in an elegant candlelit castle courtyard',
    actionLabel: 'Explore entertainment',
    collections: [
      {
        id: 'live-musicians',
        title: 'Live musicians',
        description:
          'Expressive musical performances for your celebration.',
        image: getImage(
          'entertainment',
          'live-harpist',
          'png'
        )
      },
      {
        id: 'first-dance-experiences',
        title: 'Magical first dances',
        description:
          'Memorable experiences for your special moments.',
        image: getImage(
          'entertainment',
          'wedding-fireworks',
          'png'
        )
      },
      {
        id: 'djs-performers',
        title: 'DJs & performers',
        description:
          'Energetic entertainment that brings everyone together.',
        image: getImage(
          'entertainment',
          'garden-dj',
          'png'
        )
      },
      {
        id: 'special-experiences',
        title: 'Special experiences',
        description:
          'Spectacular entertainment inspiration for extraordinary events.',
        image: getImage(
          'entertainment',
          'champagne-tower',
          'png'
        )
      }
    ]
  }
];

export const weddingMarketplaceClosing = {
  eyebrow: 'YOUR CELEBRATION STARTS HERE',
  title: 'Something beautiful begins here.',
  description:
    'Bring your ideas, favorite details and wedding inspiration together to create a celebration that feels entirely yours.',
  actionLabel: 'Start planning your wedding'
};

export const getWeddingServiceById = (serviceId) =>
  weddingServices.find((service) => service.id === serviceId);

export const getWeddingCollectionById = (
  serviceId,
  collectionId
) => {
  const service = getWeddingServiceById(serviceId);

  return service?.collections.find(
    (collection) => collection.id === collectionId
  );
};

export default weddingServices;