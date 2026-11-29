export const routes = {
  home: { path: '', title: 'GC’s Farmhouse · Independent website concept', description: 'An independent portfolio concept for a countryside-inspired place to spend time together.' },
  farmhouse: { path: 'farmhouse/', title: 'The Farmhouse · GC’s Farmhouse concept', description: 'The architecture, thresholds and materials of a fictional farmhouse inspired by the French countryside.' },
  stay: { path: 'stay/', title: 'Stay · GC’s Farmhouse concept', description: 'Explore illustrative dining, living and outdoor spaces in an independent group-stay concept.' },
  events: { path: 'events/', title: 'Celebrations · GC’s Farmhouse concept', description: 'Questions to consider for wedding preparation, private celebrations and group gatherings in an independent concept.' },
  gallery: { path: 'gallery/', title: 'Gallery · GC’s Farmhouse concept', description: 'A curated gallery of illustrative architecture, interiors, gardens, celebrations and materials.' },
  visit: { path: 'visit/', title: 'Plan Your Visit · GC’s Farmhouse concept', description: 'Sourced regional context and questions about arrival, parking and access for an independent portfolio concept.' },
  inquiries: { path: 'inquiries/', title: 'Sample Inquiry · GC’s Farmhouse concept', description: 'Build a local planning checklist from predefined selections in an independent portfolio demonstration.' },
  faq: { path: 'faq/', title: 'Practical Questions · GC’s Farmhouse concept', description: 'Answers about the independent concept and questions to confirm for stays, celebrations and travel.' },
  about: { path: 'about-this-concept/', title: 'About this concept · GC’s Farmhouse', description: 'The independence, imagery and research behind John Curbi’s farmhouse website concept.' },
  privacy: { path: 'privacy/', title: 'Privacy · GC’s Farmhouse concept', description: 'How the independent concept handles the sample inquiry, external links and ordinary page requests.' },
  missing: { path: '404.html', title: 'Page not found · GC’s Farmhouse concept', description: 'Find your way back to the independent farmhouse concept.' },
} as const;

export type Route = keyof typeof routes;

export function siteAsset(path: string) {
  return import.meta.env.BASE_URL.replace(/\/$/, '') + '/' + path;
}

export function sitePath(route: Route, section?: string) {
  return siteAsset(routes[route].path) + (section ? '#' + section : '');
}

export const shortDisclosure = 'Independent website concept — not an official resort website.';
export const fullDisclosure = "Independent website concept — not affiliated with or authorized by GC's Farmhouse. Created as a developer portfolio demonstration. Images are illustrative and do not depict the actual property. This website does not provide reservations, verified availability or live business inquiries.";
export const imageDisclosure = 'Illustrative imagery — not actual property photography.';
export const portfolio = 'https://johnnydeep27.github.io/';

const links = {
  farmhouse: { route: 'farmhouse', label: 'The Farmhouse' },
  stay: { route: 'stay', label: 'Stay' },
  events: { route: 'events', label: 'Celebrations' },
  gallery: { route: 'gallery', label: 'Gallery' },
  visit: { route: 'visit', label: 'Plan Your Visit' },
  inquiries: { route: 'inquiries', label: 'Sample Inquiry' },
  faq: { route: 'faq', label: 'Practical Questions' },
  about: { route: 'about', label: 'About This Concept' },
  privacy: { route: 'privacy', label: 'Privacy' },
} as const satisfies Record<string, { route: Route; label: string }>;

export const navigation = [links.farmhouse, links.stay, links.events, links.gallery, links.visit, links.inquiries];
export const footerNavigation = [
  { label: 'Explore', links: [links.farmhouse, links.stay, links.events, links.gallery] },
  { label: 'Plan', links: [links.visit, links.faq, links.inquiries] },
  { label: 'Supporting', links: [links.about, links.privacy] },
];
