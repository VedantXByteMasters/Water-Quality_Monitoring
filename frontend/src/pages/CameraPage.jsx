import { useState, useRef, useEffect } from 'react'
import { visionApi } from '../services/api'
import {
  Camera, Upload, Wifi, WifiOff, Square,
  RefreshCw, CheckCircle, AlertTriangle, AlertCircle,
  Eye, Clock, X, Image as ImageIcon
} from 'lucide-react'

/* ─────────────────────────────────────────────
   Classification Helpers
───────────────────────────────────────────── */

const CLASSIFY_COLOR = {
  clean: 'var(--accent)',
  slightly_polluted: '#facc15',
  moderately_polluted: 'var(--warn)',
  heavily_polluted: 'var(--danger)',
}

const CLASSIFY_BADGE = {
  clean: 'low',
  slightly_polluted: 'medium',
  moderately_polluted: 'medium',
  heavily_polluted: 'critical',
}

const CLASSIFY_ICON = {
  clean: <CheckCircle size={16} />,
  slightly_polluted: <Eye size={16} />,
  moderately_polluted: <AlertTriangle size={16} />,
  heavily_polluted: <AlertCircle size={16} />,
}

/* ─────────────────────────────────────────────
   Clarity Gauge
───────────────────────────────────────────── */

function ClarityGauge({ score }) {
  const color =
    score > 70 ? 'var(--accent)' :
    score > 40 ? 'var(--warn)' :
    'var(--danger)'

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{
          fontSize: 11,
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-muted)',
          textTransform: 'uppercase',
          letterSpacing: 1
        }}>
          Clarity Score
        </span>
        <span style={{
          fontSize: 14,
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          color
        }}>
          {score}/100
        </span>
      </div>

      <div className="gauge-bar">
        <div
          className="gauge-fill"
          style={{ width: `${score}%`, background: color }}
        />
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────────
   Analysis Result Panel (UPDATED: pH added)
───────────────────────────────────────────── */

function AnalysisResult({ result, imgDataUrl }) {
  if (!result) return null

  const a = result.analysis
  const color = CLASSIFY_COLOR[a.classification] || 'var(--text-secondary)'

  return (
    <div className="card"
      style={{
        marginTop: 20,
        borderColor: color,
        boxShadow: `0 0 20px ${color}22`
      }}
    >

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 20 }}>
        {(imgDataUrl) && (
          <img
            src={imgDataUrl}
            alt="analysed water sample"
            style={{
              width: 120,
              height: 90,
              objectFit: 'cover',
              borderRadius: 8,
              border: `2px solid ${color}`,
              flexShrink: 0
            }}
          />
        )}

        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <span style={{ color }}>{CLASSIFY_ICON[a.classification]}</span>

            <span style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 18,
              color
            }}>
              {a.classification?.replace(/_/g, ' ').toUpperCase()}
            </span>

            <span style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: 'var(--text-muted)',
              marginLeft: 'auto'
            }}>
              {Math.round((a.confidence || 0) * 100)}% confidence
            </span>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <span className="mono-mini">
              Method: {a.method}
            </span>
            <span className="mono-mini">
              Source: {result.source}
            </span>
            <span className="mono-mini">
              Plant: {result.plant_id}
            </span>
            <span className="mono-mini">
              Sensor: {result.sensor_id}
            </span>
          </div>
        </div>
      </div>

      {/* Parameters */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
        gap: 12,
        marginBottom: 20
      }}>

        <div className="param-card">
          <div className="param-name">Turbidity</div>
          <div className={`param-value ${a.turbidity_estimate_ntu > 4 ? 'warn' : 'ok'}`}>
            {a.turbidity_estimate_ntu}
            <span className="param-unit">NTU</span>
          </div>
        </div>

        <div className="param-card">
          <div className="param-name">pH Value</div>
          <div className={`param-value ${a.ph_value < 6 || a.ph_value > 8 ? 'warn' : 'ok'}`}>
            {a.ph_value}
          </div>
        </div>

        <div className="param-card">
          <div className="param-name">Clarity Score</div>
          <div className="param-value">
            {a.clarity_score}
          </div>
        </div>

      </div>

      <ClarityGauge score={a.clarity_score || 0} />

    </div>
  )
}

/* ─────────────────────────────────────────────
   History Row
───────────────────────────────────────────── */

function HistoryRow({ item, onView }) {
  const a = item.analysis

  return (
    <tr>
      <td>
        <span className={`badge ${CLASSIFY_BADGE[a.classification]}`}>
          {a.classification?.replace(/_/g, ' ')}
        </span>
      </td>
      <td>{item.plant_id}</td>
      <td>{item.sensor_id}</td>
      <td>{item.source}</td>
      <td>{a.turbidity_estimate_ntu} NTU</td>
      <td>{a.ph_value}</td>
      <td>{Math.round((a.confidence || 0) * 100)}%</td>
      <td>
        <button
          className="btn btn-ghost"
          onClick={() => onView(item)}
        >
          <Eye size={12} /> View
        </button>
      </td>
    </tr>
  )
}

/* ─────────────────────────────────────────────
   Main Component
───────────────────────────────────────────── */

export default function CameraPage() {

  const [tab, setTab] = useState('webcam')

  const [sensorId, setSensorId] = useState('cam-001')
  const [plantId, setPlantId] = useState('plant-A')

  const videoRef = useRef(null)
  const canvasRef = useRef(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [capturedImage, setCapturedImage] = useState(null)
  const [capturedBlob, setCapturedBlob] = useState(null)

  const [uploadFile, setUploadFile] = useState(null)
  const [uploadPreview, setUploadPreview] = useState(null)

  const [rtspUrl, setRtspUrl] = useState('')
  const [rtspStatus, setRtspStatus] = useState(null)

  const [analysing, setAnalysing] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  const [history, setHistory] = useState([])
  const [viewItem, setViewItem] = useState(null)

  useEffect(() => {
    loadHistory()
  }, [])

  const loadHistory = async () => {
    try {
      const r = await visionApi.history(null, null, 30)
      setHistory(r.data)
    } catch {
      setHistory([])
    }
  }
  
  /* ─────────────────────────────────────────────
     Webcam Controls
  ───────────────────────────────────────────── */

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      })

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }

      setCameraActive(true)
      setCapturedImage(null)
      setCapturedBlob(null)
    } catch (err) {
      setError("Camera access denied or unavailable.")
    }
  }

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop())
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
  }

  const captureFrame = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    const ctx = canvas.getContext("2d")
    ctx.drawImage(video, 0, 0)

    const dataUrl = canvas.toDataURL("image/jpeg")
    setCapturedImage(dataUrl)

    canvas.toBlob(blob => {
      setCapturedBlob(blob)
    }, "image/jpeg")
  }

  /* ─────────────────────────────────────────────
     Analyse
  ───────────────────────────────────────────── */

  const analyse = async () => {
    setAnalysing(true)
    setError('')
    setResult(null)

    try {
      let res

      if (tab === 'webcam') {
        if (!capturedBlob) throw new Error("Capture a frame first")
        const file = new File([capturedBlob], "capture.jpg", { type: "image/jpeg" })
        res = await visionApi.upload(file, sensorId, plantId)
      }

      if (tab === 'upload') {
        if (!uploadFile) throw new Error("Select an image")
        res = await visionApi.upload(uploadFile, sensorId, plantId)
      }

      if (tab === 'rtsp') {
        if (!rtspUrl.trim()) throw new Error("Enter RTSP URL")
        res = await visionApi.rtspSnapshot(rtspUrl, sensorId, plantId)
      }

      setResult(res.data)
      loadHistory()

    } catch (err) {
      setError(err.response?.data?.detail || err.message)
    }

    setAnalysing(false)
  }

  const canAnalyse =
    (tab === 'webcam' && capturedBlob) ||
    (tab === 'upload' && uploadFile) ||
    (tab === 'rtsp' && rtspUrl)

  /* ─────────────────────────────────────────────
     UI
  ───────────────────────────────────────────── */

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Visual Water Quality</div>
          <div className="page-subtitle">
            Webcam · Upload · RTSP Analysis
          </div>
        </div>
      </div>

      <div className="page-body">

        {/* Sensor Inputs */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <input
              className="form-input"
              value={sensorId}
              onChange={e => setSensorId(e.target.value)}
              placeholder="Sensor ID"
            />
            <input
              className="form-input"
              value={plantId}
              onChange={e => setPlantId(e.target.value)}
              placeholder="Plant ID"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="tabs">
          {['webcam', 'upload', 'rtsp'].map(id => (
            <button
              key={id}
              className={`tab ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              {id.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Webcam */}
        {tab === 'webcam' && (
          <div className="card">
            <video
              ref={videoRef}
              style={{ width: '100%', maxHeight: 400 }}
              autoPlay
              playsInline
              muted
            />

            <canvas ref={canvasRef} style={{ display: 'none' }} />

            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              {!cameraActive
                ? <button className="btn btn-primary" onClick={startCamera}>Start</button>
                : <>
                    <button className="btn btn-outline" onClick={captureFrame}>Capture</button>
                    <button className="btn btn-danger" onClick={stopCamera}>Stop</button>
                  </>
              }
            </div>

            {capturedImage && (
              <img
                src={capturedImage}
                alt="capture"
                style={{ marginTop: 12, maxHeight: 300 }}
              />
            )}
          </div>
        )}

        {/* Upload */}
        {tab === 'upload' && (
          <div className="card">
            <input
              type="file"
              accept="image/*"
              onChange={e => {
                const file = e.target.files[0]
                setUploadFile(file)
                setUploadPreview(URL.createObjectURL(file))
              }}
            />
            {uploadPreview && (
              <img src={uploadPreview} alt="preview" style={{ marginTop: 12, maxHeight: 300 }} />
            )}
          </div>
        )}

        {/* RTSP */}
        {tab === 'rtsp' && (
          <div className="card">
            <input
              className="form-input"
              value={rtspUrl}
              onChange={e => setRtspUrl(e.target.value)}
              placeholder="rtsp://..."
            />
          </div>
        )}

        {/* Analyse Button */}
        {error && <div className="login-error">{error}</div>}

        <button
          className="btn btn-primary"
          onClick={analyse}
          disabled={!canAnalyse || analysing}
          style={{ marginTop: 20 }}
        >
          {analysing ? "Analysing..." : "Analyse Water Quality"}
        </button>

        {/* Result */}
        <AnalysisResult
          result={result}
          imgDataUrl={tab === 'webcam' ? capturedImage : uploadPreview}
        />

        {/* History */}
        <div className="card" style={{ marginTop: 30 }}>
          <div className="card-title">Analysis History</div>

          {history.length === 0 ? (
            <div className="empty-state">No analyses yet.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Classification</th>
                  <th>Plant</th>
                  <th>Sensor</th>
                  <th>Source</th>
                  <th>Turbidity</th>
                  <th>pH</th>
                  <th>Confidence</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {history.map(item => (
                  <HistoryRow
                    key={item._id}
                    item={item}
                    onView={setViewItem}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal */}
      {viewItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center'
          }}
          onClick={() => setViewItem(null)}
        >
          <div
            style={{
              background: 'var(--bg-1)',
              padding: 24,
              borderRadius: 12,
              maxWidth: 700,
              width: '100%'
            }}
            onClick={e => e.stopPropagation()}
          >
            <AnalysisResult result={viewItem} />
          </div>
        </div>
      )}
    </>
  )
}