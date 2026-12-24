// Where the person is. The position never leaves the device.
let origin = null; // set from the map: { lon, lat, unit }
export const setOrigin = (map) => { origin = { lon: map.origin[0], lat: map.origin[1], unit: map.unit }; };
const KY = 111320, KX = () => KY * Math.cos((origin.lat * Math.PI) / 180);
// The same projection as scripts/build_world.py
export const toMap = (lat, lon) => ({ x: ((lon - origin.lon) * KX()) / origin.unit, z: ((origin.lat - lat) * KY) / origin.unit });

/** Asks the browser, or the phone in the apps, for the position. Fails with 'denied' or 'failed'. */
const placed = (c) => ({ lat: c.latitude, lon: c.longitude, margin: c.accuracy, ...toMap(c.latitude, c.longitude) });
export const locate = (fresh) => (self.NATIVE ? self.NATIVE.locate(fresh).then(placed) : new Promise((ok, no) => {
  if (!navigator.geolocation) { no(new Error('failed')); return; }
  navigator.geolocation.getCurrentPosition(({ coords: c }) => ok(placed(c)), (e) => no(new Error(e.code === 1 ? 'denied' : 'failed')), { enableHighAccuracy: true, timeout: 20000, maximumAge: fresh ? 0 : 30000 });
}));
/** Metres in a straight line between two places given as [lon, lat]. */
export const apart = (a, b) => Math.hypot((a[0] - b[0]) * KX(), (a[1] - b[1]) * KY);
