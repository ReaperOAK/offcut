// Playgama Bridge adapter: the offcutHost that index.html looks for. Only the portal build loads it.
{
  const b = window.bridge, KEY = 'offcut.v1';
  const quiet = (p) => Promise.resolve(p).catch(() => {});
  const init = Promise.resolve().then(() => b.initialize()).then(() => true, () => false);
  const send = (name) => init.then((ok) => ok && quiet(b.platform.sendMessage(b.PLATFORM_MESSAGE[name])));
  // Runs one ad and resolves with the states it went through. A stuck ad must never lock the game.
  const ad = (event, show, limit) => new Promise((resolve) => {
    const a = b.advertisement, ev = b.EVENT_NAME[event], seen = [];
    const done = () => { clearTimeout(guard); a.off(ev, on); resolve(seen); };
    const on = (s) => { seen.push(s); if (s === 'closed' || s === 'failed') done(); };
    const guard = setTimeout(done, limit);
    a.on(ev, on); show(a);
  });
  let ok = false;
  window.offcutHost = {
    async start({ sound, pause }) {
      ok = await init;
      if (!ok) return {};
      sound(b.platform.isAudioEnabled !== false);
      b.platform.on(b.EVENT_NAME.AUDIO_STATE_CHANGED, (v) => sound(!!v));
      b.platform.on(b.EVENT_NAME.PAUSE_STATE_CHANGED, (v) => v && pause());
      try {
        const d = await b.storage.get([KEY]), raw = Array.isArray(d) ? d[0] : d?.[KEY];
        return (typeof raw === 'string' ? JSON.parse(raw) : raw) ?? {};
      } catch { return {}; }
    },
    save(data) { const json = JSON.stringify(data); init.then((up) => up && quiet(b.storage.set([KEY], [json]))); },
    progress(percent) { init.then((up) => up && quiet(b.setGameLoadingProgress?.(percent))); },
    ready() { send('GAME_READY'); },
    playing(on) { send(on ? 'GAMEPLAY_STARTED' : 'GAMEPLAY_STOPPED'); },
    // The Bridge decides whether an ad is due, so most retries pass straight through.
    between: () => (ok && b.advertisement.isInterstitialSupported ? ad('INTERSTITIAL_STATE_CHANGED', (a) => a.showInterstitial(), 30000) : Promise.resolve()),
    canReward: () => ok && !!b.advertisement.isRewardedSupported,
    reward: () => ad('REWARDED_STATE_CHANGED', (a) => a.showRewarded('revive'), 120000).then((s) => s.includes('rewarded')),
  };
}
