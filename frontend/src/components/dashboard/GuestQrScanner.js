import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState
} from 'react';

import jsQR from 'jsqr';

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_SCAN_DIMENSION = 1600;
const SCAN_INTERVAL = 200;

function readQrFromSource(source, width, height) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return '';
  }

  const scale = Math.min(
    1,
    MAX_SCAN_DIMENSION / Math.max(width, height)
  );

  const canvas = document.createElement('canvas');

  canvas.width = Math.max(
    1,
    Math.round(width * scale)
  );

  canvas.height = Math.max(
    1,
    Math.round(height * scale)
  );

  const context = canvas.getContext('2d', {
    willReadFrequently: true
  });

  if (!context) {
    throw new Error('Image processing is unavailable.');
  }

  context.drawImage(
    source,
    0,
    0,
    canvas.width,
    canvas.height
  );

  const pixels = context.getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  );

  const result = jsQR(
    pixels.data,
    pixels.width,
    pixels.height,
    {
      inversionAttempts: 'attemptBoth'
    }
  );

  return result?.data || '';
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);

    image.onerror = () =>
      reject(new Error('Unable to open this image.'));

    image.src = url;
  });
}

async function readQrImage(file) {
  const url = URL.createObjectURL(file);

  try {
    const image = await loadImage(url);

    return readQrFromSource(
      image,
      image.naturalWidth,
      image.naturalHeight
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

function stopStream(stream) {
  stream?.getTracks().forEach((track) => {
    track.stop();
  });
}

function ScannerFeedback({ feedback }) {
  if (!feedback) {
    return null;
  }

  if (feedback.type === 'error') {
    return (
      <p
        className="gather-guest-feedback gather-guest-feedback--error"
        role="alert"
      >
        {feedback.message}
      </p>
    );
  }

  return (
    <output className="gather-qr-scanner-feedback">
      {feedback.message}
    </output>
  );
}

function GuestQrScanner({ onCheckIn }) {
  const [payload, setPayload] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const versionRef = useRef(0);

  const codeId = useId();
  const fileId = useId();
  const headingId = useId();

  const releaseCamera = useCallback(() => {
    versionRef.current += 1;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    stopStream(streamRef.current);
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return releaseCamera;
  }, [releaseCamera]);

  function stopCamera() {
    releaseCamera();
    setCameraOpen(false);
  }

  function acceptCode(code) {
    setPayload(code);

    setFeedback({
      type: 'success',
      message: 'QR code detected. Select Check in to continue.'
    });
  }

  async function startCamera() {
    releaseCamera();

    setFeedback(null);
    setReading(false);
    setPayload('');

    if (!navigator.mediaDevices?.getUserMedia) {
      setFeedback({
        type: 'error',
        message:
          'Camera access is unavailable. Upload a QR image or enter the invitation code.'
      });

      return;
    }

    setCameraOpen(true);

    const version = versionRef.current;

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: false,

          video: {
            facingMode: {
              ideal: 'environment'
            }
          }
        });

      if (versionRef.current !== version) {
        stopStream(stream);
        return;
      }

      streamRef.current = stream;

      const video = videoRef.current;

      if (!video) {
        stopCamera();
        return;
      }

      video.srcObject = stream;

      await video.play();

      if (versionRef.current !== version) {
        return;
      }

      function scanFrame() {
        if (versionRef.current !== version) {
          return;
        }

        try {
          if (video.readyState >= 2) {
            const code = readQrFromSource(
              video,
              video.videoWidth,
              video.videoHeight
            );

            if (code) {
              stopCamera();
              acceptCode(code);
              return;
            }
          }

          timerRef.current = window.setTimeout(
            scanFrame,
            SCAN_INTERVAL
          );
        } catch {
          stopCamera();

          setFeedback({
            type: 'error',
            message:
              'Unable to scan the camera image. Try uploading a QR image.'
          });
        }
      }

      scanFrame();
    } catch {
      if (versionRef.current !== version) {
        return;
      }

      stopCamera();

      setFeedback({
        type: 'error',
        message:
          'Unable to access the camera. Check your permissions or upload a QR image.'
      });
    }
  }

  async function handleImageUpload(event) {
    const file = event.target.files?.[0];

    event.target.value = '';

    if (!file) {
      return;
    }

    stopCamera();

    setFeedback(null);
    setPayload('');
    setReading(false);

    if (file.size > MAX_IMAGE_SIZE) {
      setFeedback({
        type: 'error',
        message: 'Please select an image smaller than 10 MB.'
      });

      return;
    }

    const supportedTypes = [
      'image/png',
      'image/jpeg',
      'image/webp'
    ];

    if (
      file.type &&
      !supportedTypes.includes(file.type)
    ) {
      setFeedback({
        type: 'error',
        message: 'Please select a PNG, JPEG or WebP image.'
      });

      return;
    }

    const version = versionRef.current;

    setReading(true);

    try {
      const code = await readQrImage(file);

      if (versionRef.current !== version) {
        return;
      }

      if (!code) {
        setFeedback({
          type: 'error',
          message: 'No QR code was found in this image.'
        });

        return;
      }

      acceptCode(code);
    } catch {
      if (versionRef.current === version) {
        setFeedback({
          type: 'error',
          message: 'Unable to read the selected image.'
        });
      }
    } finally {
      if (versionRef.current === version) {
        setReading(false);
      }
    }
  }

  function handleCodeChange(event) {
    stopCamera();

    setReading(false);
    setFeedback(null);
    setPayload(event.target.value);
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (!payload.trim()) {
      setFeedback({
        type: 'error',
        message: 'Enter or scan an invitation code.'
      });

      return;
    }

    if (typeof onCheckIn !== 'function') {
      return;
    }

    setFeedback(null);

    const success = onCheckIn(payload.trim());

    if (success) {
      setPayload('');
    }
  }

  return (
    <section
      className="gather-qr-scanner"
      aria-labelledby={headingId}
    >
      <h3 id={headingId}>QR check-in</h3>

      <p className="gather-operation-description">
        Scan the guest invitation or enter
        its code to record attendance.
      </p>

      <div className="gather-operation-buttons">
        {cameraOpen ? (
          <button
            type="button"
            className="gather-guest-secondary"
            onClick={stopCamera}
          >
            Stop camera
          </button>
        ) : (
          <button
            type="button"
            className="gather-guest-primary"
            onClick={startCamera}
            disabled={reading}
          >
            Open camera
          </button>
        )}
      </div>

      <video
        ref={videoRef}
        className="gather-qr-camera"
        autoPlay
        muted
        playsInline
        hidden={!cameraOpen}
        aria-label="Live QR scanning camera"
      />

      {cameraOpen && (
        <p className="gather-operation-description">
          Position the QR code inside the camera view.
        </p>
      )}

      <div className="gather-guest-field">
        <label htmlFor={fileId}>
          Upload QR image
        </label>

        <input
          id={fileId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleImageUpload}
        />
      </div>

      {reading && (
        <output>Reading QR image...</output>
      )}

      <form
        className="gather-guest-form"
        onSubmit={handleSubmit}
      >
        <div className="gather-guest-field">
          <label htmlFor={codeId}>
            Invitation code
          </label>

          <input
            id={codeId}
            type="text"
            value={payload}
            onChange={handleCodeChange}
            placeholder="Scan or enter a guest invitation code"
          />
        </div>

        <button
          type="submit"
          className="gather-guest-primary"
          disabled={
            !payload.trim() ||
            reading ||
            cameraOpen
          }
        >
          Check in
        </button>
      </form>

      <ScannerFeedback feedback={feedback} />
    </section>
  );
}

export default GuestQrScanner;