import tensorflow as tf
from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
import numpy as np
import io
import os

# Suppress TensorFlow warnings
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'

# 1. --- Initialize Flask App ---
app = Flask(__name__)
# This is CRITICAL for letting your frontend talk to this server
CORS(app) 

# 2. --- Load Model and Labels ---
model = None
labels = []

def load_model_and_labels():
    global model, labels
    try:
        # --- IMPORTANT ---
        # We need the .h5 file. If you don't have it,
        # re-run your notebook one last time with model.save('cattle_model.h5')
        model = tf.keras.models.load_model('cattle_model.h5')
        print("* Model loaded successfully")

        # Load labels
        with open('labels.txt', 'r') as f:
            for line in f:
                parts = line.strip().split(':')
                if len(parts) == 2:
                    labels.append(parts[1])
        print(f"* Labels loaded: {len(labels)} breeds")

    except Exception as e:
        print(f"!!! Error loading model: {e}")
        print("!!! Make sure 'cattle_model.h5' and 'labels.txt' are in the same folder.")

# 3. --- Define the Prediction Function ---
def prepare_image(image_data):
    # Convert binary image data to a PIL Image
    image = Image.open(io.BytesIO(image_data))
    
    # Ensure image is RGB
    if image.mode != "RGB":
        image = image.convert("RGB")
        
    # Resize to 224x224
    image = image.resize((224, 224))
    
    # Convert to numpy array
    image_array = np.array(image)
    
    # Normalize (0-1)
    image_array = image_array / 255.0
    
    # Expand dimensions to create a batch of 1
    image_array = np.expand_dims(image_array, axis=0)
    
    return image_array

# 4. --- Create the API Endpoint ---
@app.route('/predict', methods=['POST'])
def predict():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400

    try:
        # Read image data
        image_data = file.read()
        
        # Prepare image for the model
        processed_image = prepare_image(image_data)
        
        # Make prediction
        predictions = model.predict(processed_image)
        
        # Get top result
        top_index = np.argmax(predictions[0])
        breed_name = labels[top_index]
        confidence = float(predictions[0][top_index]) * 100
        
        # Send result back as JSON
        return jsonify({
            'breed': breed_name,
            'confidence': f"{confidence:.1f}%"
        })

    except Exception as e:
        print(f"!!! Prediction Error: {e}")
        return jsonify({'error': str(e)}), 500

# 5. --- Run the App ---
if __name__ == '__main__':
    print("--- Starting Flask Server ---")
    load_model_and_labels() # Load model once on startup
    app.run(port=5000, debug=True) # Run on port 5000