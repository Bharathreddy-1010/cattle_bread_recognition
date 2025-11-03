// --- 1. Get All Elements ---

// Views
const selectionView = document.getElementById('selection-view');
const cameraView = document.getElementById('camera-view');
const loaderView = document.getElementById('loader-view');
const resultView = document.getElementById('result-view');

// Buttons
const snapButton = document.getElementById('snap-button');
const uploadInput = document.getElementById('upload-input');
const confirmSnapButton = document.getElementById('confirm-snap-button');
const cancelSnapButton = document.getElementById('cancel-snap-button');
const resetButton = document.getElementById('reset-button');

// Camera & Canvases
const video = document.getElementById('video');
const canvas = document.getElementById('canvas'); // For camera snapshot
const uploadCanvas = document.getElementById('upload-canvas'); // For upload resize
const context = canvas.getContext('2d');
const uploadContext = uploadCanvas.getContext('2d');

let videoStream = null;

// Backend URL
const FLASK_URL = 'http://127.0.0.1:5000/predict';

// --- 2. Helper Functions ---

// Function to switch between views
function showView(viewId) {
    // Hide all views
    selectionView.style.display = 'none';
    cameraView.style.display = 'none';
    loaderView.style.display = 'none';
    resultView.style.display = 'none';

    // Show the requested view
    const view = document.getElementById(viewId);
    if (view) {
        view.style.display = 'block';
    } else {
        console.error('View not found:', viewId);
    }
}

// Function to start the camera
async function startCamera() {
    try {
        if (videoStream) {
            videoStream.getTracks().forEach(track => track.stop());
        }
        videoStream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment' } 
        });
        video.srcObject = videoStream;
        await video.play();
        console.log("Camera started.");
    } catch (err) {
        console.error("Error accessing camera: ", err);
        alert("Could not access camera. Please grant permission and try again.");
        showView('selection-view'); // Go back if camera fails
    }
}

// Function to stop the camera
function stopCamera() {
    if (videoStream) {
        videoStream.getTracks().forEach(track => track.stop());
        videoStream = null;
        console.log("Camera stopped.");
    }
}

// --- 3. Event Listeners ---

// "Take Photo" button click
snapButton.addEventListener('click', async () => {
    showView('camera-view');
    await startCamera();
});

// "Cancel" button in camera view
cancelSnapButton.addEventListener('click', () => {
    stopCamera();
    showView('selection-view');
});

// "Snap" button to confirm photo
confirmSnapButton.addEventListener('click', () => {
    // Set canvas size to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    // Draw video frame to canvas
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    stopCamera();
    showView('loader-view');
    
    // Convert canvas to a file blob and send for prediction
    canvas.toBlob((blob) => {
        sendImageForPrediction(blob);
    }, 'image/jpeg');
});

// "Upload Photo" input change
uploadInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Show loader immediately
    showView('loader-view');

    // Our backend handles resizing perfectly. Just send the file.
    sendImageForPrediction(file);
});

// "Scan Another" button on result page
resetButton.addEventListener('click', () => {
    // Clear the file input
    uploadInput.value = null;
    showView('selection-view');
});

// --- 4. Prediction Function ---

async function sendImageForPrediction(imageBlob) {
    const formData = new FormData();
    formData.append('file', imageBlob, 'image.jpg');

    try {
        const response = await fetch(FLASK_URL, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.statusText}`);
        }

        const result = await response.json();

        // --- Show the Result ---
        document.getElementById('result-breed').innerText = result.breed;
        document.getElementById('result-confidence').innerText = `Confidence: ${result.confidence}`;
        
        showView('result-view');

    } catch (error) {
        console.error('Prediction failed:', error);
        alert('Prediction failed. Make sure the Python server is running and you are connected.');
        // Go back to the main screen on failure
        showView('selection-view');
    }
}

// --- 5. Initial Check ---
// Ping the server on load to make sure it's running.
(function checkBackend() {
    fetch('http://127.0.0.1:5000/')
        .then(response => {
            if (response.ok || response.status === 404) { // 404 is okay, means it's on
                console.log("Backend server is running.");
            } else {
                throw new Error("Server not reachable");
            }
        })
        .catch(error => {
            console.warn("Backend server not running. Start it with 'python app.py'");
            alert("The backend server isn't running. Please start it by running 'python app.py' in your terminal.");
        });
})();