# Public-Library Membership, Accessible Collection and Book-Request Guide (#3179)

## Included
- Library authority and membership category records with proof, fees, renewal rules and source freshness.
- Accessible-format labels for large print, Braille, DAISY/audio, accessible e-books and other formats.
- Catalogue availability states with a 24-hour freshness boundary.
- Temporary title-request drafts that can be copied to the library's official channel.
- Catalogue correction suggestions and a printable library visit checklist.

## Data integrity
No live library authority or catalogue feed is connected. The workspace starts empty. Community-entered records are not official listings. Availability snapshots do not reserve a copy and can become stale.

## Privacy
No reading history or borrowed-title history is collected. Title request drafts exist only in page memory and are not saved or submitted automatically. The feature does not store another reader's borrowed titles.

## Navigation
Learn route: `/learn/public-library-accessible-services`.

## Test
`npx vitest run src/features/nsoc26-3179-library-access/libraryAccessService.test.js`
