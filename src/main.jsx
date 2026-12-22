import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Palette, FileText, FolderOpen, Save, Share2, Search, Maximize, ChevronDown, Globe, Shuffle, ArrowDownUp, Image, Plus, X, RotateCcw, Menu } from 'lucide-react'
import './styles.css'
import catVideo from './cat.mp4'

const names = ['Karol', 'Frans', 'Lian', 'Vera', 'Jay', 'Rollin', 'Micah', 'Nics']
const winnerSequence = ['Jay', 'Frans', 'Jay']
const SPIN_DURATION = 10000
const colors = ['#62b5e5', '#b475ca', '#ffe56b', '#7edc9c', '#61b5e6', '#b373cc', '#ffe36b', '#7cdda0', '#66b7e5']

function App() {
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState('')
  const [glitching, setGlitching] = useState(false)
  const [entries, setEntries] = useState(names)
  const [showVideo, setShowVideo] = useState(false)
  const videoRef = useRef(null)
  const audioRef = useRef(null)
  const frameRef = useRef(null)
  const winCountRef = useRef(0)
  const revealTimerRef = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    let preloadUrl
    // Fetch the complete clip immediately instead of relying solely on the
    // browser's preload hint, which mobile browsers may limit.
    fetch(catVideo, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Video preload failed')
        return response.blob()
      })
      .then(blob => {
        if (controller.signal.aborted) return
        preloadUrl = URL.createObjectURL(blob)
        if (videoRef.current?.paused) videoRef.current.src = preloadUrl
      })
      .catch(() => { /* The original video URL remains available as fallback. */ })
    return () => {
      controller.abort()
      if (preloadUrl) URL.revokeObjectURL(preloadUrl)
    }
  }, [])
  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    window.clearTimeout(revealTimerRef.current)
    audioRef.current?.close()
  }, [])
  const slice = 360 / entries.length
  const wheelColors = entries.map((_, i) => `${colors[i % colors.length]} ${i * slice}deg ${(i + 1) * slice}deg`).join(', ')

  const spin = () => {
    if (spinning || showVideo || frameRef.current !== null) return
    if (winCountRef.current === 3) {
      winCountRef.current = 4
      setWinner('')
      setShowVideo(true)
      videoRef.current.currentTime = 0
      // Called directly from the click so playback with audio works on mobile.
      videoRef.current.play().catch(() => {
        // Native video controls allow a manual retry if playback is blocked.
      })
      return
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext
    const context = audioRef.current || new AudioContext()
    audioRef.current = context
    if (context.state === 'suspended') context.resume()
    const sound = (frequency, duration, volume = 0.045) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'triangle'
      oscillator.frequency.setValueAtTime(frequency, context.currentTime)
      gain.gain.setValueAtTime(volume, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(); oscillator.stop(context.currentTime + duration)
    }
    setSpinning(true)
    setWinner('')
    setGlitching(false)
    const round = winCountRef.current + 1
    const plannedWinner = winnerSequence[round - 1] || 'Jay'
    const winnerIndex = entries.indexOf(plannedWinner)
    // Vary the finish within the planned winner's slice.
    const landingPosition = slice * (0.08 + Math.random() * 0.84)
    const landingIndex = round === 2 ? (winnerIndex + 1) % entries.length : winnerIndex
    const target = (90 - (landingIndex * slice + landingPosition) + 360) % 360
    const current = ((rotation % 360) + 360) % 360
    const delta = ((target - current) + 360) % 360
    const travel = 360 * 8 + delta
    const started = performance.now()
    let previousSlice = Math.floor((90 - rotation) / slice)
    const animate = (now) => {
      const progress = Math.min((now - started) / SPIN_DURATION, 1)
      // Cubic deceleration leaves only about half a slice for the last two seconds.
      const overshoot = landingPosition + slice * 0.15
      let nextRotation
      if (round === 3) {
        if (progress < 0.9) {
          nextRotation = rotation + (travel + overshoot) * (1 - (1 - progress / 0.9) ** 3)
        } else {
          const reverseProgress = (progress - 0.9) / 0.1
          const eased = reverseProgress * reverseProgress * (3 - 2 * reverseProgress)
          nextRotation = rotation + travel + overshoot * (1 - eased)
        }
      } else {
        nextRotation = rotation + travel * (1 - (1 - progress) ** 3)
      }
      setRotation(nextRotation)
      const pointerSlice = Math.floor((90 - nextRotation) / slice)
      if (pointerSlice !== previousSlice) {
        sound(720, .026)
        previousSlice = pointerSlice
      }
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate)
      } else {
        frameRef.current = null
        sound(523, .12, .07)
        window.setTimeout(() => sound(659, .14, .07), 115)
        window.setTimeout(() => sound(784, .24, .07), 235)
        winCountRef.current = round
        if (round === 2) {
          setWinner(entries[landingIndex])
          setGlitching(true)
          revealTimerRef.current = window.setTimeout(() => {
            // Match the corrected winner to the wheel as the glitch clears.
            setRotation(rotation + travel + slice)
            setWinner(plannedWinner)
            setGlitching(false)
            setSpinning(false)
          }, 150)
        } else {
          setSpinning(false)
          setWinner(plannedWinner)
        }
      }
    }
    frameRef.current = requestAnimationFrame(animate)
  }

  const shuffle = () => {
    if (spinning || frameRef.current !== null) return
    const shuffled = [...entries]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    setEntries(shuffled)
    setWinner('')
  }

  const closeVideo = () => {
    videoRef.current?.pause()
    setShowVideo(false)
  }

  return <main className="app-shell">
    <div className="video-overlay" hidden={!showVideo} role="dialog" aria-modal="true" aria-label="Cat video" onKeyDown={event => { if (event.key === 'Escape') closeVideo() }}>
      <video ref={videoRef} src={catVideo} preload="auto" playsInline controls onEnded={closeVideo} />
      <button className="video-close" onClick={closeVideo} aria-label="Close video"><X /></button>
    </div>
    {glitching && <div className="screen-glitch" aria-hidden="true" />}
    <header className="topbar">
      <div className="brand"><span className="brand-mark">✦</span><span>Wheel of Names</span></div>
      <button className="mobile-menu" aria-label="Menu"><Menu /></button>
      <nav>
        <button><Palette /> Customize</button><button><FileText /> New</button><button><FolderOpen /> Open</button><button><Save /> Save</button><button><Share2 /> Share</button><button><Search /> Gallery</button><button><Maximize /></button><button>More <ChevronDown /></button><button><Globe /> English</button>
      </nav>
    </header>

    <section className="workspace">
      <button className="floating-pencil">✎</button>
      <div className="wheel-area">
        <div className={`wheel-stage${glitching ? ' is-glitching' : ''}`}>
          <div className="pointer" aria-hidden="true" />
          <button className="wheel" onClick={spin} style={{ transform: `rotate(${rotation}deg)`, background: `conic-gradient(${wheelColors})` }} aria-label="Spin the wheel">
            {entries.map((name, i) => {
              const angle = -90 + i * slice + slice / 2
              const radians = angle * Math.PI / 180
              const left = 50 + Math.cos(radians) * 31
              const top = 50 + Math.sin(radians) * 31
              const readableAngle = angle
              return <span className="wheel-label" key={name} style={{ left: `${left}%`, top: `${top}%`, transform: `translate(-50%, -50%) rotate(${readableAngle}deg)` }}>{name}</span>
            })}
            <span className="hub" />
          </button>
          {!spinning && !winner && <button className="spin-copy" onClick={spin} aria-label="Click to spin">
            <svg viewBox="0 0 760 760" aria-hidden="true">
              <defs>
                <path id="top-instruction" d="M 165,252 Q 380,55 595,252" />
                <path id="bottom-instruction" d="M 140,495 Q 380,760 620,495" />
              </defs>
              <text className="desktop-instruction"><textPath href="#top-instruction" startOffset="50%" textAnchor="middle">Click to spin</textPath></text>
              <text className="touch-instruction"><textPath href="#top-instruction" startOffset="50%" textAnchor="middle">Tap to spin</textPath></text>
              <text className="desktop-instruction"><textPath href="#bottom-instruction" startOffset="50%" textAnchor="middle">or press ctrl+enter</textPath></text>
            </svg>
          </button>}
          {winner && <div className="winner-pop"><button disabled={spinning} onClick={() => setWinner('')}><X /></button><p>And the winner is...</p><strong>{winner}</strong><span>🎉</span><button className="again" disabled={spinning} onClick={spin}><RotateCcw /> Spin again</button></div>}
        </div>
      </div>

      <aside className="panel">
        <div className="tabs"><button className="active">Entries <b>{entries.length}</b></button><button>Results <b>0</b></button></div>
        <div className="tools"><button onClick={shuffle} disabled={spinning}><Shuffle /> Shuffle</button><button><ArrowDownUp /> Sort</button><button><Image /> Add image <ChevronDown /></button><label><input type="checkbox" /> Advanced</label></div>
        <div className="entry-box">{entries.map((entry) => <div key={entry}>{entry}</div>)}</div>
        <button className="add"><Plus /> Add wheel <ChevronDown /></button>
        <footer><span>Version 449 <em>New!</em></span><a>Changelog</a></footer>
      </aside>
    </section>
  </main>
}

createRoot(document.getElementById('root')).render(<App />)
