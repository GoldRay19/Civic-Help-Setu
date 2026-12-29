/**
 * @file public-employment-guarantee-job-card-wage-delay-guide.js
 * @description Auto-discovered Learn route entry for issue #7299.
 */

export default [
  {
    path: 'public-employment-guarantee-job-card-wage-delay-guide',
    title: 'Public Employment Guarantee Job Card and Wage Delay Resolution Guide',
    summary:
      'Independent, jurisdiction-aware guide for rural employment job-card correction, work demand and unemployment allowance timelines, muster-roll verification, wage delay compensation, social audit channels, and administrator source maintenance.',
    load: () =>
      import(
        '../../features/publicEmploymentGuaranteeGuide/PublicEmploymentGuaranteeGuide.jsx'
      ),
  },
];
