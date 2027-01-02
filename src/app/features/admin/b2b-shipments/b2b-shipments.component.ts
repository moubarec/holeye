import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, majorToMinor, minorToMajor, moneyMinor } from '../../../core/utils/format';
import { externalHttpUrl } from '../../../core/utils/safe-url';
import { relayCarrierLabel } from '../../../core/utils/relay-carrier';
import { BoxtalConfigDto, BoxtalShipmentDto, PickupRelayDto, PickupRelayRequest, ShipmentDto, ShippingConfigDto, ShippingProviderOptionDto, ShippingRateQuoteDto } from '../../../api/models';

@Component({
  selector: "app-b2b-shipments",
  standalone: true,
  imports: [TranslatePipe, FormsModule, JsonPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div>
        <p class="eyebrow">{{ 'Administration' | translate }}</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Expéditions & suivi' | translate }}</h1>
        <p class="mt-1 text-sm text-ink-500">{{ 'Consultez une expédition par identifiant ou par commande, mettez à jour le suivi et simulez les tarifs.' | translate }}</p>
      </div>

      <section class="card overflow-hidden">
        <div class="flex flex-wrap items-end justify-between gap-3 border-b border-ink-200 bg-gradient-to-r from-ink-50 to-white px-4 py-3.5">
          <div>
            <p class="eyebrow">Boxtal</p>
            <h2 class="mt-0.5 font-display text-lg font-black tracking-tight text-ink-900">{{ 'Expéditions' | translate }} Boxtal</h2>
            <p class="mt-0.5 text-xs text-ink-500">{{ boxtalShipments().length }} envoi(s) — {{ 'statut, suivi et étiquette synchronisés depuis Boxtal.' | translate }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <input class="input input-sm w-56" [placeholder]="t('Rechercher commande, suivi, transporteur…')" [ngModel]="boxtalSearch()" (ngModelChange)="boxtalSearch.set($event)" name="boxtalSearch" />
            <button class="btn-secondary btn-sm" type="button" [disabled]="boxtalShipmentsRefreshing()" (click)="refreshBoxtalShipments()">
              {{ boxtalShipmentsRefreshing() ? t('Synchronisation…') : t('Synchroniser depuis Boxtal') }}
            </button>
          </div>
        </div>
        @if (boxtalShipmentsLoading()) {
          <div class="space-y-2 p-4">
            @for (i of [1, 2, 3]; track i) { <div class="skeleton h-10 w-full rounded-lg"></div> }
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="table-dense min-w-[960px]">
              <thead>
                <tr>
                  <th>{{ 'Commande' | translate }}</th>
                  <th>{{ 'Destinataire' | translate }}</th>
                  <th>Boxtal</th>
                  <th>{{ 'Transporteur' | translate }}</th>
                  <th>{{ 'N° de suivi' | translate }}</th>
                  <th>{{ 'Statut' | translate }}</th>
                  <th>{{ 'Dates' | translate }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (row of visibleBoxtalShipments(); track row.id) {
                  <tr>
                    <td>
                      <p class="font-mono text-xs font-bold text-ink-900">{{ row.orderNumber || '-' }}</p>
                      <p class="text-[10px] text-ink-400">{{ row.orderStatus || '-' }}</p>
                    </td>
                    <td>
                      <p class="text-xs font-semibold text-ink-800">{{ row.recipientName || '-' }}</p>
                      <p class="text-[10px] text-ink-500">{{ row.recipientPostalCode || '' }} {{ row.recipientCity || '' }}</p>
                    </td>
                    <td>
                      <p class="font-mono text-[10px] font-semibold text-ink-700">{{ row.externalShipmentId || '-' }}</p>
                      @if (row.externalTrackingStatus) { <p class="mt-0.5 text-[10px] text-ink-400">Boxtal : {{ row.externalTrackingStatus }}</p> }
                    </td>
                    <td>
                      <p class="text-xs font-semibold text-ink-800">{{ row.carrier || row.shippingMethodLabel || '-' }}</p>
                      <p class="text-[10px] text-ink-500">{{ row.shippingMethodLabel || row.serviceName || row.serviceCode || '' }}</p>
                    </td>
                    <td>
                      @if (row.trackingNumber) { <span class="font-mono text-[11px] text-ink-800">{{ row.trackingNumber }}</span> } @else { <span class="text-ink-400">-</span> }
                      @if (row.shippingCostMinor != null) { <p class="mt-0.5 text-[10px] text-ink-500">{{ moneyMinor(row.shippingCostMinor, row.currency ?? 'EUR') }}</p> }
                    </td>
                    <td><span class="badge bg-ink-100 text-ink-700">{{ row.status }}</span></td>
                    <td class="whitespace-nowrap text-[10px] text-ink-500">
                      <p>{{ formatDate(row.createdAt) }}</p>
                      @if (row.deliveredAt) { <p class="text-emerald-700">{{ formatDate(row.deliveredAt) }}</p> }
                    </td>
                    <td>
                      <div class="flex flex-wrap justify-end gap-1.5">
                        @if (externalHttpUrl(row.shippingLabelUrl); as label) {
                          <a class="btn-outline btn-xs" [href]="label" target="_blank" rel="noopener noreferrer">{{ 'Étiquette' | translate }}</a>
                        }
                        @if (externalHttpUrl(row.trackingUrl); as tracking) {
                          <a class="btn-outline btn-xs" [href]="tracking" target="_blank" rel="noopener noreferrer">{{ 'Suivre le colis' | translate }}</a>
                        }
                        <button class="btn-secondary btn-xs" type="button" (click)="openBoxtalShipment(row)">{{ 'Détail' | translate }}</button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="px-4 py-8 text-center text-xs text-ink-500">{{ 'Aucun envoi Boxtal.' | translate }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <div class="grid gap-3 sm:grid-cols-2">
        <div class="card p-4">
          <p class="label">{{ 'Rechercher une expédition' | translate }}</p>
          <div class="mt-2 flex gap-2">
            <input class="input input-sm flex-1" [placeholder]="t('ID expédition')" [ngModel]="shipmentId()" (ngModelChange)="shipmentId.set($event)" name="shipmentId" />
            <button class="btn-secondary btn-sm" type="button" (click)="loadShipment()">{{ 'Charger' | translate }}</button>
          </div>
        </div>
        <div class="card p-4">
          <p class="label">{{ 'Expéditions d’une commande' | translate }}</p>
          <div class="mt-2 flex gap-2">
            <input class="input input-sm flex-1" [placeholder]="t('ID commande')" [ngModel]="orderId()" (ngModelChange)="orderId.set($event)" name="orderId" />
            <button class="btn-secondary btn-sm" type="button" (click)="loadOrderShipments()">{{ 'Charger' | translate }}</button>
          </div>
        </div>
      </div>

      <div class="card flex flex-wrap items-end gap-3 p-4">
        <label class="block min-w-[16rem] flex-1">
          <span class="label">{{ 'Prestataire de livraison' | translate }}</span>
          <select class="input input-sm w-full" [ngModel]="shipProvider()" (ngModelChange)="shipProvider.set($event)" name="shipProvider">
            @for (provider of shippingProviders(); track provider.code) {
              <option [value]="provider.code" [disabled]="!provider.enabled">{{ provider.label }}{{ provider.defaultProvider ? ' — ' + ('défaut' | translate) : '' }}{{ !provider.enabled ? ' (' + ('désactivé' | translate) + ')' : '' }}</option>
            }
          </select>
        </label>
        <div class="min-w-[14rem] flex-1 text-[11px] leading-relaxed text-ink-500">
          @if (selectedShippingProvider(); as provider) {
            @if (provider.manual) {
              <p class="rounded-lg border border-brass-200 bg-brass-50 px-2.5 py-2 text-brass-900">{{ 'Livraison manuelle : aucune étiquette Boxtal ne sera générée. Renseignez le transporteur et le n° de suivi si vous les avez.' | translate }}</p>
            } @else {
              <p>{{ 'Prestataire sélectionné :' | translate }} <span class="font-semibold text-ink-700">{{ provider.label }}</span></p>
              <p class="mt-0.5">{{ 'La simulation de tarifs et la création d’étiquette utiliseront ce prestataire.' | translate }}</p>
            }
          }
        </div>
      </div>

      @if (rates().length) {
        <div class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="section-title text-sm">{{ 'Tarifs proposés' | translate }}</p>
              <div class="flex flex-wrap items-center gap-1.5">
                <select class="input input-sm w-auto" name="rateStrategy" [ngModel]="rateStrategy()" (ngModelChange)="rateStrategy.set($event)">
                  <option value="MANUAL">{{ 'Sélection manuelle' | translate }}</option>
                  <option value="CHEAPEST">{{ 'Le moins cher' | translate }}</option>
                  <option value="FASTEST">{{ 'Le plus rapide' | translate }}</option>
                </select>
                <button class="btn-secondary btn-xs" type="button" [disabled]="quoteLoading()" (click)="quoteRates()">{{ quoteLoading() ? t('Calcul…') : t('Recalculer') }}</button>
              </div>
            </div>
          </div>
          <div class="divide-y divide-ink-100">
            @for (rate of rates(); track $index) {
              <button class="block w-full px-4 py-2 text-left text-xs hover:bg-ink-50" type="button"
                [class.bg-primary-50]="selectedRate() === rate" (click)="selectRate(rate)">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-semibold text-ink-900">{{ rate.serviceName || rate.serviceCode || t('Service') }} · {{ rate.carrier || rate.provider || '—' }}</span>
                  <span class="tabular-nums text-ink-700">{{ moneyMinor(rate.amountMinor, rate.currency ?? 'EUR') }}</span>
                </div>
                <p class="mt-0.5 text-[10px] text-ink-500">
                  {{ rate.splitShipment ? t('Expédition fractionnée') : t('Colis unique') }}
                  @if (rate.warehouseId) { · Entrepôt {{ rate.warehouseId }} }
                  @if (rate.estimatedDeliveryStart) { · Livraison estimée {{ formatDate(rate.estimatedDeliveryStart) }}
                    @if (rate.estimatedDeliveryEnd) { → {{ formatDate(rate.estimatedDeliveryEnd) }} } }
                </p>
              </button>
            }
          </div>
          @if (selectedRate(); as rate) {
            <div class="flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 bg-ink-50/60 px-4 py-2">
              <p class="text-[11px] text-ink-700">{{ 'Tarif sélectionné :' | translate }}<span class="font-semibold">{{ rate.serviceName || rate.serviceCode || t('Service') }}</span>
                @if (rate.externalRateId) { <span class="font-mono text-ink-500">[{{ rate.externalRateId }}]</span> }
              </p>
              <button class="btn-primary btn-sm" type="button" [disabled]="admin.saving()" (click)="shipWithRate()">{{ 'Expédier la commande avec ce tarif' | translate }}</button>
            </div>
          }
        </div>
      } @else if (orderId().trim()) {
        @if (selectedShippingProvider()?.manual) {
          <p class="rounded-xl border border-brass-200 bg-brass-50 px-3 py-2 text-xs text-brass-900">{{ 'Livraison manuelle : aucune simulation de tarif n’est nécessaire. Utilisez « Expédier » depuis la commande.' | translate }}</p>
        } @else {
          <button class="btn-outline" type="button" [disabled]="quoteLoading()" (click)="quoteRates()">{{ quoteLoading() ? t('Calcul…') : t('Simuler les tarifs d’expédition') }}</button>
        }
      }

      <div class="grid items-start gap-4 xl:grid-cols-[1fr_1.3fr]">
        <div class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
            <p class="section-title text-sm">{{ 'Expéditions' | translate }}</p>
            @if (shipments().length > 1) {
              <div class="mt-2 flex flex-wrap gap-2">
                <select class="input input-sm w-auto" name="statusFilter" [attr.aria-label]="t('Statut')" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)">
                  <option value="">{{ 'Tous les statuts' | translate }}</option>
                  @for (status of statuses; track status) { <option [value]="status">{{ status }}</option> }
                </select>
                <input class="input input-sm min-w-0 flex-1" name="carrierFilter" [placeholder]="t('Filtrer par transporteur')" [ngModel]="carrierFilter()" (ngModelChange)="carrierFilter.set($event)" />
              </div>
            }
          </div>
          <div class="divide-y divide-ink-100">
            @for (s of visibleShipments(); track s.id) {
              <button class="block w-full px-4 py-3 text-left hover:bg-ink-50" type="button" (click)="selectShipment(s)">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate text-sm font-semibold text-ink-900">{{ s.carrier || s.shippingMethod || t('Transporteur') }}</span>
                  <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold text-ink-700">{{ s.status }}</span>
                </div>
                <p class="mt-1 text-[11px] text-ink-500">{{ s.trackingNumber || t('Aucun numéro de suivi') }} · {{ formatDate(s.shippedAt) }}</p>
              </button>
            } @empty {
              <p class="p-4 text-sm text-ink-500">{{ (shipments().length ? 'Aucune expédition ne correspond aux filtres.' : 'Aucune expédition chargée.') | translate }}</p>
            }
          </div>
        </div>

        <div class="card p-5">
          @if (selected(); as s) {
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p class="eyebrow">{{ 'Expédition' | translate }} {{ s.id }}</p>
                <h2 class="mt-1 font-display text-xl font-black text-ink-900">{{ s.carrier || t('Transporteur') }}</h2>
                <p class="text-xs text-ink-500">{{ s.serviceName || s.serviceCode || '—' }} · {{ s.status }}</p>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                @if (externalHttpUrl(s.shippingLabelUrl); as label) {
                  <a class="btn-outline btn-xs" [href]="label" target="_blank" rel="noopener noreferrer">{{ 'Télécharger l’étiquette' | translate }}</a>
                }
                @if (externalHttpUrl(s.trackingUrl); as tracking) {
                  <a class="btn-outline btn-xs" [href]="tracking" target="_blank" rel="noopener noreferrer">{{ 'Suivre le colis' | translate }}</a>
                }
                @if (!isClosed(s)) {
                  <button class="btn-outline btn-xs" type="button" [disabled]="syncing()" (click)="syncTracking()">{{ syncing() ? t('Actualisation…') : t('Actualiser le suivi') }}</button>
                  <button class="btn-outline btn-xs text-red-600" type="button" (click)="voidSelected()">{{ 'Annuler l’expédition' | translate }}</button>
                }
              </div>
            </div>
            @if (isClosed(s)) {
              <p class="mt-3 rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">{{ 'Expédition clôturée : lecture seule.' | translate }}</p>
            }
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <label class="block"><span class="label">{{ 'Transporteur' | translate }}</span><input class="input mt-1" [ngModel]="carrier()" (ngModelChange)="carrier.set($event)" name="carrier" /></label>
              <label class="block"><span class="label">{{ 'N° de suivi' | translate }}</span><input class="input mt-1" [ngModel]="trackingNumber()" (ngModelChange)="trackingNumber.set($event)" name="trackingNumber" /></label>
              <label class="block"><span class="label">{{ 'URL de suivi' | translate }}</span><input class="input mt-1" [ngModel]="trackingUrl()" (ngModelChange)="trackingUrl.set($event)" name="trackingUrl" /></label>
              <label class="block"><span class="label">{{ 'Service' | translate }}</span><input class="input mt-1" [ngModel]="serviceCode()" (ngModelChange)="serviceCode.set($event)" name="serviceCode" /></label>
              <label class="block"><span class="label">{{ 'Référence étiquette' | translate }}</span><input class="input mt-1" [ngModel]="labelReference()" (ngModelChange)="labelReference.set($event)" name="labelReference" /></label>
              <label class="block"><span class="label">{{ 'URL étiquette' | translate }}</span><input class="input mt-1" [ngModel]="labelUrl()" (ngModelChange)="labelUrl.set($event)" name="labelUrl" /></label>
            </div>
            @if (!isClosed(s)) {
            <div class="mt-4 flex justify-end">
              <button class="btn-primary" type="button" (click)="updateSelected()">{{ 'Enregistrer' | translate }}</button>
            </div>
            <div class="mt-5 border-t border-ink-100 pt-4">
              <p class="label">{{ 'Événement de suivi' | translate }}</p>
              <div class="mt-2 flex flex-wrap gap-2">
                <select class="input input-sm w-40" [ngModel]="eventStatus()" (ngModelChange)="eventStatus.set($event)" name="eventStatus">
                  <option value="ALLOCATED">ALLOCATED</option><option value="LABEL_PURCHASED">LABEL_PURCHASED</option>
                  <option value="SHIPPED">SHIPPED</option><option value="IN_TRANSIT">IN_TRANSIT</option>
                  <option value="DELIVERED">DELIVERED</option><option value="EXCEPTION">EXCEPTION</option>
                </select>
                <input class="input input-sm flex-1" [placeholder]="t('Lieu')" [ngModel]="eventLocation()" (ngModelChange)="eventLocation.set($event)" name="eventLocation" />
                <input class="input input-sm flex-1" [placeholder]="t('Description')" [ngModel]="eventDescription()" (ngModelChange)="eventDescription.set($event)" name="eventDescription" />
                <button class="btn-secondary btn-sm" type="button" (click)="addEvent()">{{ 'Ajouter' | translate }}</button>
              </div>
            </div>
            }
            @if (s.trackingEvents?.length) {
              <div class="mt-4 space-y-1">
                @for (event of s.trackingEvents; track event.id) {
                  <div class="rounded bg-ink-50 px-2 py-1 text-[11px]"><span class="font-semibold">{{ event.status }}</span> · {{ formatDate(event.occurredAt) }} · {{ event.location || '—' }} <span class="text-ink-500">{{ event.description || '' }}</span></div>
                }
              </div>
            }
          } @else {
            <p class="text-sm text-ink-500">{{ 'Sélectionnez une expédition pour voir le détail.' | translate }}</p>
          }
        </div>
      </div>

      <div class="mt-4 space-y-3">
        <div>
          <p class="eyebrow">{{ 'Paramètres transporteurs' | translate }}</p>
          <h2 class="mt-1 font-display text-xl font-black text-ink-900">{{ 'Configuration expédition' | translate }}</h2>
        </div>
        <div class="grid items-start gap-4 xl:grid-cols-3">
          <div class="card p-4 space-y-2">
            <p class="section-title text-sm">{{ 'Configuration générale' | translate }}</p>
            @for (entry of shippingConfig(); track entry.key; let i = $index) {
              <div class="grid grid-cols-[1fr_1.2fr] gap-1.5">
                <input class="input input-sm" [value]="entry.key" disabled [attr.aria-label]="t('Clé ') + entry.key" />
                <input class="input input-sm" [value]="entry.value" [attr.aria-label]="t('Valeur ') + entry.key" (change)="setConfigValue(i, $any($event.target).value)" />
              </div>
            } @empty { <p class="text-[11px] text-ink-500">{{ 'Aucune clé configurée.' | translate }}</p> }
            <div class="grid grid-cols-[1fr_1.2fr] gap-1.5">
              <input class="input input-sm" [placeholder]="t('Nouvelle clé')" [ngModel]="configKey()" (ngModelChange)="configKey.set($event)" name="configKey" />
              <input class="input input-sm" [placeholder]="t('Valeur')" [ngModel]="configValue()" (ngModelChange)="configValue.set($event)" name="configValue" />
            </div>
            <div class="flex gap-1.5">
              <button class="btn-ghost btn-xs" type="button" (click)="addConfigEntry()">{{ 'Ajouter' | translate }}</button>
              <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving()" (click)="saveConfig()">{{ 'Enregistrer' | translate }}</button>
            </div>
          </div>

          <div class="card p-4 space-y-2">
            <p class="section-title text-sm">{{ 'Boxtal' | translate }}</p>
            @if (boxtalConfig(); as config) {
              <p class="text-[11px] text-ink-600"><span class="font-semibold">{{ 'Actif :' | translate }}</span> {{ config.enabled ? 'oui' : 'non' }} · {{ config.environment || '—' }}</p>
              <p class="text-[11px] text-ink-600"><span class="font-semibold">{{ 'Offre :' | translate }}</span> {{ config.shippingOfferCode || '—' }} · {{ config.labelType || '—' }}</p>
              <p class="text-[11px] text-ink-600"><span class="font-semibold">{{ 'Expéditeur :' | translate }}</span> {{ config.shipperCompany || '—' }} · {{ config.shipperCity || '—' }} {{ config.shipperPostalCode || '' }}</p>
              <p class="text-[10px] text-ink-400">{{ 'Clés API masquées par le backend ; ne jamais les coller dans un ticket.' | translate }}</p>
            } @else { <p class="text-[11px] text-ink-500">{{ 'Configuration indisponible.' | translate }}</p> }
            <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving()" (click)="testBoxtal()">{{ 'Tester la connexion' | translate }}</button>
            <div class="grid grid-cols-2 gap-1.5">
              <input class="input input-sm" [placeholder]="t('Pays')" [ngModel]="syncCountry()" (ngModelChange)="syncCountry.set($event)" name="syncCountry" />
              <input class="input input-sm" [placeholder]="t('Code postal')" [ngModel]="syncPostalCode()" (ngModelChange)="syncPostalCode.set($event)" name="syncPostalCode" />
            </div>
            <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !syncCountry().trim()" (click)="syncRelays()">{{ 'Synchroniser les relais' | translate }}</button>
            @if (boxtalResult()) { <pre class="max-h-28 overflow-auto rounded bg-ink-50 p-2 text-[10px] text-ink-600">{{ boxtalResult() | json }}</pre> }
          </div>

          <div class="card p-4 space-y-2">
            <p class="section-title text-sm">{{ 'Points relais' | translate }}</p>
            <div class="flex gap-1.5">
              <input class="input input-sm flex-1" [placeholder]="t('Code postal')" [ngModel]="relayPostalCode()" (ngModelChange)="relayPostalCode.set($event)" name="relayPostalCode" />
              <input class="input input-sm w-20" [placeholder]="t('Pays')" [ngModel]="relayCountry()" (ngModelChange)="relayCountry.set($event)" name="relayCountry" />
              <button class="btn-secondary btn-xs" type="button" (click)="loadRelays()">{{ 'Chercher' | translate }}</button>
            </div>
            <div class="max-h-48 space-y-1 overflow-auto">
              @for (relay of relays(); track relay.id) {
                <div class="rounded bg-ink-50 p-2 text-[10px] text-ink-600">
                  <p class="font-semibold text-ink-800">{{ relayCarrier(relay.provider) || relay.code || relay.id }} · {{ relay.name || relay.code || relay.id }}</p>
                  <p>{{ relay.addressLine1 || '—' }} · {{ relay.postalCode || '' }} {{ relay.city || '' }}</p>
                  <p>{{ relayCarrier(relay.provider) || '—' }} · {{ moneyMinor(relay.pickupFeeMinor, relay.currency ?? 'EUR') }} @if (relay.isActive) { · actif }</p>
                </div>
              } @empty { <p class="text-[11px] text-ink-500">{{ 'Aucun point relais chargé.' | translate }}</p> }
            </div>
          </div>

          <div class="card p-4 space-y-2">
            <p class="section-title text-sm">{{ 'Gestion des points relais' | translate }}</p>
            <p class="text-[11px] text-ink-500">{{ 'Aucun endpoint de suppression : désactivez via le statut actif.' | translate }}</p>
            <div class="max-h-56 space-y-1 overflow-auto">
              @for (relay of admin.adminPickupRelays(); track relay.id) {
                <div class="flex flex-wrap items-center gap-2 rounded bg-ink-50 p-2 text-[11px] text-ink-600">
                  <span class="min-w-36 flex-1">
                    <span class="block font-semibold text-ink-800">{{ relay.name || relay.code || relay.id }}</span>
                    <span class="block">{{ relay.addressLine1 || '—' }} · {{ relay.postalCode || '' }} {{ relay.city || '' }} ({{ relay.countryCode || '—' }}) · {{ moneyMinor(relay.pickupFeeMinor, relay.currency ?? 'EUR') }}</span>
                  </span>
                  <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="relay.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ relay.isActive ? t('Actif') : t('Inactif') }}</span>
                  <button class="btn-ghost btn-xs" type="button" (click)="editRelay(relay)">{{ 'Modifier' | translate }}</button>
                  <button class="btn-ghost btn-xs" type="button" [disabled]="admin.saving()" (click)="toggleRelayActive(relay)">{{ relay.isActive ? t('Désactiver') : t('Activer') }}</button>
                </div>
              } @empty {
                <p class="text-[11px] text-ink-500">{{ 'Aucun point relais configuré.' | translate }}</p>
              }
            </div>
            <div class="border-t border-ink-100 pt-3">
              <p class="label">{{ relayEditingId() ? t('Modifier le point relais') : t('Nouveau point relais') }}</p>
              <div class="mt-2 grid gap-2 sm:grid-cols-2">
                <label class="block"><span class="label">{{ 'Code *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="relayCode()" (ngModelChange)="relayCode.set($event)" name="relayCode" /></label>
                <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="relayName()" (ngModelChange)="relayName.set($event)" name="relayName" /></label>
                <label class="block"><span class="label">{{ 'Prestataire' | translate }}</span><input class="input input-sm mt-1" [ngModel]="relayProvider()" (ngModelChange)="relayProvider.set($event)" name="relayProvider" /></label>
                <label class="block"><span class="label">{{ 'Pays (ISO 2) *' | translate }}</span><input class="input input-sm mt-1 uppercase" maxlength="2" [ngModel]="relayFormCountry()" (ngModelChange)="relayFormCountry.set($event)" name="relayFormCountry" /></label>
                <label class="block"><span class="label">{{ 'Code postal' | translate }}</span><input class="input input-sm mt-1" [ngModel]="relayPostal()" (ngModelChange)="relayPostal.set($event)" name="relayPostal" /></label>
                <label class="block"><span class="label">{{ 'Ville' | translate }}</span><input class="input input-sm mt-1" [ngModel]="relayCity()" (ngModelChange)="relayCity.set($event)" name="relayCity" /></label>
                <label class="block"><span class="label">{{ 'Adresse' | translate }}</span><input class="input input-sm mt-1" [ngModel]="relayAddress1()" (ngModelChange)="relayAddress1.set($event)" name="relayAddress1" /></label>
                <label class="block"><span class="label">{{ 'Complément d’adresse' | translate }}</span><input class="input input-sm mt-1" [ngModel]="relayAddress2()" (ngModelChange)="relayAddress2.set($event)" name="relayAddress2" /></label>
                <label class="block"><span class="label">{{ 'Téléphone' | translate }}</span><input class="input input-sm mt-1" [ngModel]="relayPhone()" (ngModelChange)="relayPhone.set($event)" name="relayPhone" /></label>
                <label class="block"><span class="label">{{ 'Latitude' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" step="0.000001" [ngModel]="relayLatitude()" (ngModelChange)="relayLatitude.set($event)" name="relayLatitude" /></label>
                <label class="block"><span class="label">{{ 'Longitude' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" step="0.000001" [ngModel]="relayLongitude()" (ngModelChange)="relayLongitude.set($event)" name="relayLongitude" /></label>
                <label class="block"><span class="label">{{ 'Frais de retrait (€)' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.01" [ngModel]="relayFeeMajor()" (ngModelChange)="relayFeeMajor.set($event)" name="relayFeeMajor" /></label>
                <label class="block"><span class="label">{{ 'Devise' | translate }}</span><input class="input input-sm mt-1 uppercase" maxlength="3" [ngModel]="relayCurrency()" (ngModelChange)="relayCurrency.set($event)" name="relayCurrency" /></label>
                <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700"><input type="checkbox" [checked]="relayIsActive()" (change)="relayIsActive.set($any($event.target).checked)" />{{ 'Actif' | translate }}</label>
              </div>
              <div class="mt-3 flex gap-2">
                <button class="btn-primary btn-sm" type="button" [disabled]="admin.saving() || !relayCode().trim() || !relayName().trim() || relayFormCountry().trim().length < 2" (click)="submitRelay()">{{ relayEditingId() ? t('Enregistrer') : t('Créer') }}</button>
                @if (relayEditingId()) {
                  <button class="btn-ghost btn-sm" type="button" (click)="resetRelayForm()">{{ 'Annuler' | translate }}</button>
                }
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class B2bShipmentsComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly admin = inject(AdminB2bService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  readonly moneyMinor = moneyMinor;
  readonly relayCarrier = relayCarrierLabel;

  readonly shipmentId = signal('');
  readonly orderId = signal('');
  readonly shipments = signal<ShipmentDto[]>([]);
  readonly statuses: ShipmentDto['status'][] = ['ALLOCATED', 'LABEL_PURCHASED', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED', 'EXCEPTION', 'VOIDED', 'CANCELLED'];
  readonly statusFilter = signal<string>('');
  readonly carrierFilter = signal('');
  readonly syncing = signal(false);
  readonly externalHttpUrl = externalHttpUrl;
  readonly visibleShipments = computed(() => {
    const status = this.statusFilter();
    const carrier = this.carrierFilter().trim().toLowerCase();
    return this.shipments().filter((s) =>
      (!status || s.status === status) &&
      (!carrier || `${s.carrier ?? ''} ${s.shippingMethod ?? ''} ${s.serviceName ?? ''}`.toLowerCase().includes(carrier)));
  });
  readonly selected = signal<ShipmentDto | null>(null);
  readonly rates = signal<ShippingRateQuoteDto[]>([]);
  readonly selectedRate = signal<ShippingRateQuoteDto | null>(null);
  readonly rateStrategy = signal<'MANUAL' | 'CHEAPEST' | 'FASTEST'>('MANUAL');
  readonly quoteLoading = signal(false);
  readonly carrier = signal('');
  readonly trackingNumber = signal('');
  readonly trackingUrl = signal('');
  readonly serviceCode = signal('');
  readonly labelReference = signal('');
  readonly labelUrl = signal('');
  readonly eventStatus = signal('IN_TRANSIT');
  readonly eventLocation = signal('');
  readonly eventDescription = signal('');
  readonly shippingConfig = signal<ShippingConfigDto[]>([]);
  readonly configKey = signal('');
  readonly configValue = signal('');
  readonly boxtalConfig = signal<BoxtalConfigDto | null>(null);
  readonly boxtalResult = signal<any>(null);
  readonly shippingProviders = signal<ShippingProviderOptionDto[]>([]);
  readonly shipProvider = signal('');
  readonly selectedShippingProvider = computed(() =>
    this.shippingProviders().find((provider) => provider.code === this.shipProvider()) ?? null);
  readonly boxtalShipments = signal<BoxtalShipmentDto[]>([]);
  readonly boxtalShipmentsLoading = signal(false);
  readonly boxtalShipmentsRefreshing = signal(false);
  readonly boxtalSearch = signal('');
  readonly visibleBoxtalShipments = computed(() => {
    const query = this.boxtalSearch().trim().toLowerCase();
    if (!query) return this.boxtalShipments();
    return this.boxtalShipments().filter((row) => [
      row.orderNumber, row.externalShipmentId, row.externalTrackingStatus, row.trackingNumber,
      row.carrier, row.serviceName, row.serviceCode, row.recipientName, row.recipientCity, row.status
    ].some((value) => (value ?? '').toLowerCase().includes(query)));
  });
  readonly syncCountry = signal('FR');
  readonly syncPostalCode = signal('75011');
  readonly relays = signal<PickupRelayDto[]>([]);
  readonly relayCountry = signal('FR');
  readonly relayPostalCode = signal('75011');
  readonly relayEditingId = signal('');
  readonly relayCode = signal('');
  readonly relayName = signal('');
  readonly relayProvider = signal('');
  readonly relayFormCountry = signal('FR');
  readonly relayPostal = signal('');
  readonly relayCity = signal('');
  readonly relayAddress1 = signal('');
  readonly relayAddress2 = signal('');
  readonly relayPhone = signal('');
  readonly relayLatitude = signal<number | null>(null);
  readonly relayLongitude = signal<number | null>(null);
  readonly relayFeeMajor = signal<number | null>(null);
  readonly relayCurrency = signal('EUR');
  readonly relayIsActive = signal(true);

  constructor() {
    this.loadShippingConfig();
    this.loadShippingProviders();
    this.loadBoxtalConfig();
    this.loadBoxtalShipments();
    this.admin.loadAdminPickupRelays();
  }

  loadShippingProviders(): void {
    this.admin.listShippingProviders().subscribe({
      next: (items) => {
        const providers = items ?? [];
        this.shippingProviders.set(providers);
        const current = this.shipProvider();
        if (!current || !providers.some((provider) => provider.code === current && provider.enabled)) {
          const preferred = providers.find((provider) => provider.defaultProvider && provider.enabled)
            ?? providers.find((provider) => provider.enabled);
          this.shipProvider.set(preferred?.code ?? '');
        }
      },
      error: () => this.shippingProviders.set([])
    });
  }

  editRelay(relay: PickupRelayDto): void {
    this.relayEditingId.set(relay.id ?? '');
    this.relayCode.set(relay.code ?? '');
    this.relayName.set(relay.name ?? '');
    this.relayProvider.set(relay.provider ?? '');
    this.relayFormCountry.set(relay.countryCode ?? 'FR');
    this.relayPostal.set(relay.postalCode ?? '');
    this.relayCity.set(relay.city ?? '');
    this.relayAddress1.set(relay.addressLine1 ?? '');
    this.relayAddress2.set(relay.addressLine2 ?? '');
    this.relayPhone.set(relay.phone ?? '');
    this.relayLatitude.set(relay.latitude ?? null);
    this.relayLongitude.set(relay.longitude ?? null);
    this.relayFeeMajor.set(minorToMajor(relay.pickupFeeMinor, relay.currency ?? undefined) ?? null);
    this.relayCurrency.set(relay.currency ?? 'EUR');
    this.relayIsActive.set(relay.isActive ?? true);
  }

  resetRelayForm(): void {
    this.relayEditingId.set('');
    this.relayCode.set('');
    this.relayName.set('');
    this.relayProvider.set('');
    this.relayFormCountry.set('FR');
    this.relayPostal.set('');
    this.relayCity.set('');
    this.relayAddress1.set('');
    this.relayAddress2.set('');
    this.relayPhone.set('');
    this.relayLatitude.set(null);
    this.relayLongitude.set(null);
    this.relayFeeMajor.set(null);
    this.relayCurrency.set('EUR');
    this.relayIsActive.set(true);
  }

  submitRelay(): void {
    if (!this.relayCode().trim() || !this.relayName().trim() || this.relayFormCountry().trim().length < 2) return;
    const currency = this.relayCurrency().trim().toUpperCase() || 'EUR';
    const body: PickupRelayRequest = {
      code: this.relayCode().trim(),
      name: this.relayName().trim(),
      provider: this.relayProvider().trim() || undefined,
      countryCode: this.relayFormCountry().trim().toUpperCase(),
      postalCode: this.relayPostal().trim() || undefined,
      city: this.relayCity().trim() || undefined,
      addressLine1: this.relayAddress1().trim() || undefined,
      addressLine2: this.relayAddress2().trim() || undefined,
      phone: this.relayPhone().trim() || undefined,
      latitude: this.relayLatitude() ?? undefined,
      longitude: this.relayLongitude() ?? undefined,
      currency,
      isActive: this.relayIsActive(),
      pickupFeeMinor: this.relayFeeMajor() != null ? (majorToMinor(Number(this.relayFeeMajor()), currency) ?? undefined) : undefined
    };
    const editingId = this.relayEditingId();
    const request$ = editingId ? this.admin.updatePickupRelay(editingId, body) : this.admin.createPickupRelay(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Point relais mis à jour.") : tr("Point relais créé."));
        this.resetRelayForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  toggleRelayActive(relay: PickupRelayDto): void {
    if (!relay.id) return;
    this.admin.setPickupRelayActive(relay.id, !(relay.isActive ?? true)).subscribe({
      next: () => this.toast.success(relay.isActive ? tr("Point relais désactivé.") : tr("Point relais activé.")),
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  loadShipment(): void {
    const id = this.shipmentId().trim();
    if (!id) return;
    this.admin.getShipment(id).subscribe({
      next: (s) => {
        this.selected.set(s);
        this.shipments.update((items) => (items.some((x) => x.id === s.id) ? items.map((x) => (x.id === s.id ? s : x)) : [s, ...items]));
        this.fillForm(s);
      },
      error: (error: unknown) => this.toast.error(tr("Expédition introuvable"), apiErrorMessage(error))
    });
  }

  loadOrderShipments(): void {
    const id = this.orderId().trim();
    if (!id) return;
    this.admin.listOrderShipments(id).subscribe({
      next: (items) => this.shipments.set(items ?? []),
      error: (error: unknown) => this.toast.error(tr("Chargement impossible"), apiErrorMessage(error))
    });
  }

  quoteRates(): void {
    const id = this.orderId().trim();
    if (!id) return;
    this.quoteLoading.set(true);
    this.selectedRate.set(null);
    this.admin.quoteShippingRates(id, {
      carrier: this.carrier().trim() || undefined,
      serviceCode: this.serviceCode().trim() || undefined,
      rateSelectionStrategy: this.rateStrategy(),
      provider: this.shipProvider().trim() || undefined
    }).subscribe({
      next: (items) => this.rates.set(items ?? []),
      error: (error: unknown) => { this.quoteLoading.set(false); this.toast.error(tr("Tarifs indisponibles"), apiErrorMessage(error)); },
      complete: () => this.quoteLoading.set(false)
    });
  }

  selectRate(rate: ShippingRateQuoteDto): void {
    this.selectedRate.set(rate);
    if (rate.carrier) this.carrier.set(rate.carrier);
    if (rate.serviceCode) this.serviceCode.set(rate.serviceCode);
  }

  async shipWithRate(): Promise<void> {
    const orderId = this.orderId().trim();
    const rate = this.selectedRate();
    if (!orderId || !rate) return;
    if (!(await this.confirmDialog.confirm(tr("Expédier la commande avec ce tarif ?")))) return;
    this.admin.shipOrderWithRate(orderId, {
      carrier: rate.carrier ?? (this.carrier().trim() || undefined),
      serviceCode: rate.serviceCode ?? (this.serviceCode().trim() || undefined),
      selectedRateId: rate.externalRateId ?? undefined,
      rateSelectionStrategy: rate.externalRateId ? 'MANUAL' : this.rateStrategy(),
      preferredWarehouseId: rate.warehouseId ?? undefined,
      provider: this.shipProvider().trim() || undefined
    }).subscribe({
      next: () => {
        this.toast.success(tr("Commande expédiée avec le tarif sélectionné."));
        this.selectedRate.set(null);
        this.rates.set([]);
        this.loadOrderShipments();
      },
      error: (error: unknown) => this.toast.error(tr("Expédition impossible"), apiErrorMessage(error))
    });
  }

  selectShipment(s: ShipmentDto): void {
    this.selected.set(s);
    this.fillForm(s);
  }

  private fillForm(s: ShipmentDto): void {
    this.carrier.set(s.carrier ?? '');
    this.trackingNumber.set(s.trackingNumber ?? '');
    this.trackingUrl.set(s.trackingUrl ?? '');
    this.serviceCode.set(s.serviceCode ?? '');
    this.labelReference.set(s.shippingLabelReference ?? '');
    this.labelUrl.set(s.shippingLabelUrl ?? '');
  }

  updateSelected(): void {
    const s = this.selected();
    if (!s?.id) return;
    this.admin.updateShipment(s.id, {
      carrier: this.carrier().trim() || undefined,
      trackingNumber: this.trackingNumber().trim() || undefined,
      trackingUrl: this.trackingUrl().trim() || undefined,
      serviceCode: this.serviceCode().trim() || undefined,
      shippingLabelReference: this.labelReference().trim() || undefined,
      shippingLabelUrl: this.labelUrl().trim() || undefined
    }).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.shipments.update((items) => items.map((x) => (x.id === updated.id ? updated : x)));
        this.toast.success(tr("Expédition mise à jour."));
      },
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  /** A voided or cancelled shipment is closed: the back refuses any change. */
  isClosed(s: ShipmentDto): boolean {
    return s.status === 'VOIDED' || s.status === 'CANCELLED';
  }

  syncTracking(): void {
    const s = this.selected();
    if (!s?.id || this.syncing()) return;
    this.syncing.set(true);
    this.admin.syncShipmentTracking(s.id).subscribe({
      next: (updated) => {
        this.syncing.set(false);
        this.selected.set(updated);
        this.fillForm(updated);
        this.shipments.update((items) => items.map((x) => (x.id === updated.id ? updated : x)));
        this.toast.success(tr("Suivi actualisé."));
      },
      error: (error: unknown) => {
        this.syncing.set(false);
        this.toast.error(tr("Actualisation impossible"), apiErrorMessage(error));
      }
    });
  }

  async voidSelected(): Promise<void> {
    const s = this.selected();
    if (!s?.id) return;
    if (!(await this.confirmDialog.confirm(tr("Annuler cette expédition ?")))) return;
    this.admin.voidShipment(s.id).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.shipments.update((items) => items.map((x) => (x.id === updated.id ? updated : x)));
        this.toast.success(tr("Expédition annulée."));
      },
      error: (error: unknown) => this.toast.error(tr("Annulation impossible"), apiErrorMessage(error))
    });
  }

  addEvent(): void {
    const s = this.selected();
    if (!s?.id) return;
    this.admin.addTrackingEvent(s.id, {
      status: this.eventStatus(),
      location: this.eventLocation().trim() || undefined,
      description: this.eventDescription().trim() || undefined
    }).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.shipments.update((items) => items.map((x) => (x.id === updated.id ? updated : x)));
        this.eventLocation.set('');
        this.eventDescription.set('');
        this.toast.success(tr("Événement ajouté."));
      },
      error: (error: unknown) => this.toast.error(tr("Ajout impossible"), apiErrorMessage(error))
    });
  }

  loadShippingConfig(): void {
    this.admin.listShippingConfig().subscribe({
      next: (items) => this.shippingConfig.set(items ?? []),
      error: (error: unknown) => this.toast.error(tr("Configuration indisponible"), apiErrorMessage(error))
    });
  }

  setConfigValue(index: number, value: string): void {
    this.shippingConfig.update((items) => items.map((item, i) => (i === index ? { ...item, value } : item)));
  }

  addConfigEntry(): void {
    const key = this.configKey().trim();
    const value = this.configValue().trim();
    if (!key || !value) {
      this.toast.warning(tr("Configuration incomplète"), tr("Indiquez une clé et une valeur."));
      return;
    }
    this.shippingConfig.update((items) => [...items, { key, value, description: null }]);
    this.configKey.set('');
    this.configValue.set('');
  }

  saveConfig(): void {
    this.admin.saveShippingConfig(this.shippingConfig().map(({ key, value, description }) => ({ key, value, description }))).subscribe({
      next: (items) => { this.shippingConfig.set(items ?? []); this.toast.success(tr("Configuration enregistrée.")); },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  loadBoxtalConfig(): void {
    this.admin.getBoxtalConfig().subscribe({
      next: (config) => this.boxtalConfig.set(config ?? null),
      error: (error: unknown) => this.toast.error(tr("Configuration Boxtal indisponible"), apiErrorMessage(error))
    });
  }

  loadBoxtalShipments(): void {
    this.boxtalShipmentsLoading.set(true);
    this.admin.listBoxtalShipments().subscribe({
      next: (items) => {
        this.boxtalShipments.set(items ?? []);
        this.boxtalShipmentsLoading.set(false);
      },
      error: (error: unknown) => {
        this.boxtalShipments.set([]);
        this.boxtalShipmentsLoading.set(false);
        this.toast.error(tr("Envois Boxtal indisponibles"), apiErrorMessage(error));
      }
    });
  }

  refreshBoxtalShipments(): void {
    if (this.boxtalShipmentsRefreshing()) return;
    this.boxtalShipmentsRefreshing.set(true);
    this.admin.refreshBoxtalShipments().subscribe({
      next: (result) => {
        this.boxtalShipmentsRefreshing.set(false);
        const message = `${result.refreshed}/${result.total} envoi(s) mis à jour${result.failed ? `, ${result.failed} échec(s)` : ''}.`;
        if (result.failed > 0) {
          this.toast.warning(tr("Synchronisation Boxtal partielle"), message);
        } else {
          this.toast.success(tr("Envois Boxtal synchronisés"), message);
        }
        this.loadBoxtalShipments();
      },
      error: (error: unknown) => {
        this.boxtalShipmentsRefreshing.set(false);
        this.toast.error(tr("Synchronisation Boxtal impossible"), apiErrorMessage(error));
      }
    });
  }

  openBoxtalShipment(row: BoxtalShipmentDto): void {
    this.admin.getShipment(row.id).subscribe({
      next: (shipment) => {
        this.selected.set(shipment);
        this.shipments.update((items) => (items.some((x) => x.id === shipment.id)
          ? items.map((x) => (x.id === shipment.id ? shipment : x))
          : [shipment, ...items]));
        this.fillForm(shipment);
      },
      error: (error: unknown) => this.toast.error(tr("Expédition introuvable"), apiErrorMessage(error))
    });
  }

  testBoxtal(): void {
    this.admin.testBoxtalConnection().subscribe({
      next: (result) => { this.boxtalResult.set(result); this.toast.success(tr("Test Boxtal terminé.")); },
      error: (error: unknown) => { this.boxtalResult.set(null); this.toast.error(tr("Test impossible"), apiErrorMessage(error)); }
    });
  }

  syncRelays(): void {
    this.admin.syncBoxtalRelays({
      countryCode: this.syncCountry().trim(),
      postalCode: this.syncPostalCode().trim() || undefined
    }).subscribe({
      next: (result) => { this.boxtalResult.set(result); this.toast.success(tr("Synchronisation lancée.")); },
      error: (error: unknown) => { this.boxtalResult.set(null); this.toast.error(tr("Synchronisation impossible"), apiErrorMessage(error)); }
    });
  }

  loadRelays(): void {
    this.admin.listPickupRelays({
      countryCode: this.relayCountry().trim() || undefined,
      postalCode: this.relayPostalCode().trim() || undefined
    }).subscribe({
      next: (items) => this.relays.set(items ?? []),
      error: (error: unknown) => this.toast.error(tr("Recherche impossible"), apiErrorMessage(error))
    });
  }
}
