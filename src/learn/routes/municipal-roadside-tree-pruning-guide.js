export default [
  {
    path: 'municipal-roadside-tree-pruning-guide',
    title: "Municipal Roadside Tree Pruning Request and Safety Contact Guide",
    summary: "A source-first citizen workspace for municipal roadside tree pruning request and safety contact guide.",
    load: () => import('../../features/municipalTreePruning/CitizenServiceWorkspace.jsx'),
  },
];
