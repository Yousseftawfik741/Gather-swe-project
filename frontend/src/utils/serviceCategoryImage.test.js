import catalog from './servicePhotos.json';
import { serviceCategoryImage } from './serviceCategoryImage';

test('covers all 30 occasion/category pairs and every approved file', () => {
  expect(Object.keys(catalog)).toHaveLength(30);
  expect(Object.values(catalog).flat()).toHaveLength(89);
});
test.each([
  ['birthday', 'catering', 'Birthday Cake', 'Birthday_Cake'],
  ['wedding', 'photography', 'Photo booth', 'Wedding_Photo_Booth'],
  ['corporate', 'catering', 'Executive lunch', 'Executive_Business_Lunch'],
  ['graduation', 'photography', 'Graduation photography', 'Graduation_Photography'],
  ['other', 'sound-lighting', 'Concert stage lighting', 'Concert_Stage_Lighting']
])('%s %s uses the matching photo', (occasion, category, name, expected) => {
  expect(serviceCategoryImage(category, occasion, { name })).toContain(expected);
});

test('does not substitute videography or a booth for photo coverage', () => {
  const image = serviceCategoryImage('photography', 'birthday', {
    name: 'Birthday Photo Coverage', providerName: 'Happy Moments'
  });
  expect(image).toMatch(/Photo_Coverage|Portrait_Studio/);
});

test('varies birthday photography across providers including other occasion groups', () => {
  const providers = ['Birthday Boulevard', 'Happy Moments', 'Confetti House', 'Golden Moments', 'Velvet Celebrations', 'Grand Social', 'Celebration Corner'];
  const images = providers.map(providerName => serviceCategoryImage('photography', 'birthday', {
    name: 'Birthday Photo Coverage', providerName
  }));
  expect(new Set(images).size).toBe(2);
  expect(images.every(image => /Photo_Coverage|Portrait_Studio/.test(image))).toBe(true);
  expect(images[0]).not.toBe(images[1]);
});

test('keeps video and booth images specific', () => {
  expect(serviceCategoryImage('photography', 'birthday', { name: 'Event Videography' })).toContain('Videography');
  expect(serviceCategoryImage('photography', 'birthday', { name: 'Photo Booth' })).toContain('Photo_Booth');
});
