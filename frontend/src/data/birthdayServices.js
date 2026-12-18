
const imageDirectory =
  `${process.env.PUBLIC_URL || ''}/images/birthday-services`;

const getImage = (filename) =>
  `${imageDirectory}/${filename}.jpg`;

export const birthdayMarketplaceIntroduction = {
  eyebrow: 'THE BIRTHDAY COLLECTION',
  title: 'Every birthday deserves its own magic.',
  description:
    'Discover the people, details and experiences that make your birthday uniquely yours.',
  images: [
    getImage('photography-hero'),
    getImage('decoration-hero'),
    getImage('catering-hero'),
    getImage('entertainment-hero')
  ]
};

export const birthdayServices = [
  {
    id: 'photography',
    chapter: '01',
    eyebrow: 'MEMORIES MADE TO LAST',
    name: 'Photography & Videography',
    navigationLabel: 'Photography',
    title: 'Some moments deserve to last forever.',
    description:
      'From blowing out the candles to dancing with your favorite people, capture every beautiful moment of your birthday through creative photography and cinematic films.',
    theme: 'light',
    layout: 'image-right',
    accent: '#A65D49',
    background: '#F7E7DC',
    icon: 'photography',
    image: getImage('photography-hero'),
    imageAlt: 'Birthday celebration photography',
    actionLabel: 'Explore birthday photography',
    collections: [
      {
        id: 'birthday-portraits',
        title: 'Birthday portraits',
        providerName: 'Happy Frame Studio',
        specialty: 'Creative birthday photography',
        description:
          'Beautiful portraits that capture your personality and the joy of your special day.',
        image: getImage('happy-frame-studio')
      },
      {
        id: 'party-photography',
        title: 'Party photography',
        providerName: 'Golden Memories',
        specialty: 'Candid party photography',
        description:
          'Natural smiles, spontaneous laughter and unforgettable moments captured beautifully.',
        image: getImage('golden-memories')
      },
      {
        id: 'birthday-films',
        title: 'Birthday films',
        providerName: 'The Celebration',
        specialty: 'Birthday films and highlights',
        description:
          'Relive the excitement of your celebration through creative cinematic storytelling.',
        image: getImage('the-celebration')
      }
    ]
  },
  {
    id: 'decoration',
    chapter: '02',
    eyebrow: 'A LITTLE MORE MAGIC',
    name: 'Decoration & Styling',
    navigationLabel: 'Decoration',
    title: 'Give your celebration its own personality.',
    description:
      'Transform your birthday into a beautiful experience with playful balloon installations, thoughtful styling and creative details inspired by everything you love.',
    theme: 'light',
    layout: 'image-left',
    accent: '#A65E70',
    background: '#F5E1E5',
    icon: 'decoration',
    image: getImage('decoration-hero'),
    imageAlt: 'Elegant birthday party decorations',
    actionLabel: 'Explore birthday decoration',
    collections: [
      {
        id: 'balloon-installations',
        title: 'Balloon installations',
        providerName: 'Pop & Party',
        specialty: 'Creative balloon installations',
        description:
          'Playful balloon arrangements and statement installations filled with personality.',
        image: getImage('pop-and-party')
      },
      {
        id: 'themed-parties',
        title: 'Themed celebrations',
        providerName: 'Colorful Moments',
        specialty: 'Themed birthday decoration',
        description:
          'Creative birthday themes brought to life through beautiful colors and personalized details.',
        image: getImage('colorful-moments')
      },
      {
        id: 'birthday-tables',
        title: 'Birthday tablescapes',
        providerName: 'The Party Atelier',
        specialty: 'Personalized party styling',
        description:
          'Thoughtfully styled tables, elegant decorations and beautiful finishing touches.',
        image: getImage('party-atelier')
      },
      {
        id: 'personalized-decor',
        title: 'Personalized decorations',
        providerName: 'The Party Atelier',
        specialty: 'Personalized decorations',
        description:
          'Unique decorative details designed around your personality.',
        image: getImage('party-atelier'),
        marketplaceOnly: true
      }
    ]
  },
  {
    id: 'catering',
    chapter: '03',
    eyebrow: 'SWEET REASONS TO CELEBRATE',
    name: 'Cakes & Catering',
    navigationLabel: 'Cakes & Catering',
    title: 'Every birthday deserves something sweet.',
    description:
      'Make every bite memorable with beautifully crafted birthday cakes, irresistible desserts and delicious menus designed to bring your favorite people together.',
    theme: 'light',
    layout: 'image-right',
    accent: '#926735',
    background: '#F6EAD6',
    icon: 'catering',
    image: getImage('catering-hero'),
    imageAlt: 'Birthday cakes and celebration catering',
    actionLabel: 'Explore cakes and catering',
    collections: [
      {
        id: 'birthday-cakes',
        title: 'Birthday cakes',
        providerName: 'Sweet Celebration',
        specialty: 'Custom birthday cakes',
        description:
          'Beautiful birthday cakes created to match your celebration and personal taste.',
        image: getImage('sweet-celebration')
      },
      {
        id: 'dessert-tables',
        title: 'Dessert tables',
        providerName: 'Sugar & Dreams',
        specialty: 'Dessert tables and sweet treats',
        description:
          'Irresistible sweet treats presented in beautifully styled dessert displays.',
        image: getImage('sugar-and-dreams')
      },
      {
        id: 'party-menus',
        title: 'Party menus',
        providerName: 'The Party Kitchen',
        specialty: 'Birthday catering',
        description:
          'Delicious party menus designed for intimate gatherings and bigger celebrations.',
        image: getImage('party-kitchen')
      }
    ]
  },
  {
    id: 'entertainment',
    chapter: '04',
    eyebrow: 'TURN UP THE CELEBRATION',
    name: 'Entertainment & Activities',
    navigationLabel: 'Entertainment',
    title: 'Good music. Great company. Unforgettable fun.',
    description:
      'Fill your birthday with energy, laughter and excitement through music, live performances and entertaining experiences that bring everyone together.',
    theme: 'light',
    layout: 'image-left',
    accent: '#78617F',
    background: '#ECE3EF',
    icon: 'entertainment',
    image: getImage('entertainment-hero'),
    imageAlt: 'Birthday party music and entertainment',
    actionLabel: 'Explore birthday entertainment',
    collections: [
      {
        id: 'birthday-djs',
        title: 'DJs & music',
        providerName: 'Party Sound',
        specialty: 'DJs and birthday music',
        description:
          'Create the perfect party atmosphere with music that keeps everyone dancing.',
        image: getImage('party-sound')
      },
      {
        id: 'live-performers',
        title: 'Live performers',
        providerName: 'Live & Laugh',
        specialty: 'Live performances and shows',
        description:
          'Exciting performances and special surprises that make your birthday memorable.',
        image: getImage('live-and-laugh')
      },
      {
        id: 'party-games',
        title: 'Games & activities',
        providerName: 'Fun Factory',
        specialty: 'Birthday games and activities',
        description:
          'Interactive games and entertaining activities for celebrations of all ages.',
        image: getImage('fun-factory')
      }
    ]
  },
  {
    id: 'planning',
    chapter: '05',
    eyebrow: 'YOUR DAY, YOUR WAY',
    name: 'Birthday Planning',
    navigationLabel: 'Planning',
    title: 'More celebrating. Less worrying.',
    description:
      'Bring your birthday vision together with creative concepts, thoughtful coordination and personalized planning that makes your special day feel effortless.',
    theme: 'light',
    layout: 'image-right',
    accent: '#747D60',
    background: '#E9ECDF',
    icon: 'planning',
    image: getImage('planning-hero'),
    imageAlt: 'Beautifully planned birthday celebration',
    actionLabel: 'Explore birthday planners',
    collections: [
      {
        id: 'party-concepts',
        title: 'Party concepts',
        providerName: 'Perfect Party Planners',
        specialty: 'Complete birthday planning',
        description:
          'Bring your ideas together into a thoughtful and beautifully organized celebration.',
        image: getImage('perfect-party-planners')
      },
      {
        id: 'event-coordination',
        title: 'Event coordination',
        providerName: 'The Celebration Studio',
        specialty: 'Party concepts and coordination',
        description:
          'Keep every detail organized so you can enjoy every moment of your birthday.',
        image: getImage('celebration-studio')
      },
      {
        id: 'personalized-experiences',
        title: 'Personalized experiences',
        providerName: 'Little Details Events',
        specialty: 'Personalized birthday experiences',
        description:
          'Create meaningful experiences and thoughtful details that make your birthday truly yours.',
        image: getImage('little-details-events')
      }
    ]
  }
];

export const birthdayMarketplaceClosing = {
  eyebrow: 'LET THE CELEBRATION BEGIN',
  title: 'Another year. Another beautiful memory.',
  description:
    'Bring your favorite choices together and create a birthday filled with happiness, personality and unforgettable moments.',
  actionLabel: 'Start planning your birthday'
};

export const getBirthdayServiceById = (serviceId) =>
  birthdayServices.find(
    (service) => service.id === serviceId
  );

export const getBirthdayCollectionById = (
  serviceId,
  collectionId
) => {
  const service = getBirthdayServiceById(serviceId);

  return service?.collections.find(
    (collection) => collection.id === collectionId
  );
};

export default birthdayServices;
