import type { LangCode } from '../i18n/translation.service';

/**
 * Built-in translations for editable content keys that have no entry in the legacy semantic
 * `MESSAGES` catalog or the source-phrase catalog. Keys missing here fall back to the French
 * default from `editable-content.ts`.
 */
export const EDITABLE_CONTENT_TRANSLATIONS: Record<string, Partial<Record<Exclude<LangCode, 'fr'>, string>>> = {
  // Common
  'site.header_subline': {
    en: 'B2B · 316L & beauty',
    de: 'B2B · 316L & Beauty',
    es: 'B2B · 316L y belleza',
    it: 'B2B · 316L e bellezza',
    nl: 'B2B · 316L & beauty'
  },
  'site.default_vat_rate': { en: '20', de: '20', es: '20', it: '20', nl: '20' },
  'login.stat.steel_value': { en: '316L', de: '316L', es: '316L', it: '316L', nl: '316L' },
  'login.stat.reach_value': { en: 'REACH', de: 'REACH', es: 'REACH', it: 'REACH', nl: 'REACH' },
  'login.stat.vies_value': { en: 'VIES', de: 'VIES', es: 'VIES', it: 'VIES', nl: 'VIES' },
  'login.email_placeholder': {
    en: 'firstname@company.com',
    de: 'vorname@unternehmen.de',
    es: 'nombre@empresa.es',
    it: 'nome@azienda.it',
    nl: 'voornaam@bedrijf.nl'
  },
  'login.submitting': {
    en: 'Signing in…',
    de: 'Anmeldung…',
    es: 'Iniciando sesión…',
    it: 'Accesso…',
    nl: 'Inloggen…'
  },
  'login.mfa_submit': {
    en: 'Verify code',
    de: 'Code bestätigen',
    es: 'Validar el código',
    it: 'Convalida il codice',
    nl: 'Code valideren'
  },
  'login.mfa_submitting': {
    en: 'Verifying…',
    de: 'Prüfung…',
    es: 'Verificando…',
    it: 'Verifica…',
    nl: 'Verifiëren…'
  },
  'cart.quote_submit': {
    en: 'Send request',
    de: 'Anfrage senden',
    es: 'Enviar solicitud',
    it: 'Invia richiesta',
    nl: 'Aanvraag versturen'
  },
  'checkout.manual.net_30.label': { en: 'NET 30', de: 'NET 30', es: 'NET 30', it: 'NET 30', nl: 'NET 30' },
  'checkout.manual.net_60.label': { en: 'NET 60', de: 'NET 60', es: 'NET 60', it: 'NET 60', nl: 'NET 60' },
  'checkout.po_placeholder': { en: 'PO-2026-001', de: 'PO-2026-001', es: 'PO-2026-001', it: 'PO-2026-001', nl: 'PO-2026-001' },
  'checkout.bank_transfer.title': {
    en: 'Bank transfer',
    de: 'Banküberweisung',
    es: 'Transferencia bancaria',
    it: 'Bonifico bancario',
    nl: 'Bankoverschrijving'
  },
  'checkout.bank_transfer.intro': {
    en: 'Transfer the full amount using the reference below. Your order will be shipped as soon as the payment is received.',
    de: 'Überweisen Sie den Gesamtbetrag und geben Sie die unten stehende Referenz an. Ihre Bestellung wird nach Zahlungseingang versandt.',
    es: 'Realice la transferencia del importe total indicando la referencia siguiente. El pedido se enviará en cuanto se reciba el pago.',
    it: 'Effettua il bonifico dell’importo totale indicando il riferimento qui sotto. L’ordine sarà spedito appena ricevuto il pagamento.',
    nl: 'Maak het volledige bedrag over met de onderstaande referentie. Uw bestelling wordt verzonden zodra de betaling is ontvangen.'
  },
  'checkout.bank_transfer.beneficiary': { en: 'Beneficiary', de: 'Empfänger', es: 'Beneficiario', it: 'Beneficiario', nl: 'Begunstigde' },
  'checkout.bank_transfer.bank': { en: 'Bank', de: 'Bank', es: 'Banco', it: 'Banca', nl: 'Bank' },
  'checkout.bank_transfer.iban': { en: 'IBAN', de: 'IBAN', es: 'IBAN', it: 'IBAN', nl: 'IBAN' },
  'checkout.bank_transfer.bic': { en: 'BIC', de: 'BIC', es: 'BIC', it: 'BIC', nl: 'BIC' },
  'checkout.bank_transfer.reference': {
    en: 'Reference to include',
    de: 'Anzugebende Referenz',
    es: 'Referencia a indicar',
    it: 'Riferimento da indicare',
    nl: 'Te vermelden referentie'
  },
  'checkout.bank_transfer.amount': {
    en: 'Amount to transfer',
    de: 'Zu überweisender Betrag',
    es: 'Importe a transferir',
    it: 'Importo da bonificare',
    nl: 'Te overschrijven bedrag'
  },
  'checkout.bank_transfer.copy_iban': { en: 'Copy IBAN', de: 'IBAN kopieren', es: 'Copiar el IBAN', it: 'Copia IBAN', nl: 'IBAN kopiëren' },
  'checkout.bank_transfer.copied': { en: 'IBAN copied', de: 'IBAN kopiert', es: 'IBAN copiado', it: 'IBAN copiato', nl: 'IBAN gekopieerd' },
  'checkout.bank_transfer.email_sent': {
    en: 'This information has also been sent to you by e-mail.',
    de: 'Diese Angaben wurden Ihnen auch per E-Mail zugesendet.',
    es: 'Esta información también se le ha enviado por correo electrónico.',
    it: 'Queste informazioni ti sono state inviate anche via e-mail.',
    nl: 'Deze gegevens zijn u ook per e-mail toegestuurd.'
  },
  'checkout.bank_transfer.invoice_note': {
    en: 'The PDF invoice will be available in your order area as soon as the payment is received.',
    de: 'Die PDF-Rechnung ist in Ihrem Bestellbereich nach Zahlungseingang verfügbar.',
    es: 'La factura PDF estará disponible en su espacio de pedidos en cuanto se reciba el pago.',
    it: 'La fattura PDF sarà disponibile nella tua area ordini appena ricevuto il pagamento.',
    nl: 'De pdf-factuur is beschikbaar in uw bestellingenoverzicht zodra de betaling is ontvangen.'
  },
  'quick_order.sample': {
    en: 'SKU;Quantity\nFER-MAG-316L-OR;50\nCHA-FOR-20-AG;10',
    de: 'SKU;Menge\nFER-MAG-316L-OR;50\nCHA-FOR-20-AG;10',
    es: 'SKU;Cantidad\nFER-MAG-316L-OR;50\nCHA-FOR-20-AG;10',
    it: 'SKU;Quantità\nFER-MAG-316L-OR;50\nCHA-FOR-20-AG;10',
    nl: 'SKU;Aantal\nFER-MAG-316L-OR;50\nCHA-FOR-20-AG;10'
  },

  // Legal page titles
  'legal.title.cgv': {
    en: 'Terms and conditions of sale',
    de: 'Allgemeine Verkaufsbedingungen',
    es: 'Condiciones generales de venta',
    it: 'Condizioni generali di vendita',
    nl: 'Algemene verkoopvoorwaarden'
  },
  'legal.title.privacy': {
    en: 'Privacy policy',
    de: 'Datenschutzerklärung',
    es: 'Política de privacidad',
    it: 'Informativa sulla privacy',
    nl: 'Privacybeleid'
  },
  'legal.title.cookies': {
    en: 'Cookies and trackers',
    de: 'Cookies und Tracker',
    es: 'Cookies y rastreadores',
    it: 'Cookie e tracker',
    nl: 'Cookies en trackers'
  },
  'legal.mentions.ip': {
    en: 'The texts, photographs, logos and brands on this site are protected. Any reproduction without written authorisation is prohibited.',
    de: 'Texte, Fotografien, Logos und Marken auf dieser Website sind geschützt. Jede Vervielfältigung ohne schriftliche Genehmigung ist untersagt.',
    es: 'Los textos, fotografías, logotipos y marcas presentes en este sitio están protegidos. Queda prohibida cualquier reproducción sin autorización escrita.',
    it: 'I testi, le fotografie, i loghi e i marchi presenti su questo sito sono protetti. È vietata qualsiasi riproduzione senza autorizzazione scritta.',
    nl: 'De teksten, foto’s, logo’s en merken op deze site zijn beschermd. Elke reproductie zonder schriftelijke toestemming is verboden.'
  },

  // Terms and conditions of sale
  'legal.cgv.intro_before': {
    en: 'These terms apply to sales concluded between',
    de: 'Diese Bedingungen gelten für Verkäufe zwischen',
    es: 'Estas condiciones se aplican a las ventas celebradas entre',
    it: 'Le presenti condizioni si applicano alle vendite concluse tra',
    nl: 'Deze voorwaarden zijn van toepassing op verkopen tussen'
  },
  'legal.cgv.intro_after': {
    en: 'and its professional customers (B2B). They are provided to any professional buyer upon request.',
    de: 'und seinen gewerblichen Kunden (B2B). Sie werden jedem gewerblichen Käufer auf Anfrage zur Verfügung gestellt.',
    es: 'y sus clientes profesionales (B2B). Se facilitan a cualquier comprador profesional que lo solicite.',
    it: 'e i suoi clienti professionali (B2B). Sono comunicate a qualsiasi acquirente professionale che ne faccia richiesta.',
    nl: 'en zijn professionele klanten (B2B). Ze worden op verzoek verstrekt aan elke professionele koper.'
  },
  'legal.cgv.prices': {
    en: 'Prices are shown in euros or in the displayed currency, excluding taxes (excl. VAT). Applicable VAT is added to the order. VAT reverse charge applies to intra-community supplies where the customer’s VAT number is validated in the VIES register. Negotiated prices and volume discounts are shown on quotes and in the cart.',
    de: 'Die Preise sind in Euro oder in der angezeigten Währung ohne Steuern (netto) angegeben. Die anwendbare Mehrwertsteuer wird der Bestellung hinzugefügt. Die Steuerschuldnerschaft (Reverse Charge) gilt für innergemeinschaftliche Lieferungen, wenn die USt-IdNr. des Kunden im VIES-Register bestätigt ist. Ausgehandelte Preise und Mengenrabatte sind in Angeboten und im Warenkorb angegeben.',
    es: 'Los precios se indican en euros o en la moneda mostrada, sin impuestos (sin IVA). El IVA aplicable se añade al pedido. La inversión del sujeto pasivo del IVA se aplica a las entregas intracomunitarias cuando el número de IVA del cliente está validado en el registro VIES. Los precios negociados y los descuentos por volumen se indican en los presupuestos y en el carrito.',
    it: 'I prezzi sono indicati in euro o nella valuta visualizzata, tasse escluse (IVA esclusa). L’IVA applicabile viene aggiunta all’ordine. L’inversione contabile dell’IVA si applica alle cessioni intracomunitarie quando il numero di partita IVA del cliente è convalidato nel registro VIES. I prezzi negoziati e gli sconti quantità sono indicati nei preventivi e nel carrello.',
    nl: 'De prijzen worden weergegeven in euro of in de getoonde valuta, exclusief belastingen (excl. btw). De toepasselijke btw wordt aan de bestelling toegevoegd. Btw-verlegging geldt voor intracommunautaire leveringen wanneer het btw-nummer van de klant is gevalideerd in het VIES-register. Onderhandelde prijzen en volumekortingen staan op offertes en in het winkelwagentje.'
  },
  'legal.cgv.order': {
    en: 'The order is firm after confirmation on the site or acceptance of a quote. The seller may refuse an order in the event of an ongoing dispute, an unvalidated KYB file or unavailable stock.',
    de: 'Die Bestellung ist nach Bestätigung auf der Website oder Annahme eines Angebots verbindlich. Der Verkäufer kann eine Bestellung bei laufendem Rechtsstreit, nicht validierter KYB-Prüfung oder nicht verfügbarem Lagerbestand ablehnen.',
    es: 'El pedido es firme tras la confirmación en el sitio o la aceptación de un presupuesto. El vendedor puede rechazar un pedido en caso de litigio en curso, expediente KYB no validado o falta de existencias.',
    it: 'L’ordine è definitivo dopo la conferma sul sito o l’accettazione di un preventivo. Il venditore può rifiutare un ordine in caso di controversia in corso, pratica KYB non convalidata o stock non disponibile.',
    nl: 'De bestelling is bindend na bevestiging op de site of aanvaarding van een offerte. De verkoper kan een bestelling weigeren bij een lopend geschil, een niet-gevalideerd KYB-dossier of niet-beschikbare voorraad.'
  },
  'legal.cgv.payment_delay_before': {
    en: 'Payment term:',
    de: 'Zahlungsziel:',
    es: 'Plazo de pago:',
    it: 'Termine di pagamento:',
    nl: 'Betalingstermijn:'
  },
  'legal.cgv.payment_delay_after': {
    en: 'days from the invoice date (legal maximum: 60 days net, or 45 days end of month).',
    de: 'Tage ab Rechnungsdatum (gesetzliche Obergrenze: 60 Tage netto oder 45 Tage zum Monatsende).',
    es: 'días a partir de la fecha de emisión de la factura (límite legal: 60 días netos o 45 días fin de mes).',
    it: 'giorni dalla data di emissione della fattura (limite legale: 60 giorni netti o 45 giorni fine mese).',
    nl: 'dagen vanaf de factuurdatum (wettelijk maximum: 60 dagen netto, of 45 dagen einde van de maand).'
  },
  'legal.cgv.penalty_before': {
    en: 'Late payment penalties:',
    de: 'Verzugszinsen:',
    es: 'Recargos por retraso:',
    it: 'Interessi di mora:',
    nl: 'Vertragingsrente:'
  },
  'legal.cgv.penalty_after': {
    en: ', due without notice from the day after the due date.',
    de: ', ab dem Tag nach Fälligkeit ohne Mahnung fällig.',
    es: ', exigibles sin recordatorio desde el día siguiente al vencimiento.',
    it: ', esigibili senza sollecito dal giorno successivo alla scadenza.',
    nl: ', opeisbaar zonder aanmaning vanaf de dag na de vervaldatum.'
  },
  'legal.cgv.compensation': {
    en: 'Fixed compensation for recovery costs: €40 per late invoice (art. L441-10 and D441-5 of the French Commercial Code).',
    de: 'Pauschale Entschädigung für Beitreibungskosten: 40 € pro verspäteter Rechnung (Art. L441-10 und D441-5 des französischen Handelsgesetzbuchs).',
    es: 'Indemnización a tanto alzado por gastos de cobro: 40 € por factura vencida (art. L441-10 y D441-5 del Código de Comercio francés).',
    it: 'Indennizzo forfettario per spese di recupero: 40 € per fattura scaduta (art. L441-10 e D441-5 del Codice di commercio francese).',
    nl: 'Vaste vergoeding voor incassokosten: € 40 per te late factuur (art. L441-10 en D441-5 van het Franse Wetboek van Koophandel).'
  },
  'legal.cgv.no_discount': {
    en: 'No discount is granted for early payment.',
    de: 'Für vorzeitige Zahlung wird kein Skonto gewährt.',
    es: 'No se concede ningún descuento por pago anticipado.',
    it: 'Non è riconosciuto alcuno sconto per il pagamento anticipato.',
    nl: 'Er wordt geen korting verleend voor vervroegde betaling.'
  },
  'legal.cgv.delivery': {
    en: 'Delivery times are indicative. Risk passes to the customer when the parcel is handed to the carrier or to the customer. The customer checks the parcel on receipt and submits any reservations to the carrier.',
    de: 'Lieferzeiten sind Richtwerte. Die Gefahr geht auf den Kunden über, sobald das Paket dem Frachtführer oder dem Kunden übergeben wird. Der Kunde prüft das Paket bei Erhalt und meldet Vorbehalte beim Frachtführer an.',
    es: 'Los plazos son orientativos. Los riesgos se transfieren al cliente en la entrega del paquete al transportista o al cliente. El cliente comprueba el paquete a la recepción y presenta sus reservas al transportista.',
    it: 'I tempi di consegna sono indicativi. I rischi si trasferiscono al cliente alla consegna del pacco al trasportatore o al cliente. Il cliente verifica il pacco al ricevimento e formula le proprie riserve al trasportatore.',
    nl: 'Levertijden zijn indicatief. De risico’s gaan over op de klant bij afgifte van het pakket aan de vervoerder of aan de klant. De klant controleert het pakket bij ontvangst en meldt eventuele voorbehouden aan de vervoerder.'
  },
  'legal.cgv.returns': {
    en: 'Professional customers do not benefit from the consumer right of withdrawal. The seller accepts returns for non-compliant or defective products, on request from the order area.',
    de: 'Gewerbliche Kunden haben kein Widerrufsrecht für Verbraucher. Der Verkäufer nimmt Rücksendungen für nicht konforme oder defekte Produkte auf Anfrage über den Bestellbereich an.',
    es: 'El cliente profesional no dispone del derecho de desistimiento del consumidor. El vendedor acepta devoluciones de productos no conformes o defectuosos, previa solicitud desde el área de pedidos.',
    it: 'Il cliente professionale non usufruisce del diritto di recesso del consumatore. Il venditore accetta resi per prodotti non conformi o difettosi, su richiesta dall’area ordini.',
    nl: 'De professionele klant heeft geen consumentenherroepingsrecht. De verkoper aanvaardt retourzendingen voor niet-conforme of defecte producten, op aanvraag via het bestelgedeelte.'
  },
  'legal.cgv.ownership': {
    en: 'Goods remain the property of the seller until the price is paid in full (French law no. 80-335 of 12 May 1980).',
    de: 'Die Ware bleibt bis zur vollständigen Zahlung des Preises Eigentum des Verkäufers (französisches Gesetz Nr. 80-335 vom 12. Mai 1980).',
    es: 'La mercancía sigue siendo propiedad del vendedor hasta el pago íntegro del precio (ley francesa n.º 80-335 de 12 de mayo de 1980).',
    it: 'La merce resta di proprietà del venditore fino al pagamento integrale del prezzo (legge francese n. 80-335 del 12 maggio 1980).',
    nl: 'De goederen blijven eigendom van de verkoper tot de prijs volledig is betaald (Franse wet nr. 80-335 van 12 mei 1980).'
  },
  'legal.cgv.liability': {
    en: 'The seller’s liability is limited to the amount paid for the order concerned, except in cases of gross or wilful misconduct.',
    de: 'Die Haftung des Verkäufers ist auf die für die betreffende Bestellung gezahlten Beträge begrenzt, außer bei grober Fahrlässigkeit oder Vorsatz.',
    es: 'La responsabilidad del vendedor se limita al importe pagado por el pedido correspondiente, salvo dolo o culpa grave.',
    it: 'La responsabilità del venditore è limitata all’importo pagato per l’ordine interessato, salvo colpa grave o dolo.',
    nl: 'De aansprakelijkheid van de verkoper is beperkt tot het bedrag dat voor de betreffende bestelling is betaald, behoudens opzet of grove schuld.'
  },
  'legal.cgv.data_before_link': {
    en: 'Data processing is described in the',
    de: 'Die Datenverarbeitung ist beschrieben in der',
    es: 'El tratamiento de datos se describe en la',
    it: 'Il trattamento dei dati è descritto nella',
    nl: 'De gegevensverwerking wordt beschreven in de'
  },
  'legal.cgv.data_after_link': { en: '.', de: '.', es: '.', it: '.', nl: '.' },
  'legal.cgv.law': {
    en: 'French law applies. In the event of a dispute, and failing an amicable agreement, the dispute shall be brought before the',
    de: 'Es gilt französisches Recht. Im Streitfall und ohne gütliche Einigung wird der Rechtsstreit vor dem',
    es: 'Se aplica el derecho francés. En caso de litigio y a falta de acuerdo amistoso, el litigio se someterá ante el',
    it: 'Si applica la legge francese. In caso di controversia e in mancanza di accordo amichevole, la controversia è sottoposta al',
    nl: 'Frans recht is van toepassing. Bij een geschil en bij gebrek aan minnelijke schikking wordt het geschil voorgelegd aan de'
  },

  // Privacy policy
  'legal.privacy.collected_1': {
    en: 'Creation and management of the professional account (identity, e-mail, phone, company, SIRET, VAT): performance of the contract.',
    de: 'Einrichtung und Verwaltung des Geschäftskontos (Identität, E-Mail, Telefon, Unternehmen, SIRET, USt-IdNr.): Vertragserfüllung.',
    es: 'Creación y gestión de la cuenta profesional (identidad, correo electrónico, teléfono, empresa, SIRET, IVA): ejecución del contrato.',
    it: 'Creazione e gestione dell’account professionale (identità, e-mail, telefono, azienda, SIRET, IVA): esecuzione del contratto.',
    nl: 'Aanmaak en beheer van het zakelijke account (identiteit, e-mail, telefoon, bedrijf, SIRET, btw): uitvoering van de overeenkomst.'
  },
  'legal.privacy.collected_2': {
    en: 'Orders, delivery, payment, invoicing: performance of the contract and legal obligation.',
    de: 'Bestellungen, Lieferung, Zahlung, Rechnungsstellung: Vertragserfüllung und gesetzliche Pflicht.',
    es: 'Pedidos, entrega, pago, facturación: ejecución del contrato y obligación legal.',
    it: 'Ordini, consegna, pagamento, fatturazione: esecuzione del contratto e obbligo di legge.',
    nl: 'Bestellingen, levering, betaling, facturatie: uitvoering van de overeenkomst en wettelijke verplichting.'
  },
  'legal.privacy.collected_3': {
    en: 'KYB checks and VAT number validation (VIES): legitimate interest and legal obligation.',
    de: 'KYB-Prüfung und Validierung der USt-IdNr. (VIES): berechtigtes Interesse und gesetzliche Pflicht.',
    es: 'Control KYB y validación del número de IVA (VIES): interés legítimo y obligación legal.',
    it: 'Controllo KYB e convalida del numero di partita IVA (VIES): legittimo interesse e obbligo di legge.',
    nl: 'KYB-controle en validatie van het btw-nummer (VIES): gerechtvaardigd belang en wettelijke verplichting.'
  },
  'legal.privacy.collected_4': {
    en: 'Security (login history, IP address, two-factor authentication): legitimate interest.',
    de: 'Sicherheit (Anmeldeverlauf, IP-Adresse, Zwei-Faktor-Authentifizierung): berechtigtes Interesse.',
    es: 'Seguridad (historial de conexión, dirección IP, autenticación en dos pasos): interés legítimo.',
    it: 'Sicurezza (cronologia di accesso, indirizzo IP, autenticazione a due fattori): legittimo interesse.',
    nl: 'Beveiliging (inloggeschiedenis, IP-adres, tweestapsverificatie): gerechtvaardigd belang.'
  },
  'legal.privacy.collected_5': {
    en: 'Customer support and responses to contact requests: performance of the contract or legitimate interest.',
    de: 'Kundensupport und Beantwortung von Kontaktanfragen: Vertragserfüllung oder berechtigtes Interesse.',
    es: 'Atención al cliente y respuesta a solicitudes de contacto: ejecución del contrato o interés legítimo.',
    it: 'Assistenza clienti e risposta alle richieste di contatto: esecuzione del contratto o legittimo interesse.',
    nl: 'Klantenondersteuning en beantwoording van contactverzoeken: uitvoering van de overeenkomst of gerechtvaardigd belang.'
  },
  'legal.privacy.collected_6': {
    en: 'E-mail marketing for products related to your business: legitimate interest. Every message contains an unsubscribe link.',
    de: 'E-Mail-Werbung für Produkte im Zusammenhang mit Ihrer Tätigkeit: berechtigtes Interesse. Jede Sendung enthält einen Abmeldelink.',
    es: 'Prospección por correo electrónico de productos relacionados con su actividad: interés legítimo. Cada envío incluye un enlace de baja.',
    it: 'Prospezione via e-mail per prodotti inerenti alla vostra attività: legittimo interesse. Ogni invio contiene un link di disiscrizione.',
    nl: 'E-mailmarketing voor producten die verband houden met uw activiteit: gerechtvaardigd belang. Elke zending bevat een uitschrijflink.'
  },
  'legal.privacy.retention_1': {
    en: 'Customer account: for the duration of the business relationship, then 3 years after the last activity.',
    de: 'Kundenkonto: während der Geschäftsbeziehung und danach 3 Jahre nach der letzten Aktivität.',
    es: 'Cuenta de cliente: durante la relación comercial y después 3 años tras la última actividad.',
    it: 'Account cliente: per la durata del rapporto commerciale e poi 3 anni dopo l’ultima attività.',
    nl: 'Klantaccount: gedurende de zakelijke relatie en daarna 3 jaar na de laatste activiteit.'
  },
  'legal.privacy.retention_2': {
    en: 'Invoices and accounting records: 10 years (art. L123-22 of the French Commercial Code).',
    de: 'Rechnungen und Buchhaltungsunterlagen: 10 Jahre (Art. L123-22 des französischen Handelsgesetzbuchs).',
    es: 'Facturas y documentos contables: 10 años (art. L123-22 del Código de Comercio francés).',
    it: 'Fatture e documenti contabili: 10 anni (art. L123-22 del Codice di commercio francese).',
    nl: 'Facturen en boekhoudkundige stukken: 10 jaar (art. L123-22 van het Franse Wetboek van Koophandel).'
  },
  'legal.privacy.retention_3': {
    en: 'Login history: 12 months.',
    de: 'Anmeldeverlauf: 12 Monate.',
    es: 'Historial de conexión: 12 meses.',
    it: 'Cronologia di accesso: 12 mesi.',
    nl: 'Inloggeschiedenis: 12 maanden.'
  },
  'legal.privacy.retention_4': {
    en: 'Contact requests and tickets: 3 years after closure.',
    de: 'Kontaktanfragen und Tickets: 3 Jahre nach Abschluss.',
    es: 'Solicitudes de contacto y tickets: 3 años tras su cierre.',
    it: 'Richieste di contatto e ticket: 3 anni dalla chiusura.',
    nl: 'Contactverzoeken en tickets: 3 jaar na sluiting.'
  },
  'legal.privacy.recipients': {
    en: 'Data is transmitted, strictly for the performance of the service, to the hosting provider, the payment provider (Stripe), the carrier (Boxtal and its carriers), the European Commission VAT validation service (VIES) and the e-mail delivery provider. No data is sold.',
    de: 'Die Daten werden ausschließlich zur Erfüllung des Dienstes an den Hosting-Anbieter, den Zahlungsanbieter (Stripe), den Frachtführer (Boxtal und seine Transporteure), den Umsatzsteuer-Validierungsdienst der Europäischen Kommission (VIES) und den E-Mail-Versanddienstleister übermittelt. Es werden keine Daten verkauft.',
    es: 'Los datos se transmiten, estrictamente para la ejecución del servicio, al proveedor de alojamiento, al proveedor de pagos (Stripe), al transportista (Boxtal y sus transportistas), al servicio de validación de IVA de la Comisión Europea (VIES) y al proveedor de envío de correos electrónicos. No se venden datos.',
    it: 'I dati sono trasmessi, per la stretta esecuzione del servizio, al fornitore di hosting, al fornitore di pagamento (Stripe), al trasportatore (Boxtal e i suoi trasportatori), al servizio di convalida IVA della Commissione europea (VIES) e al fornitore di invio e-mail. Nessun dato viene venduto.',
    nl: 'Gegevens worden, uitsluitend voor de uitvoering van de dienst, doorgegeven aan de hostingprovider, de betaaldienstverlener (Stripe), de vervoerder (Boxtal en zijn vervoerders), de btw-validatiedienst van de Europese Commissie (VIES) en de e-mailverzender. Er worden geen gegevens verkocht.'
  },
  'legal.privacy.rights_before_link': {
    en: 'You have the rights of access, rectification, erasure, restriction, objection and portability. From',
    de: 'Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch und Datenübertragbarkeit. Über',
    es: 'Dispone de los derechos de acceso, rectificación, supresión, limitación, oposición y portabilidad. Desde',
    it: 'Disponete dei diritti di accesso, rettifica, cancellazione, limitazione, opposizione e portabilità. Da',
    nl: 'U hebt recht op inzage, rectificatie, verwijdering, beperking, bezwaar en overdraagbaarheid. Via'
  },
  'legal.privacy.rights_middle': {
    en: ', you can export your data and delete your account. You can also write to',
    de: ' können Sie Ihre Daten exportieren und Ihr Konto löschen. Sie können auch schreiben an',
    es: ', puede exportar sus datos y eliminar su cuenta. También puede escribir a',
    it: ', potete esportare i vostri dati e cancellare il vostro account. Potete anche scrivere a',
    nl: ' kunt u uw gegevens exporteren en uw account verwijderen. U kunt ook schrijven naar'
  },
  'legal.privacy.rights_after_contact': {
    en: '. Invoices remain kept for the statutory period. If you disagree, you can contact the CNIL (www.cnil.fr).',
    de: '. Rechnungen werden für die gesetzliche Dauer aufbewahrt. Bei Unstimmigkeiten können Sie die CNIL kontaktieren (www.cnil.fr).',
    es: '. Las facturas se conservan durante el plazo legal. En caso de desacuerdo, puede dirigirse a la CNIL (www.cnil.fr).',
    it: '. Le fatture restano conservate per la durata di legge. In caso di disaccordo, potete rivolgervi alla CNIL (www.cnil.fr).',
    nl: '. Facturen blijven bewaard voor de wettelijke termijn. Bij onenigheid kunt u contact opnemen met de CNIL (www.cnil.fr).'
  },

  // Cookies
  'legal.cookies.intro': {
    en: 'The site uses no advertising cookies or third-party audience measurement trackers. Only storage strictly necessary for the service is used. It is exempt from consent, which is why no choice banner is displayed.',
    de: 'Die Website verwendet keine Werbe-Cookies und keine Tracker von Drittanbietern zur Reichweitenmessung. Es werden nur für den Dienst unbedingt erforderliche Speicher verwendet. Diese sind von der Einwilligung ausgenommen, weshalb kein Auswahlbanner angezeigt wird.',
    es: 'El sitio no utiliza cookies publicitarias ni rastreadores de medición de audiencia de terceros. Solo se utilizan almacenamientos estrictamente necesarios para el servicio. Están exentos de consentimiento, por lo que no se muestra ningún banner de elección.',
    it: 'Il sito non utilizza cookie pubblicitari né tracker di misurazione dell’audience di terze parti. Sono utilizzati solo archivi strettamente necessari al servizio. Sono esenti da consenso, per questo non viene mostrato alcun banner di scelta.',
    nl: 'De site gebruikt geen advertentiecookies of trackers van derden voor publieksmeting. Alleen opslag die strikt noodzakelijk is voor de dienst wordt gebruikt. Deze is vrijgesteld van toestemming, daarom wordt geen keuzebanner getoond.'
  },
  'legal.cookies.item_1': {
    en: 'Session and authentication: login tokens (browser local storage).',
    de: 'Sitzung und Authentifizierung: Anmelde-Token (lokaler Speicher des Browsers).',
    es: 'Sesión y autenticación: tokens de conexión (almacenamiento local del navegador).',
    it: 'Sessione e autenticazione: token di accesso (archivio locale del browser).',
    nl: 'Sessie en authenticatie: inlogtokens (lokale opslag van de browser).'
  },
  'legal.cookies.item_2': {
    en: 'Preferences: language, currency, catalog universe.',
    de: 'Präferenzen: Sprache, Währung, Katalogbereich.',
    es: 'Preferencias: idioma, moneda, universo del catálogo.',
    it: 'Preferenze: lingua, valuta, universo del catalogo.',
    nl: 'Voorkeuren: taal, valuta, cataloguswereld.'
  },
  'legal.cookies.item_3': {
    en: 'Guest cart: anonymous session identifier.',
    de: 'Gäste-Warenkorb: anonyme Sitzungskennung.',
    es: 'Carrito de invitado: identificador de sesión anónimo.',
    it: 'Carrello ospite: identificativo di sessione anonimo.',
    nl: 'Gastwinkelwagen: anonieme sessie-identificatie.'
  },
  'legal.cookies.item_4': {
    en: 'Payment: the Stripe module may store technical elements required for payment security and fraud prevention.',
    de: 'Zahlung: Das Stripe-Modul kann technische Elemente speichern, die für die Zahlungssicherheit und Betrugsprävention erforderlich sind.',
    es: 'Pago: el módulo Stripe puede depositar elementos técnicos necesarios para la seguridad del pago y la prevención del fraude.',
    it: 'Pagamento: il modulo Stripe può memorizzare elementi tecnici necessari alla sicurezza del pagamento e alla prevenzione delle frodi.',
    nl: 'Betaling: de Stripe-module kan technische elementen opslaan die nodig zijn voor de beveiliging van de betaling en fraudepreventie.'
  },
  'legal.cookies.future': {
    en: 'If a non-essential tracker is added later, a consent banner will be displayed before it is set.',
    de: 'Wenn später ein nicht notwendiger Tracker hinzugefügt wird, wird vor dessen Einsatz ein Einwilligungsbanner angezeigt.',
    es: 'Si en el futuro se añade un rastreador no esencial, se mostrará un banner de consentimiento antes de su instalación.',
    it: 'Se in futuro verrà aggiunto un tracker non essenziale, prima della sua installazione sarà mostrato un banner di consenso.',
    nl: 'Als later een niet-essentiële tracker wordt toegevoegd, wordt vóór plaatsing een toestemmingsbanner getoond.'
  },

  // Accessibility
  'legal.accessibility.commitment': {
    en: 'undertakes to make this site accessible, in accordance with Directive (EU) 2019/882 and the RGAA framework.',
    de: 'verpflichtet sich, diese Website gemäß der Richtlinie (EU) 2019/882 und dem RGAA-Referenzrahmen barrierefrei zu gestalten.',
    es: 'se compromete a hacer accesible este sitio, de conformidad con la Directiva (UE) 2019/882 y el referencial RGAA.',
    it: 'si impegna a rendere accessibile questo sito, in conformità alla direttiva (UE) 2019/882 e al riferimento RGAA.',
    nl: 'zet zich in om deze site toegankelijk te maken, overeenkomstig Richtlijn (EU) 2019/882 en het RGAA-referentiekader.'
  },
  'legal.accessibility.state': {
    en: 'The site is being improved. Keyboard navigation, sufficient contrast and screen-reader labels are provided on the main journeys (catalog, cart, checkout, account). A full compliance audit remains to be carried out.',
    de: 'Die Website wird laufend verbessert. Tastaturnavigation, ausreichende Kontraste und Beschriftungen für Screenreader sind auf den Hauptwegen (Katalog, Warenkorb, Bestellung, Konto) vorgesehen. Ein vollständiges Konformitätsaudit steht noch aus.',
    es: 'El sitio está en proceso de mejora. La navegación por teclado, los contrastes suficientes y las etiquetas para lectores de pantalla están previstos en los recorridos principales (catálogo, carrito, pedido, cuenta). Queda pendiente realizar una auditoría de conformidad completa.',
    it: 'Il sito è in corso di miglioramento. Navigazione da tastiera, contrasti sufficienti ed etichette per screen reader sono previsti nei percorsi principali (catalogo, carrello, ordine, account). Resta da effettuare un audit di conformità completo.',
    nl: 'De site wordt verbeterd. Toetsenbordnavigatie, voldoende contrast en labels voor schermlezers zijn voorzien op de hoofdroutes (catalogus, winkelwagen, bestelling, account). Een volledige conformiteitsaudit moet nog worden uitgevoerd.'
  },
  'legal.accessibility.report_before': {
    en: 'If you cannot access content, write to',
    de: 'Wenn Sie nicht auf Inhalte zugreifen können, schreiben Sie an',
    es: 'Si no puede acceder a un contenido, escriba a',
    it: 'Se non riuscite ad accedere a un contenuto, scrivete a',
    nl: 'Als u geen toegang hebt tot inhoud, schrijf dan naar'
  },
  'legal.accessibility.report_after': {
    en: '. We reply within 15 working days.',
    de: '. Wir antworten innerhalb von 15 Werktagen.',
    es: '. Respondemos en un plazo de 15 días hábiles.',
    it: '. Rispondiamo entro 15 giorni lavorativi.',
    nl: '. We antwoorden binnen 15 werkdagen.'
  },
  'legal.accessibility.appeal': {
    en: 'If you receive no satisfactory response, you can contact the French Defender of Rights (www.defenseurdesdroits.fr).',
    de: 'Bei unbefriedigender Antwort können Sie sich an den französischen Bürgerbeauftragten wenden (www.defenseurdesdroits.fr).',
    es: 'Si no obtiene una respuesta satisfactoria, puede dirigirse al Defensor de los Derechos francés (www.defenseurdesdroits.fr).',
    it: 'In caso di risposta insoddisfacente, potete rivolgervi al Difensore dei diritti francese (www.defenseurdesdroits.fr).',
    nl: 'Bij geen bevredigend antwoord kunt u contact opnemen met de Franse Ombudsman (www.defenseurdesdroits.fr).'
  }
};
