export const tender = {
  id: '2024_MCGM_982836',
  title: 'ES-461 · Zone V major drain desilting · draft bid 2024–25',
  owner: 'Brihanmumbai Municipal Corporation · Storm Water Drains, Eastern Suburbs',
  url: 'https://www.mcgm.gov.in/irj/go/km/docs/documents/Tenders/ETH/ETH_8000060595_230124.pdf',
  checked: '2026-12-26',
  target: '2024-05-31',
};
export const wards = { L: 'L', ME: 'M/East', MW: 'M/West' };
export const sheet = page => tender.url + '#page=' + page;

// Local IDs identify the traced stretch, not an official municipal asset number.
// Simplified polylines from BMC section 16. Coordinates are page pixels (x right,
// y down), not geographic locations. Keep each page's rendered size with its trace.
const traces = [
  ['L', '405', 'Safed Pool', 197, [[161,384],[179,371],[194,367],[206,348],[216,339],[232,339],[237,320],[253,317],[271,319],[294,308],[304,286],[317,277],[321,243],[322,220],[328,191]]],
  ['L', '408', 'Thane Cabin', 198, [[213,446],[234,443],[247,421],[255,418],[270,386],[286,371],[303,365],[318,359],[338,356]]],
  ['ME', '312', 'Deonar Nagar', 204, [[175,335],[178,316],[186,310],[190,292],[190,264],[207,259],[219,231],[232,218],[248,219],[256,223],[258,241],[270,246],[276,229],[279,202],[301,199],[319,179],[331,166]]],
  ['ME', '312A', 'Adarsh Nagar', 205, [[191,372],[212,379],[231,378],[245,375],[253,351],[253,309],[247,302],[253,286],[236,275]]],
  ['ME', '314', 'Mankhurd P.M.G.', 207, [[190,289],[201,293],[225,286],[217,245],[209,239],[212,200],[225,179],[249,139],[265,129],[308,79]]],
  ['MW', '310', 'Somaiyya', 211, [[188,366],[195,346],[207,318],[206,308],[227,287],[229,251],[221,220],[228,195],[226,178]]],
];

export function indexAssets(assets) {
  const index = new Map();
  for (const asset of assets) {
    const { id, ward, catchment, width, height, points, page } = asset;
    if (!Object.hasOwn(wards, ward) || !/^[0-9]{3}[A-Z]?$/.test(catchment) ||
        id !== `BMC-${ward}-${catchment}-01` || !asset.name?.trim() || !Number.isInteger(page) || page < 1) {
      throw new Error('Invalid drain identity, ward or source sheet.');
    }
    if (index.has(id)) throw new Error('Duplicate drain asset ID.');
    if (![width, height].every(n => Number.isSafeInteger(n) && n > 0) ||
        !Array.isArray(points) || points.length < 2 || points.length > 500 ||
        points.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) ||
          p[0] < 0 || p[0] > width || p[1] < 0 || p[1] > height) ||
        new Set(points.map(p => p.join(','))).size !== points.length) {
      throw new Error('Invalid drain geometry on the source sheet.');
    }
    index.set(id, asset);
  }
  return index;
}

export const assets = indexAssets(traces.map(([ward, catchment, name, page, points]) => ({
  id: `BMC-${ward}-${catchment}-01`, ward, catchment, name, page, points,
  width: ward === 'L' ? 588 : 518, height: ward === 'L' ? 760 : 670,
})));
