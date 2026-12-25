export default [
  {
    path: 'pension-life-certificate-recovery-guide',
    title: 'Pension life-certificate channels and failure recovery guide',
    summary:
      'Compare official Central, State/UT, and employer-administered life-certificate channels, log submission acknowledgements and failures without biometric data, follow troubleshooting checklists, and review separate deceased-pensioner guidance.',
    load: () =>
      import('../../features/pensionLifeCertificateGuide/LifeCertificateRecoveryGuide.jsx'),
  },
];
