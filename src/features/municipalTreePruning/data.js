export const FEATURE = {
  id: 'municipal-roadside-tree-pruning-guide',
  title: "Municipal Roadside Tree Pruning Request and Safety Contact Guide",
  summary: "A source-first citizen workspace for municipal roadside tree pruning request and safety contact guide.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'municipal-roadside-tree-pruning-guide-1', label: "Identify the municipal tree authority or public works department responsible.", group: "Authority and scope", required: true },
    { id: 'municipal-roadside-tree-pruning-guide-2', label: "Locate the official tree maintenance or pruning request channel.", group: "Authority and scope", required: true },
    { id: 'municipal-roadside-tree-pruning-guide-3', label: "Record the jurisdiction and ward coverage stated by the authority.", group: "Authority and scope", required: true },
    { id: 'municipal-roadside-tree-pruning-guide-4', label: "Check whether the authority publishes a request form or category.", group: "Authority and scope", required: true },
    { id: 'municipal-roadside-tree-pruning-guide-5', label: "Describe the visible obstruction or maintenance concern neutrally.", group: "Reporting or request steps", required: true },
    { id: 'municipal-roadside-tree-pruning-guide-6', label: "Identify the official urgent safety contact where published.", group: "Reporting or request steps", required: true },
    { id: 'municipal-roadside-tree-pruning-guide-7', label: "Check whether protected-tree or permission rules are referenced by the authority.", group: "Reporting or request steps", required: false },
    { id: 'municipal-roadside-tree-pruning-guide-8', label: "Do not advise residents to climb, cut or handle roadside trees themselves.", group: "Reporting or request steps", required: false },
    { id: 'municipal-roadside-tree-pruning-guide-9', label: "Record the official acknowledgement or tracking process, if available.", group: "Contacts and source review", required: false },
    { id: 'municipal-roadside-tree-pruning-guide-10', label: "Separate municipal guidance from private contractor advertisements.", group: "Contacts and source review", required: false },
    { id: 'municipal-roadside-tree-pruning-guide-11', label: "Record source publication and last-verified dates.", group: "Contacts and source review", required: false },
    { id: 'municipal-roadside-tree-pruning-guide-12', label: "Prepare a concise request checklist without implying permission to prune.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
