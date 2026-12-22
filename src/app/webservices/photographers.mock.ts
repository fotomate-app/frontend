import type { PhotographerExplore, PhotoPreview } from './photographer-service';

function image(id: string, width: number): string {
  return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
}

function preview(id: string, alt: string): PhotoPreview {
  return { id, url: image(id, 1200), alt };
}

export const mockPhotographers: PhotographerExplore[] = [
  {
    id: 'anthony-richardson',
    name: 'Anthony Richardson',
    avatarURL: image('220453', 150),
    location: 'Paris, France',
    verified: true,
    bio: 'I make natural-light portraits for artists and small business owners.',
    featuredPhotos: [
      preview('31261862', 'portrait of a woman against a yellow background'),
      preview('28871475', 'man sat on a chair reading a news paper'),
      preview('7904389', 'man taking picture with a camera'),
      preview('40153813', 'confident woman in beige blazer'),
    ],
  },
  {
    id: 'ines-morel',
    name: 'Inès Morel',
    avatarURL: image('16135648', 150),
    location: 'Paris, France',
    verified: true,
    bio: 'I photograph intimate weddings in Paris, from the first look to the last dance.',
    featuredPhotos: [
      preview('31965858', 'close-up of henna and bridal jewellery'),
      preview('35759082', 'flower-lined aisle at a beach wedding'),
      preview('39903246', 'joyful-outdoor-wedding-ceremony-with-newlyweds'),
      preview('16522017', 'black-and-white-photo-of-bride-and-groom-standing-in-church'),
    ],
  },
  {
    id: 'leo-bernard',
    name: 'Léo Bernard',
    avatarURL: image('614810', 150),
    location: 'Argenteuil, France',
    verified: false,
    bio: 'I shoot editorial portraits that pair bold styling with natural expressions.',
    featuredPhotos: [
      preview('34769613', 'elegant-black-and-white-portrait-of-man-in-sui'),
      preview('17806221', 'elegant-black-and-white-portrait-of-man-in-sui'),
      preview('15166994', 'a-woman-holding-a-book-in-front-of-her-face'),
      preview('38291083', 'fashionable-woman-in-red-suit-on-urban-street'),
      preview('16279849', 'fashionable-woman-in-red-suit-on-urban-street'),
    ],
  },
  {
    id: 'sara-costa',
    name: 'Sara Costa',
    avatarURL: image('1181686', 150),
    location: 'Versailles, France',
    verified: true,
    bio: 'I work with chefs to photograph seasonal menus and tell the stories behind their dishes.',
    featuredPhotos: [
      preview('13717451', 'Green salad served with slices of bread'),
      preview('27819675', 'Sliced pizza with fresh basil'),
      preview('10821331', 'Bowl of vegetables beside freshly chopped ingredients'),
      preview('10821318', 'Sliced pizza with fresh basil'),
    ],
  },
  {
    id: 'noah-martin',
    name: 'Noah Martin',
    avatarURL: image('91227', 150),
    location: 'Nanterre, France',
    verified: false,
    bio: 'I photograph coastal destinations for independent hotels and travel magazines.',
    featuredPhotos: [
      preview('9071278', 'Thatched bungalows over turquoise water'),
      preview('14419460', 'Thatched bungalows over turquoise water'),
      preview('34975876', 'Breaking ocean wave'),
    ],
  },
  {
    id: 'camille-roux',
    name: 'Camille Roux',
    avatarURL: image('733872', 150),
    location: 'Saint-Denis, France',
    verified: true,
    bio: 'I photograph homes and the details that make each space feel lived in.',
    featuredPhotos: [
      preview('4352247', 'Open-plan living room with cream sofas'),
      preview('5942742', 'Living room with a glass coffee table'),
      preview('19737859', 'White kitchen with a large island'),
      preview('27988890', 'White kitchen with a large island'),
    ],
  },
  {
    id: 'malik-diallo',
    name: 'Malik Diallo',
    avatarURL: image('2379005', 150),
    location: 'Paris, France',
    verified: true,
    bio: 'I cover live music, from basement gigs to summer festivals.',
    featuredPhotos: [
      preview('9008760', 'Concert crowd silhouetted against red stage lights'),
      preview('23879815', 'Audience raising their hands in golden stage light'),
      preview('2147029', 'Audience raising their hands in golden stage light'),
    ],
  },
  {
    id: 'alice-petit',
    name: 'Alice Petit',
    avatarURL: image('1130626', 150),
    location: 'Créteil, France',
    verified: false,
    bio: 'I photograph birthdays and hen parties, from the first toast to the last dance.',
    featuredPhotos: [
      preview('1729797', 'Sparkler on a birthday cake topped with strawberries'),
      preview('3171837', 'Friends raising their glasses under falling gold confetti'),
      preview('787961', 'Three friends wearing party masks in pink light'),
    ],
  },
];
