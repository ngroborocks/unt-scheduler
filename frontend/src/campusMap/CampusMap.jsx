// <CampusMap sections={[{ courseKey: "MATH 1680", sec }]} />
// Shows the picked classes on the Denton campus map, per day, with walking times.
// The Leaflet map (and the OSM tile requests) are only created while this is mounted,
// so render it behind a toggle. Best loaded with React.lazy so Leaflet stays out of
// the main bundle.
import { useEffect, useMemo, useRef } from 'react';
import { createCampusMap, fromAppSections } from './campusMap.js';
import buildings from './buildings.json';

export default function CampusMap({ sections }) {
  const rootRef = useRef(null);
  const mapRef = useRef(null);
  const entries = useMemo(() => fromAppSections(sections), [sections]);
  // The app may pass a fresh array on every render; only redraw when the content changes
  // (otherwise the map would re-fit and lose the user's pan/zoom).
  const key = useMemo(() => JSON.stringify(entries), [entries]);

  // Create once per mount; StrictMode's mount/unmount/mount gets a clean destroy in between.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || mapRef.current) return undefined;
    mapRef.current = createCampusMap(el, buildings);
    return () => {
      mapRef.current?.destroy();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    mapRef.current?.update(entries);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return <div ref={rootRef} className="campus-map" />;
}
