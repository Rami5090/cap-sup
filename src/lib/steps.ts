// Les étapes du questionnaire (le composant de chaque étape est choisi dans Wizard.svelte, dans le même ordre).
export const STEPS = [
  { title: 'Ton parcours', short: 'Parcours', icon: 'cap', intro: 'D’où tu pars : ton diplôme, ton niveau et ton classement.' },
  { title: 'Ta situation actuelle', short: 'Situation', icon: 'briefcase', intro: 'Formation initiale ou alternance, ton entreprise et le sujet sur lequel tu travailles.' },
  { title: 'Matières et compétences', short: 'Matières', icon: 'book', intro: 'Tes points forts, pour estimer ton aisance dans chaque formation.' },
  { title: 'Ton projet de formation', short: 'Projet', icon: 'sparkles', intro: 'Ce que tu veux apprendre, ce qui t’attire et le format d’études que tu souhaites.' },
  { title: 'Métiers et avenir', short: 'Métiers', icon: 'target', intro: 'Les secteurs et les métiers que tu vises, et ce qui compte pour toi plus tard.' },
  { title: 'Ta vie pratique', short: 'Vie pratique', icon: 'home', intro: 'Où tu vis, comment tu te déplaces et le rythme que tu peux tenir.' },
  { title: 'Ton budget', short: 'Budget', icon: 'wallet', intro: 'Tes ressources, pour vérifier que chaque option est finançable.' },
  { title: 'Tes priorités', short: 'Priorités', icon: 'sliders', intro: 'Le poids de chaque critère dans ton taux de compatibilité.' }
];
