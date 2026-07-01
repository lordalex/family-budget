// Seed data — ported verbatim from the design's default* methods. Each is used
// only when the corresponding slice has never been saved (mirrors the design,
// which fell back to defaults when a localStorage key was absent).

export function defaultIncome() {
  return [
    [{ en: 'LA — household income', fr: 'LA — revenu au foyer' }, 4200],
    [{ en: 'Marie — contribution', fr: 'Marie — contribution' }, 1200],
  ];
}

export function defaultPlan() {
  return [
    { group: { en: 'Utilities', fr: 'Services publics' }, color: '#0FAE78', items: [[{ en: 'Hydro-Québec', fr: 'Hydro-Québec' }, 95], [{ en: 'Internet', fr: 'Internet' }, 80], [{ en: 'Phones (both)', fr: 'Téléphones (les deux)' }, 90], [{ en: 'Heating / gas', fr: 'Chauffage / gaz' }, 45]] },
    { group: { en: 'Car & transport', fr: 'Auto & transport' }, color: '#18B6D8', items: [[{ en: 'Car loan', fr: 'Prêt auto' }, 209], [{ en: 'Gas', fr: 'Essence' }, 180], [{ en: 'Car insurance', fr: 'Assurance auto' }, 130], [{ en: 'Maintenance', fr: 'Entretien' }, 60], [{ en: 'Transit', fr: 'Transport en commun' }, 30]] },
    { group: { en: 'Household', fr: 'Maison' }, color: '#4F46E5', items: [[{ en: 'Rent', fr: 'Loyer' }, 1300], [{ en: 'Home insurance', fr: 'Assurance habitation' }, 45], [{ en: 'Household supplies', fr: 'Articles ménagers' }, 90]] },
    { group: { en: 'Groceries', fr: 'Épicerie' }, color: '#16A34A', items: [[{ en: 'Produce (fruit & veg)', fr: 'Fruits & légumes' }, 180], [{ en: 'Meat & fish', fr: 'Viande & poisson' }, 160], [{ en: 'Dairy & eggs', fr: 'Produits laitiers & œufs' }, 90], [{ en: 'Pantry & dry goods', fr: 'Garde-manger & sec' }, 100], [{ en: 'Frozen', fr: 'Surgelés' }, 60], [{ en: 'Snacks', fr: 'Collations' }, 50], [{ en: 'Beverages', fr: 'Boissons' }, 40], [{ en: 'Cleaning & paper', fr: 'Nettoyage & papier' }, 40]] },
    { group: { en: 'Subscriptions', fr: 'Abonnements' }, color: '#8B5CF6', items: [[{ en: 'Netflix', fr: 'Netflix' }, 17], [{ en: 'Spotify', fr: 'Spotify' }, 12], [{ en: 'Disney+', fr: 'Disney+' }, 12], [{ en: 'iCloud / Google', fr: 'iCloud / Google' }, 6], [{ en: 'AI / software', fr: 'IA / logiciels' }, 22], [{ en: 'Gym', fr: 'Gym' }, 45], [{ en: 'Amazon Prime', fr: 'Amazon Prime' }, 10]] },
    { group: { en: 'Personal & health', fr: 'Personnel & santé' }, color: '#F59E0B', items: [[{ en: 'Life insurance', fr: 'Assurance vie' }, 202], [{ en: 'Health / pharmacy', fr: 'Santé / pharmacie' }, 80], [{ en: 'Dining out', fr: 'Restos' }, 200], [{ en: 'Shopping / clothes', fr: 'Magasinage / vêtements' }, 150], [{ en: 'Personal care', fr: 'Soins personnels' }, 60]] },
  ];
}

export function defaultGoals() {
  return [
    { id: 'debt', name: { en: 'Become debt-free', fr: 'Devenir sans dettes' }, kind: 'payoff', priority: true, monthly: 377, target: 9500, saved: 2616, color: '#FF6B5E', note: { en: 'Credit cards + line of credit. Set the target to your real balance.', fr: 'Cartes + marge. Ajustez la cible à votre solde réel.' } },
    { id: 'vac', name: { en: 'Vacation fund', fr: 'Fonds vacances' }, kind: 'save', priority: false, monthly: 150, target: 4000, saved: 520, color: '#8B5CF6', note: { en: 'A getaway for the family.', fr: 'Une escapade en famille.' } },
    { id: 'emerg', name: { en: 'Emergency fund', fr: 'Fonds d’urgence' }, kind: 'save', priority: true, monthly: 200, target: 12000, saved: 1240, color: '#18B6D8', note: { en: 'Three months of essentials.', fr: 'Trois mois d’essentiels.' } },
  ];
}

export function defaultDebts() {
  return [
    { id: 'cc', name: { en: 'Capital One card', fr: 'Carte Capital One' }, balance: 4200, apr: 22.99, minPayment: 105, payment: 227, color: '#FF6B5E' },
    { id: 'affirm', name: { en: 'Affirm / BNPL', fr: 'Affirm / PAP' }, balance: 1500, apr: 15.0, minPayment: 60, payment: 90, color: '#F97316' },
    { id: 'loc', name: { en: 'Line of credit', fr: 'Marge de crédit' }, balance: 6800, apr: 11.5, minPayment: 100, payment: 160, color: '#EC4899' },
  ];
}

export function defaultAssets() {
  return [
    { name: { en: 'Chequing & savings', fr: 'Compte & épargne' }, amt: 3200, color: '#0FAE78', invest: false },
    { name: { en: 'TFSA', fr: 'CELI' }, amt: 8500, color: '#4F46E5', invest: true },
    { name: { en: 'RRSP', fr: 'REER' }, amt: 11000, color: '#8B5CF6', invest: true },
    { name: { en: 'Car value', fr: 'Valeur auto' }, amt: 14000, color: '#18B6D8', invest: false },
  ];
}

export function defaultSinking() {
  return [
    { name: { en: 'Car registration (SAAQ)', fr: 'Immatriculation (SAAQ)' }, annual: 300 },
    { name: { en: 'Insurance renewals', fr: 'Renouvellements assurance' }, annual: 600 },
    { name: { en: 'Holidays & gifts', fr: 'Fêtes & cadeaux' }, annual: 1200 },
    { name: { en: 'Home & car maintenance', fr: 'Entretien maison & auto' }, annual: 900 },
  ];
}

export const DEFAULT_ALLOC = { debt: 50, emerg: 20, invest: 30 };
export const DEFAULT_RETURN_RATE = 6;
