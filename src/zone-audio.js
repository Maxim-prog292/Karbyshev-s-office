/* A camera at visitor ear height hears one exhibit inside its listening area. */
window.createOfficeZoneAudio = function ({ zones, sources, onChange = () => {} }) {
  let context, loading, enabled = false, disposed = false, revision = 0;
  let zoneId = null, status = 'off', playback = null;
  let lastGain = 0, interior = false;
  const listener = { x: 0, y: 0, z: 0 };

  function publish(next, id = null) {
    if (status === next && zoneId === id) return;
    status = next;
    zoneId = id;
    onChange({ enabled, activeZone: id, status: next });
  }

  function stop() {
    if (!playback) return;
    const { source, gain } = playback;
    playback = null;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, .003);
    source.stop(now + .018);
  }

  function locate() {
    if (!interior || document.hidden || listener.y < .65 || listener.y > 2.15) return null;
    for (const zone of zones) {
      const distance = Math.hypot(listener.x - zone.x, listener.z - zone.z);
      if (distance < zone.radius) return { zone, fraction: distance / zone.radius };
    }
    return null;
  }

  function refresh() {
    if (!enabled || !buffers || disposed) return;
    const position = locate();
    if (!position) {
      stop();
      publish('outside');
      return;
    }
    const { zone, fraction } = position;
    // The central listening position has a broad plateau and a quiet, smooth edge.
    const t = Math.min(1, Math.max(0, (1 - fraction) / .48));
    const volume = .85 * t * t * (3 - 2 * t);
    if (zoneId !== zone.id) {
      stop();
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffers[zone.id];
      source.connect(gain); gain.connect(context.destination);
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.setTargetAtTime(volume, context.currentTime, .015);
      lastGain = volume;
      playback = { source, gain };
      source.onended = () => {
        source.disconnect(); gain.disconnect();
        if (playback?.source !== source) return;
        playback = null;
        publish('finished', zone.id);
      };
      source.start();
      publish('playing', zone.id);
    } else if (playback && Math.abs(lastGain - volume) > .0001) {
      playback.gain.gain.setTargetAtTime(volume, context.currentTime, .018);
      lastGain = volume;
    }
  }

  let buffers;
  function loadBuffers() {
    return Promise.all(zones.map(async ({ id }) => {
      const uri = sources?.[id];
      if (!uri || !uri.startsWith('data:audio/')) throw new Error('Missing audio: ' + id);
      const encoded = uri.slice(uri.indexOf(',') + 1);
      const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
      const buffer = await context.decodeAudioData(bytes.buffer);
      return [id, buffer];
    })).then(entries => Object.fromEntries(entries));
  }

  // Call this method directly from a click so that resume() has user activation.
  async function setEnabled(value) {
    if (disposed) return false;
    const request = ++revision;
    if (!value) {
      enabled = false;
      stop();
      publish('off');
      return false;
    }
    if (enabled && buffers && context.state === 'running') return true;
    enabled = true;
    publish('loading');
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('Web Audio unavailable');
      if (!context) context = new Audio();
      const resumed = context.resume();
      if (!loading) loading = loadBuffers();
      const [, decoded] = await Promise.all([resumed, loading]);
      if (request !== revision || disposed) return false;
      buffers = decoded;
      refresh();
      return true;
    } catch (error) {
      if (request !== revision || disposed) return false;
      enabled = false;
      loading = null;
      stop();
      publish('unavailable');
      return false;
    }
  }

  function update(position, isInterior) {
    interior = Boolean(isInterior && position);
    if (position) {
      listener.x = position.x; listener.y = position.y; listener.z = position.z;
    }
    refresh();
  }

  document.addEventListener('visibilitychange', refresh);
  function dispose() {
    if (disposed) return;
    disposed = true; revision++; enabled = false;
    document.removeEventListener('visibilitychange', refresh);
    stop();
    if (context && context.state !== 'closed') context.close()?.catch(() => {});
    publish('off');
  }
  return {
    setEnabled, update, dispose,
    get enabled() { return enabled; },
    get activeZone() { return zoneId; },
    get status() { return status; }
  };
};
