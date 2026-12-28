import { computed, effect, Injectable, signal } from '@angular/core';
import { ProductDto } from '../../api/models';
import { tr } from '../i18n/translation.service';
import { Universe, UniverseOption } from '../models/ui.models';

const STORAGE_KEY = 'holyeye.universe';

const JEWELRY_KEYWORDS = [
  'bijou',
  'bijouterie',
  'apprêt',
  'appret',
  'chaîne',
  'chaine',
  'fermoir',
  'acier',
  '316l',
  'maille',
  'créole',
  'creole',
  'pendentif',
  'anneau',
  'boucle',
  'or',
  'argent',
  'breloque',
  'attache'
];

const BEAUTY_KEYWORDS = [
  'beauté',
  'beaute',
  'beauty',
  'institut',
  'salon',
  'esthétique',
  'esthetique',
  'ongle',
  'cire',
  'épilation',
  'epilation',
  'consommable',
  'gant',
  'masque',
  'serviette',
  'kit',
  'outil',
  'spatule',
  'pince',
  'brosse',
  'coton',
  'alcool',
  'désinfectant',
  'desinfectant',
  'stéril',
  'steril'
];

@Injectable({ providedIn: 'root' })
export class UniverseService {
  readonly universes = computed<UniverseOption[]>(() => [
    {
      id: 'jewelry',
      label: tr('universe.jewelry.label'),
      shortLabel: tr('universe.jewelry.short_label'),
      description: tr('universe.jewelry.description')
    },
    {
      id: 'beauty',
      label: tr('universe.beauty.label'),
      shortLabel: tr('universe.beauty.short_label'),
      description: tr('universe.beauty.description')
    }
  ]);
  readonly universe = signal<Universe>(this.readStored());

  readonly activeUnivers = computed(
    () => this.universes().find((item) => item.id === this.universe()) ?? this.universes()[0]
  );

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, this.universe());
      } catch {
        /* stockage indisponible */
      }
    });
  }

  setUniverse(universe: Universe): void {
    this.universe.set(universe);
  }

  matchesUniverse(product: ProductDto, universe: Universe = this.universe()): boolean {
    const haystack = [
      product.name,
      product.description,
      product.brandName,
      ...(product.tags ?? []),
      ...(product.categoryIds ?? [])
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const keywords = universe === 'beauty' ? BEAUTY_KEYWORDS : JEWELRY_KEYWORDS;
    const matches = keywords.some((keyword) => haystack.includes(keyword));

    // Sans indice exploitable, on conserve le produit dans les deux univers.
    return matches || (!this.matchesAny(haystack, JEWELRY_KEYWORDS) && !this.matchesAny(haystack, BEAUTY_KEYWORDS));
  }

  private matchesAny(haystack: string, keywords: string[]): boolean {
    return keywords.some((keyword) => haystack.includes(keyword));
  }

  private readStored(): Universe {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored === 'beauty' ? 'beauty' : 'jewelry';
    } catch {
      return 'jewelry';
    }
  }
}
