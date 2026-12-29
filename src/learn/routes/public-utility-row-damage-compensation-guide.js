export default [
  {
    path: 'public-utility-row-damage-compensation-guide',
    title: 'Public Utility Right-of-Way Damage Compensation Guide',
    summary:
      'Jurisdiction-aware guide for property, crop, or livelihood damage from telecom, electricity, pipeline, gas, water, or highway works. Includes evidence preservation, contractor/agency identification, claim routing, official sources, and follow-up tracking.',
    load: () =>
      import(
        '../../features/publicUtilityRowDamageGuide/PublicUtilityRowDamageGuide.jsx'
      ),
  },
];
