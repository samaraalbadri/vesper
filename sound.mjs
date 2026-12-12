// Synchronized Web Audio transport. The buffer lengths are exactly 16 seconds.
export function soundscape(snapshot) {
  const names = ['water','fire','deep']
  let context, buffers, loading, current, enabled = false, muted = false
  function stop() {
    if (!current) return
    const now = context.currentTime
    const { master, voices } = current
    master.gain.cancelAndHoldAtTime(now)
    master.gain.linearRampToValueAtTime(0, now + .038)
    for (const voice of voices) voice.stop(now + .043)
    current = null
  }
  function perspective(close) {
    if (!current || current.close === close) return
    current.close = close
    const levels = close ? [1.36, .48, .61] : [1, 1, 1]
    current.gains.forEach((node,i) => {
      node.gain.setTargetAtTime(levels[i],context.currentTime,.12)
    })
  }
  function sync(restart = false) {
    const {playing, time, close} = snapshot()
    const play = enabled && !muted && playing && !document.hidden && buffers && context.state === 'running'
    if (!play || restart) stop()
    if (!play) return
    if (!current) {
      const when = context.currentTime + .008
      const master = context.createGain()
      master.connect(context.destination)
      master.gain.setValueAtTime(0,when)
      master.gain.linearRampToValueAtTime(.88,when+.12)
      const gains = names.map(() => context.createGain())
      const voices = buffers.map((buffer,i) => {
        const v = context.createBufferSource()
        v.buffer = buffer
        v.loop = true
        v.loopEnd = 16
        v.playbackRate.value = 16/15
        v.connect(gains[i]).connect(master)
        v.start(when,time*16/15%16)
        return v
      })
      current = {master, voices, gains, when, time}
    }
    perspective(close)
  }
  async function unlock(toggle) {
    if (toggle && enabled) muted = !muted
    enabled = true
    if (!context) {
      context = new AudioContext({latencyHint:'interactive',sampleRate:48000})
      context.onstatechange = () => sync()
    }
    if (context.state !== 'running') await context.resume()
    if (!buffers) {
      loading ??= Promise.all(names.map(async name => {
        const r = await fetch('/audio/'+name+'.wav')
        if (!r.ok) throw Error('Missing sound layer '+name)
        return context.decodeAudioData(await r.arrayBuffer())
      }))
      try { buffers = await loading } catch (e) { loading = null; throw e }
    }
    sync()
  }
  function gesture(e) {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.type==='keydown' && !['KeyA','KeyW','Space','Escape'].includes(e.code)) return
    unlock(e.code==='KeyA').catch(console.error)
  }
  window.addEventListener('pointerdown',gesture)
  window.addEventListener('touchend',gesture,{passive:true})
  window.addEventListener('keydown',gesture)
  return {
    sync,
    clock() {
      if (!current) return null
      return (current.time+Math.max(0,context.currentTime-current.when))%30
    }
  }
}
