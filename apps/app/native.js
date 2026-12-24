// What only the phone can do. The guide looks for self.NATIVE and works without it on the web.
if (capacitorExports.Capacitor.isNativePlatform()) {
  const plugin = capacitorExports.registerPlugin;
  const Share = plugin('Share'), Files = plugin('Filesystem'), App = plugin('App'), Prefs = plugin('Preferences'), Place = plugin('Geolocation');
  const PREFIX = 'entreno.', KEY = 'entreno';
  const all = () => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map((k) => [k, localStorage.getItem(k)])));

  // The system can clear a web view's storage, so the character and the places have a second copy in the app's own settings.
  let ready = false, wait;
  (async () => {
    const { value } = await Prefs.get({ key: KEY });
    if (value && !Object.keys(localStorage).some((k) => k.startsWith(PREFIX))) {
      for (const [k, v] of Object.entries(JSON.parse(value))) localStorage.setItem(k, v);
      location.reload(); return;
    }
    ready = true; self.NATIVE.keep();
  })().catch(() => { ready = true; });

  // Only the phone's own sheet can be cancelled; that is not a failure.
  const share = async (what) => { try { await Share.share(what); } catch (e) { if (!/cancel/i.test(e?.message)) throw e; } };
  const base64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

  self.NATIVE = {
    keep() { if (!ready) return; clearTimeout(wait); wait = setTimeout(() => Prefs.set({ key: KEY, value: all() }).catch(() => {}), 200); },
    // Android asks for the approximate position only: it is enough to order the list, and Google Play limits the exact one.
    async locate(fresh) {
      try {
        const kind = capacitorExports.Capacitor.getPlatform() === 'android' ? 'coarseLocation' : 'location';
        let may = await Place.checkPermissions();
        if (may[kind].startsWith('prompt')) may = await Place.requestPermissions({ permissions: [kind] });
        if (may[kind] !== 'granted') throw new Error('denied');
        const { coords } = await Place.getCurrentPosition({ enableHighAccuracy: kind === 'location', timeout: 20000, maximumAge: fresh ? 0 : 30000 });
        return coords;
      } catch (e) { throw new Error(e?.message === 'denied' || /GLOC-000[38]/.test(e?.code) ? 'denied' : 'failed'); }
    },
    async save(filename, blob) {
      const { uri } = await Files.writeFile({ path: filename, data: await base64(blob), directory: 'CACHE' });
      await share({ title: filename, files: [uri] });
    },
    share: (title, url) => share({ title, url }),
  };
  App.addListener('backButton', () => { if (!self.goBack?.()) App.minimizeApp(); });
}
