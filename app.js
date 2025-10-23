// Load environment variables
require('dotenv').config();

const express = require('express');
const googleTTS = require('google-tts-api');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

// Configuration from environment variables
const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
const TTS_HOST = process.env.TTS_HOST || 'https://translate.google.com';
const REQUEST_TIMEOUT = parseInt(process.env.REQUEST_TIMEOUT) || 10000;
const MAX_TEXT_LENGTH = parseInt(process.env.MAX_TEXT_LENGTH) || 1000;
const AUTO_DELETE_FILES = process.env.AUTO_DELETE_FILES === 'true';

// Initialize Express app
const app = express();

// CORS configuration - Allow requests from React app
app.use(cors({
  origin: FRONTEND_URL,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));

// Middleware to parse JSON request bodies
app.use(express.json());

/**
 * POST /tts - Text-to-Speech endpoint
 *
 * Request body:
 * {
 *   "text": "Text to convert to speech",
 *   "language": "language code (e.g., 'en', 'fr', 'es')"
 * }
 *
 * Response: JSON with filename
 * {
 *   "success": true,
 *   "filename": "tts_timestamp.mp3"
 * }
 */
app.post('/tts', async (req, res) => {
  try {
    // Extract text and language from request body
    const { text, language } = req.body;

    // Validate required fields
    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid "text" field. It must be a non-empty string.'
      });
    }

    if (!language || typeof language !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid "language" field. It must be a valid language code (e.g., "en", "fr", "es").'
      });
    }

    // Validate text is not empty after trimming
    if (text.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Text cannot be empty.'
      });
    }

    console.log(`TTS Request - Text: "${text}", Language: "${language}"`);

    // Get TTS audio URL from Google TTS API
    // The library returns an array of URL objects for long text (split into chunks)
    const audioUrls = googleTTS.getAllAudioUrls(text, {
      lang: language,
      slow: false, // Normal speed
      host: TTS_HOST,
    });

    // For simplicity, we'll use the first audio chunk
    // In production, you might want to concatenate multiple chunks if text is long
    if (!audioUrls || audioUrls.length === 0) {
      return res.status(500).json({
        success: false,
        error: 'Failed to generate TTS audio URL.'
      });
    }

    const audioUrl = audioUrls[0].url;
    console.log(`Generated audio URL: ${audioUrl}`);

    // Download the audio file from Google TTS
    const audioResponse = await axios({
      method: 'get',
      url: audioUrl,
      responseType: 'arraybuffer', // Get binary data
      timeout: REQUEST_TIMEOUT,
    });

    // Generate a unique filename
    const timestamp = Date.now();
    const filename = `tts_${timestamp}.mp3`;
    const filePath = path.join(__dirname, filename);

    // Save the audio file to disk
    fs.writeFileSync(filePath, audioResponse.data);
    console.log(`Audio file saved: ${filename}`);

    // Return JSON response with filename
    res.json({
      success: true,
      filename: filename,
      message: 'Audio generated successfully'
    });

  } catch (error) {
    console.error('TTS Error:', error);

    // Handle specific error cases
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return res.status(504).json({
        success: false,
        error: 'Request timeout while generating audio.'
      });
    }

    if (error.response) {
      // HTTP error from Google TTS
      return res.status(500).json({
        success: false,
        error: `TTS service error: ${error.response.status}`
      });
    }

    // Generic error response
    res.status(500).json({
      success: false,
      error: 'An error occurred while processing your request.',
      details: error.message
    });
  }
});

/**
 * GET /audio/:filename - Serve audio file and delete after sending
 */
app.get('/audio/:filename', (req, res) => {
  const filename = req.params.filename;

  // Validate filename to prevent directory traversal attacks
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).json({
      success: false,
      error: 'Invalid filename'
    });
  }

  // Only allow mp3 files
  if (!filename.endsWith('.mp3')) {
    return res.status(400).json({
      success: false,
      error: 'Invalid file type'
    });
  }

  const filePath = path.join(__dirname, filename);

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({
      success: false,
      error: 'Audio file not found'
    });
  }

  console.log(`Serving audio file: ${filename}`);

  // Set headers for audio streaming
  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Accept-Ranges', 'bytes');

  // Send the file
  res.sendFile(filePath, (err) => {
    if (err) {
      console.error('Error sending file:', err);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: 'Failed to send audio file'
        });
      }
    } else {
      // Delete the file after successfully sending (if enabled)
      if (AUTO_DELETE_FILES) {
        fs.unlink(filePath, (unlinkErr) => {
          if (unlinkErr) {
            console.error('Error deleting file:', unlinkErr);
          } else {
            console.log(`Deleted audio file: ${filename}`);
          }
        });
      } else {
        console.log(`Audio file kept: ${filename}`);
      }
    }
  });
});

/**
 * GET /languages - Get supported languages
 */
app.get('/languages', (req, res) => {
  res.json({
    success: true,
    languages: {
      en: 'English',
      hi: 'Hindi',
      es: 'Spanish',
      fr: 'French',
      de: 'German',
      it: 'Italian',
      pt: 'Portuguese',
      ru: 'Russian',
      ja: 'Japanese',
      ko: 'Korean',
      zh: 'Chinese',
      ar: 'Arabic',
      tr: 'Turkish',
      nl: 'Dutch',
      pl: 'Polish',
      sv: 'Swedish'
    }
  });
});

/**
 * GET / - Health check endpoint
 */
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Text-to-Speech API is running',
    endpoints: {
      tts: {
        method: 'POST',
        path: '/tts',
        body: {
          text: 'string (required)',
          language: 'string (required, e.g., "en", "fr", "es")'
        }
      },
      languages: {
        method: 'GET',
        path: '/languages',
        description: 'Get list of supported languages'
      },
      audio: {
        method: 'GET',
        path: '/audio/:filename',
        description: 'Serve audio files'
      }
    }
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`=================================`);
  console.log(`TTS API Server running on port ${PORT}`);
  console.log(`POST http://localhost:${PORT}/tts`);
  console.log(`=================================`);
});

// Export for testing purposes
module.exports = app;
