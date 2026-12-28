export default [
  {
    path: '5233-public-government-pension-family-benefit-transition',
    title: 'Public Government Pension Family Benefit Transition & Document Readiness Planner',
    summary:
      'Private step-by-step planner for families after a pensioner’s death: separated death notification, family pension claims, bank account closure, document readiness, and payment follow-up.',
    load: () =>
      import(
        '../../features/5233-public-government-pension-family-benefit-transition/PensionFamilyTransitionWorkspace.jsx'
      ),
  },
];
