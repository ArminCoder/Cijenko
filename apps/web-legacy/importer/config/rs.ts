import type { CountryConfig } from '../types.ts'

// Serbia: retailers with yearly revenue over 3 billion RSD must publish
// machine-readable price lists (Pravilnik, Sl. glasnik RS 76/2026, from 1 Sep 2026).
// Each chain has a dataset on data.gov.rs; the importer asks the portal API for
// the dataset's newest CSV, so changed file URLs do not break the import.
//
// Food and drugstore chains only. Run `npm run import -- --discover` to list
// price datasets on the portal that are not in this list yet.
export const serbia: CountryConfig = {
  country: 'rs',
  countryName: 'Srbija',
  currency: 'RSD',
  locale: 'sr-Latn-RS',
  source: {
    name: 'Portal otvorenih podataka (data.gov.rs)',
    url: 'https://data.gov.rs/sr/datasets/?q=Cenovnici',
    licence: 'Licenca otvorenih podataka Republike Srbije',
  },
  // Category names as defined by the rulebook. Left out of the catalog.
  excludeCategories: ['Alkoholna pića', 'Duvan i duvanski proizvodi'],
  sources: [
    { slug: 'maxi', name: 'Maxi', dataset: '68f203a18b8ba3a1d826fa77' }, // Delhaize Serbia
    { slug: 'idea', name: 'Idea', dataset: '68f61c62dc53a8c8410427f1' },
    { slug: 'lidl', name: 'Lidl', dataset: '68f61917f9daecc02d803b84' },
    { slug: 'univerexport', name: 'Univerexport', dataset: '6a995df0dd81fa516823b4d2' },
    { slug: 'aroma', name: 'Aroma / City', dataset: '68f64811016706e99b09ebaa' }, // Domaća trgovina
    { slug: 'gomex', name: 'Gomex', dataset: '68f76ce9f9a700f329626af1' },
    { slug: 'persu', name: 'PerSu', dataset: '68f0bd4bc3bf9b275a23b63d' }, // BB Trade
    { slug: 'supervero', name: 'Super Vero', dataset: '68f0d59ff413b4011f0f9e12' }, // Veropoulos
    { slug: 'metro', name: 'Metro', dataset: '6a96d3a0338fe94f9cc9a03f' },
    { slug: 'plus', name: 'Plus Cash & Carry', dataset: '68f60e5795661d480090fcc7' },
    { slug: 'aman', name: 'Aman', dataset: '68f5fbaf18e768ba3e8ccc41' },
    { slug: 'dm', name: 'dm', dataset: '6a9582c4651dee3015336a5c' },
    { slug: 'ric', name: 'RIČ', dataset: '6a95ed3adf0d645f96b6f3de' },
    { slug: 'trlic', name: 'Trlić', dataset: '6a966879df96e5f1eddf8d08' },
    { slug: 'trnava', name: 'Trnava', dataset: '6a966df9df96e5f1eddf8d0a' },
    { slug: 'eurosam', name: 'Euro Ša M', dataset: '6a96d0735e7226a81822c10a' },
    { slug: 'medius', name: 'Medius', dataset: '68f1e9c9bf0b963346b3ec67' },
    { slug: 'fortuna', name: 'Fortuna', dataset: '68f0d21516cc6e3ab2f67feb' },
    { slug: 'transkom', name: 'Transkom 94', dataset: '6ab64f4f3de7520f1f4b65a0' },
    { slug: 'mikromarket', name: 'Mikromarket', dataset: '6a91479eb4a953ef65792ebb' },
    { slug: 'qvattro', name: 'Qvattro', dataset: '68f8cbfd1d835c729727825d' },
    { slug: 'europrom', name: 'Europrom', dataset: '68f0ba5a5bd9994ca7303f3a' },
    { slug: 'dima', name: 'Dima', dataset: '6a95aa4568bb7d8ad44b1e7d' },
    { slug: 'primanova', name: 'Prima Nova', dataset: '68f1494cd6490c4b117147a8' },
    { slug: 'sumadija', name: 'Šumadija market', dataset: '68f5e4299d6fcc3cc9908790' },
    { slug: 'sentapromet', name: 'Senta-promet', dataset: '68f0dc6db3f7fb17ff95ca18' },
    { slug: 'luki', name: 'Luki komerc', dataset: '6a91d391dfc7b0e00c8ba69c' },
    { slug: 'podunavlje', name: 'Podunavlje', dataset: '68f10c2ce1b40f83414f6189' },
    { slug: 'vum', name: 'Vum', dataset: '68f0cb4c473fd5be39741c8a' },
    { slug: 'tekijanka', name: 'Tekijanka', dataset: '68f5d1099d6fcc3cc990878f' },
    { slug: 'zam', name: 'ZAM', dataset: '6a95786c969fd18a398df81b' },
    { slug: 'cutura', name: 'Čutura plus', dataset: '6a95778e969fd18a398df81a' },
    { slug: 'morava', name: 'Morava', dataset: '6a95a581ae8e3148428344fa' },
    { slug: 'soulfood', name: 'Soulfood', dataset: '6a96d3b8dae37c041253526c' },
  ],
}
