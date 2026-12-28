export default [{
 path:'public-drinking-water-point-directory',
 title:'Public Drinking-Water Point Directory',
 summary:'Search public water points, review facility access details, and submit maintenance reports without inferring water safety from appearance or votes.',
 load:()=>import('../../features/nsoc26-1108-water-point-directory/PublicWaterPointDirectory.jsx'),
}];
