import {
  B2BCompanyProfileDto,
  BrandDto,
  CartDto,
  CategoryDto,
  CustomerGroupPriceDto,
  NegotiatedPriceDto,
  OrderDto,
  ProductDocumentDto,
  ProductDto,
  ProductVariantDto,
  QuoteDto,
  UserAddressDto,
  UserDto
} from '../../api/models';

export interface DemoState {
  cart: CartDto;
  company: B2BCompanyProfileDto;
  addresses: UserAddressDto[];
  users: UserDto[];
  quotes: QuoteDto[];
  orders: OrderDto[];
  negotiatedPrices: NegotiatedPriceDto[];
  groupPrices: CustomerGroupPriceDto[];
  documents: ProductDocumentDto[];
  products: ProductDto[];
  categories: CategoryDto[];
  brands: BrandDto[];
}

const currencies = 'EUR';

function demoResponse<T>(value: unknown): T {
  return value as T;
}

function variant(
  id: string,
  sku: string,
  price: number,
  finish: string,
  minOrderQuantity = 5,
  quantityStep = 5,
  stock = 420
): ProductVariantDto {
  return {
    id,
    sku,
    price,
    minOrderQuantity,
    quantityStep,
    stock,
    isActive: true,
    packagingLabel: 'Sachet de 5',
    packagingUnit: 'sachet',
    unitsPerPackaging: 5,
    createdAt: '2025-09-12T09:00:00Z',
    documents: [],
    attributeValues: [{ id: `attr-${finish}`, attributeId: 'finition', attributeValue: finish, createdAt: '2025-09-12T09:00:00Z' }]
  };
}

function product(input: Partial<ProductDto> & Pick<ProductDto, 'id' | 'name' | 'sku' | 'price'>): ProductDto {
  const taxRate = input.taxRate ?? 20;
  return {
    id: input.id,
    name: input.name,
    sku: input.sku,
    description: input.description ?? '',
    price: input.price,
    priceIncludingTax: Math.round(input.price * (1 + taxRate / 100) * 100) / 100,
    taxRate,
    taxCode: 'TVA20',
    currency: currencies,
    pricingMode: 'TAX_EXCLUSIVE',
    status: 'PUBLISHED',
    minOrderQuantity: input.minOrderQuantity ?? 1,
    quantityStep: input.quantityStep ?? 1,
    stock: input.stock ?? 500,
    brandId: input.brandId,
    brandName: input.brandName,
    categoryIds: input.categoryIds ?? [],
    tagIds: input.tagIds ?? [],
    tags: input.tags ?? [],
    translations: input.translations ?? [],
    documents: input.documents ?? [],
    productMedia: input.productMedia ?? [],
    attributeValues: input.attributeValues ?? [],
    featured: input.featured ?? false,
    bestSeller: input.bestSeller ?? false,
    newArrival: input.newArrival ?? false,
    packagingLabel: input.packagingLabel ?? 'Unité',
    packagingUnit: input.packagingUnit ?? 'pièce',
    unitsPerPackaging: input.unitsPerPackaging ?? 1,
    variants: input.variants ?? [],
    createdAt: '2025-09-12T09:00:00Z',
    updatedAt: '2026-11-02T16:20:00Z'
  };
}

export const DEMO_CATEGORIES: CategoryDto[] = [
  { id: 'c-fermoirs', name: 'Fermoirs & attaches', description: 'Mousquetons, fermoirs magnétiques et attaches clipsables en 316L.' },
  { id: 'c-chaines', name: 'Chaînes & maillons', description: 'Chaînes forçat, vénitiennes et câble en acier inoxydable 316L.' },
  { id: 'c-bijoux', name: 'Bijoux & composants', description: 'Créoles, pendentifs, anneaux et breloques prêts à assembler.' },
  { id: 'c-outillage', name: 'Outillage inox', description: 'Spatures, pinces et ciseaux professionnels pour la cabine.' },
  { id: 'c-consommables', name: 'Consommables cabine', description: 'Coton, cire, gants et produits d’hygiène professionnels.' },
  { id: 'c-kits', name: 'Kits & coffrets', description: 'Kits pré-assemblés pour instituts et ateliers.' }
].map((category, index) => ({
  ...category,
  displayOrder: index,
  seoMetadata: {
    id: `seo-${category.id}`,
    createdAt: '2025-09-12T09:00:00Z',
    entityId: category.id,
    entityType: 'CATEGORY' as const,
    urlSlug: category.id.replace(/^c-/, '')
  },
  translations: []
}));

export const DEMO_BRANDS: BrandDto[] = [
  { id: 'b-holyeye', name: 'Holyeye Atelier', slug: 'holyeye-atelier', active: true, createdAt: '2025-09-12T09:00:00Z', description: 'La maison Holyeye, apprêts et fournitures.' },
  { id: 'b-fermor', name: 'Fermor 316L', slug: 'fermor-316l', active: true, createdAt: '2025-09-12T09:00:00Z', description: 'Fermoirs et attaches techniques.' },
  { id: 'b-inoxpro', name: 'InoxPro', slug: 'inoxpro', active: true, createdAt: '2025-09-12T09:00:00Z', description: 'Outillage inox pour les métiers de la beauté.' },
  { id: 'b-lumiere', name: 'Lumière Institut', slug: 'lumiere-institut', active: true, createdAt: '2025-09-12T09:00:00Z', description: 'Consommables et soins professionnels.' },
  { id: 'b-ateliernord', name: 'Atelier Nord', slug: 'atelier-nord', active: true, createdAt: '2025-09-12T09:00:00Z', description: 'Kits et coffrets pour la cabine.' }
];

export const DEMO_PRODUCTS: ProductDto[] = [
  product({
    id: 'p-fermoir-magnetique',
    name: 'Fermoir magnétique 316L — finition or',
    sku: 'FER-MAG-316L',
    price: 8.4,
    minOrderQuantity: 10,
    quantityStep: 10,
    categoryIds: ['c-fermoirs'],
    brandId: 'b-fermor',
    brandName: 'Fermor 316L',
    tags: ['acier 316l', 'apprêt', 'fermoir', 'or'],
    featured: true,
    bestSeller: true,
    description: 'Fermoir magnétique en acier inoxydable 316L, finition dorée par PVD. Idéal pour les bracelets et colliers en maille fine. Résistance à la corrosion et au ternissement.',
    variants: [
      variant('v-fermoir-or', 'FER-MAG-316L-OR', 8.4, 'Or', 10, 10),
      variant('v-fermoir-argent', 'FER-MAG-316L-AG', 7.9, 'Argent', 10, 10),
      variant('v-fermoir-noir', 'FER-MAG-316L-NO', 8.9, 'Noir', 10, 10)
    ]
  }),
  product({
    id: 'p-chaine-forcat',
    name: 'Chaîne forçat 316L — 2 mm',
    sku: 'CHA-FOR-20',
    price: 12.9,
    minOrderQuantity: 5,
    quantityStep: 5,
    unitsPerPackaging: 5,
    packagingLabel: '5 mètres',
    packagingUnit: 'mètre',
    categoryIds: ['c-chaines'],
    brandId: 'b-holyeye',
    brandName: 'Holyeye Atelier',
    tags: ['acier 316l', 'chaîne', 'forçat', 'bijouterie'],
    featured: true,
    bestSeller: true,
    description: 'Chaîne forçat en 316L au mètre, maille plate 2 mm. Parfaite pour les créations de colliers et bracelets personnalisés.',
    variants: [
      variant('v-forcat-argent', 'CHA-FOR-20-AG', 12.9, 'Argent', 5, 5),
      variant('v-forcat-or', 'CHA-FOR-20-OR', 14.9, 'Or', 5, 5)
    ]
  }),
  product({
    id: 'p-chaine-vener',
    name: 'Chaîne vénitienne 316L — 1,5 mm',
    sku: 'CHA-VEN-15',
    price: 15.6,
    minOrderQuantity: 5,
    quantityStep: 5,
    categoryIds: ['c-chaines'],
    brandId: 'b-holyeye',
    brandName: 'Holyeye Atelier',
    tags: ['acier 316l', 'chaîne', 'vénitienne'],
    newArrival: true,
    description: 'Maille vénitienne fine et souple, finition miroir. Compatible avec les fermoirs magnétiques de la gamme.',
    variants: [
      variant('v-vener-or', 'CHA-VEN-15-OR', 15.6, 'Or', 5, 5),
      variant('v-vener-rose', 'CHA-VEN-15-RG', 16.2, 'Or rose', 5, 5)
    ]
  }),
  product({
    id: 'p-creole',
    name: 'Créoles lisses 316L — 20 mm',
    sku: 'CRE-LIS-20',
    price: 9.8,
    minOrderQuantity: 5,
    quantityStep: 5,
    categoryIds: ['c-bijoux'],
    brandId: 'b-holyeye',
    brandName: 'Holyeye Atelier',
    tags: ['acier 316l', 'créole', 'boucle', 'bijou'],
    featured: true,
    description: 'Créoles lisses en 316L, diamètre 20 mm. Fermoir à clip sécurisé, hypoallergénique.',
    variants: [
      variant('v-creole-or', 'CRE-LIS-20-OR', 9.8, 'Or', 5, 5),
      variant('v-creole-argent', 'CRE-LIS-20-AG', 9.2, 'Argent', 5, 5)
    ]
  }),
  product({
    id: 'p-pendentif',
    name: 'Pendentif médaille vierge 316L',
    sku: 'PEN-MED-V',
    price: 6.2,
    minOrderQuantity: 10,
    quantityStep: 10,
    categoryIds: ['c-bijoux'],
    brandId: 'b-holyeye',
    brandName: 'Holyeye Atelier',
    tags: ['acier 316l', 'pendentif', 'médaille'],
    description: 'Médaille vierge à graver, finition satinée. Surface plane propice à la gravure laser.',
    variants: [variant('v-pendentif-or', 'PEN-MED-V-OR', 6.2, 'Or', 10, 10)]
  }),
  product({
    id: 'p-anneau',
    name: 'Anneaux ouverts 316L — lot de 50',
    sku: 'ANN-OUV-50',
    price: 14.5,
    minOrderQuantity: 2,
    quantityStep: 2,
    unitsPerPackaging: 50,
    packagingLabel: 'Lot de 50',
    packagingUnit: 'lot',
    categoryIds: ['c-bijoux'],
    brandId: 'b-fermor',
    brandName: 'Fermor 316L',
    tags: ['acier 316l', 'anneau', 'apprêt'],
    description: 'Anneaux ouverts de 8 mm, lot de 50. Acier 316L poli, ouverture contrôlée pour un assemblage sans déformation.',
    variants: [variant('v-anneau-argent', 'ANN-OUV-50-AG', 14.5, 'Argent', 2, 2)]
  }),
  product({
    id: 'p-attache',
    name: 'Attaches clipsables 316L — lot de 100',
    sku: 'ATT-CLI-100',
    price: 18,
    minOrderQuantity: 1,
    quantityStep: 1,
    unitsPerPackaging: 100,
    packagingLabel: 'Lot de 100',
    packagingUnit: 'lot',
    categoryIds: ['c-fermoirs'],
    brandId: 'b-fermor',
    brandName: 'Fermor 316L',
    tags: ['acier 316l', 'attache', 'fermoir'],
    bestSeller: true,
    description: 'Attaches clipsables pour chaînes et bracelets. Lot de 100 pièces, finition argent.',
    variants: [variant('v-attache-argent', 'ATT-CLI-100-AG', 18, 'Argent', 1, 1)]
  }),
  product({
    id: 'p-breloque',
    name: 'Breloques étoile 316L — lot de 20',
    sku: 'BRE-ETO-20',
    price: 11.2,
    minOrderQuantity: 1,
    quantityStep: 1,
    unitsPerPackaging: 20,
    packagingLabel: 'Lot de 20',
    packagingUnit: 'lot',
    categoryIds: ['c-bijoux'],
    brandId: 'b-holyeye',
    brandName: 'Holyeye Atelier',
    tags: ['acier 316l', 'breloque', 'étoile'],
    newArrival: true,
    description: 'Breloques étoile à suspendre, lot de 20. Finition dorée par PVD, anneau de suspension intégré.',
    variants: [variant('v-breloque-or', 'BRE-ETO-20-OR', 11.2, 'Or', 1, 1)]
  }),
  product({
    id: 'p-fermoir-lobster',
    name: 'Fermoir mousqueton 316L — 12 mm',
    sku: 'FER-MOU-12',
    price: 4.9,
    minOrderQuantity: 25,
    quantityStep: 25,
    categoryIds: ['c-fermoirs'],
    brandId: 'b-fermor',
    brandName: 'Fermor 316L',
    tags: ['acier 316l', 'mousqueton', 'fermoir'],
    description: 'Mousqueton 12 mm en 316L, ressort haute résistance. Conditionnement par 25.',
    variants: [variant('v-mousqueton-argent', 'FER-MOU-12-AG', 4.9, 'Argent', 25, 25)]
  }),
  product({
    id: 'p-chaine-cable',
    name: 'Chaîne câble 316L — 3 mm, dorée',
    sku: 'CHA-CAB-30',
    price: 22.4,
    minOrderQuantity: 5,
    quantityStep: 5,
    categoryIds: ['c-chaines'],
    brandId: 'b-holyeye',
    brandName: 'Holyeye Atelier',
    tags: ['acier 316l', 'chaîne', 'câble', 'or'],
    featured: true,
    description: 'Chaîne câble robuste de 3 mm, dorure PVD 14 carats. Pour les pièces statement.',
    variants: [variant('v-cable-or', 'CHA-CAB-30-OR', 22.4, 'Or 14 carats', 5, 5)]
  }),
  product({
    id: 'p-spatule',
    name: 'Spatule inox double embout',
    sku: 'OUT-SPA-02',
    price: 7.9,
    categoryIds: ['c-outillage'],
    brandId: 'b-inoxpro',
    brandName: 'InoxPro',
    tags: ['outil', 'inox', 'spatule', 'cabine'],
    description: 'Spatule inox double embout, cuillère et spatule plate. Manche ergonomique anti-dérapant.',
    variants: [variant('v-spatule', 'OUT-SPA-02-STD', 7.9, 'Inox', 1, 1)]
  }),
  product({
    id: 'p-pince',
    name: 'Pince précision inox satiné',
    sku: 'OUT-PIN-01',
    price: 13.5,
    categoryIds: ['c-outillage'],
    brandId: 'b-inoxpro',
    brandName: 'InoxPro',
    tags: ['outil', 'inox', 'pince'],
    featured: true,
    description: 'Pince de précision à bouts fins, inox satiné. Pour les gestes techniques en cabine.',
    variants: [variant('v-pince', 'OUT-PIN-01-STD', 13.5, 'Inox', 1, 1)]
  }),
  product({
    id: 'p-ciseaux',
    name: 'Ciseaux professionnels inox — 5,5"',
    sku: 'OUT-CIS-55',
    price: 24.9,
    categoryIds: ['c-outillage'],
    brandId: 'b-inoxpro',
    brandName: 'InoxPro',
    tags: ['outil', 'inox', 'ciseaux'],
    description: 'Ciseaux 5,5 pouces, inox forgé, lame micro-dentée. Réglage de tension par vis.',
    variants: [variant('v-ciseaux', 'OUT-CIS-55-STD', 24.9, 'Inox', 1, 1)]
  }),
  product({
    id: 'p-coton',
    name: 'Coton démaquillant bio — rouleau 500 g',
    sku: 'CON-COT-500',
    price: 6.4,
    minOrderQuantity: 6,
    quantityStep: 6,
    categoryIds: ['c-consommables'],
    brandId: 'b-lumiere',
    brandName: 'Lumière Institut',
    tags: ['consommable', 'coton', 'cabine', 'beauté'],
    bestSeller: true,
    description: 'Rouleau de coton bio 500 g, fibres douces et résistantes. Conditionnement par 6 rouleaux.',
    variants: [variant('v-coton', 'CON-COT-500-STD', 6.4, 'Bio', 6, 6)]
  }),
  product({
    id: 'p-cire',
    name: 'Cire de dépilation film — pastilles 1 kg',
    sku: 'CON-CIR-1K',
    price: 18.9,
    minOrderQuantity: 4,
    quantityStep: 4,
    categoryIds: ['c-consommables'],
    brandId: 'b-lumiere',
    brandName: 'Lumière Institut',
    tags: ['consommable', 'cire', 'épilation'],
    description: 'Cire film en pastilles, 1 kg. Application fine, retrait à froid ou tiède.',
    variants: [variant('v-cire', 'CON-CIR-1K-STD', 18.9, 'Pastilles', 4, 4)]
  }),
  product({
    id: 'p-gants',
    name: 'Gants nitrile noirs taille M — boîte 100',
    sku: 'CON-GAN-M100',
    price: 9.6,
    minOrderQuantity: 10,
    quantityStep: 10,
    unitsPerPackaging: 100,
    packagingLabel: 'Boîte de 100',
    packagingUnit: 'boîte',
    categoryIds: ['c-consommables'],
    brandId: 'b-lumiere',
    brandName: 'Lumière Institut',
    tags: ['consommable', 'gant', 'nitrile', 'hygiène'],
    description: 'Gants nitrile non poudrés, taille M. Boîte de 100, usage professionnel.',
    variants: [variant('v-gants', 'CON-GAN-M100-STD', 9.6, 'Noir', 10, 10)]
  }),
  product({
    id: 'p-masque',
    name: 'Masque hydratant alginate — sachet 25 g',
    sku: 'CON-MAS-25',
    price: 3.2,
    minOrderQuantity: 20,
    quantityStep: 20,
    categoryIds: ['c-consommables'],
    brandId: 'b-lumiere',
    brandName: 'Lumière Institut',
    tags: ['consommable', 'masque', 'soin', 'beauté'],
    description: 'Masque alginate hydratant, sachet dosette 25 g. Usage unique.',
    variants: [variant('v-masque', 'CON-MAS-25-STD', 3.2, 'Dosette', 20, 20)]
  }),
  product({
    id: 'p-kit-manucure',
    name: 'Kit manucure inox — 8 pièces',
    sku: 'KIT-MAN-08',
    price: 34.9,
    categoryIds: ['c-kits'],
    brandId: 'b-ateliernord',
    brandName: 'Atelier Nord',
    tags: ['kit', 'manucure', 'inox', 'beauté'],
    featured: true,
    description: 'Kit manucure complet en étui, 8 instruments inox. Pour les prestations d’onglerie.',
    variants: [variant('v-kit-manucure', 'KIT-MAN-08-STD', 34.9, 'Inox', 1, 1)]
  }),
  product({
    id: 'p-serviette',
    name: 'Serviettes microfibre noires — lot de 10',
    sku: 'CON-SER-10',
    price: 21.5,
    minOrderQuantity: 1,
    quantityStep: 1,
    unitsPerPackaging: 10,
    packagingLabel: 'Lot de 10',
    packagingUnit: 'lot',
    categoryIds: ['c-consommables'],
    brandId: 'b-lumiere',
    brandName: 'Lumière Institut',
    tags: ['consommable', 'serviette', 'cabine'],
    description: 'Serviettes microfibre noires 40 × 80 cm, lot de 10. Séchage rapide, lavables.',
    variants: [variant('v-serviette', 'CON-SER-10-STD', 21.5, 'Noir', 1, 1)]
  }),
  product({
    id: 'p-desinfectant',
    name: 'Spray désinfectant surfaces 750 ml',
    sku: 'CON-DES-750',
    price: 7.2,
    minOrderQuantity: 6,
    quantityStep: 6,
    categoryIds: ['c-consommables'],
    brandId: 'b-lumiere',
    brandName: 'Lumière Institut',
    tags: ['consommable', 'désinfectant', 'hygiène'],
    description: 'Spray désinfectant prêt à l’emploi, norme EN 14476. Flacon 750 ml.',
    variants: [variant('v-desinfectant', 'CON-DES-750-STD', 7.2, '750 ml', 6, 6)]
  }),
  product({
    id: 'p-kit-soin',
    name: 'Coffret rituel cabine — 6 essentiels',
    sku: 'KIT-SOI-06',
    price: 49.9,
    categoryIds: ['c-kits'],
    brandId: 'b-ateliernord',
    brandName: 'Atelier Nord',
    tags: ['kit', 'coffret', 'soin', 'beauté'],
    newArrival: true,
    featured: true,
    description: 'Coffret de 6 essentiels pour le rituel cabine : serviettes, coton, masque, spatule et huile.',
    variants: [variant('v-kit-soin', 'KIT-SOI-06-STD', 49.9, 'Coffret', 1, 1)]
  })
];

export const DEMO_DOCUMENTS: ProductDocumentDto[] = [
  { id: 'doc-1', mediaId: 'media-1', code: 'REACH-316L', title: 'Certificat REACH — acier 316L', type: 'COMPLIANCE_CERTIFICATE' },
  { id: 'doc-2', mediaId: 'media-2', code: 'FDS-316L', title: 'Fiche de données de sécurité 316L', type: 'SAFETY_DATA_SHEET' },
  { id: 'doc-3', mediaId: 'media-3', code: 'FT-FERMAG', title: 'Fiche technique — fermoir magnétique', type: 'TECHNICAL_SHEET' },
  { id: 'doc-4', mediaId: 'media-4', code: 'MAN-ENT', title: 'Manuel d’entretien des apprêts', type: 'MANUAL' },
  { id: 'doc-5', mediaId: 'media-5', code: 'CE-OUTIL', title: 'Déclaration CE — outillage inox', type: 'COMPLIANCE_CERTIFICATE' }
];

const DEMO_COMPANY: B2BCompanyProfileDto = {
  id: 'company-1',
  companyName: 'Atelier Lumière',
  siret: '842 519 663 00027',
  vatNumber: 'FR 32 842519663',
  vatValidated: true,
  vatValidatedAt: '2026-10-04T08:30:00Z',
  vatValidationConsultationNumber: 'WAPIAAAAX8m2f3K',
  kybStatus: 'VERIFIED',
  avgReorderIntervalDays: 21,
  nextExpectedReorderAt: '2026-12-21T00:00:00Z',
  userId: 'u-b2b-001'
};

const DEMO_ADDRESSES: UserAddressDto[] = [
  {
    id: 'addr-1',
    addressName: 'Atelier principal',
    firstName: 'Camille',
    lastName: 'Dubois',
    line1: '18 rue des Glycines',
    line2: 'Bâtiment B',
    postalCode: '69003',
    city: 'Lyon',
    country: 'France',
    countryCode: 'FR',
    phone: '+33 4 72 11 22 33',
    isDefaultBilling: true,
    isDefaultShipping: true
  },
  {
    id: 'addr-2',
    addressName: 'Réserve & expéditions',
    firstName: 'Camille',
    lastName: 'Dubois',
    line1: '4 rue de l’Artisanat',
    postalCode: '69100',
    city: 'Villeurbanne',
    country: 'France',
    countryCode: 'FR',
    phone: '+33 4 78 44 55 66',
    isDefaultBilling: false,
    isDefaultShipping: false
  }
];

const DEMO_USERS: UserDto[] = [
  {
    id: 'u-b2b-001',
    createdAt: '2025-09-12T09:00:00Z',
    email: 'contact@atelier-lumiere.fr',
    firstName: 'Camille',
    lastName: 'Dubois',
    name: 'Camille Dubois',
    phone: '+33 4 72 11 22 33',
    role: 'ROLE_BUSINESS',
    customerGroup: 'B2B',
    enabled: true,
    isMfaEnabled: false,
    language: 'fr',
    currency: 'EUR',
    authProvider: 'LOCAL'
  },
  {
    id: 'u-admin-001',
    createdAt: '2025-09-12T09:00:00Z',
    email: 'admin@holyeye.fr',
    firstName: 'Sophie',
    lastName: 'Martin',
    name: 'Sophie Martin',
    role: 'ROLE_ADMIN',
    customerGroup: 'WHOLESALE',
    enabled: true,
    isMfaEnabled: false,
    language: 'fr',
    currency: 'EUR',
    authProvider: 'LOCAL'
  },
  {
    id: 'u-b2b-002',
    createdAt: '2025-09-12T09:00:00Z',
    email: 'achats@maison-nera.fr',
    firstName: 'Julien',
    lastName: 'Nera',
    name: 'Julien Nera',
    role: 'ROLE_BUSINESS',
    customerGroup: 'WHOLESALE',
    enabled: true,
    language: 'fr',
    currency: 'EUR'
  },
  {
    id: 'u-b2b-003',
    createdAt: '2025-09-12T09:00:00Z',
    email: 'studio@lespins.fr',
    firstName: 'Alice',
    lastName: 'Pins',
    name: 'Alice Pins',
    role: 'ROLE_BUSINESS',
    customerGroup: 'B2B',
    enabled: true,
    language: 'fr',
    currency: 'EUR'
  },
  {
    id: 'u-b2b-004',
    createdAt: '2025-09-12T09:00:00Z',
    email: 'contact@atelier-brume.fr',
    firstName: 'Nadia',
    lastName: 'Brume',
    name: 'Nadia Brume',
    role: 'ROLE_BUSINESS',
    customerGroup: 'B2B',
    enabled: true,
    language: 'fr',
    currency: 'EUR'
  }
];

const DEMO_QUOTES: QuoteDto[] = ([

  {
    id: 'q-2026-018',
    status: 'SENT',
    currency: 'EUR',
    createdAt: '2026-11-18T10:12:00Z',
    updatedAt: '2026-11-20T09:00:00Z',
    validUntil: '2026-12-18T23:59:59Z',
    userId: 'u-b2b-001',
    notes: 'Merci de confirmer le délai sur les fermoirs dorés.',
    items: [
      { id: 'qi-1', productId: 'p-fermoir-magnetique', variantId: 'v-fermoir-or', quantity: 250, unitPrice: 7.4, unitPriceMinor: 740, catalogUnitPrice: 7.4, catalogUnitPriceMinor: 740, proposedPrice: 7.4, proposedPriceMinor: 740, lineTotal: 1850.0, lineTotalMinor: 185000, currency: 'EUR' },
      { id: 'qi-2', productId: 'p-chaine-forcat', variantId: 'v-forcat-or', quantity: 50, unitPrice: 11.9, unitPriceMinor: 1190, catalogUnitPrice: 11.9, catalogUnitPriceMinor: 1190, proposedPrice: 11.9, proposedPriceMinor: 1190, lineTotal: 595.0, lineTotalMinor: 59500, currency: 'EUR' },
      { id: 'qi-3', productId: 'p-creole', variantId: 'v-creole-or', quantity: 100, unitPrice: 8.6, unitPriceMinor: 860, catalogUnitPrice: 8.6, catalogUnitPriceMinor: 860, proposedPrice: 8.6, proposedPriceMinor: 860, lineTotal: 860.0, lineTotalMinor: 86000, currency: 'EUR' }
    ]
  },
  {
    id: 'q-2026-014',
    status: 'ACCEPTED',
    currency: 'EUR',
    createdAt: '2026-10-02T14:20:00Z',
    updatedAt: '2026-10-06T11:05:00Z',
    validUntil: '2026-11-02T23:59:59Z',
    userId: 'u-b2b-001',
    items: [
      { id: 'qi-4', productId: 'p-chaine-cable', variantId: 'v-cable-or', quantity: 30, unitPrice: 21.2, unitPriceMinor: 2120, catalogUnitPrice: 21.2, catalogUnitPriceMinor: 2120, proposedPrice: 21.2, proposedPriceMinor: 2120, lineTotal: 636.0, lineTotalMinor: 63600, currency: 'EUR' },
      { id: 'qi-5', productId: 'p-breloque', variantId: 'v-breloque-or', quantity: 40, unitPrice: 10.4, unitPriceMinor: 1040, catalogUnitPrice: 10.4, catalogUnitPriceMinor: 1040, proposedPrice: 10.4, proposedPriceMinor: 1040, lineTotal: 416.0, lineTotalMinor: 41600, currency: 'EUR' }
    ]
  },
  {
    id: 'q-2026-021',
    status: 'REQUESTED',
    currency: 'EUR',
    createdAt: '2026-11-28T08:45:00Z',
    updatedAt: '2026-11-28T08:45:00Z',
    validUntil: '2026-12-28T23:59:59Z',
    userId: 'u-b2b-001',
    notes: 'Ouverture d’un second atelier : besoin de volumes sur l’outillage.',
    items: [
      { id: 'qi-6', productId: 'p-kit-manucure', variantId: 'v-kit-manucure', quantity: 25, unitPrice: 31.4, unitPriceMinor: 3140, catalogUnitPrice: 31.4, catalogUnitPriceMinor: 3140, proposedPrice: 31.4, proposedPriceMinor: 3140, lineTotal: 785.0, lineTotalMinor: 78500, currency: 'EUR' },
      { id: 'qi-7', productId: 'p-ciseaux', variantId: 'v-ciseaux', quantity: 25, unitPrice: 22.4, unitPriceMinor: 2240, catalogUnitPrice: 22.4, catalogUnitPriceMinor: 2240, proposedPrice: 22.4, proposedPriceMinor: 2240, lineTotal: 560.0, lineTotalMinor: 56000, currency: 'EUR' }
    ]
  }
] as const).map((quote) => demoResponse<QuoteDto>({
  ...quote,
  customerEmail: 'contact@atelier-lumiere.fr',
  customerCompanyName: 'Atelier Lumière',
  sentAt: '',
  sentBy: ''
}));

const DEMO_ORDERS: OrderDto[] = ([

  {
    id: 'o-2026-1042',
    status: 'DELIVERED',
    paymentStatus: 'SUCCEEDED',
    paymentMethod: 'MANUAL',
    manualPaymentMethod: 'NET_30',
    currency: 'EUR',
    createdAt: '2026-10-14T09:32:00Z',
    subtotal: 412.4,
    taxAmount: 82.48,
    shippingCost: 12.5,
    total: 507.38,
    customerPoNumber: 'PO-ATL-0091',
    buyerCompanyName: 'Atelier Lumière',
    buyerSiret: '842 519 663 00027',
    buyerVatNumber: 'FR 32 842519663',
    shippingCarrier: 'COLISSIMO',
    shippingMethod: 'Domicile 48 h',
    shippingServiceCode: 'DOM-48',
    deliveryMode: 'HOME_DELIVERY',
    reverseChargeApplied: false,
    trackingNumber: '6A12345678901',
    estimatedDeliveryStart: '2026-10-16T00:00:00Z',
    estimatedDeliveryEnd: '2026-10-18T00:00:00Z',
    items: [
      { id: 'oi-1', productId: 'p-fermoir-magnetique', variantId: 'v-fermoir-or', productName: 'Fermoir magnétique 316L — finition or', quantity: 200, price: 0.74, priceMinor: 74, total: 148, totalMinor: 14800, currency: 'EUR' },
      { id: 'oi-2', productId: 'p-chaine-forcat', variantId: 'v-forcat-or', productName: 'Chaîne forçat 316L — 2 mm', quantity: 50, price: 11.9, priceMinor: 1190, total: 59.5, totalMinor: 5950, currency: 'EUR' },
      { id: 'oi-3', productId: 'p-kit-manucure', variantId: 'v-kit-manucure', productName: 'Kit manucure inox — 8 pièces', quantity: 6, price: 34.15, priceMinor: 3415, total: 204.9, totalMinor: 20490, currency: 'EUR' }
    ]
  },
  {
    id: 'o-2026-1108',
    status: 'SHIPPED',
    paymentStatus: 'SUCCEEDED',
    paymentMethod: 'CREDIT_CARD',
    currency: 'EUR',
    createdAt: '2026-11-03T15:10:00Z',
    subtotal: 689.2,
    taxAmount: 137.84,
    shippingCost: 0,
    total: 827.04,
    customerPoNumber: 'PO-ATL-0104',
    buyerCompanyName: 'Atelier Lumière',
    buyerSiret: '842 519 663 00027',
    buyerVatNumber: 'FR 32 842519663',
    shippingCarrier: 'CHRONOPOST',
    shippingMethod: 'Express 24 h',
    shippingServiceCode: 'EXP-24',
    deliveryMode: 'HOME_DELIVERY',
    reverseChargeApplied: false,
    trackingNumber: 'XY987654321FR',
    estimatedDeliveryStart: '2026-11-05T00:00:00Z',
    estimatedDeliveryEnd: '2026-11-06T00:00:00Z',
    items: [
      { id: 'oi-4', productId: 'p-coton', variantId: 'v-coton', productName: 'Coton démaquillant bio — rouleau 500 g', quantity: 36, price: 5.9, priceMinor: 590, total: 212.4, totalMinor: 21240, currency: 'EUR' },
      { id: 'oi-5', productId: 'p-gants', variantId: 'v-gants', productName: 'Gants nitrile noirs taille M — boîte 100', quantity: 40, price: 8.9, priceMinor: 890, total: 356, totalMinor: 35600, currency: 'EUR' },
      { id: 'oi-6', productId: 'p-masque', variantId: 'v-masque', productName: 'Masque hydratant alginate — sachet 25 g', quantity: 60, price: 2.68, priceMinor: 268, total: 160.8, totalMinor: 16080, currency: 'EUR' }
    ]
  },
  {
    id: 'o-2026-1169',
    status: 'PICKING',
    paymentStatus: 'PENDING',
    paymentMethod: 'MANUAL',
    manualPaymentMethod: 'WIRE_TRANSFER',
    currency: 'EUR',
    createdAt: '2026-11-27T11:48:00Z',
    subtotal: 274.9,
    taxAmount: 54.98,
    shippingCost: 9.9,
    total: 339.78,
    customerPoNumber: 'PO-ATL-0112',
    buyerCompanyName: 'Atelier Lumière',
    buyerSiret: '842 519 663 00027',
    buyerVatNumber: 'FR 32 842519663',
    shippingCarrier: 'COLISSIMO',
    shippingMethod: 'Domicile 48 h',
    shippingServiceCode: 'DOM-48',
    deliveryMode: 'HOME_DELIVERY',
    reverseChargeApplied: false,
    items: [
      { id: 'oi-7', productId: 'p-kit-soin', variantId: 'v-kit-soin', productName: 'Coffret rituel cabine — 6 essentiels', quantity: 3, price: 45.4, priceMinor: 4540, total: 136.2, totalMinor: 13620, currency: 'EUR' },
      { id: 'oi-8', productId: 'p-pince', variantId: 'v-pince', productName: 'Pince précision inox satiné', quantity: 4, price: 12.7, priceMinor: 1270, total: 50.8, totalMinor: 5080, currency: 'EUR' },
      { id: 'oi-9', productId: 'p-serviette', variantId: 'v-serviette', productName: 'Serviettes microfibre noires — lot de 10', quantity: 4, price: 21.5, priceMinor: 2150, total: 86, totalMinor: 8600, currency: 'EUR' }
    ]
  }
]).map((order) => demoResponse<OrderDto>(order));

export const DEMO_NEGOTIATED_PRICES: NegotiatedPriceDto[] = [
  { id: 'np-1', productId: 'p-fermoir-magnetique', variantId: 'v-fermoir-or', userId: 'u-b2b-001', price: 7.4, minQuantity: 50, currency: 'EUR', active: true, validUntil: '2026-12-31T23:59:59Z', priceMinor: 740, createdBy: 'admin@holyeye.fr', updatedBy: 'admin@holyeye.fr', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
  { id: 'np-2', productId: 'p-chaine-forcat', variantId: '', userId: 'u-b2b-001', price: 11.9, minQuantity: 20, currency: 'EUR', active: true, validUntil: '2026-12-31T23:59:59Z', priceMinor: 1190, createdBy: 'admin@holyeye.fr', updatedBy: 'admin@holyeye.fr', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
  { id: 'np-3', productId: 'p-creole', variantId: 'v-creole-or', userId: 'u-b2b-001', price: 8.6, minQuantity: 50, currency: 'EUR', active: true, priceMinor: 860, createdBy: 'admin@holyeye.fr', updatedBy: 'admin@holyeye.fr', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', validUntil: '2026-12-31T23:59:59Z' }
];

export const DEMO_GROUP_PRICES: CustomerGroupPriceDto[] = [
  { id: 'gp-1', productId: 'p-coton', customerGroup: 'B2B', price: 5.9, minQuantity: 12, currency: 'EUR', priceMinor: 590, active: true, createdBy: 'admin@holyeye.fr', updatedBy: 'admin@holyeye.fr', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', validUntil: '2026-12-31T23:59:59Z', variantId: '' },
  { id: 'gp-2', productId: 'p-gants', customerGroup: 'WHOLESALE', price: 8.9, minQuantity: 20, currency: 'EUR', priceMinor: 890, active: true, createdBy: 'admin@holyeye.fr', updatedBy: 'admin@holyeye.fr', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', validUntil: '2026-12-31T23:59:59Z', variantId: '' },
  { id: 'gp-3', productId: 'p-fermoir-magnetique', variantId: 'v-fermoir-argent', customerGroup: 'B2B', price: 7.3, minQuantity: 20, currency: 'EUR', priceMinor: 730, active: true, createdBy: 'admin@holyeye.fr', updatedBy: 'admin@holyeye.fr', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', validUntil: '2026-12-31T23:59:59Z' }
];

export function createEmptyDemoState(): DemoState {
  return {
    products: structuredClone(DEMO_PRODUCTS),
    categories: structuredClone(DEMO_CATEGORIES),
    brands: structuredClone(DEMO_BRANDS),
    documents: structuredClone(DEMO_DOCUMENTS),
    company: structuredClone(DEMO_COMPANY),
    addresses: structuredClone(DEMO_ADDRESSES),
    users: structuredClone(DEMO_USERS),
    quotes: structuredClone(DEMO_QUOTES),
    orders: structuredClone(DEMO_ORDERS),
    negotiatedPrices: structuredClone(DEMO_NEGOTIATED_PRICES),
    groupPrices: structuredClone(DEMO_GROUP_PRICES),
    cart: {
      id: 'cart-demo',
      currency: 'EUR',
      items: [],
      total: 0,
      totalMinor: 0,
      totalIncludingTax: 0,
      totalIncludingTaxMinor: 0,
      totalTax: 0,
      totalTaxMinor: 0,
      reverseChargeApplied: false,
      reverseChargeNotice: ''
    }
  };
}

export const demoState: DemoState = createEmptyDemoState();

export function findProduct(id: string | undefined): ProductDto | undefined {
  if (!id) return undefined;
  return demoState.products.find((item) => item.id === id);
}

export function findVariant(productId: string | undefined, variantId: string | undefined): ProductVariantDto | undefined {
  const product = findProduct(productId);
  if (!product) return undefined;
  if (!variantId) return product.variants?.[0];
  return product.variants?.find((item) => item.id === variantId);
}

export function productLabel(productId: string | undefined, variantId?: string): string {
  const product = findProduct(productId);
  if (!product) return 'Produit';
  const variant = variantId ? product.variants?.find((item) => item.id === variantId) : undefined;
  if (!variant) return product.name;
  const finish = variant.attributeValues?.map((value) => value.attributeValue).join(' / ');
  return finish ? `${product.name} — ${finish}` : product.name;
}

export function demoEffectivePrice(
  productId: string,
  variantId: string | undefined,
  quantity: number
): { price: number; source: string; currency: string } {
  const product = findProduct(productId);
  const base = findVariant(productId, variantId)?.price ?? product?.price ?? 0;
  const negotiated = demoState.negotiatedPrices.find(
    (item) =>
      item.productId === productId &&
      (!item.variantId || item.variantId === variantId) &&
      item.active !== false &&
      (item.minQuantity ?? 1) <= Math.max(1, quantity)
  );
  if (negotiated) {
    return {
      price: negotiated.price ?? base,
      source: negotiated.variantId ? 'NEGOTIATED_VARIANT' : 'NEGOTIATED',
      currency: negotiated.currency ?? 'EUR'
    };
  }
  const userGroup = demoState.users.find((user) => user.id === 'u-b2b-001')?.customerGroup ?? 'B2B';
  const group = demoState.groupPrices.find(
    (item) =>
      item.productId === productId &&
      (!item.variantId || item.variantId === variantId) &&
      item.customerGroup === userGroup &&
      (item.minQuantity ?? 1) <= Math.max(1, quantity)
  );
  if (group) {
    return {
      price: group.price ?? base,
      source: group.variantId ? 'GROUP_VARIANT' : 'GROUP',
      currency: group.currency ?? 'EUR'
    };
  }
  return { price: base, source: 'CATALOG', currency: product?.currency ?? 'EUR' };
}

export function recalculateCart(): CartDto {
  let total = 0;
  let totalTax = 0;
  let totalIncludingTax = 0;
  for (const item of demoState.cart.items ?? []) {
    const product = findProduct(item.product?.id);
    const lineHt = (item.price ?? 0) * (item.quantity ?? 0);
    const rate = product?.taxRate ?? 20;
    const lineTax = Math.round(lineHt * (rate / 100) * 100) / 100;
    item.subtotal = Math.round(lineHt * 100) / 100;
    item.taxRate = rate;
    item.priceIncludingTax = Math.round((item.price ?? 0) * (1 + rate / 100) * 100) / 100;
    item.subtotalIncludingTax = Math.round((lineHt + lineTax) * 100) / 100;
    total += lineHt;
    totalTax += lineTax;
    totalIncludingTax += lineHt + lineTax;
  }
  demoState.cart.total = Math.round(total * 100) / 100;
  demoState.cart.totalTax = Math.round(totalTax * 100) / 100;
  demoState.cart.totalIncludingTax = Math.round(totalIncludingTax * 100) / 100;
  return demoState.cart;
}
